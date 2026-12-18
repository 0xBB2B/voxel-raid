import { Raid } from './raid.js'
import { syncLayout } from './cargo.js'
import { kits, knife } from './progress.js'
import { applyEnemyChanges, enemyFields, frameTicks, inputStep, tickDuration } from './protocol.js'
import { clamp, distance, mix, wrapAngle } from './util.js'

const interval=frameTicks*tickDuration
const poseFields=['x','y','z','eye','lean','walk','aim','pitch']
const changedKeys=['aim','fire','crouch','sprint','lean','browsing','bag','forward','right']

function readState(r,state){
  for(const key of ['sidearm','slot','swing','action','inspection','ammunition','pistolRounds','pockets',
    'underFire','pulse','extract','kills','searched','result'])r[key]=state[key]
  const change=state.switching
  r.switching=change&&{...change,prev:kits[change.prev]||knife}
  r.extracting=r.extract?r.world.exits[0]:null
}
function readCargo(r,{near,open,cargo}){
  r.nearby=near===-2?r.world.lever:r.caches[near]||null
  if(open<0)r.closing=false
  const cache=r.closing?null:r.caches[open]||null
  if(!r.spectator)r.opened=cache
  else if(r.openIndex!==open){
    r.openIndex=open
    r.opened=cache?{...cache,items:[],pending:[]}:null
  }
  if(!cargo)return
  for(const zone of ['bag','secure','loot']){
    if(!cargo[zone]||zone==='loot'&&!r.opened)continue
    const {list,layout}=cargo[zone]
    const pending=Array(layout.length-list.length).fill(null)
    syncLayout(list,pending,layout)
    if(zone==='loot')Object.assign(r.opened,{items:list,pending})
    else r[zone]=list
  }
}

// 观战独立保存第一人称和物资格，只共享地图及场景，不能覆盖本人的结算。
function spectator(raid,state){
  const r=Object.create(Raid.prototype)
  return Object.assign(r,{
    online:true,spectator:true,link:raid.link,map:raid.map,world:raid.world,route:raid.route,
    enemies:raid.enemies,boss:raid.boss,caches:raid.caches,player:{},bag:[],secure:[],
    teammates:raid.teammates.filter(a=>a!==raid.follow),primary:kits[state.primary]||null,
    blade:state.blade,capacity:state.capacity,waypoint:null
  })
}
function blendPose(p,a,b,f){
  for(const k of poseFields)p[k]=mix(a[k],b[k],f)
  p.yaw+=wrapAngle(a.yaw+wrapAngle(b.yaw-a.yaw)*f-p.yaw)
}

