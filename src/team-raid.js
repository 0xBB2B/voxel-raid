import { Raid } from './raid.js'
import { syncLayout } from './cargo.js'
import { kits, knife } from './progress.js'
import { enemyFields, inputStep, tickDuration } from './protocol.js'
import { distance, mix, wrapAngle } from './util.js'

function smooth(obj,next,f){
  for(const k of ['x','y','z','base','walk','eye','lean','pitch'])if(k in next)obj[k]=mix(obj[k],next[k],f)
  for(const k of ['yaw','heading'])if(k in next)obj[k]+=wrapAngle(next[k]-obj[k])*f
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
    this.targets=new Map()
    this.receive(frame,true)
  }
  command(type,data){
    this.link.send('action',{type,version:this.version,...data})
  }
  receive(frame,first=false){
    const {self,players,open,near,cargo,ack}=frame
    this.version=frame.version
    if(frame.inspected)this.inspected=new Set(frame.inspected)
    this.elapsed=frame.time
    this.powered=frame.powered
    if(this.powered&&this.waypoint?.exit===this.world.lever.code)this.waypoint=null
    this.shots=frame.shots
    if(this.boss)this.boss.cast=frame.cast
    frame.enemies.forEach((values,i)=>{
      const e=this.enemies[i]
      if(!values){
        e.hp=0
        e.target=null
        this.targets.delete(e)
        return
      }
      const target={}
      enemyFields.forEach((key,j)=>{target[key]=values[j]/1000})
      if(first)Object.assign(e,target)
      else this.targets.set(e,target)
      e.wind=target.wind
      e.alert=target.alert
      e.gait=target.gait
      e.flash=target.flash
      e.target=values[enemyFields.length]
    })
    for(const next of players){
      if(next.id===this.link.id)continue
      const ally=this.teammates.find(a=>a.id===next.id)
      if(!ally)this.teammates.push({...next})
      else{
        this.targets.set(ally,next)
        for(const k of ['online','health','kit','crouch','result','helmet','vest'])ally[k]=next[k]
      }
    }
    if(frame.caches)frame.caches.forEach((data,i)=>{
      const cache=this.caches[i]??={items:[]}
      Object.assign(cache,data)
    })
    this.nearby=near===-2?this.world.lever:this.caches[near]||null
    if(open<0)this.closing=false
    this.opened=this.closing?null:this.caches[open]||null
    if(cargo){
      for(const zone of ['bag','secure','loot']){
        if(!cargo[zone]||zone==='loot'&&!this.opened)continue
        const {list,layout}=cargo[zone]
        const pending=Array(layout.length-list.length).fill(null)
        syncLayout(list,pending,layout)
        if(zone==='loot')Object.assign(this.opened,{items:list,pending})
        else this[zone]=list
      }
    }
    const {player,switching}=self
    for(const key of ['sidearm','slot','swing','action','inspection','ammunition','pistolRounds','pockets',
      'underFire','pulse','extract','kills','searched','result'])this[key]=self[key]
    this.switching=switching&&{...switching,prev:kits[switching.prev]||knife}
    this.extracting=this.extract?this.world.exits[0]:null
    const p=this.player,{x,y,z,yaw,pitch}=p
    Object.assign(p,player)
    // 战局确认的坐标为起点，只重放尚未确认的移动输入。视角始终由当前鼠标控制。
    if(!first&&!this.result){
      this.inputs=this.inputs.filter(move=>move.seq>ack)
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
  predict(move){
    const p=this.player
    p.yaw=move.yaw
    p.pitch=move.pitch
    this.travel(tickDuration,move.browsing||this.opened?{crouch:p.crouch}:move)
    this.events.length=0
  }
  advance(dt,read){
    const f=1-Math.exp(-dt*25)
    for(const [entity,next] of this.targets){
      const x=entity.x,z=entity.z
      smooth(entity,next,f)
      if(entity.ground)entity.stride+=Math.hypot(entity.x-x,entity.z-z)*4.6
    }
    if(this.result||this.link.dropped)return
    this.remaining-=dt
    if(this.remaining<=0){
      this.remaining+=inputStep
      const state=read(inputStep),p=this.player
      this.move={...state,seq:++this.seq,yaw:p.yaw,pitch:p.pitch}
      this.link.send('input',this.move)
    }else this.move={...this.move,yaw:this.player.yaw,pitch:this.player.pitch,jump:false}
    if(this.inputs.length<24){
      this.inputs.push(this.move)
      this.predict(this.move)
    }
    const c=this.correction
    if(c)for(const k of ['x','y','z']){
      this.player[k]+=c[k]*f
      c[k]*=1-f
    }
  }
  get alive(){return this.teammates.filter(a=>!a.result)}
  watchNext(){
    const players=this.alive
    const index=players.indexOf(this.follow)
    this.follow=players[(index+1)%players.length]
  }
  get watchLabel(){
    return this.follow?this.follow.name+' · '+this.follow.health+' HP · '+Math.ceil(distance(this.follow,this.world.exits[0]))+' m 到撤离点':''
  }
}
