import { randomInt } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { WebSocketServer } from 'ws'
import { TeamHost } from '../src/team-host.js'
import { pipe } from '../src/team-wire.js'
import { loadout, protocol, roomSize, tickDuration } from '../src/protocol.js'
import { playerId, playerStore } from './store.js'
import { connectionMetrics, monitorLog } from './monitor.js'

export function gameServer({database=':memory:',maxRooms=32,logDir}={}){
  if(!Number.isInteger(maxRooms)||maxRooms<1||maxRooms>1000)throw new Error('MAX_ROOMS 应在 1 至 1000 之间')
  const rooms=new Map(),players=new Map()
  const index=readFileSync(new URL('../index.html',import.meta.url),'utf8')
    .replace('</head>','<meta name="voxel-server" content="self"></head>')
  const http=createServer((req,res)=>{
    res.setHeader('Cache-Control','no-cache')
    res.setHeader('X-Content-Type-Options','nosniff')
    const path=req.url.split('?')[0]
    if(!['GET','HEAD'].includes(req.method))return res.writeHead(405).end()
    if(path==='/health')return res.writeHead(200,{'Content-Type':'application/json'}).end(JSON.stringify({ok:true,protocol}))
    if(path==='/'||path==='/index.html')return res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'}).end(index)
    res.writeHead(404).end()
  })
  const store=playerStore(database)
  function newRoom(map,code){
    const room=new TeamHost(null,null,map,code)
    room.onJoin=(m,data)=>{
      const id=playerId(data.secret)
      m.account=store.open(id,data.progress,data.revision)
      players.set(id,m)
    }
    room.personal=m=>({progress:m.account.profile,revision:m.account.revision,...m.settlement})
    room.onFinish=(seat,round)=>{
      const m=seat.member
      m.settlement={round,report:store.finish(seat,round)}
      if(m.online)m.link.send('saved',room.personal(m))
    }
    room.onRemove=m=>players.delete(m.account.id)
    return room
  }
  const sockets=new WebSocketServer({server:http,path:'/ws',maxPayload:65536,perMessageDeflate:false})
  const metrics=connectionMetrics()
  const log=logDir?monitorLog(logDir):null
  sockets.on('connection',socket=>{
    if(sockets.clients.size>roomSize*maxRooms+8)return socket.close(1013)
    let room,member
    metrics.track(socket)
    const timer=setTimeout(()=>socket.close(1008),8000)
    const reject=message=>{
      link.send('reject',message)
      socket.close(1008)
    }
    function receive(type,data){
      if(member){
        if(type==='progress'){
          if(room.active||member.ready||!member.online||member.link!==link||!Array.isArray(data?.pockets))return
          store.update(member.account,data)
          return link.send('saved',{revision:member.account.revision})
        }
        if(type==='team'&&data?.type==='ready'&&data.ready)data={...data,equipment:loadout(member.account.profile)}
        room.receive(member,link,type,data)
        if(type==='leave')socket.close()
        return
      }
      if(type!=='hello'||data?.protocol!==protocol)return reject('游戏和服务器版本不同，请更新后重试')
      clearTimeout(timer)
      const id=playerId(data.secret)
      if(!id||!Array.isArray(data.progress?.pockets))return reject('存档信息不完整，请刷新页面')
      if(data.create===true){
        if(rooms.size>=maxRooms)return reject('服务器房间已满')
        let code
        do{code=String(randomInt(100000,1000000))}while(rooms.has(code))
        room=newRoom(data.map,code)
      }else{
        room=rooms.get(data.code)
        if(!room)return reject('找不到房间，请检查服务器地址和房间号')
      }
      const previous=[...room.members.values()].find(m=>m.token===data.token)
      if(previous&&previous.account.id!==id)return reject('无法恢复其他玩家的席位')
      if(players.has(id)&&players.get(id)!==previous)return reject('此存档已在队伍中，请先退出原队伍')
      member=room.join(link,data)
      if(!member)return socket.close(1008)
      rooms.set(room.code,room)
    }
    const link=pipe(socket,()=>socket.close(),receive,()=>{
      clearTimeout(timer)
      if(member)room.leave(member,link)
      if(room&&!room.members.size)rooms.delete(room.code)
    },true,65536)
  })
  const check=setInterval(()=>{
    const record=metrics.collect()
    log?.write(record)
  },1000)
  let previous=performance.now()
  const clock=setInterval(()=>{
    const now=performance.now()
    const dt=(now-previous)/1000
    previous=now
    for(const [code,room] of rooms){
      room.update(dt)
      if(!room.members.size)rooms.delete(code)
    }
  },tickDuration*1000)
  return {
    async listen(port,host='0.0.0.0'){
      await new Promise((resolve,reject)=>{
        http.once('error',reject)
        http.listen(port,host,resolve)
      })
      return http.address().port
    },
    async close(){
      clearInterval(check)
      clearInterval(clock)
      for(const room of rooms.values())room.close()
      for(const socket of sockets.clients)socket.close(1001)
      sockets.close()
      const terminate=setTimeout(()=>{for(const socket of sockets.clients)socket.terminate()},1200)
      await new Promise(resolve=>http.close(resolve))
      clearTimeout(terminate)
      store.close()
      await log?.flush()
    }
  }
}
