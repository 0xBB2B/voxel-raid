import { callSign, canStart, frameTicks, loadout, protocol, reconnectSeconds, roomSize, tickDuration, ticket } from './protocol.js'
import { readProfile } from './progress.js'
import { maps } from './maps.js'
import { acceptInput, Battle, battleAction, snapshot, stopInput } from './team-battle.js'

// 公网由服务器推进战局，局域网由创建者的浏览器推进。所有玩家共用输入和结算规则。
export class TeamHost {
  constructor(local,name,map,code=null){
    this.code=code
    this.leader=0
    this.members=new Map()
    this.map=maps[map]?.id??0
    this.id=ticket()
    this.active=false
    this.elapsed=0
    this.closed=false
    if(local)this.join(local,{name,protocol,token:ticket()})
  }
  join(link,hello){
    const reject=message=>{link.send('reject',message)}
    if(this.closed||hello?.protocol!==protocol)return reject('游戏版本不同，请双方刷新页面')
    if(typeof hello.token!=='string'||!/^[0-9a-f]{32}$/.test(hello.token))return reject('无效邀请')
    const list=[...this.members.values()]
    let m=list.find(p=>p.token===hello.token)
    if(m){
      if(!this.code&&!m.id||m.online)return reject('此席位已连接')
      m.link=link
      m.online=true
      m.expiry=null
    }else{
      if(hello.resume)return reject('原席位已过期，请重新加入')
      if(this.active)return reject('队伍已出发，请等下一局')
      if(list.length>=roomSize)return reject('队伍已满')
      let id=0
      while(this.members.has(id))id++
      const name=callSign(hello.name)||'队员 '+(id+1)
      m={id,name,link,online:true,token:hello.token,ready:false}
      this.onJoin?.(m,hello)
      this.members.set(id,m)
    }
    link.send('joined',{id:m.id,room:this.id,code:this.code,...this.personal?.(m)})
    this.roster()
    if(m.seat)this.begin(m.seat,this.battle.world())
    else if(m.last){
      link.send('begin',m.last)
      m.last=null
    }
    return m
  }
  team(){
    const players=Array.from(this.members.values(),m=>({
      id:m.id,name:m.name,ready:m.ready,online:m.online,kit:m.profile?.equipped??null,
      result:m.seat?.raid.result||null
    }))
    return {host:this.leader,map:this.map,active:this.active,players}
  }
  roster(){
    if(this.code&&!this.members.get(this.leader)?.online){
      this.leader=[...this.members.values()].find(m=>m.online)?.id??this.leader
    }
    const team=this.team()
    for(const m of this.members.values())if(m.online)m.link.send('team',team)
  }
  receive(m,link,type,data){
    if(this.closed||!m?.online||m.link!==link||this.members.get(m.id)!==m)return
    if(type==='ping'&&Number.isFinite(data))return link.send('pong',data)
    if(type==='leave')return this.leave(m,link,true)
    if(!data||typeof data!=='object')return
    if(this.active){
      if(type==='input')acceptInput(m.seat,data)
      if(type==='action')battleAction(m.seat,data,this.battle.seats)
      return
    }
    if(type!=='team')return
    if(data.type==='ready'&&typeof data.ready==='boolean'){
      if(data.ready){
        if(!data.equipment||!Array.isArray(data.equipment.pockets))return
        const profile=readProfile(JSON.stringify(loadout(data.equipment)))
        if(!profile.sidearm&&!profile.blade&&profile.equipped<0)profile.sidearm=true
        m.profile=profile
      }
      m.ready=data.ready
    }else if(data.type==='map'&&m.id===this.leader&&Number.isInteger(data.map)&&maps[data.map]&&this.map!==data.map){
      this.map=data.map
      for(const p of this.members.values())p.ready=false
    }else if(data.type==='start'&&m.id===this.leader&&canStart(this.team()))return this.startBattle()
    else return
    this.roster()
  }
  startBattle(){
    this.active=true
    this.elapsed=0
    this.round=ticket()
    const battle=this.battle=new Battle(this.members.values(),this.map)
    for(const seat of battle.seats){
      seat.member.ready=false
      seat.member.seat=seat
    }
    this.roster()
    const world=battle.world()
    for(const seat of battle.seats)this.begin(seat,world)
  }
  initial(s,world){
    return {round:this.round,map:this.map,seed:this.battle.seed,primary:s.raid.primary?.id??-1,
      frame:snapshot(world,s,true)}
  }
  begin(s,world){s.member.link.send('begin',this.initial(s,world))}
  update(seconds,now=Date.now()){
    for(const m of this.members.values()){
      if(!m.online&&now>=m.expiry)this.leave(m,m.link,true)
    }
    if(!this.active||this.closed)return
    this.elapsed+=Math.min(seconds,.25)
    while(this.active&&this.elapsed>=tickDuration){
      this.elapsed-=tickDuration
      this.battle.step()
      if(this.battle.done||this.battle.tick%frameTicks===0)this.flush()
    }
  }
  flush(){
    const world=this.battle.world()
    const changed=this.battle.seats.some(s=>s.finished&&!s.reported)
    for(const s of this.battle.seats){
      const m=s.member
      if(s.finished&&!s.reported)this.onFinish?.(s,this.round)
      // 结算页只更新离场情况，开始观战后恢复连续画面。
      if(m.online&&(changed||!m.link.blocked&&(!s.reported||s.watch)))m.link.send('frame',snapshot(world,s))
      else s.events.length=0
      if(s.finished)s.reported=true
    }
    if(this.battle.done){
      this.active=false
      for(const m of this.members.values()){
        if(!m.online)m.last=this.initial(m.seat,world)
        m.seat=null
      }
      this.battle=null
      this.roster()
    }else if(changed)this.roster()
  }
  leave(m,link,permanent=false,now=Date.now()){
    if(!m||!this.code&&m.id===0||m.link!==link||this.members.get(m.id)!==m)return
    m.online=m.ready=false
    if(m.seat)stopInput(m.seat)
    if(!permanent){
      m.expiry=now+reconnectSeconds*1000
    }else{
      if(m.seat&&!m.seat.finished){
        m.seat.raid.finish('abandon')
        this.battle.collect()
        this.flush()
      }
      this.members.delete(m.id)
      this.onRemove?.(m)
    }
    this.roster()
  }
  close(){
    this.closed=true
    for(const m of this.members.values())if((this.code||m.id)&&m.online)m.link.send('closed',this.code?'联机服务已关闭':'房主已关闭房间')
    this.members.clear()
    this.battle=null
  }
}
