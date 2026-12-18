import test from 'node:test'
import assert from 'node:assert/strict'
import { kits, newProfile, pistol, settle } from '../src/progress.js'
import { cameraMotion } from '../src/camera.js'
import { inventoryPanel } from '../src/panels.js'
import { Raid } from '../src/raid.js'
import { floorHeight } from '../src/station.js'
import { TeamHost } from '../src/team-host.js'
import { TeamRaid } from '../src/team-raid.js'
import { Battle, acceptInput, battleAction, snapshot } from '../src/team-battle.js'
import { callSign, canStart, frameTicks, loadout, protocol, tickDuration, ticket } from '../src/protocol.js'
import { decodeInvite, encodeInvite } from '../src/team-rtc.js'
import { cargoGrid } from '../src/cargo.js'

const copy=data=>JSON.parse(JSON.stringify(data))
function channel(){
  const messages=new Map()
  return {send:(type,data)=>messages.set(type,copy(data)),get:k=>messages.get(k)}
}
function join(host,name='同行者',token=ticket()){
  const link=channel()
  const member=host.join(link,{name,token,protocol})
  return {member,token,link}
}
function command(host,m,data,type='team'){host.receive(m,m.link,type,data)}
function launch(n=2){
  const host=new TeamHost(channel(),'领队',0)
  for(let i=1;i<n;i++)join(host,'队员'+i)
  for(const m of host.members.values())command(host,m,{type:'ready',ready:true,equipment:loadout(newProfile())})
  command(host,host.members.get(0),{type:'start'})
  return host
}
function squadBattle(map,n,seed){
  const members=Array.from({length:n},(_,id)=>({id,name:'队员'+id,online:true,profile:newProfile()}))
  return new Battle(members,map,seed)
}
function battle(map=0,n=2){
  const b=squadBattle(map,n,158)
  for(const e of b.lead.enemies)e.hp=0
  return b
}
const run=(b,n)=>{for(let i=0;i<n;i++)b.step()}
const move=(s,data)=>acceptInput(s,{seq:s.seq+1,yaw:0,pitch:0,...data})

function connectRaid(b,s){
  const link={id:s.member.id,send(type,data){
    if(type==='input')acceptInput(s,data)
    if(type==='action')battleAction(s,data,b.seats)
  }}
  const frame=copy(snapshot(b.world(),s,true))
  const raid=new TeamRaid(s.member.profile,{map:b.map,seed:b.seed,primary:s.raid.primary?.id??-1,frame},link)
  return {raid,sync(){
    const next=copy(snapshot(b.world(),s))
    raid.receive(next)
    return next
  }}
}

test('只发送哨兵的变化，跳过拥堵帧后坐标、预警、击毁和重连都与战局一致',()=>{
  const b=squadBattle(1,2,0),[a,c]=b.seats
  const active=connectRaid(b,a),slow=connectRaid(b,c)
  const elite=b.lead.enemies.find(e=>e.elite&&!e.boss)
  assert.deepEqual(active.sync().changes,[])
  let total=0,full=0
  for(let step=1;step<=80;step++){
    run(b,frameTicks)
    if(step===12)elite.target={x:1,y:2,z:3}
    if(step===22){elite.hp=0;elite.target=null}
    const next=active.sync()
    const rows=copy(b.world().enemies)
    total+=JSON.stringify(next.changes).length
    full+=JSON.stringify(rows).length
    assert.equal(next.enemies,undefined)
    assert.deepEqual(active.raid.enemyRows,rows)
    if(step%9===0){
      slow.sync()
      assert.deepEqual(slow.raid.enemyRows,rows)
    }
    if(step===12)assert.deepEqual(active.raid.enemies[elite.id].target,elite.target)
  }
  assert.ok(total<full*.75)
  const again=connectRaid(b,c)
  assert.deepEqual(again.raid.enemyRows,active.raid.enemyRows)
  assert.equal(again.raid.enemies[elite.id].hp,0)
  assert.equal(again.raid.enemies[elite.id].target,null)
})

