import test from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { setTimeout as delay } from 'node:timers/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import WebSocket from 'ws'
import { gameServer } from '../server/app.js'
import { newProfile } from '../src/progress.js'
import { protocol, ticket } from '../src/protocol.js'

function hello(code){
  return {protocol,name:'同名玩家',create:!code,code,token:ticket(),secret:ticket()+ticket(),revision:0,progress:newProfile()}
}
async function launch(t,options){
  const server=gameServer(options)
  const port=await server.listen(0,'127.0.0.1')
  let closed=false
  async function stop(){
    if(closed)return
    closed=true
    await server.close()
  }
  t.after(stop)
  async function connect(data){
    const ws=new WebSocket('ws://127.0.0.1:'+port+'/ws')
    const queue=[]
    function send(type,payload){ws.send(JSON.stringify([type,payload]))}
    function read(type,check=()=>true){
      const matches=([key,value])=>key===type&&check(value)
      const index=queue.findIndex(matches)
      if(index!==-1)return Promise.resolve(queue.splice(index,1)[0][1])
      return new Promise((resolve,reject)=>{
        const timer=setTimeout(()=>{ws.off('packet',receive);reject(new Error('未收到 '+type))},4000)
        function receive(packet){
          if(!matches(packet))return
          ws.off('packet',receive)
          clearTimeout(timer)
          queue.splice(queue.indexOf(packet),1)
          resolve(packet[1])
        }
        ws.on('packet',receive)
      })
    }
    ws.on('message',bytes=>{
      const packet=JSON.parse(String(bytes))
      queue.push(packet)
      ws.emit('packet',packet)
    })
    await once(ws,'open')
    send('hello',data)
    return {ws,send,read}
  }
  return {url:'http://127.0.0.1:'+port,connect,stop}
}

test('服务只提供游戏页、健康检查和联机通道，拒绝错版和无效身份',async t=>{
  const {url,connect}=await launch(t,{maxRooms:1})
  const health=await fetch(url+'/health')
  assert.deepEqual(await health.json(),{ok:true,protocol})
  assert.match(await (await fetch(url)).text(),/<meta name="voxel-server" content="self">/)
  assert.equal((await fetch(url+'/db/voxel-raid.sqlite')).status,404)
  assert.equal((await fetch(url+'/server/index.js')).status,404)
  assert.equal((await fetch(url,{method:'POST'})).status,405)
  for(const [data,pattern] of [[{...hello(),protocol:0},/版本/],[{...hello(),secret:''},/存档/],[hello('000000'),/找不到/]]){
    assert.match(await (await connect(data)).read('reject'),pattern)
  }
  const host=await connect(hello())
  const {code}=await host.read('joined')
  assert.match(code,/^[1-9]\d{5}$/)
  assert.match(await (await connect(hello())).read('reject'),/房间已满/)
  for(let i=1;i<4;i++)assert.equal((await (await connect(hello(code))).read('joined')).id,i)
  assert.match(await (await connect(hello(code))).read('reject'),/队伍已满/)
  const team=await host.read('team',a=>a.players.length===4)
  assert.doesNotMatch(JSON.stringify(team),/secret|token|account|progress|revision/)
})

test('两名玩家的联机延迟按秒写入，断开后继续记录空闲状态，日志仅本机可读',async t=>{
  const logDir=mkdtempSync(join(tmpdir(),'voxel-metrics-'))
  const {connect,stop,url}=await launch(t,{logDir})
  t.after(()=>rmSync(logDir,{recursive:true,force:true}))
  const host=await connect(hello())
  const {code}=await host.read('joined')
  const guest=await connect(hello(code))
  await guest.read('joined')
  await delay(2150)
  host.ws.close()
  guest.ws.close()
  await delay(2100)
  assert.equal((await fetch(url+'/log/'+readdirSync(logDir)[0])).status,404)
  await stop()
  const names=readdirSync(logDir).sort()
  const records=names.flatMap(name=>readFileSync(join(logDir,name),'utf8').trim().split('\n').map(line=>JSON.parse(line)))
  assert.ok(records.length>=4)
  const busy=records.find(record=>record.connections===2&&record.samples===2)
  assert.ok(busy&&busy.avgLatencyMs>0&&busy.p99LatencyMs>=busy.avgLatencyMs)
  assert.deepEqual(Object.keys(busy).sort(),['avgLatencyMs','connections','connectionsSinceStart','p99LatencyMs','samples','timestamp'])
  const idle=records.at(-1)
  assert.equal(idle.connections,0)
  assert.equal(idle.connectionsSinceStart,2)
  assert.equal(idle.samples,0)
  assert.equal(idle.avgLatencyMs,null)
  assert.equal(idle.p99LatencyMs,null)
})

