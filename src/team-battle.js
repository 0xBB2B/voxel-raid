import { Raid, emptyCache } from './raid.js'
import { cargoGrid } from './cargo.js'
import { clamp, random, wrapAngle } from './util.js'
import { ammoCount, carriedAmmo } from './ammo.js'
import { items, pistol } from './progress.js'
import { claim } from './warehouse.js'
import { enemyChanges, enemyFields, tickDuration, nonce } from './protocol.js'

const axis=n=>Number.isFinite(n)?clamp(n,-1,1):0
const actions=['interact','heal','reload']
const publicEffects=new Set(['bossCast','explosion','impact','hostile','cannon','warning'])
const zones=['loot','bag','secure']
const fixed=n=>Math.round(n*1000)
function validTarget(t){
  if(!t)return true
  if(!Number.isFinite(t.col)||!Number.isFinite(t.row)||t.col<0||t.row<0||t.col>=4||t.row>512)return false
  return !t.grip||[t.grip.x,t.grip.y].every(n=>Number.isFinite(n)&&n>=0&&n<=1)
}

// 合并两次模拟之间到达的输入，保留短按。位置、伤害、背包内容均由战局统一计算。
export function acceptInput(s,data){
  if(s.raid.result||!data||!Number.isSafeInteger(data.seq)||data.seq<=s.seq||
    !Number.isFinite(data.yaw)||!Number.isFinite(data.pitch))return
  const old=s.input
  s.seq=data.seq
  s.idle=0
  s.input={
    yaw:wrapAngle(data.yaw),pitch:clamp(data.pitch,-1.42,1.42),
    forward:axis(data.forward),right:axis(data.right),lean:axis(data.lean),
    sprint:data.sprint===true,crouch:data.crouch===true,aim:data.aim===true,
    browsing:data.browsing===true,bag:data.browsing===true&&data.bag===true,
    fire:data.fire===true,jump:old.jump||data.jump===true,
    action:actions.includes(data.action)?data.action:old.action,
    slot:[1,2,3].includes(data.slot)?data.slot:old.slot
  }
  s.tap||=s.input.fire
}

export function stopInput(s){
  s.input={}
  s.tap=false
  s.watch=null
  s.raid.closeLoot()
}
function updatePlayer(s){
  const r=s.raid
  if(r.result)return
  const move=s.input
  if((s.idle+=tickDuration)>.25)s.input={}
  if(move.yaw!==undefined){
    r.player.yaw=move.yaw
    r.player.pitch=move.pitch
  }
  r.stepPlayer(tickDuration,{...move,fire:s.tap||move.fire})
  s.held=s.ack===s.seq?s.held+1:1
  s.ack=s.seq
  s.tap=false
  move.jump=false
  move.action=null
  move.slot=0
}
export function battleAction(s,d,seats=[]){
  const r=s.raid
  if(!d)return
  if(r.result){
    if(d.type==='watch'&&s.finished){
      s.watch=seats.find(t=>t.member.id===d.id&&!t.raid.result)??null
      s.watchCargo=null
    }
    return
  }
  if(d.type==='abandon')return r.finish('abandon')
  if(d.type==='close')return r.closeLoot()
  if(d.type==='zoom'&&[-1,0,1].includes(d.step))return r.changeZoom(d.step)
  if(d.version!==s.version)return r.say('物资已变化，请重新操作')
  if(d.type==='all'&&r.opened){
    const before=r.bag.length
    const done=r.takeAll()
    if(r.bag.length>before)r.events.push({type:'pickup'})
    if(done)r.closeLoot()
    else if(r.opened.items.length)r.say('背包空间不足')
  }else if(d.type==='pack'){
    if(!r.packGoldRounds())return r.say('请检查口袋空间或等待当前动作完成')
    r.say('120 发金弹已放入口袋')
    r.events.push({type:'pickup'})
  }else if(d.type==='move'){
    const {from,to,index,target}=d
    if(!zones.includes(from)||(!zones.includes(to)&&to!=='ground')||!validTarget(target))return
    const list=from==='loot'?r.opened?.items:r[from]
    if(!Number.isInteger(index)||list?.[index]!==d.id||!r.moveItem(from,index,to,target))return r.say('这个位置放不下或物资已变化')
    if(to==='ground')r.say(items[d.id].name+'已放到脚下')
    else if(to==='secure'&&from!==to)r.say(items[d.id].name+'已存入安全箱')
    r.events.push({type:'pickup'})
  }else return
  s.version++
}
function seat(member,seed,shared,teamSize){
  const profile=member.profile
  if(profile.equipped<0||!ammoCount(carriedAmmo(profile)))claim(profile,pistol.id)
  const raid=new Raid(profile,seed,shared,teamSize)
  raid.player.x+=[-.85,.85,-2.55,2.55][member.id]
  // 地图种子公开给客户端。掉落与散布使用独立随机源。
  raid.rand=random(nonce())
  raid.spreadRand=random(nonce())
  return {member,raid,seq:0,ack:0,held:0,idle:0,input:{},tap:false,events:[],version:0,finished:false,watch:null}
}

