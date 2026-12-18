import { distance, inside, random } from './util.js'
import { free } from './physics.js'
import { inStation, stairs, station } from './station.js'

export const bossChance=.35
const outdoorCount=15

// 地形、布点和战斗分别使用独立的随机序列。每一局只在开局时布点。
export function populate(world,seed,boxes,guards){
  const {buildings,walls,exits,spawn,lever,map}=world
  const rng=random(seed^0x2b35731d)
  const side=()=>rng()<.5?-1:1
  const offset=range=>(2*rng()-1)*range
  const room=p=>buildings.find(b=>inside(p.x,p.z,b))
  const caches=world.caches=[],drones=world.drones=[]
  const outside=[]
  const entrance=boxes[0]
  caches.push({...entrance,x:side()*(1.24+rng()*.52),z:72+offset(.51)})
  const mirror=side()
  for(const c of boxes.slice(1)){
    if(inStation(c)){
      // 各楼层的候选区域避开楼梯、机柜和拉闸站位。
      let x=c.x*mirror+offset(.72),z=c.z+offset(.62)
      if(c.y&&c.z===-52){x=Math.sign(x)*(10.2+rng()*4.1);z=-50.4+offset(.62)}
      if(c.y&&c.z===-50){x=Math.sign(x)*(4.38+rng()*.52);z=-50.1+offset(.29)}
      if(c.y&&c.x===0)x=offset(.27)
      caches.push({...c,x,z})
    }else{
      const b=room(c)
      if(!b){outside.push(c);continue}
      const x=b.x+side()*(2.2+rng()*(b.w/2-3.64))
      caches.push({...c,x,z:b.z+offset(b.d/2-2.18)})
    }
  }
  // 从分散的室外区域不放回抽样。箱子四周留出能站立和开箱的空间。
  let left=outdoorCount-1
  while(left&&outside.length){
    const [c]=outside.splice(Math.floor(rng()*outside.length),1)
    for(let i=0;i<48;i++){
      const p={...c,x:c.x+offset(7),z:c.z+offset(7)}
      if(Math.abs(p.x)>86||Math.abs(p.z)>86||inside(p.x,p.z,station,4)||
        buildings.some(b=>inside(p.x,p.z,b,3))||!free(walls,p.x,p.z,0,2.4,2.15)||
        caches.some(other=>distance(other,p)<7)||distance(spawn,p)<10||
        exits.some(e=>distance(e,p)<8))continue
      caches.push(p)
      left--
      break
    }
  }

  const boss=map.hard&&random(seed^0x4ac51703)()<bossChance
  for(const guard of guards){
    const indoor=inStation(guard),b=room(guard)
    const sentry=indoor&&guard.base>0&&guard.elite
    const r=sentry&&boss?1.08:guard.elite?.77:guard.ground?.64:.54
    const accessible=p=>free(walls,p.x,p.z,guard.base,guard.elite?2.8:2.2,r+.12)&&
      !caches.some(c=>c.y===guard.base&&distance(p,c)<2)&&
      !drones.some(e=>e.base===guard.base&&distance(p,e)<3.2)
    for(let i=0;i<100;i++){
      const d={...guard}
      if(sentry){
        d.boss=boss
        d.x=side()*(3.3+rng()*2.75)
        d.z=lever.z-1.4+offset(.9)
      }else if(indoor){
        d.x=guard.x*mirror+offset(3.7)
        d.z=guard.z+offset(2.3)
        if(!inStation(d)||stairs.some(s=>inside(d.x,d.z,s,1.2))||distance(d,lever)<3)continue
      }else if(b){
        d.x=b.x+offset(b.w/2-1.55)
        d.z=b.z+offset(b.d/2-1.55)
      }else{
        d.x=guard.x+offset(10)
        d.z=guard.z+offset(10)
        if(Math.abs(d.x)>86||Math.abs(d.z)>86||room(d)||inside(d.x,d.z,station,1.5)||
          distance(d,spawn)<28||distance(d,exits[0])<5)continue
      }
      if(!accessible(d))continue
      drones.push(d)
      break
    }
  }
}