test('连续输入按实际模拟的次数确认，移动、开镜、转向及短按开火及时响应，首发只播放一次',()=>{
  const b=battle(),[a]=b.seats
  const {raid,sync}=connectRaid(b,a)
  raid.advance(tickDuration,()=>({forward:1}))
  raid.advance(tickDuration,()=>({forward:1}))
  assert.equal(a.seq,1)
  run(b,1)
  assert.equal(sync().held,1)
  assert.equal(raid.inputs.length,1)
  assert.ok(Math.abs(raid.correction.z)<1e-8)
  run(b,1)
  sync()
  assert.equal(raid.inputs.length,0)
  raid.advance(tickDuration,()=>({aim:true}))
  assert.ok(raid.player.aim>0&&a.input.aim)
  raid.look(.14,.02)
  raid.advance(tickDuration,()=>({aim:true}))
  assert.ok(Math.abs(a.input.yaw-raid.player.yaw)<1e-8)
  assert.deepEqual(raid.advance(tickDuration,()=>({fire:true,aim:true})),{type:'trigger',kit:0})
  assert.equal(raid.player.ammo,24)
  raid.advance(tickDuration,()=>({aim:true}))
  run(b,frameTicks)
  const next=sync()
  assert.equal(next.events.filter(e=>e.type==='fire'&&e.previewed).length,1)
  assert.equal(raid.player.ammo,23)
  assert.equal(raid.advance(tickDuration,()=>({fire:true})),undefined)
  assert.equal(raid.trigger,null)
})

test('队友开镜、探头和跨过正南的转头按时间平滑补画，停包时停在最后位置',()=>{
  const b=battle(),[a,c]=b.seats
  Object.assign(c.raid.player,{yaw:Math.PI-.09,pitch:0})
  const {raid,sync}=connectRaid(b,a)
  const ally=raid.teammates[0],x=ally.x
  b.tick+=frameTicks
  Object.assign(c.raid.player,{aim:1,lean:-.9,pitch:.36,yaw:-Math.PI+.09,x:x+.3})
  sync()
  for(let n=1;n<=6;n++){
    raid.interpolate(tickDuration/2)
    assert.ok(Math.abs(ally.yaw-(Math.PI-.09+.03*n))<1e-8)
    assert.ok(Math.abs(ally.aim-n/6)<1e-8)
    assert.ok(Math.abs(ally.lean+.15*n)<1e-8)
    assert.ok(Math.abs(ally.pitch-.06*n)<1e-8)
    assert.ok(Math.abs(ally.x-x-.05*n)<1e-8)
  }
  raid.interpolate(.8)
  assert.ok(Math.abs(ally.x-x-.3)<1e-8)
})

test('离场后才能观战，镜头与队友同步，狙击镜变倍、拉栓、换手枪、挥刀均走第一人称',()=>{
  const b=battle(0,3),[a,c,d]=b.seats,r=c.raid
  r.primary=kits[2]
  r.player.ammo=10
  const {raid,sync}=connectRaid(b,a)
  battleAction(a,{type:'watch',id:1},b.seats)
  assert.equal(sync().watch,undefined)
  a.raid.finish('down')
  run(b,3)
  sync()
  a.reported=true
  for(const id of [0,'1',4,null]){
    battleAction(a,{type:'watch',id},b.seats)
    assert.equal(sync().watch,undefined)
  }
  raid.watchNext()
  Object.assign(r.player,{yaw:.42,pitch:-.22,aim:1,aiming:true,lean:-.81,zoom:2})
  const first=sync()
  assert.equal(first.self,undefined)
  const view=raid.watching
  assert.equal(view.kit,kits[2])
  assert.equal(view.magnification,8)
  assert.deepEqual(cameraMotion(view).sample(1,.016,true,72),cameraMotion(r).sample(1,.016,true,72))
  r.fire()
  b.collect()
  const shot=sync()
  assert.equal(shot.events.filter(e=>e.type==='fire'&&e.watchId===1).length,1)
  assert.ok(!shot.events.some(e=>e.type==='allyFire'))
  assert.ok(d.events.some(e=>e.type==='allyFire'&&e.by===1))
  assert.equal(view.action.type,'bolt')
  assert.equal(view.player.ammo,9)
  r.switchWeapon(2)
  sync()
  assert.equal(view.switching.prev,kits[2])
  assert.equal(view.kit,pistol)
  assert.equal(view.grade,null)
  r.updateWeapon(.4,{})
  r.switchWeapon(3)
  r.updateWeapon(.4,{})
  r.fire()
  sync()
  assert.equal(view.slot,3)
  assert.deepEqual(view.swing,r.swing)
  assert.equal(raid.result,'down')
  assert.equal(raid.slot,1)
  raid.stopWatching()
  assert.equal(raid.watching,null)
  assert.equal(sync().watch,undefined)
})

