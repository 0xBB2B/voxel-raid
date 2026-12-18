import { clamp, distance, inside } from './util.js'
import { floorHeight, powerRoom, upper } from './station.js'
import { bossBody, free, visible } from './physics.js'

export const bossName='熔炉督军'
export const bossHealth=1260
const attacks=[
  {id:'salvo',name:'锁定连射',hint:'横移躲开',delay:.68},
  {id:'volley',name:'三联轰炸',hint:'离开红圈',delay:1.08},
  {id:'rush',name:'冲锋震地',hint:'远离落点',delay:.9}
]

// 侧移和冲锋共用同一段碰撞检测，实际落点不会越过机柜、墙壁或两侧楼梯。
function endpoint(world,e,angle,length){
  const {radius,height}=bossBody,dx=Math.sin(angle),dz=-Math.cos(angle)
  const end={x:e.x,z:e.z}
  for(let i=1;i<=Math.ceil(length*6);i++){
    const d=Math.min(length,i/6),x=e.x+dx*d,z=e.z+dz*d
    if(!inside(x,z,powerRoom,-radius)||!free(world.walls,x,z,e.base,height,radius))break
    end.x=x;end.z=z
  }
  return end
}

function maneuver(raid,e,dt,clear){
  const target=e.last
  if(!e.alert||!target||!upper(target)||target.y<floorHeight-.3)return
  const gap=distance(e,target),fast=e.hp<=e.max/2
  e.heading=Math.atan2(target.x-e.x,e.z-target.z)
  if(!e.waypoint||distance(e,e.waypoint)<.1||raid.elapsed>=e.planAt){
    // 远处斜向逼近，贴身时后撤。失去视野后只追踪最后看见的位置。
    const angle=!clear ? .32 : gap>7 ? .64 : gap<3.7 ? 2.36 : 1.41
    const side=e.flank??(e.phase>Math.PI?1:-1)
    let best=-Infinity
    for(const offset of [side*angle,-side*angle,0,side*1.57,-side*1.57,Math.PI]){
      const goal=endpoint(raid.world,e,e.heading+offset,fast?3.6:3)
      const length=distance(e,goal)
      if(length<.4)continue
      const sight=visible(raid.world.walls,{...goal,y:e.y},{...target,y:target.y+1.3})
      const score=length+(sight?3:0)-Math.abs(distance(goal,target)-(clear?5.5:0))*.24
      if(score>best){best=score;e.waypoint=goal}
      if(sight&&length>=2.8)break
    }
    e.flank=-side
    e.planAt=raid.elapsed+(fast?.55:.76)
  }
  if(!e.waypoint)return
  const d=distance(e,e.waypoint)
  if(d<.01)return
  const speed=(fast?6.9:5.1)*(e.cast?.id==='volley' ? .65 : 1)
  const k=Math.min(1,dt*speed/d)
  e.x+=(e.waypoint.x-e.x)*k
  e.z+=(e.waypoint.z-e.z)*k
}

function begin(raid,e){
  const p=raid.player,skill=attacks[e.turn]
  e.turn=(e.turn+1)%attacks.length
  const origin={x:e.x,y:e.y,z:e.z}
  const aim={x:p.x,y:p.y+p.height*.62,z:p.z}
  const cast=e.cast={...skill,origin,aim,t:0,zones:[],fired:0}
  e.waypoint=null
  if(e.hp<=e.max/2)cast.delay*=.88
  e.heading=Math.atan2(p.x-e.x,e.z-p.z)
  if(skill.id==='volley'){
    // 落点在蓄力开始时锁定，向左右展开。炮弹沿飞行路径碰到墙时提前引爆。
    for(const i of [0,1,-1]){
      const x=p.x+i*2.85*Math.cos(e.heading),z=p.z+i*2.85*Math.sin(e.heading)
      cast.zones.push({x,y:floorHeight+.18,z,radius:2.68})
    }
  }
  if(skill.id==='rush'){
    const end={...endpoint(raid.world,e,e.heading,Math.min(distance(p,e),14)),y:floorHeight+.18,radius:3.9}
    cast.zones.push(end)
    cast.travel=distance(e,end)/20
  }
  raid.events.push({type:'bossCast',cast})
}

function shot(raid,origin,aim,explosive){
  const dx=aim.x-origin.x,dy=aim.y-origin.y,dz=aim.z-origin.z
  const len=Math.max(.001,Math.hypot(dx,dy,dz)),v={x:dx/len,y:dy/len,z:dz/len}
  const speed=explosive?46:600
  raid.shots.push({...origin,origin,v,speed,life:(explosive?len:55)/speed,
    damage:explosive?48:15,target:explosive?aim:null})
}

// 督军守住二层供电室。只有看清同层目标才开始蓄力，出招后玩家可转身躲到掩体后。
export function bossTick(raid,e,dt,clear){
  const p=raid.player
  if(!e.cast){
    e.cooldown=Math.max(0,e.cooldown-dt)
    if(!clear||!upper(p)||p.y<floorHeight-.3){
      e.cooldown=Math.max(.28,e.cooldown)
      maneuver(raid,e,dt,false)
      return
    }
    raid.alert(e)
    if(e.cooldown<=0)begin(raid,e)
    else maneuver(raid,e,dt,true)
    return
  }
  const cast=e.cast
  cast.t+=dt
  if(cast.id==='volley'){
    maneuver(raid,e,dt,clear)
    cast.origin={x:e.x,y:e.y,z:e.z}
  }
  e.wind=clamp(cast.t/cast.delay,0,1)
  const elapsed=cast.t-cast.delay
  if(elapsed<0)return
  if(cast.id==='salvo'){
    while(cast.fired<5&&elapsed+1e-8>=cast.fired*.1){
      shot(raid,cast.origin,cast.aim,false)
      raid.events.push({type:'hostile'})
      cast.fired++
    }
    if(cast.fired<5)return
  }else if(cast.id==='volley'){
    for(const target of cast.zones)shot(raid,cast.origin,target,true)
    raid.events.push({type:'cannon'})
  }else{
    const end=cast.zones[0]
    const k=cast.travel?Math.min(1,elapsed/cast.travel):1
    e.x=cast.origin.x+(end.x-cast.origin.x)*k
    e.z=cast.origin.z+(end.z-cast.origin.z)*k
    if(k<1)return
    raid.explode({damage:64,v:{x:Math.sin(e.heading),z:-Math.cos(e.heading)},target:end},end)
  }
  e.wind=0
  e.cast=null
  e.cooldown=e.hp<=e.max/2?.59:.94
}
