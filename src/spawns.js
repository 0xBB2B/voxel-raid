import { distance, inside, random } from './util.js'
import { bossBody, free } from './physics.js'
import { inStation, powerRoom, stairs, station } from './station.js'

export const bossChance=.35

// 地形、布点和战斗分别使用独立的随机序列。每一局只在开局时布点。
export function populate(world,seed,boxes,guards){
  const {buildings,walls,exits,spawn,lever,map,roads,edge}=world
  const rng=random(seed^0x2b35731d)
  const side=()=>rng()<.5?-1:1
  const offset=range=>(2*rng()-1)*range
  const draw=pool=>pool.splice(Math.floor(rng()*pool.length),1)[0]
  const room=p=>buildings.some(b=>inside(p.x,p.z,b))
  const caches=world.caches=[],drones=world.drones=[]

  // 普通建筑左右两侧分别抽签，允许空屋和双箱，门口保留通道。
  const slots=buildings.flatMap(b=>[-1,1].map(sign=>({b,sign})))
  for(const c of boxes.filter(room)){
    const {b,sign}=draw(slots)
    const x=b.x+sign*(2.2+rng()*(b.w/2-3.64))
    caches.push({...c,x,z:b.z+offset(b.d/2-2.18)})
  }

  // 调度楼各层分别从两侧的安全位置抽取，避开柜体、楼梯和电闸。
  for(const up of [false,true]){
    const floor=boxes.filter(c=>inStation(c)&&!!c.y===up)
    const spots=floor.flatMap(c=>c.x?[c,{...c,x:-c.x}]:[c])
    for(const c of floor){
      const spot=draw(spots)
      let x=spot.x+offset(.72),z=spot.z+offset(.62)
      if(up&&spot.z===-52){x=Math.sign(x)*(12.2+rng()*2.1);z=-50.4+offset(.62)}
      if(up&&spot.z===-50){x=Math.sign(x)*(4.38+rng()*.52);z=-50.1+offset(.29)}
      if(up&&spot.x===0)x=offset(.27)
      caches.push({...c,x,z})
    }
  }

  // 在全图道路及周边空地选点。出生区和正前方的起步路段保持空旷。
  const outdoorCount=4+Math.floor(rng()*3)
  const field=()=>({x:offset(edge-9),z:offset(edge-9)})
  const total=caches.length+outdoorCount
  for(let i=0;i<800&&caches.length<total;i++){
    const p=field()
    if(distance(spawn,p)<30||Math.abs(p.x-spawn.x)<10&&p.z>spawn.z-45||
      inside(p.x,p.z,station,4)||buildings.some(b=>inside(p.x,p.z,b,3))||
      !roads.some(s=>inside(p.x,p.z,s,9))||exits.some(e=>distance(e,p)<8)||
      !free(walls,p.x,p.z,0,2.4,2.15)||caches.some(c=>distance(c,p)<14))continue
    caches.push({...p,y:0,kind:'case'})
  }

  const boss=map.hard&&random(seed^0x4ac51703)()<bossChance
  const rooms=[...buildings]
  for(const guard of guards){
    const indoor=inStation(guard),b=room(guard)?draw(rooms):null
    const sentry=indoor&&guard.base>0&&guard.elite
    const r=sentry&&boss?bossBody.radius:guard.elite?.77:guard.ground?.64:.54
    const height=sentry&&boss?bossBody.height:guard.elite?2.8:2.2
    const accessible=p=>free(walls,p.x,p.z,guard.base,height,r+.12)&&
      !caches.some(c=>c.y===guard.base&&distance(p,c)<2)&&
      !drones.some(e=>e.base===guard.base&&distance(p,e)<(indoor||b?4:12))
    for(let i=0;i<160;i++){
      const d={...guard}
      if(sentry){
        d.boss=boss
        d.x=side()*(3.3+rng()*2.75)
        d.z=lever.z-1.4+offset(.9)
      }else if(indoor){
        d.x=station.x+offset(station.w/2-1.5)
        d.z=station.z+offset(station.d/2-1.5)
        if(stairs.some(s=>inside(d.x,d.z,s,1.2))||distance(d,lever)<6||
           d.base&&inside(d.x,d.z,powerRoom))continue
      }else if(b){
        d.x=b.x+offset(b.w/2-1.55)
        d.z=b.z+offset(b.d/2-1.55)
      }else{
        Object.assign(d,field())
        if(buildings.some(s=>inside(d.x,d.z,s,1.5))||inside(d.x,d.z,station,1.5)||
          distance(d,spawn)<30||distance(d,exits[0])<5)continue
      }
      if(!accessible(d))continue
      drones.push(d)
      break
    }
  }
}