test('观战时背包、逐格探索和物品移动只读同步，切换队友不会串包或泄露未搜索物资',()=>{
  const b=battle(0,3),[a,c,d]=b.seats
  a.raid.secure=[1]
  a.raid.finish('win')
  run(b,3)
  const {raid,sync}=connectRaid(b,a)
  c.raid.bag=[2]
  d.raid.bag=[4]
  move(c,{browsing:true,bag:true})
  raid.watchNext()
  const start=sync()
  assert.deepEqual(start.watch.cargo.bag.list,[2])
  const view=raid.watching
  assert.equal(view.panel,'bag')
  assert.doesNotMatch(inventoryPanel(view,false),/data-(action|cargo|zone|equip|from)|<button/)
  assert.equal(sync().watch.cargo,undefined)
  move(c,{browsing:true})
  sync()
  assert.equal(view.panel,null)
  const cache=c.raid.caches[0]
  Object.assign(cache,{opened:true,items:[3],pending:[10],scan:0})
  c.raid.reveal(cache)
  b.collect()
  const next=sync()
  assert.equal(view.panel,'loot')
  assert.deepEqual(next.watch.cargo.loot.list,[3])
  assert.equal(next.watch.cargo.loot.layout.length,2)
  assert.ok(next.events.every(e=>!e.cache))
  assert.deepEqual(view.opened.pending,[null])
  const panel=inventoryPanel(view,true)
  assert.match(panel,/搜索中/)
  assert.doesNotMatch(panel,/data-(action|cargo|zone|equip|from)|<button/)
  assert.deepEqual(cargoGrid(view,'loot').layout,cargoGrid(c.raid,'loot').layout)
  const take={type:'move',from:'loot',to:'secure',index:0,id:3,version:0}
  battleAction(a,take,b.seats)
  battleAction(a,{type:'all',version:0},b.seats)
  assert.deepEqual(cache.items,[3])
  assert.deepEqual(a.raid.secure,[1])
  battleAction(c,take,b.seats)
  sync()
  assert.deepEqual(view.secure,[3])
  assert.deepEqual(view.opened.items,[])
  c.raid.advanceSearch(6)
  sync()
  assert.deepEqual(view.opened.items,[10])
  assert.equal(view.searchDuration,0)
  const late=copy(snapshot(b.world(),a))
  raid.watchNext()
  raid.receive(late)
  assert.equal(raid.watching,null)
  sync()
  assert.deepEqual(raid.watching.bag,[4])
  assert.equal(raid.watching.panel,null)
  assert.deepEqual(raid.secure,[1])
  assert.equal(raid.result,'win')
  d.raid.finish('down')
  run(b,3)
  assert.equal(sync().watch,undefined)
  raid.watchNext()
  sync()
  assert.equal(raid.watching.panel,'loot')
  assert.deepEqual(raid.watching.secure,[3])
})

test('两张地图的普通、重装哨兵和督军按出发人数增加血量，整队只计算一次',()=>{
  for(const map of [0,1]){
    const solo=new Raid({...newProfile(),map},0)
    if(map)assert.ok(solo.boss)
    assert.ok(solo.enemies.some(e=>e.elite&&!e.boss))
    for(const [n,scale] of [[2,2],[3,2.5],[4,3]]){
      const b=squadBattle(map,n,0)
      const frame=snapshot(b.world(),b.seats[0],true)
      const client=new TeamRaid(newProfile(),{map,seed:0,primary:0,frame},{id:0})
      for(const {raid} of b.seats)assert.equal(raid.enemies,b.lead.enemies)
      for(const {id,hp} of solo.enemies){
        const e=b.lead.enemies[id]
        assert.equal(e.max,hp*scale)
        assert.equal(e.hp,e.max)
        assert.equal(client.enemies[id].max,e.max)
      }
      assert.equal(b.lead.damage,solo.damage)
    }
  }
})