test('公网观战只给离场的队员同步第一人称、背包开关和开火，观战者不能操作队友',async t=>{
  const {connect}=await launch(t)
  const host=await connect(hello())
  const {code}=await host.read('joined')
  const guest=await connect(hello(code))
  await guest.read('joined')
  for(const player of [host,guest])player.send('team',{type:'ready',ready:true})
  await host.read('team',r=>r.players.length===2&&r.players.every(p=>p.ready))
  host.send('team',{type:'start'})
  await host.read('begin')
  await guest.read('begin')
  host.send('action',{type:'watch',id:1})
  host.send('input',{seq:1,yaw:0,pitch:0})
  assert.equal((await host.read('frame',f=>f.ack===1)).watch,undefined)
  host.send('action',{type:'abandon'})
  await host.read('frame',f=>f.self?.result==='abandon')
  host.send('action',{type:'watch',id:1})
  const first=await host.read('frame',f=>f.watch?.id===1)
  assert.deepEqual(first.watch.cargo.bag.list,[])
  assert.equal(first.watch.cargo.loot,undefined)
  assert.equal(first.self,undefined)
  guest.send('input',{seq:1,yaw:1,pitch:.3,browsing:true,bag:true})
  const bag=await host.read('frame',f=>f.watch?.bagOpen)
  assert.equal(bag.watch.player.pitch,.3)
  assert.equal(bag.watch.cargo,undefined)
  host.send('input',{seq:2,yaw:.5,pitch:0,slot:2})
  guest.send('input',{seq:2,yaw:1,pitch:0,aim:true,fire:true})
  const shot=await host.read('frame',f=>f.events.some(e=>e.type==='fire'&&e.watchId===1))
  assert.equal(shot.watch.bagOpen,false)
  assert.equal(shot.watch.slot,1)
  assert.ok(shot.watch.player.aim>0)
  assert.ok(shot.watch.player.ammo<24)
  host.send('action',{type:'watch',id:null})
  guest.send('action',{type:'abandon'})
  const end=await host.read('frame',f=>f.players.every(p=>p.result))
  assert.equal(end.watch,undefined)
})

test('公网战局由服务器运行，重连接回原席位，房主离开后队友继续，重启后每人只结算一次',async t=>{
  const dir=mkdtempSync(join(tmpdir(),'voxel-raid-'))
  t.after(()=>rmSync(dir,{recursive:true,force:true}))
  const database=join(dir,'db','voxel-raid.sqlite')
  const {connect,stop}=await launch(t,{database})
  const a=hello()
  a.progress.money=5000
  const host=await connect(a)
  const {code,revision}=await host.read('joined')
  const b=hello(code)
  const guest=await connect(b)
  assert.equal((await guest.read('joined')).progress.money,2500)
  assert.match(await (await connect({...a,token:ticket()})).read('reject'),/已在队伍/)
  host.send('progress',{...a.progress,money:3800})
  assert.equal((await host.read('saved')).revision,revision+1)
  for(const p of [host,guest])p.send('team',{type:'ready',ready:true,equipment:{pockets:[],equipped:2}})
  await host.read('team',r=>r.players.length===2&&r.players.every(p=>p.ready))
  host.send('team',{type:'start'})
  const first=await host.read('begin')
  const second=await guest.read('begin')
  assert.equal(first.primary,0)
  assert.equal(first.round,second.round)
  assert.equal(first.seed,second.seed)
  assert.match(await (await connect(hello(code))).read('reject'),/已出发/)
  guest.send('input',{seq:1,yaw:.3,pitch:0,forward:1,fire:true})
  const frame=await guest.read('frame',f=>f.ack===1)
  assert.equal(frame.players.length,2)
  guest.ws.terminate()
  await host.read('team',r=>!r.players[1]?.online&&r.active)
  assert.match(await (await connect({...b,secret:ticket()+ticket()})).read('reject'),/席位/)
  const resumed=await connect({...b,resume:true})
  assert.equal((await resumed.read('joined')).id,1)
  assert.equal((await resumed.read('begin')).round,first.round)
  host.send('progress',{...a.progress,money:999999})
  host.send('action',{type:'abandon'})
  const report=await host.read('saved',d=>!!d.report)
  assert.equal(report.round,first.round)
  assert.equal(report.progress.money,3800)
  assert.equal(report.progress.equipped,-1)
  assert.equal(report.progress.stats.raids,1)
  host.send('leave',{})
  await resumed.read('team',r=>r.active&&r.host===1&&r.players.length===1)
  resumed.send('action',{type:'abandon'})
  const end=await resumed.read('saved',d=>!!d.report)
  assert.equal(end.progress.money,2500)
  assert.equal(end.progress.lastRound,first.round)
  await resumed.read('team',r=>!r.active)
  await stop()

  const disk=new DatabaseSync(database,{readOnly:true})
  try{
    assert.equal(disk.prepare('SELECT COUNT(*) AS n FROM players').get().n,2)
    assert.equal(disk.prepare('SELECT COUNT(*) AS n FROM results').get().n,2)
  }finally{disk.close()}
  const restored=await launch(t,{database})
  const stale=await restored.connect(a)
  const saved=await stale.read('joined')
  assert.deepEqual(saved.progress,report.progress)
  assert.equal(saved.revision,report.revision)
  const closed=once(stale.ws,'close')
  stale.send('leave',{})
  await closed
  const latest=await restored.connect({...a,revision:saved.revision,progress:{...saved.progress,money:3200}})
  assert.equal((await latest.read('joined')).progress.money,3200)
})
