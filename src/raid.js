import { applyMove, planMove } from './cargo.js'
import { bossHealth, bossTick } from './boss.js'
import { makeWorld, raidSeed } from './maps.js'
import { ammoCount, ammoDamage, ammoGrades, ammoStack, carriedAmmo, carriedMeds, consume, fillStacks, firstAmmo, loadable, medkit } from './ammo.js'
import { navigation } from './navigation.js'
import { upper } from './station.js'
import { clamp, distance, ease, mix, random, wrapAngle } from './util.js'
import { bossBody, free, direction, enemyHit, walk, radius, rayBox, vertical, visible, wallDistance } from './physics.js'
import { armor, byValue, generateLoot, goldRounds, isRelic, items, kits, knife, occupied, pistol, protection, tiers, upgrades } from './progress.js'

export const extractTime=5
export const inspectionTime=3
export const lowHealth=35
export const switchTime=.3
export const blastRadius=5
const chargeTime=.6
export const cargoNames={case:'物资箱',safe:'加密物资箱',patrol:'哨兵残骸',elite:'重装哨兵残骸',boss:'督军战利箱',drop:'落地物资'}
export const emptyCache=c=>c.empty??(c.opened&&!c.items.length&&!c.pending?.length)
const aimReady=.9
const reach=2.86
const leanRange=.57
const enemyHealthScale={2:2,3:2.5,4:3}