test('各人数下哨兵子弹和重装炮弹均为单人的 1.5 倍，护甲在倍率之后抵消伤害',()=>{
  for(const n of [2,3,4]){
    const b=squadBattle(0,n,0)
    const r=b.seats.at(-1).raid
    for(const s of b.seats.slice(0,-1))s.raid.finish('win')
    for(const [elite,damage] of [[false,13],[true,38]]){
      const e=r.enemies.find(a=>!!a.elite===elite)
      Object.assign(e,{x:r.player.x,y:1.2,z:r.player.z-4,cycle:1,cooldown:0})
      r.player.health=100
      r.enemyAttack(e,tickDuration,r.eye)
      for(let i=0;i<10&&r.shots.length;i++)r.shotsTick(tickDuration)
      assert.equal(r.player.health,100-damage*1.5)
    }
    r.player.health=100
    r.player.gear.vest={level:3,hp:40}
    r.hit(20,{x:1,z:0})
    assert.equal(r.player.gear.vest.hp,30)
    assert.equal(r.player.health,80)
  }
})

test('联机督军追击楼上队员，队友收到同一套机柜位置、侧移坐标和锁定预警',()=>{
  const b=squadBattle(1,2,0),r=b.lead,e=r.boss
  for(const a of r.enemies)if(!a.boss)a.hp=0
  Object.assign(b.seats[1].raid.player,{x:-5.1,y:floorHeight,z:-59.7})
  run(b,42)
  assert.ok(Math.abs(e.x-e.home.x)>1)
  assert.equal(e.cast.id,'salvo')
  for(const seat of b.seats){
    const frame=copy(snapshot(b.world(),seat,true))
    const client=new TeamRaid(newProfile(),{map:1,seed:0,primary:0,frame},{id:seat.member.id})
    assert.ok(Math.hypot(e.x-client.boss.x,e.z-client.boss.z)<.001)
    assert.deepEqual(client.boss.cast,e.cast)
    assert.deepEqual(client.world.walls.filter(w=>w.type==='cabinet'),r.world.walls.filter(w=>w.type==='cabinet'))
  }
})

test('联机督军的连射、轰炸、冲锋震地各按 1.5 倍结算',()=>{
  for(const [turn,damage] of [15,48,64].entries()){
    const b=squadBattle(1,3,0),r=b.lead
    for(const e of r.enemies)if(!e.boss)e.hp=0
    r.boss.turn=turn
    Object.assign(r.player,{x:-5.1,y:floorHeight,z:-57})
    for(let i=0;i<180&&r.player.health===100;i++)b.step()
    assert.equal(r.player.health,100-damage*1.5)
  }
})

test('房主控制地图和出发，最多四人，换图重新准备，不传个人仓库',()=>{
  const host=new TeamHost(channel(),'队长',0)
  const a=host.members.get(0),b=join(host).member
  command(host,b,{type:'map',map:1})
  assert.equal(host.map,0)
  const profile=newProfile()
  profile.stash[10]=2
  const equipment=loadout(profile)
  assert.ok(!('money' in equipment)&&!('stash' in equipment)&&!('reserve' in equipment))
  command(host,a,{type:'ready',ready:true,equipment})
  command(host,a,{type:'start'})
  assert.equal(host.active,false)
  command(host,b,{type:'ready',ready:true,equipment})
  assert.equal(canStart(host.team()),true)
  command(host,b,{type:'start'})
  assert.equal(host.active,false)
  command(host,a,{type:'map',map:1})
  assert.equal(host.map,1)
  assert.ok(host.team().players.every(p=>!p.ready))
  join(host); join(host)
  assert.match(join(host).link.get('reject'),/已满/)
  assert.ok(!JSON.stringify(a.link.get('team')).includes('token'))
  assert.equal(callSign('<img onerror=1>'),'img onerror1')
  host.close()
  assert.match(b.link.get('closed'),/房主/)
})