export class TeamRaid extends Raid {
  constructor(profile,{map,seed,primary,frame},link){
    super({...profile,map,equipped:primary},seed,null,frame.players.length)
    this.online=true
    this.link=link
    this.seq=frame.ack
    this.remaining=0
    this.inputs=[]
    this.teammates=[]
    this.frames=[]
    this.follow=null
    this.watching=null
    this.receive(frame,true)
  }
  command(type,data){
    this.link.send('action',{type,version:this.version,...data})
  }
  receive(frame,first=false){
    const {self,players,ack,watch}=frame
    this.version=frame.version
    if(frame.inspected)this.inspected=new Set(frame.inspected)
    this.elapsed=frame.time
    this.powered=frame.powered
    if(this.powered&&this.waypoint?.exit===this.world.lever.code)this.waypoint=null
    this.shots=frame.shots
    if(this.boss)this.boss.cast=frame.cast
    if(frame.enemies)this.enemyRows=frame.enemies.map(row=>row&&row.slice())
    else applyEnemyChanges(this.enemyRows,frame.changes)
    const enemies=this.enemyRows.map((values,i)=>{
      const e=this.enemies[i]
      if(!values){
        e.hp=0
        e.target=null
        return null
      }
      const target={}
      enemyFields.forEach((key,j)=>{target[key]=values[j]/1000})
      if(first)Object.assign(e,target)
      e.wind=target.wind
      e.alert=target.alert
      e.gait=target.gait
      e.flash=target.flash
      e.target=values[enemyFields.length]
      return target
    })
    const allies=[]
    for(const next of players){
      if(next.id===this.link.id)continue
      const ally=this.teammates.find(a=>a.id===next.id)
      if(!ally)this.teammates.push({...next})
      else for(const k of ['online','health','kit','crouch','result','helmet','vest','motion','phase'])ally[k]=next[k]
      allies[next.id]=next
    }
    if(frame.caches)frame.caches.forEach((data,i)=>{
      const cache=this.caches[i]??={items:[]}
      Object.assign(cache,data)
    })
    if(self){
      readCargo(this,frame)
      readState(this,self)
    }
    if(watch&&watch.id===this.follow?.id&&!this.follow.result&&(this.watching||watch.cargo)){
      const r=this.watching??=spectator(this,watch)
      Object.assign(r,{elapsed:frame.time,powered:this.powered,shots:this.shots})
      Object.assign(r.player,watch.player)
      readState(r,watch)
      if(r.action)r.action={...r.action}
      if(r.swing)r.swing={...r.swing}
      readCargo(r,watch)
      r.panel=r.opened?'loot':watch.bagOpen?'bag':null
    }
    if(this.frames.at(-1)?.time===frame.time)this.frames.pop()
    this.frames.push({time:frame.time,allies,enemies,watch})
    if(this.frames.length>5)this.frames.shift()
    if(!self)return
    if(this.trigger&&ack>=this.trigger.seq){
      const shot=frame.events.find(e=>e.type==='fire'&&e.kit===this.trigger.kit)
      if(shot)shot.previewed=true
      this.trigger=null
    }
    const p=this.player,{x,y,z,yaw,pitch}=p
    Object.assign(p,self.player)
    // 只重放服务器尚未模拟的移动，连续按住的第二个时间步也要独立确认。
    if(!first&&!this.result){
      this.inputs=this.inputs.filter(move=>move.seq>ack||move.seq===ack&&move.held>frame.held)
      for(const move of this.inputs)this.predict(move)
      p.yaw=yaw
      p.pitch=pitch
      const d=Math.hypot(p.x-x,p.y-y,p.z-z)
      if(d<.75){
        this.correction={x:p.x-x,y:p.y-y,z:p.z-z}
        Object.assign(p,{x,y,z})
      }else this.correction=null
    }
  }
  // 按服务器时间在两帧之间匀速补画。遇到积压直接追到最近一帧，停包时不推测角色穿墙。
  interpolate(dt){
    const q=this.frames
    if(q.length<2)return
    const latest=q.at(-1).time
    if(this.playTime==null||latest-this.playTime>interval*3)this.playTime=latest-interval
    const rate=latest-this.playTime>interval*1.6?1.12:1
    this.playTime=Math.min(latest,this.playTime+dt*rate)
    while(q.length>2&&q[1].time<=this.playTime)q.shift()
    const [a,b]=q
    const f=clamp((this.playTime-a.time)/Math.max(.001,b.time-a.time),0,1)
    for(let i=0;i<b.enemies.length;i++){
      const prev=a.enemies[i],next=b.enemies[i],e=this.enemies[i]
      if(!e.hp||!prev||!next)continue
      const x=e.x,z=e.z
      e.x=mix(prev.x,next.x,f)
      e.y=mix(prev.y,next.y,f)
      e.z=mix(prev.z,next.z,f)
      e.base=mix(prev.base,next.base,f)
      e.heading=prev.heading+wrapAngle(next.heading-prev.heading)*f
      if(e.ground)e.stride+=Math.hypot(e.x-x,e.z-z)*4.6
    }
    for(const ally of this.teammates){
      const prev=a.allies[ally.id],next=b.allies[ally.id]
      blendPose(ally,prev,next,f)
      if(next.motion&&prev.motion===next.motion&&ally.motion===next.motion)ally.phase=mix(prev.phase,next.phase,f)
    }
    const r=this.watching
    if(!r||a.watch?.id!==this.follow.id||b.watch?.id!==this.follow.id)return
    const p=r.player
    blendPose(p,a.watch.player,b.watch.player,f)
    p.speed=mix(a.watch.player.speed,b.watch.player.speed,f)
    r.elapsed=this.playTime
    for(const k of ['action','swing','switching']){
      const start=a.watch[k],end=b.watch[k]
      if(start&&end&&r[k]&&start.type===end.type&&end.type===r[k].type&&end.t>=start.t)r[k].t=mix(start.t,end.t,f)
    }
  }
  predict(move){
    const p=this.player
    p.yaw=move.yaw
    p.pitch=move.pitch
    this.travel(tickDuration,move.browsing||this.opened?{crouch:p.crouch}:move)
    this.events.length=0
  }
  advance(dt,read){
    if(this.result||this.link.dropped)return
    this.remaining-=dt
    const state=read(dt),p=this.player,pressed=state.fire&&!this.move?.fire
    const send=this.remaining<=0||state.action||state.slot||state.jump||p.yaw!==this.move.yaw||
      p.pitch!==this.move.pitch||changedKeys.some(k=>state[k]!==this.move[k])
    if(send){
      this.remaining=inputStep
      this.move={...state,seq:++this.seq,held:1,yaw:p.yaw,pitch:p.pitch}
      const packet={seq:this.seq,yaw:p.yaw,pitch:p.pitch}
      for(const k in state)if(state[k])packet[k]=state[k]
      this.link.send('input',packet)
    }else this.move={...state,seq:this.seq,held:this.move.held+1,yaw:p.yaw,pitch:p.pitch}
    if(this.inputs.length<24){
      this.inputs.push(this.move)
      this.predict(this.move)
    }
    const c=this.correction,f=1-Math.exp(-dt*25)
    if(c)for(const k of ['x','y','z']){
      p[k]+=c[k]*f
      c[k]*=1-f
    }
    // 按下扳机就播放首发枪声和后坐。弹量、命中和伤害等服务器确认。
    if(pressed&&!state.slot&&!state.action&&!state.browsing&&!this.opened&&!this.trigger&&
      this.slot!==3&&!this.switching&&!this.action&&p.cooldown<=0&&p.ammo>0){
      this.trigger={seq:this.seq,kit:this.kit.id}
      return {type:'trigger',kit:this.kit.id}
    }
  }
  get alive(){return this.teammates.filter(a=>!a.result)}
  watchNext(){
    if(!this.result)return
    const players=this.alive
    const index=players.indexOf(this.follow)
    const next=players.length?players[(index+1)%players.length]:null
    if(this.follow===next)return
    this.watching=null
    this.follow=next
    this.command('watch',{id:next?.id??null})
  }
  stopWatching(){
    this.follow=this.watching=null
    this.command('watch',{id:null})
  }
  get watchLabel(){
    return this.follow?this.follow.name+' · '+this.follow.health+' HP · '+Math.ceil(distance(this.follow,this.world.exits[0]))+' m 到撤离点':''
  }
}
