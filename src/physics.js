import { clamp, inside } from './util.js'
import { stairHeight } from './station.js'

export const radius=.34
export const wardenScale=(elite,boss)=>boss?.079:elite?.092:.075
const bossUnit=wardenScale(true,true)
export const bossBody={radius:10.4*bossUnit,height:32*bossUnit,aim:18.3*bossUnit}

export function direction(yaw, pitch) {
  const cp=Math.cos(pitch)
  return {x:Math.sin(yaw)*cp, y:Math.sin(pitch), z:-Math.cos(yaw)*cp}
}

// 射线与长方体相交的首个距离，用于遮挡、视线和命中判定。
export function rayBox(o,v,s,pad=0) {
  let near=0, far=Infinity
  const dx=s.x-o.x, dy=s.y-o.y, dz=s.z-o.z
  const rx=s.w*.5+pad, rz=s.d*.5+pad
  if(v.x===0) {if(Math.abs(dx)>rx)return Infinity}
  else {
    const a=(dx-rx)/v.x, b=(dx+rx)/v.x
    near=Math.max(near,Math.min(a,b));far=Math.min(far,Math.max(a,b))
    if(near>far)return Infinity
  }
  if(v.z===0) {if(Math.abs(dz)>rz)return Infinity}
  else {
    const a=(dz-rz)/v.z,b=(dz+rz)/v.z
    near=Math.max(near,Math.min(a,b));far=Math.min(far,Math.max(a,b))
    if(near>far)return Infinity
  }
  if(v.y===0){if(dy>pad||dy+s.h < -pad)return Infinity}
  else {
    const a=(dy-pad)/v.y,b=(dy+s.h+pad)/v.y
    near=Math.max(near,Math.min(a,b));far=Math.min(far,Math.max(a,b))
  }
  return near>far ? Infinity : near
}

// 步行哨兵的头部从下颌延伸到头盔顶，按模型尺寸和脚下楼层定位。
export function enemyHit(o,v,e,limit){
  if(e.ground){
    const u=wardenScale(e.elite,e.boss),neck=20.32*u
    const w=e.boss?20*u:e.elite?1.78:1.48
    const body=rayBox(o,v,{x:e.x,z:e.z,y:e.base,w,d:w,h:neck})
    const head=rayBox(o,v,{x:e.x,z:e.z,y:e.base+neck,w:11.48*u,d:11.48*u,h:9.08*u})
    const t=Math.min(body,head)
    if(t<limit)return {t,headshot:head<body}
    return
  }
  const t=rayBox(o,v,{x:e.x,z:e.z,y:e.y-.625,w:1.48,d:1.48,h:1.25})
  if(t>=limit)return
  // 飞行哨兵正面发光的目镜随朝向和飞行高度移动。
  const x=Math.sin(e.heading),z=-Math.cos(e.heading)
  const facing=v.x*x+v.z*z
  if(facing<0){
    const d=(.55-(o.x-e.x)*x-(o.z-e.z)*z)/facing
    const side=(o.x+v.x*d-e.x)*z-(o.z+v.z*d-e.z)*x
    const y=o.y+v.y*d-e.y
    if(d>=t&&d<limit&&Math.abs(side)<=.4&&y>=.065&&y<=.23)return {t:d,headshot:true}
  }
  return {t,headshot:false}
}

export function wallDistance(walls,o,v,limit,pad=0) {
  let nearest=v.y<0?Math.min(limit,-o.y/v.y):limit
  for(const s of walls){
    if(Math.abs(s.x-o.x)>nearest+s.w*.5+pad||Math.abs(s.z-o.z)>nearest+s.d*.5+pad)continue
    const t=rayBox(o,v,s,pad)
    if(t<nearest)nearest=t
  }
  return nearest
}
export function visible(walls,from,to) {
  const x=to.x-from.x, y=to.y-from.y, z=to.z-from.z
  const d=Math.hypot(x,y,z)
  if(d<.05)return true
  return wallDistance(walls,from,{x:x/d,y:y/d,z:z/d},d)>=d-.05
}

export function free(walls,x,z,y,height,r) {
  for(const s of walls) {
    if(y>=s.y+s.h-.0001||y+height<=s.y+.0001)continue
    if(inside(x,z,s,r))return false
  }
  return true
}

export function move(body,dx,dz,world,r,y,h) {
  const max=world.edge-r
  const x=clamp(body.x+dx,-max,max)
  if(dx&&free(world.walls,x,body.z,y,h,r))body.x=x
  const z=clamp(body.z+dz,-max,max)
  if(dz&&free(world.walls,body.x,z,y,h,r))body.z=z
}

// 只在连续台阶上允许抬脚，避免自动翻过箱子或从楼下跳到楼上。
export function walk(body,dx,dz,world,r,base,h,offset=0,grounded=true){
  const next=grounded?stairHeight(body.x+dx,body.z+dz,r):null
  const onStep=next!==null&&Math.abs(next-base)<=.251
  move(body,dx,dz,world,r,(onStep?Math.max(base,next):base)+offset,h)
  if(!onStep)return base
  const actual=stairHeight(body.x,body.z,r)
  return actual!==null&&Math.abs(actual-base)<=.251?actual:base
}

export function vertical(p,dt,world,jump) {
  if(jump&&p.grounded)p.vy=7.6
  p.vy-=21*dt
  let y=p.y+p.vy*dt
  p.grounded=false
  for(const s of world.walls){
    if(!inside(p.x,p.z,s,radius))continue
    const top=s.y+s.h
    if(p.y>=top-.0001 && y<=top) {
      p.grounded=true
      y=top
      p.vy=0
    }
    if(p.y+p.height<=s.y+.0001 && y+p.height>s.y){
      y=s.y-p.height
      p.vy=0
    }
  }
  if(y<=0){y=0;p.vy=0;p.grounded=true}
  p.y=y
}