test('四人共享地图和怪物，位置、弹匣、战利品各自独立，开局后锁房',()=>{
  const host=launch(4)
  assert.ok(host.active)
  const {seats,lead,seed}=host.battle
  const origins=new Set()
  for(const s of seats){
    const data=s.member.link.get('begin')
    assert.equal(data.seed,seed)
    assert.equal(data.frame.players.length,4)
    assert.equal(s.raid.world,lead.world)
    assert.equal(s.raid.enemies,lead.enemies)
    origins.add(s.raid.player.x)
  }
  assert.equal(origins.size,4)
  assert.match(join(host).link.get('reject'),/出发/)
  const p=seats[1]
  move(p,{forward:800,x:1000,health:10000,fire:true})
  acceptInput(p,{seq:p.seq,forward:-1,yaw:0,pitch:0})
  acceptInput(p,{seq:p.seq+1,yaw:Infinity,pitch:0})
  host.update(.2)
  const z=p.raid.player.z
  assert.ok(z<77&&z>76&&p.raid.player.health===100)
  assert.ok(p.raid.player.ammo<24)
  assert.equal(lead.player.ammo,24)
  assert.equal(lead.player.z,77)
  assert.equal(seats[2].member.link.get('frame').players[1].z,z)
  host.update(.2)
  const stopped=p.raid.player.z
  host.update(.2)
  assert.equal(p.raid.player.z,stopped)
  const client=new TeamRaid(newProfile(),seats[2].member.link.get('begin'),{id:2,...channel()})
  client.receive(seats[2].member.link.get('frame'))
  client.advance(tickDuration,()=>({}))
  client.interpolate(tickDuration)
  assert.equal(client.teammates.length,3)
  assert.ok(client.teammates[1].z<77)
})

test('队友不挡枪，最近的可见队员吸引哨兵，弹道只击中沿途第一人',()=>{
  const b=battle()
  const [a,c]=b.seats.map(s=>s.raid)
  Object.assign(a.player,{x:0,z:77})
  Object.assign(c.player,{x:0,z:73})
  const e=a.enemies[0]
  Object.assign(e,{hp:100,x:0,y:1.5,z:69,base:0,elite:false,ground:false,alert:0})
  assert.equal(a.target({x:0,y:0,z:-1}).hit,e)
  a.enemiesTick(tickDuration)
  assert.equal(e.last.z,c.player.z)
  a.shots.push({x:0,y:1,z:69,v:{x:0,y:0,z:1},speed:600,damage:20,life:.1})
  a.shotsTick(tickDuration)
  assert.equal(c.player.health,70)
  assert.equal(a.player.health,100)
  assert.equal(a.shots.length,0)
  c.damageEnemy({hit:e,point:{x:0,y:1,z:69},headshot:true},'fire')
  assert.ok(a.enemies[0].hp<100)
})

test('炮击范围同时判定队员，先撤离的人不受后续打击',()=>{
  const b=battle(0,3),[a,c,d]=b.seats.map(s=>s.raid)
  d.finish('win')
  a.player.x=-3
  a.explode({damage:50,v:{x:0,z:1}},{x:0,y:.9,z:77},'vest',c)
  assert.equal(c.player.health,25)
  assert.equal(a.player.health,62.5)
  assert.equal(d.player.health,100)
  b.collect()
  assert.equal(b.seats[1].events.filter(e=>e.type==='explosion').length,1)
})

test('同一宝箱只有一人能搜，待搜格不泄露内容，关箱后进度保留，过期拖动不重复发物资',()=>{
  const b=battle(),[a,c]=b.seats
  const crate=a.raid.caches[0]
  Object.assign(crate,{opened:true,items:[3],pending:[10],scan:1.25})
  a.raid.reveal(crate)
  c.raid.reveal(crate)
  assert.equal(c.raid.opened,null)
  const frame=copy(snapshot(b.world(),a,true))
  assert.deepEqual(frame.cargo.loot.list,[3])
  assert.equal(frame.cargo.loot.layout.length,2)
  assert.ok(frame.caches.every(box=>!('items' in box)&&!('pending' in box)))
  assert.equal(snapshot(b.world(),c,true).cargo.loot,undefined)
  const remote=new TeamRaid(newProfile(),{map:0,primary:0,seed:b.seed,frame},{id:0})
  assert.ok(remote.searchDuration)
  assert.deepEqual(cargoGrid(remote,'loot').layout,frame.cargo.loot.layout)
  const take={type:'move',id:3,index:0,version:0,from:'loot',to:'secure'}
  battleAction(a,{...take,target:{row:NaN,col:0}})
  assert.deepEqual(a.raid.secure,[])
  battleAction(a,take)
  battleAction(a,take)
  assert.deepEqual(a.raid.secure,[3])
  battleAction(a,{type:'close'})
  c.raid.reveal(crate)
  assert.equal(crate.scan,1.25)
  run(b,190)
  assert.deepEqual(crate.items,[10])
  battleAction(c,{type:'all',version:0})
  assert.deepEqual(c.raid.bag,[10])
  assert.equal(c.raid.opened,null)
  assert.equal(a.raid.bag.length,0)
})