export class Raid {
  constructor(profile, seed=raidSeed(), shared=null, teamSize=1) {
    this.world=shared?.world??makeWorld(profile.map,seed)
    this.route=shared?.route??navigation(this.world)
    this.map=this.world.map
    this.rand=random(seed)
    this.spreadRand=random(seed^0x61c33a6)
    this.capacity=upgrades[0].values[profile.levels[0]]
    const equipped=kits[profile.equipped]
    this.primary=equipped&&equipped!==pistol?equipped:null
    this.sidearm=profile.sidearm
    this.blade=profile.blade
    this.pockets=profile.pockets.map(s=>s&&{...s})
    this.ammunition=carriedAmmo(profile)
    this.pistolRounds=this.sidearm?pistol.rounds:0
    this.slot=this.sidearm?2:3
    if(this.primary&&(!this.sidearm||ammoCount(this.ammunition)))this.slot=1
    this.holstered=[]
    this.switching=null
    this.swing=null
    this.beat=0
    this.pulse=0
    this.player={...this.world.spawn,y:0,yaw:0,pitch:-.045,height:1.78,eye:1.56,health:100,
      stamina:100,exhausted:false,crouch:false,sprint:false,grounded:true,vy:0,speed:0,walk:0,
      gear:{helmet:{...profile.gear.helmet},vest:{...profile.gear.vest}},
      meds:carriedMeds(profile),ammo:this.loadSize(this.ammunition.grade),cooldown:0,aim:0,aiming:false,lean:0,zoom:0}
    this.caches=shared?.caches??this.world.caches.map(c=>({...c,opened:false,items:[]}))
    this.enemyDamageScale=teamSize>1?1.5:1
    this.enemies=shared?.enemies??this.world.drones.map((e,id)=>{
      const baseHp=e.boss?bossHealth:e.elite?(this.map.hard?272:200):(this.map.hard?124:86)+(e.ground?15:0)
      const hp=baseHp*(enemyHealthScale[teamSize]??1)
      return {...e,id,home:{x:e.x,z:e.z,y:e.base},y:e.base+(e.boss?bossBody.aim:1.56),hp,max:hp,cooldown:0,alert:0,stride:0,gait:0,target:null,cycle:id%4,
        heading:id===0?Math.PI:this.rand()*6.28,phase:this.rand()*6.28,waypoint:null,wait:.65+this.rand()*1.55,wind:0,flash:0,
        path:[],planAt:0,callAt:0,...(e.boss?{cast:null,turn:0}:{})}
    })
    this.boss=this.enemies.find(e=>e.boss)
    this.shots=shared?.shots??[]
    this.bag=[]
    this.secure=[]
    this.inspected=new Set(profile.inspected)
    this.pendingInspections=[]
    this.inspection=null
    this.kills=0
    this.searched=0
    this.elapsed=0
    this.events=[]
    this.powered=!this.map.hard
    this.lockedZone=null
    this.extracting=null
    this.extract=0
    this.action=null
    this.opened=null
    this.result=null
    this.waypoint=null
    this.mapLayer=0
    this.underFire=0
    this.nearby=null
    this.walkSound=0
  }
  get timeLeft(){return Math.max(0,this.map.limit-this.elapsed)}
  get kit(){return this.slot===1?this.primary:this.slot===2?pistol:knife}
  get guns(){return [this.primary,this.sidearm&&pistol].filter(Boolean)}
  get grade(){return this.slot===1?this.ammunition.grade:null}
  get damage(){
    if(this.kit===knife)return knife.power
    return ammoDamage(this.kit.power,this.kit===pistol?2:this.grade)
  }
  get reserve(){
    if(this.kit===knife)return 0
    return (this.kit===pistol?this.pistolRounds:ammoCount(this.ammunition))-this.player.ammo
  }
  loadSize(grade){
    if(this.kit===pistol)return Math.min(pistol.charge,this.pistolRounds)
    return Math.min(this.kit.charge||0,loadable(this.pockets,grade))
  }
  *blastTargets(){
    if(this.boss?.cast)yield* this.boss.cast.zones
    for(const e of this.enemies)if(e.hp&&e.target)yield e.target
    for(const shot of this.shots)if(shot.target)yield shot.target
  }
  get used(){return occupied(this.bag)}
  get secureUsed(){return occupied(this.secure)}
  get scoped(){return this.player.aiming&&this.player.aim>=aimReady}
  get magnification(){return this.kit.zoom?.[this.player.zoom]||1}
  changeZoom(step){
    const p=this.player,zoom=this.kit.zoom
    if(!zoom||!p.aiming||this.action)return
    p.zoom=step?clamp(p.zoom+step,0,zoom.length-1):(p.zoom+1)%zoom.length
  }
  fieldOfView(base,aim=this.player.aim){
    if(this.kit===knife)return base
    const aimed=this.kit.fov??2*Math.atan(Math.tan(base*Math.PI/360)/this.magnification)*180/Math.PI
    return mix(base,aimed,aim)
  }
  get spread(){
    if(this.kit===knife)return 0
    const hip=this.kit.hip*(1+Math.min(this.player.speed,5)*.075)
    return mix(hip,this.kit.spread,clamp(this.player.aim/aimReady,0,1))
  }
  get eye(){
    const p=this.player
    const offset=p.lean*leanRange
    return {x:p.x+Math.cos(p.yaw)*offset,y:p.y+p.eye-Math.abs(p.lean)*.08,z:p.z+Math.sin(p.yaw)*offset}
  }
  get bounty() {
    return (this.searched>=3?800:0)+(this.kills>=2?600:0)
  }
  say(message){this.events.push({type:'message',message})}
  look(dx,dy) {
    const p=this.player
    const factor=mix(1,this.kit.zoom?1/this.magnification:(this.kit.fov||74)/74,p.aim)
    p.yaw=wrapAngle(p.yaw+dx*factor)
    p.pitch=clamp(p.pitch-dy*factor,-1.42,1.42)
    this.limitLean()
  }
  limitLean(){
    const p=this.player
    if(Math.abs(p.lean)<.002){p.lean=0;return}
    const side=Math.sign(p.lean),len=Math.hypot(leanRange,.08)
    const v={x:side*Math.cos(p.yaw)*leanRange/len,y:-.08/len,z:side*Math.sin(p.yaw)*leanRange/len}
    const center={x:p.x,y:p.y+p.eye,z:p.z}
    const room=wallDistance(this.world.walls,center,v,Math.abs(p.lean)*len,.18)
    const edge=this.world.edge-.18
    const bound=(pos,axis)=>axis?(edge-pos*Math.sign(axis))/Math.abs(axis):Infinity
    p.lean=side*Math.min(room,bound(p.x,v.x),bound(p.z,v.z))/len
  }
  travel(dt,input) {
    const p=this.player
    p.crouch=!!input.crouch||!free(this.world.walls,p.x,p.z,p.y,1.78,radius)
    p.height=p.crouch?1.12:1.78
    p.eye=ease(p.eye,p.crouch?.93:1.56,15,dt)
    const forward=input.forward||0, right=input.right||0, strength=Math.hypot(forward,right)
    p.sprint=!!input.sprint&&!p.crouch&&!input.aim&&!input.lean&&!input.fire&&!p.exhausted&&strength>.1&&!this.action
    p.stamina=clamp(p.stamina+(p.sprint?-15:12)*dt,0,100)
    if(p.stamina<=0)p.exhausted=true
    if(p.stamina>22)p.exhausted=false
    const a=this.action
    const shouldering=this.kit.bolt&&a&&a.duration-a.t<=.17&&
      (a.type==='reload'||a.type==='bolt'&&!a.reload&&p.ammo>0)
    p.aiming=this.kit!==knife&&!this.switching&&!!input.aim&&(!a||shouldering)
    p.aim=ease(p.aim,p.aiming?1:0,18,dt)
    p.lean=ease(p.lean,this.action?0:clamp(input.lean||0,-1,1),14,dt)
    const speed=p.crouch?2.15:p.sprint?7.55:p.aim>.5||input.lean?2.6:4.68
    const k=speed*dt/Math.max(strength,1)
    const x0=p.x,z0=p.z
    const sin=Math.sin(p.yaw),cos=Math.cos(p.yaw)
    const base=walk(p,k*(cos*right+sin*forward),k*(sin*right-cos*forward),this.world,radius,p.y,p.height,0,p.grounded)
    if(base!==p.y){
      p.eye=clamp(p.eye+p.y-base,p.crouch?.73:1.32,p.height-.04)
      p.y=base
    }
    const step=Math.hypot(p.x-x0,p.z-z0)
    p.speed=ease(p.speed,step/dt,17,dt)
    if(p.grounded) {
      p.walk+=step*1.93
      this.walkSound+=step
      if(this.walkSound>1.68) {
        this.events.push({type:'step',volume:p.sprint?1:p.crouch?.2:.54})
        this.walkSound=0
      }
    }
    vertical(p,dt,this.world,input.jump&&!p.crouch)
    this.limitLean()
    if(this.waypoint&&distance(p,this.waypoint)<2.15&&upper(p)===upper(this.waypoint))this.waypoint=null
  }
  canPull(){
    const lever=this.world.lever
    if(this.powered||Math.abs(this.player.y-lever.y)>1.6||distance(this.player,lever)>reach)return false
    const eye=this.eye
    // 电闸外壳也有碰撞，视线只需到达面前的开关。
    const d=Math.hypot(eye.x-lever.x,eye.z-lever.z)
    const t=d?Math.min(1,.73/d):0
    return visible(this.world.walls,eye,{x:mix(lever.x,eye.x,t),z:mix(lever.z,eye.z,t),y:lever.y+1.36})
  }
  findInteraction() {
    const p=this.player
    const rank=(target,d)=>d+Math.abs(wrapAngle(Math.atan2(target.x-p.x,p.z-target.z)-p.yaw))*.59
    let best=this.canPull()?this.world.lever:null
    let score=best?rank(best,distance(p,best))-.5:Infinity
    for(const c of this.caches) {
      if(emptyCache(c))continue
      const d=distance(p,c)
      if(d>reach||Math.abs(p.y-c.y)>2.3)continue
      const priority=rank(c,d)
      if(priority>=score)continue
      if(!visible(this.world.walls,this.eye,{x:c.x,y:c.y+(c.kind==='case'||c.kind==='safe'?.86:.57),z:c.z}))continue
      score=priority
      best=c
    }
    return best
  }
  startAction(type,grade) {
    if(this.result||this.opened||this.switching||this.swing)return
    const p=this.player
    if(this.action){
      if(type==='reload'&&grade==null&&this.action.type==='bolt'&&p.ammo<this.loadSize(this.ammunition.grade)){
        this.action.reload=true
      }
      return
    }
    if(type==='heal'){
      if(!p.meds) return this.say('口袋没有医疗包，请在仓库配装')
      if(p.health>=100) return this.say('生命值已满')
      this.action={type,label:'使用医疗包',duration:1.65,t:0}
    } else if(type==='reload'){
      if(this.kit===knife)return
      if(this.kit===pistol){
        if(grade!=null||p.ammo>=this.loadSize())return
        this.action={type,label:'手枪换弹',duration:pistol.reload,t:0}
      }else{
        grade??=firstAmmo(this.pockets)?.id
        if(!Number.isInteger(grade)||!this.loadSize(grade))return
        if(grade===this.grade&&p.ammo===this.loadSize(grade))return
        this.action={type,grade,label:'装填'+ammoGrades[grade].name,duration:this.kit.reload,t:0}
      }
    } else if(type==='interact'){
      const cache=this.findInteraction()
      if(!cache)return this.say(this.powered?'靠近物资箱或哨兵残骸搜索':'请靠近物资或黄色电闸')
      if(cache!==this.world.lever)return this.reveal(cache)
      this.action={type:'pull',label:'拉闸接通撤离电源',duration:1.25,t:0}
    } else return
    this.events.push({type:this.action.type})
    return true
  }
  reveal(c) {
    if(this.squad?.some(r=>r!==this&&r.opened===c))return this.say('队友正在搜索这个箱子')
    if(!c.opened) {
      c.opened=true
      c.pending=generateLoot(this.rand,c.kind,this.map.hard).reverse()
      c.scan=0
      if(c.kind==='case'||c.kind==='safe')this.searched++
    }
    this.opened=c
    this.events.push({type:'loot',cache:c})
  }
  closeLoot(){
    this.opened=null
  }
  get searchDuration(){
    if(this.online)return this.opened?.pending?.length?1:0
    const id=this.opened?.pending?.[0]
    if(id===undefined)return 0
    return tiers[items[id].tier][2]
  }
  advanceSearch(dt){
    const c=this.opened
    if(!c?.pending?.length)return
    c.scan+=dt
    while(c.pending.length&&c.scan+1e-8>=this.searchDuration){
      c.scan=Math.max(0,c.scan-this.searchDuration)
      const id=c.pending.shift()
      c.items.push(id)
      this.events.push({type:'found',tier:items[id].tier})
    }
  }
  moveItem(from,index,to,target){
    const plan=planMove(this,from,index,to,target)
    if(!plan)return false
    const {id}=plan
    applyMove(plan)
    if(to==='ground')this.groundPile().items.push(id)
    const received=to==='bag'||to==='secure'?[id]:
      to==='loot'&&from!=='loot'&&plan.swap?plan.swap.map(item=>item.id):[]
    for(const taken of received){
      if(isRelic(taken)&&!this.inspected.has(taken)&&!this.pendingInspections.includes(taken)){
        this.pendingInspections.push(taken)
      }
    }
    return true
  }
  updateInspection(dt,input){
    if(this.opened||input.browsing)return
    if(input.fire||input.aim||input.action||this.action||this.switching||this.swing){
      this.inspection=null
      return
    }
    if(this.inspection){
      this.inspection.elapsed+=dt
      if(this.inspection.elapsed+1e-8>=inspectionTime)this.inspection=null
    }
    while(!this.inspection&&this.pendingInspections.length){
      const id=this.pendingInspections.shift()
      if(!this.bag.includes(id)&&!this.secure.includes(id))continue
      this.inspection={id,elapsed:0}
      this.inspected.add(id)
      this.events.push({type:'inspect',id})
    }
  }
  take(index,intoSafe=false){
    return this.moveItem('loot',index,intoSafe?'secure':'bag')
  }
  store(index){
    return this.moveItem('bag',index,'secure')
  }
  retrieve(index){
    return this.moveItem('secure',index,'bag')
  }
  packGoldRounds(){
    const index=this.bag.indexOf(goldRounds)
    if(index<0||this.action||this.switching||this.opened||this.result)return false
    const pockets=this.pockets.map(s=>s&&{...s})
    if(fillStacks(pockets,{type:'ammo',id:items[goldRounds].ammo,count:ammoStack}))return false
    this.bag.splice(index,1)
    const previous=this.ammunition.grade
    this.pockets=pockets
    this.ammunition=carriedAmmo(this)
    if(this.primary&&previous!==this.ammunition.grade){
      // 换下的弹匣仍计入口袋余量，新等级需重新装填。
      if(this.slot===1)this.player.ammo=0
      else if(this.holstered[1])this.holstered[1].ammo=0
    }
    if(this.slot===1&&!this.player.ammo)this.startAction('reload')
    return true
  }
  takeAll(){
    if(!this.opened)return false
    const list=this.opened.items
    for(const id of [...list].sort(byValue))this.take(list.indexOf(id))
    return emptyCache(this.opened)
  }
  drop(index){
    return this.moveItem('bag',index,this.opened?'loot':'ground')
  }
  groundPile(){
    let dest=this.caches.find(c=>c.kind==='drop'&&distance(c,this.player)<.65&&Math.abs(c.y-this.player.y)<.55)
    if(!dest) {
      const p=this.player
      const y=p.y-wallDistance(this.world.walls,p,{x:0,y:-1,z:0},p.y)
      dest={x:p.x,z:p.z,y,kind:'drop',opened:true,items:[],pending:[],scan:0}
      this.caches.push(dest)
    }
    return dest
  }
  updateAction(dt,input){
    const a=this.action
    if(!a)return
    a.t+=dt
    if(a.type==='pull'&&!this.canPull()) {
      this.action=null;this.say('已离开电闸，拉闸中断');return
    }
    if(a.type==='bolt'){
      for(const phase of [.32,.72]){
        const time=a.duration*phase
        if(a.t-dt<time&&a.t>=time)this.events.push({type:'bolt',closing:phase>.5})
      }
    }else if(input.fire&&a.type!=='reload') {
      this.action=null;return
    }
    if(a.t<a.duration)return
    this.action=null
    if(a.type==='bolt'){
      if(!this.player.ammo)this.reloadEmpty()
      else if(a.reload)this.startAction('reload')
    }
    if(a.type==='reload') {
      if(this.kit!==pistol)this.ammunition.grade=a.grade
      this.player.ammo=this.loadSize(a.grade)
      this.events.push({type:'charged'})
    }
    if(a.type==='heal') {
      consume(this.pockets,'med')
      this.player.meds--
      this.player.health=Math.min(100,this.player.health+medkit.heal)
      this.events.push({type:'healed'})
    }
    if(a.type==='pull'){
      this.powered=true
      this.makeNoise(29)
      this.nearby=this.findInteraction()
      if(this.waypoint?.exit===this.world.lever.code)this.waypoint=null
      this.events.push({type:'powered'})
      this.say('电源已接通，前往'+this.world.exits[0].name+'撤离')
    }
  }
  switchWeapon(slot){
    if(this.result||this.opened||![1,2,3].includes(slot)||slot===this.slot)return false
    if(slot===1&&!this.primary){
      this.say('主武器位为空，可在仓库装备')
      return false
    }
    const p=this.player
    if(slot===3&&!this.blade){
      this.say('近战武器位为空，可在大厅免费领取')
      return false
    }
    if(slot===2&&!this.sidearm){
      this.sidearm=true
      this.pistolRounds=pistol.rounds
      this.events.push({type:'claimed'})
      this.say('已免费领取星火手枪')
    }
    // 每个武器位保留弹匣余量、冷却和未完成的拉栓动作。
    const bolt=this.switching?this.holstered[this.slot]?.bolt:this.action?.type==='bolt'?this.action:null
    this.holstered[this.slot]={ammo:p.ammo,ready:this.elapsed+p.cooldown,bolt}
    const prev=this.kit
    const saved=this.holstered[slot]
    this.slot=slot
    p.ammo=saved?.ammo??this.loadSize(this.grade)
    p.cooldown=Math.max(0,(saved?.ready||0)-this.elapsed)
    this.action=null
    this.swing=null
    this.inspection=null
    this.switching={prev,t:0,duration:switchTime,attack:false}
    this.events.push({type:'switch'})
    return true
  }
  updateWeapon(dt,input){
    const change=this.switching
    if(change){
      change.t+=dt
      if(input.fire)change.attack=true
      if(this.opened||input.browsing)change.attack=false
      if(change.t+1e-8<change.duration)return
      this.switching=null
      this.action=this.holstered[this.slot]?.bolt||null
      if(this.kit!==knife&&!this.player.ammo&&!this.action)this.reloadEmpty()
      if(change.attack&&!input.fire)this.fire()
    }
    const swing=this.swing
    if(!swing)return
    swing.t+=dt
    if(!swing.struck&&swing.t>=.15){
      swing.struck=true
      const p=this.player
      for(const offset of [0,-.16,.16,-.32,.32]){
        const strike=this.target(direction(p.yaw+offset,p.pitch))
        if(!strike.hit)continue
        this.damageEnemy(strike,'slash')
        break
      }
    }
    if(swing.t>=swing.duration)this.swing=null
  }
  fire() {
    const p=this.player
    if(p.cooldown>0||this.action||this.opened||this.result||this.switching)return
    if(this.kit===knife){
      p.cooldown=knife.cooldown
      this.swing={t:0,duration:.45,struck:false}
      this.events.push({type:'swing'})
      this.makeNoise(4)
      return
    }
    if(p.ammo<=0)return this.startAction('reload')
    p.cooldown=this.kit.cooldown
    p.ammo--
    if(this.kit===pistol)this.pistolRounds--
    else this.ammunition.counts[consume(this.pockets,'ammo')]--
    this.makeNoise(23)
    const angle=this.spreadRand()*Math.PI*2, offset=this.spread*Math.sqrt(this.spreadRand())
    const v=direction(p.yaw+Math.cos(angle)*offset/Math.cos(p.pitch),p.pitch+Math.sin(angle)*offset)
    this.damageEnemy(this.target(v),'fire')
    if(this.kit.bolt)this.action={type:'bolt',label:'拉栓',duration:this.kit.cooldown,t:0}
    else if(!p.ammo)this.reloadEmpty()
  }
  target(v){
    const o=this.eye
    let range=wallDistance(this.world.walls,o,v,this.kit.range),hit=null,headshot=false
    for(const e of this.enemies) {
      if(e.hp<=0)continue
      const impact=enemyHit(o,v,e,range)
      if(!impact)continue
      range=impact.t
      headshot=impact.headshot
      hit=e
    }
    const point={x:o.x+v.x*range,y:o.y+v.y*range,z:o.z+v.z*range}
    return {hit,point,headshot}
  }
  damageEnemy({hit,point,headshot},type){
    if(hit) {
      const damage=headshot?this.damage*1.5:this.damage
      hit.hp=Math.max(0,Math.round((hit.hp-damage)*10)/10)
      if(hit.hp===0){
        hit.target=null
        if(hit.boss)hit.cast=null
        this.kills++
        this.caches.push({x:hit.x,z:hit.z,y:hit.base,kind:hit.boss?'boss':hit.elite?'elite':'patrol',items:[],opened:false})
      } else {
        hit.flash=.096
        this.alert(hit)
      }
    }
    this.events.push({type,kit:this.kit.id,point,hit,headshot,kill:hit?.hp===0})
  }
  reloadEmpty(){
    if(!this.startAction('reload'))this.say(this.kit===pistol?'手枪弹药已用完，可切换主武器或短刀':'主武器缺弹，可切换手枪或短刀')
  }
  remember(e,target,seconds){
    if(e.alert<=0){
      e.cooldown=e.boss?.58:this.map.hard?(e.elite?.75:.65):1.2
      e.planAt=0
      e.waypoint=null
    }
    e.last={x:target.x,y:target.y,z:target.z}
    e.alert=Math.max(seconds,e.alert)
  }
  makeNoise(range){
    for(const e of this.enemies){
      if(e.hp&&distance(e,this.player)<=range)this.remember(e,this.player,6.5)
    }
  }
  alert(e) {
    const p=this.player
    if(e.alert<=0)this.events.push({type:'alert',e})
    this.remember(e,p,7)
    if(this.elapsed<e.callAt)return
    e.callAt=this.elapsed+4
    // 增援只追踪上报的位置，重新看见玩家才会攻击。
    for(const ally of this.enemies){
      if(ally.hp&&!ally.alert&&distance(e,ally)<13)this.remember(ally,p,6)
    }
  }
  enemyMotion(e,dt,target,pace){
    const d=distance(e,target)
    if(d<.13)return false
    const step=Math.min(dt*pace,d)
    const dx=(target.x-e.x)*step/d,dz=(target.z-e.z)*step/d
    const x=e.x,z=e.z,r=e.elite?.77:e.ground?.64:.54
    const offset=e.ground?0:.9,height=e.elite?2.8:e.ground?2.2:1.17
    e.base=walk(e,dx,dz,this.world,r,e.base,height,offset)
    return Math.hypot(x-e.x,z-e.z)>step*.1
  }
  investigate(e,dt){
    if(this.elapsed>=e.planAt){
      e.path=this.route({x:e.x,y:e.base,z:e.z},e.last)
      e.planAt=this.elapsed+1.1+.09*(e.id%4)
    }
    while(e.path.length&&distance(e,e.path[0])<.15)e.path.shift()
    const target=e.path[0]||e.last
    e.heading=Math.atan2(target.x-e.x,e.z-target.z)
    if(!this.enemyMotion(e,dt,target,e.elite?2.12:2.86)){
      e.planAt=Math.min(e.planAt,this.elapsed+.35)
    }
  }
  patrol(e,dt) {
    if(e.wait>0){e.wait-=dt;return}
    if(!e.waypoint){
      const a=this.rand()*Math.PI*2
      e.waypoint={x:e.home.x+Math.cos(a)*e.range,z:e.home.z+Math.sin(a)*e.range}
    }
    e.heading=Math.atan2(e.waypoint.x-e.x,e.z-e.waypoint.z)
    if(!this.enemyMotion(e,dt,e.waypoint,1.42)) {
      e.waypoint=null
      e.wait=.4+this.rand()*1.18
    }
  }
  enemyAttack(e,dt,eye){
    const p=this.player
    e.cooldown-=dt
    e.wind=clamp(1-e.cooldown/(e.elite?chargeTime:.49),0,1)
    if(e.elite&&!e.target&&e.cooldown<=chargeTime){
      // 在脚下的楼板标记落点，蓄力期间不跟随玩家移动。
      const ground=p.y-wallDistance(this.world.walls,p,{x:0,y:-1,z:0},p.y)
      e.target={x:p.x,y:ground+.18,z:p.z}
      this.events.push({type:'warning'})
    }
    if(e.cooldown>0)return
    const origin={x:e.x,y:e.y,z:e.z}
    const aim=e.target||(e.cycle++%4===0?eye:{x:p.x,y:p.y+p.eye*.62,z:p.z})
    const dx=aim.x-e.x,dy=aim.y-e.y,dz=aim.z-e.z
    const length=Math.max(.001,Math.hypot(dx,dy,dz))
    const v={x:dx/length,y:dy/length,z:dz/length}
    const hard=this.map.hard
    if(e.elite){
      const speed=52
      this.shots.push({...origin,v,speed,damage:hard?42:38,life:length/speed,target:e.target})
      this.events.push({type:'cannon'})
      e.target=null
      e.cooldown=(hard?2:2.25)+this.rand()*.25
    }else{
      const speed=600
      this.shots.push({...origin,v,speed,damage:hard?16:13,life:60/speed,origin})
      this.events.push({type:'hostile'})
      e.cooldown=(hard?1.34:1.68)+this.rand()*.32
    }
    e.wind=0
  }
  enemiesTick(dt) {
    const targets=(this.squad||[this]).filter(r=>!r.result).map(r=>({raid:r,p:r.player,eye:r.eye}))
    for(const e of this.enemies) {
      if(!e.hp)continue
      const x0=e.x,z0=e.z
      const height=e.boss?bossBody.aim:e.elite?1.73:e.ground?1.38:1.49+Math.sin(this.elapsed*2.4+e.phase)*.114
      e.y=e.base+height
      e.flash=Math.max(0,e.flash-dt)
      e.alert=Math.max(0,e.alert-dt)
      // 每名哨兵每步只行动一次，优先追击能看见的最近队员。
      let target=null,d=Infinity,noise
      for(const member of targets){
        const {p,eye}=member
        const range=distance(p,e)
        if(p.sprint&&range<10)noise=p
        const detect=(e.alert?34:p.crouch?12:p.sprint?26:20)+(e.elite?3:0)+(this.map.hard?2:0)
        if(range<d&&range<detect&&(!e.boss||upper(p))&&visible(this.world.walls,e,eye)){
          target=member
          d=range
        }
      }
      if(e.boss)bossTick(target?.raid||this,e,dt,!!target)
      else if(target) {
        const {p,eye,raid}=target
        raid.alert(e)
        e.heading=Math.atan2(p.x-e.x,e.z-p.z)
        if(d>(e.ground?5.7:8.4)){
          const moved=this.enemyMotion(e,dt,p,e.elite?2.12:e.ground?2.82:2.65)
          if(!moved)this.investigate(e,dt)
        }else if(d>2.4&&e.cooldown>.46){
          const side=Math.sin(this.elapsed*1.62+e.phase)>0?1:-1
          this.enemyMotion(e,dt,{x:e.x+side*(p.z-e.z),z:e.z-side*(p.x-e.x)},1.24)
        }
        e.y=e.base+height
        raid.enemyAttack(e,dt,eye)
      } else {
        e.wind=0
        e.target=null
        if(noise)this.remember(e,noise,5)
        if(e.alert>0){
          e.cooldown=Math.max(e.elite?chargeTime:.48,e.cooldown-dt)
          this.investigate(e,dt)
        }else this.patrol(e,dt)
        e.y=e.base+height
      }
      if(e.ground){
        const stride=Math.hypot(e.x-x0,e.z-z0)
        e.gait=ease(e.gait,Math.min(1,stride/dt),11,dt)
        e.stride+=stride*4.6
      }
    }
  }
  hit(damage,from,slot='vest') {
    damage*=this.enemyDamageScale
    const p=this.player
    const gear=p.gear[slot]
    const absorbed=Math.min(gear.hp,Math.round(damage*protection[gear.level]/100))
    gear.hp-=absorbed
    if(absorbed&&!gear.hp){
      gear.level=0
      this.say(armor[slot].name+'已碎裂')
    }
    p.health=Math.max(0,p.health-damage+absorbed)
    this.events.push({type:'hurt',from,absorbed,slot})
    this.underFire=.52
    if(!p.health)this.finish('down')
  }
  explode(b,point,directSlot,direct=this){
    const range=b.target?.radius??blastRadius
    this.events.push({type:'explosion',point,radius:range})
    for(const raid of this.squad||[this]){
      if(!raid.result)raid.blastDamage(b,point,range,raid===direct?directSlot:null)
    }
  }
  blastDamage(b,point,range,directSlot){
    const p=this.player
    const center={x:p.x,y:p.y+p.height*.5,z:p.z}
    const dx=point.x-p.x,dz=point.z-p.z
    const d=Math.hypot(dx,point.y-center.y,dz)
    // 直击和溅射只结算一次。隔墙或隔着楼板时，爆炸无法传到玩家身上。
    if(!directSlot&&(d>=range||!visible(this.world.walls,point,center)))return
    const scale=directSlot?1:Math.min(1,(range-d)/(range-1))
    const from=Math.hypot(dx,dz)>.1?{x:dx,z:dz}:{x:-b.v.x,z:-b.v.z}
    this.hit(Math.max(1,Math.round(b.damage*scale)),from,directSlot||'vest')
  }
  shotsTick(dt) {
    const targets=this.squad||[this]
    for(let i=this.shots.length-1;i>=0;i--){
      const b=this.shots[i]
      const step=Math.min(dt,b.life)*b.speed
      b.life-=dt
      // 沿本帧经过的整段路径找最先撞到的表面，高速移动也不会越过薄墙。
      const pad=b.target?.16:.055
      const wall=wallDistance(this.world.walls,b,b.v,step,pad)
      let hit=Infinity,victim=null,slot=null
      for(const raid of targets){
        if(raid.result)continue
        const p=raid.player,eye=raid.eye
        const head=rayBox(b,b.v,{x:eye.x,y:eye.y-.23,z:eye.z,w:.49,h:.46,d:.49},pad)
        const body=rayBox(b,b.v,{...p,w:.71,h:p.height-.45,d:.71},pad)
        const t=Math.min(head,body)
        if(t>wall||t>=hit)continue
        hit=t
        victim=raid
        slot=head<=body?'helmet':'vest'
      }
      const travel=Math.min(wall,hit)
      b.x+=travel*b.v.x;b.y+=travel*b.v.y;b.z+=travel*b.v.z
      if(hit<=wall||wall<step||b.life<=0) {
        this.shots.splice(i,1)
        const point={x:b.x,y:b.y,z:b.z}
        if(b.target)this.explode(b,point,slot,victim)
        else{
          this.events.push({type:'impact',point,origin:b.origin,hit:!!slot})
          if(victim)victim.hit(b.damage,{x:-b.v.x,z:-b.v.z},slot)
        }
        if(this.result&&!this.squad)return
      }
    }
  }
  finish(result) {
    if(this.result)return
    this.inspection=null
    this.closeLoot()
    this.result=result
    this.events.push({type:'result',result})
  }
  heartbeat(dt){
    if(this.player.health>lowHealth||this.result){
      this.beat=this.pulse=0
      return
    }
    this.beat-=dt
    if(this.beat<=0){
      this.beat=.54+.38*this.player.health/lowHealth
      this.pulse=1
      this.events.push({type:'heartbeat'})
    }else this.pulse=Math.max(0,this.pulse-dt*2.5)
  }
  step(dt,input={}) {
    this.stepPlayer(dt,input)
    if(this.result)return
    this.enemiesTick(dt)
    this.shotsTick(dt)
    this.stepEnd(dt)
  }
  stepPlayer(dt,input={}) {
    if(this.result)return
    this.elapsed+=dt
    if(this.timeLeft<=0)return this.finish('timeout')
    if(this.opened)this.advanceSearch(dt)
    this.updateInspection(dt,input)
    // 操作面板时保持原有蹲姿，重力、治疗、敌人和撤离仍按行动时间推进。
    if(this.opened||input.browsing)input={crouch:this.player.crouch,browsing:true}
    if(input.slot)this.switchWeapon(input.slot)
    this.underFire=Math.max(0,this.underFire-dt)
    this.player.cooldown=Math.max(0,this.player.cooldown-dt)
    this.travel(dt,input)
    this.nearby=this.findInteraction()
    if(input.action)this.startAction(input.action)
    this.updateAction(dt,input)
    this.updateWeapon(dt,input)
    if(input.fire)this.fire()
  }
  stepEnd(dt){
    this.heartbeat(dt)
    if(this.result)return
    const zone=this.world.exits.find(e=>distance(e,this.player)<=e.radius)
    if(!this.powered){
      if(zone&&zone!==this.lockedZone)this.say('撤离点未通电，请先到'+this.world.lever.name+'拉闸')
      this.lockedZone=zone
      return
    }
    if(!zone && this.extracting)this.say('已离开撤离区，倒计时重置')
    this.extracting=zone
    this.extract=zone?this.extract+dt:0
    if(this.extract>=extractTime)this.finish('win')
  }
}