export class Battle {
  constructor(members,map,seed=nonce()){
    this.seed=seed
    this.map=map
    this.seats=[]
    this.tick=0
    // 按出发人数固定本局强度，断线、撤离和阵亡都不会改变倍率。
    const roster=[...members]
    for(const member of roster){
      member.profile.map=map
      this.seats.push(seat(member,seed,this.lead,roster.length))
      this.lead??=this.seats[0].raid
    }
    const squad=this.seats.map(s=>s.raid)
    for(const r of squad)r.squad=squad
  }
  get done(){return this.seats.every(s=>s.finished)}
  step(){
    this.tick++
    for(const s of this.seats){
      updatePlayer(s)
      if(s.raid.powered&&this.seats.some(a=>!a.raid.powered)){
        for(const {raid} of this.seats){
          if(raid.powered)continue
          raid.powered=true
          raid.events.push({type:'powered'})
          raid.say(s.member.name+' 已接通撤离电源')
        }
      }
    }
    const active=this.seats.find(s=>!s.raid.result)?.raid
    if(active){
      active.enemiesTick(tickDuration)
      active.shotsTick(tickDuration)
    }
    for(const {raid} of this.seats)if(!raid.result)raid.stepEnd(tickDuration)
    this.collect()
  }
  collect(){
    for(const s of this.seats){
      const r=s.raid
      for(const e of r.events){
        // 只发特效所需字段，避免命中对象、未搜索物资和寻路信息泄露。
        if(publicEffects.has(e.type)){
          for(const other of this.seats)other.events.push(e)
          continue
        }
        if(e.type==='result')continue
        let event=e
        if(e.type==='fire'||e.type==='slash'){
          event={...e,hit:e.hit?{boss:!!e.hit.boss,elite:!!e.hit.elite}:null}
        }else if(e.type==='alert'||e.type==='loot')event={type:e.type}
        s.events.push(event)
        for(const other of this.seats){
          if(other===s)continue
          if(other.watch===s)other.events.push({...event,watchId:s.member.id})
          else if(e.type==='fire')other.events.push({type:'allyFire',by:s.member.id,origin:r.eye,point:e.point,kit:e.kit})
        }
      }
      r.events.length=0
      if(!r.result||s.finished)continue
      s.finished=true
      if(r.result!=='win'&&r.bag.length)r.groundPile().items.push(...r.bag)
    }
  }
  world(){
    const r=this.lead
    return {
      time:this.tick*tickDuration,powered:r.powered,
      enemies:r.enemies.map(e=>e.hp?[...enemyFields.map(k=>fixed(e[k])),e.target]:null),
      cast:r.boss?.cast||null,shots:r.shots.filter(b=>b.target),
      players:this.seats.map(({member,raid})=>{
        const p=raid.player
        const change=raid.switching
        const kit=change&&change.t<change.duration*.5?change.prev:raid.kit
        return {id:member.id,name:member.name,online:member.online,result:raid.result,
          kit:kit.id,x:p.x,y:p.y,z:p.z,yaw:p.yaw,pitch:p.pitch,lean:p.lean,eye:p.eye,
          walk:p.walk,crouch:p.crouch,health:p.health,aim:p.aim,helmet:p.gear.helmet.level,vest:p.gear.vest.level,
          motion:raid.switching?'switch':raid.swing?'swing':raid.action?.type,
          phase:phaseOf(raid.switching||raid.swing||raid.action)}
      })
    }
  }
}

function phaseOf(action){return action?Math.round(action.t/action.duration*1000)/1000:undefined}

// 开箱者和他的观战者只能看到已搜索的物品和未知格的形状。
function cargo(r){
  const data={}
  for(const zone of zones){
    const g=cargoGrid(r,zone)
    if(g)data[zone]={list:[...g.list],layout:g.layout}
  }
  return data
}

function firstPerson(r){
  return {
    player:r.player,sidearm:r.sidearm,slot:r.slot,swing:r.swing,action:r.action,
    inspection:r.inspection,ammunition:r.ammunition,pistolRounds:r.pistolRounds,pockets:r.pockets,
    switching:r.switching?{...r.switching,prev:r.switching.prev.id}:null,
    underFire:r.underFire,pulse:r.pulse,extract:r.extract,kills:r.kills,searched:r.searched,result:r.result
  }
}
function contentsKey(s,open){
  const c=s.raid.opened
  return [open,c?.items.length,c?.pending?.length,s.version].join('/')
}
function watchFrame(s){
  const target=s.watch,r=target.raid
  const view={...firstPerson(r),id:target.member.id,primary:r.primary?.id??-1,blade:r.blade,capacity:r.capacity,
    open:r.caches.indexOf(r.opened),bagOpen:!!target.input.bag,
    near:r.nearby===r.world.lever?-2:r.caches.indexOf(r.nearby)}
  const key=contentsKey(target,view.open)
  if(s.watchCargo!==key){
    s.watchCargo=key
    view.cargo=cargo(r)
  }
  return view
}

export function snapshot(world,s,full=false){
  const r=s.raid
  const frame={...world,ack:s.ack,held:s.held,events:s.events.splice(0),version:s.version}
  // 以这个连接实际发送过的帧为准。跳过拥堵帧后，下一次会补上全部差异。
  if(!full&&s.lastEnemies){
    frame.changes=enemyChanges(s.lastEnemies,world.enemies)
    delete frame.enemies
  }
  s.lastEnemies=world.enemies
  if(s.watch&&!s.watch.raid.result)frame.watch=watchFrame(s)
  else s.watch=null
  const caches=r.caches.map(c=>emptyCache(c)?2:c.opened?1:0).join('')
  if(full||s.cacheState!==caches){
    s.cacheState=caches
    frame.caches=r.caches.map(({x,y,z,kind},i)=>({x,y,z,kind,opened:caches[i]!=='0',empty:caches[i]==='2'}))
  }
  if(!full&&s.reported)return frame
  frame.self=firstPerson(r)
  frame.near=r.nearby===r.world.lever?-2:r.caches.indexOf(r.nearby)
  frame.open=r.caches.indexOf(r.opened)
  const contents=contentsKey(s,frame.open)
  if(full||contents!==s.cargoState){
    s.cargoState=contents
    frame.cargo=cargo(r)
  }
  if(full||s.finished)frame.inspected=[...r.inspected]
  return frame
}
