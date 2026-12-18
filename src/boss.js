import { clamp, distance } from './util.js'
import { floorHeight, upper } from './station.js'
import { free } from './physics.js'

export const bossName='熔炉督军'
export const bossHealth=1260
const radius=1.08
const attacks=[
  {id:'salvo',name:'锁定连射',hint:'横移躲开',delay:.86},
  {id:'volley',name:'三联轰炸',hint:'离开红圈',delay:1.28},
  {id:'rush',name:'冲锋震地',hint:'远离落点',delay:1.04}
]

function begin(raid,e){
  const p=raid.player,skill=attacks[e.turn]
  e.turn=(e.turn+1)%attacks.length
  const origin={x:e.x,y:e.y,z:e.z}
  const aim={x:p.x,y:p.y+p.height*.62,z:p.z}
  const cast=e.cast={...skill,origin,aim,t:0,zones:[],fired:0}
  e.heading=Math.atan2(p.x-e.x,e.z-p.z)
  if(skill.id==='volley'){
    // 落点在蓄力开始时锁定，向左右展开。炮弹沿飞行路径碰到墙时提前引爆。
    for(const i of [0,1,-1]){
      const x=p.x+i*2.85*Math.cos(e.heading),z=p.z+i*2.85*Math.sin(e.heading)
      cast.zones.push({x,y:floorHeight+.18,z,radius:2.68})
    }
  }
  if(skill.id==='rush'){
    // 预演冲锋的每一步，让提示圈和受墙壁、机柜阻挡后的实际落点一致。
    const len=Math.min(distance(p,e),9),dx=Math.sin(e.heading),dz=-Math.cos(e.heading)
    const end={x:e.x,y:floorHeight+.18,z:e.z,radius:3.9}
    for(let d=.1;d<=len;d+=.1){
      const x=e.x+dx*d,z=e.z+dz*d
      if(Math.abs(x)>6.56||z<raid.world.lever.z-4.7||z>raid.world.lever.z+2.54||
        !free(raid.world.walls,x,z,e.base,3.23,radius))break
      end.x=x;end.z=z
    }
    cast.zones.push(end)
    cast.travel=distance(e,end)/15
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
      e.cooldown=Math.max(.38,e.cooldown)
      return
    }
    raid.alert(e)
    e.heading=Math.atan2(p.x-e.x,e.z-p.z)
    if(e.cooldown<=0)begin(raid,e)
    return
  }
  const cast=e.cast
  cast.t+=dt
  e.wind=clamp(cast.t/cast.delay,0,1)
  const elapsed=cast.t-cast.delay
  if(elapsed<0)return
  if(cast.id==='salvo'){
    while(cast.fired<5&&elapsed+1e-8>=cast.fired*.13){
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
  e.cooldown=e.hp<=e.max/2?.85:1.37
}