test('队友拉闸全队生效，分别撤离或死亡并结算一次，安全箱保留',()=>{
  const b=battle(1),[a,c]=b.seats.map(s=>s.raid)
  Object.assign(c.player,{x:1.55,y:floorHeight,z:-53})
  assert.ok(c.canPull())
  move(b.seats[1],{action:'interact'})
  run(b,80)
  assert.ok(a.powered&&c.powered)
  a.bag.push(3)
  const exit=a.world.exits[0]
  Object.assign(a.player,{x:exit.x,z:exit.z})
  run(b,303)
  assert.equal(a.result,'win')
  assert.equal(c.result,null)
  assert.equal(b.done,false)
  const win=newProfile(),loss=newProfile()
  assert.ok(settle(win,a).win)
  assert.equal(win.stash[3],1)
  assert.equal(settle(win,a),undefined)
  c.bag.push(5)
  c.secure.push(6)
  c.hit(200,{x:1,z:0})
  b.step()
  assert.ok(b.done)
  assert.deepEqual(a.caches.at(-1).items,[5])
  assert.equal(settle(loss,c).win,false)
  assert.equal(loss.stash[6],1)
  assert.equal(loss.stash[5],0)
})

test('掉线停止开火、释放宝箱，重连恢复原席位、装备及背包，旧通道无法再操作',()=>{
  const host=launch(),m=host.members.get(1),s=m.seat,old=m.link
  s.raid.bag.push(3)
  move(s,{forward:1,fire:true})
  s.raid.reveal(s.raid.caches[0])
  host.leave(m,old,false,1000)
  assert.equal(s.raid.opened,null)
  host.update(.1,1200)
  assert.equal(s.raid.player.ammo,24)
  assert.match(join(host).link.get('reject'),/出发/)
  const back=join(host,'新名字',m.token)
  assert.equal(back.member,m)
  assert.deepEqual(back.link.get('begin').frame.cargo.bag.list,[3])
  host.receive(m,old,'action',{type:'abandon'})
  assert.equal(s.raid.result,null)
  host.leave(m,back.link,false,2000)
  host.update(.1,62001)
  assert.equal(s.raid.result,'abandon')
  assert.equal(host.members.size,1)
  assert.ok(host.active)
})

test('结算返回队伍能再开下一局，断线队员在保留期内能取回结算',()=>{
  const host=launch(),a=host.members.get(0),c=host.members.get(1),round=host.round
  host.leave(c,c.link,false,1500)
  a.seat.raid.finish('win')
  c.seat.raid.finish('down')
  host.update(.1,1600)
  assert.equal(host.active,false)
  const back=join(host,'原队员',c.token)
  assert.equal(back.link.get('begin').frame.self.result,'down')
  for(const m of [a,c])command(host,m,{type:'ready',ready:true,equipment:loadout(newProfile())})
  command(host,a,{type:'start'})
  assert.notEqual(host.round,round)
  assert.equal(c.seat.raid.result,null)
})

test('邀请串、回执区分方向，拒绝错版、无效、多媒体和过长描述',()=>{
  const id=ticket(),sdp='v=0\r\nm=application 9 UDP/DTLS/SCTP webrtc-datachannel\r\n'
  const invite=encodeInvite(id,{type:'offer',sdp})
  assert.deepEqual(decodeInvite(' '+invite+'\n','offer'),{id,description:{type:'offer',sdp}})
  assert.throws(()=>decodeInvite(invite,'answer'))
  assert.throws(()=>decodeInvite('VR1-I-'+id+'-Garbage','offer'))
  assert.throws(()=>decodeInvite(invite+'A'.repeat(24000),'offer'))
  assert.throws(()=>decodeInvite(encodeInvite(id,{type:'offer',sdp:sdp+'m=audio 9 RTP/AVP 0\r\n'}),'offer'))
})
