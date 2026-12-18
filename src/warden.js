import * as T from 'three'
import { Blocks, group, glow, shade } from './blocks.js'
import { wardenScale } from './physics.js'

// 步行哨兵的髋部、膝关节和脚底随实际行进距离移动。
export function warden(parent,elite,boss=false) {
  const root=group(parent), chest=group(root)
  const paint=boss?0xc58b31:elite?0xe78015:0xb1322a
  const dark=0x212a35, black=0x111921, steel=0x4a5963, light=0xc8c5b8
  const u=wardenScale(elite,boss)
  root.scale.setScalar(u)
  const b=new Blocks(1.26)
  b.box(0,8.7,0,10,3.3,6.5,black)
  b.box(0,11.55,0,11.75,8.2,7.82,dark)
  b.box(0,15.47,1.3,12.3,4.05,6.2,paint)
  b.box(0,16.12,4.48,7,2.66,1,black)
  b.box(0,16.62,5.05,4.2,1.3,.52,0xff4434,-1.7)
  b.box(0,10.53,3.3,6.33,4.05,1.48,steel)
  for(let i=0;i<3;i++)b.box(0,11.02+1.03*i,4,4.53,.47,.29,black)
  b.box(0,19.39,0,6.54,1.44,5.6,black)
  b.box(0,20.32,.26,10.17,7.97,8.9,steel)
  b.box(0,22.59,1.1,10.58,5.2,8.39,dark)
  b.box(0,22.86,5.22,9.87,3.03,.63,black)
  b.box(0,23.31,5.57,8.02,1.81,.4,0xff2316,-1.4)
  b.box(0,23.62,5.85,4.18,1.27,.34,0xffb683,-1.08)
  b.box(0,26.27,.51,11.48,2.31,10.67,paint)
  b.box(0,28.5,.45,8.15,.9,8.21,paint)
  b.box(0,19.96,4.99,5.36,2.47,.76,black)
  for(const s of [-1,1]){
    b.box(5.52*s,21.82,0,1.83,4.66,4.9,black)
    b.box(6.37*s,22.87,0,1,2.59,3.26,paint)
    b.box(1.28*s,20.51,5.37,.5,1.37,.26,steel)
    b.box(4.66*s,10.26,2.64,2.97,4.2,2.96,paint)
    b.box(7.31*s,12.27,.2,3.55,7.15,5.13,black)
    b.box(7.59*s,15.59,.02,4.17,5.06,6.42,elite?steel:paint)
    b.box(7.59*s,18,3.25,2.62,.92,.29,light)
    b.box(7.19*s,12.67,4.04,4.14,4.02,7.96,steel)
    b.box(7.19*s,12.33,7.83,3.96,4.58,4.21,dark)
    b.box(7.19*s,12.82,10.76,3.43,3.67,3.36,black)
    b.box(7.19*s,13.79,12.45,1.85,1.88,.41,0xfe3e15,-1.35)
    b.box(7.19*s,16.46,9.41,3.74,.88,.86,paint)
    if(elite){
      b.box(7.15*s,19,0,5.78,4.11,6.78,paint)
      b.box(7.14*s,19.83,3.53,3.95,2.56,.49,dark)
      b.box(7.14*s,20.62,3.77,2.89,.87,.46,0xff4832,-1.4)
      b.box(4.07*s,23.4,-4.32,1.36,7.09,1.04,black)
      b.box(4.07*s,29.46,-4.32,1.36,1.72,1.04,paint)
    }
  }
  // 督军的肩部火箭巢、面甲、胸前熔炉和背部排气管。
  const pods=[]
  if(boss){
    const trim=0xffc962,hot=0xff4f12
    b.box(0,16.2,5.15,7.65,5.24,1.1,black)
    b.box(0,16.77,5.8,5.23,4.19,.68,trim)
    b.box(0,17.04,6.22,4.4,3.61,.26,0x561f13)
    for(let i=-1;i<=1;i++)b.box(i*1.35,17.33,6.49,.84,3.04,.35,hot,-1.65)
    b.box(0,25.98,5.86,11.76,1.08,1.22,trim)
    b.box(0,20,5.47,5.74,2.66,1.32,0xd7d1bb)
    for(let i=-1;i<=1;i++)b.box(i*1.57,20.47,6.17,.72,1.42,.3,black)
    for(const s of [-1,1]){
      b.box(s*5.57,25.74,.6,1.79,5.04,4.76,trim)
      b.box(s*4.67,30.7,.6,2.59,1.44,3.91,paint)
      b.box(s*8.4,19.1,-3.96,3.35,9.26,3.2,black)
      b.box(s*8.4,28.13,-3.96,3.57,1.34,3.5,trim)
      b.box(s*6.32,11.52,8.88,2.14,1.1,4.8,trim)
      b.box(s*7.16,11.68,13.51,4.25,4.83,2.32,black)
      b.box(s*7.16,12.61,14.72,2.85,3,.26,hot,-1.7)
      b.box(s*7.16,13.34,14.95,1.68,1.48,.26,0xffde7d,-1.7)
      const pod=group(chest,s*8.37,22,.1),rack=new Blocks()
      rack.box(0,0,0,5.85,5.46,7.4,dark)
      rack.box(0,5.36,0,6.17,.78,7.7,paint)
      rack.box(s*2.85,.15,0,.55,5.12,7.8,trim)
      for(const x of [-1.26,1.26])for(const y of [1.57,3.86]){
        rack.box(x,y-.94,3.82,2,1.95,.5,black)
        rack.box(x,y-.64,4.13,1.25,1.26,.4,hot,-1.25)
      }
      rack.mesh(pod,false)
      pods.push(pod)
    }
  }
  const model=b.mesh(chest,false)
  const flash=new T.Mesh(model.geometry,new T.MeshBasicMaterial({color:0xffac75,depthWrite:false,transparent:true}))
  chest.add(flash)
  const eye=glow(chest,0,24,6.87,14,0xff1800,.53)
  const heart=glow(chest,0,17.3,6,15,0xff5208,.39)
  const legs=[-1,1].map(s=>{
    const joint=group(root,s*3.39,10,0)
    const upper=new Blocks(1.2)
    upper.box(0,-5.25,0,4.12,5.51,4.46,steel)
    upper.box(0,-4.65,0,4.26,1.79,4.66,black)
    upper.mesh(joint,false)
    const shin=group(joint,0,-4.89,0)
    const lower=new Blocks(1.2)
    lower.box(0,-4.68,0,4.44,5,4.84,dark)
    lower.box(0,-2.13,1.84,4.16,3.41,2.66,paint)
    lower.box(0,-5.1,.8,5.36,2.03,6.75,black)
    lower.box(0,-4.42,3.2,4.75,1.44,2.66,steel)
    lower.mesh(shin,false)
    return {joint,shin,s}
  })
  shade(root,0,.02,0,27,20,.68)
  let cycle=0,sideStep=0,forward=1
  return (e,t)=>{
    root.visible=e.hp>0
    if(!root.visible)return
    if(boss&&e.stride){
      const dx=e.x-root.position.x,dz=e.z-root.position.z
      const length=Math.hypot(dx,dz)
      if(length>.001){
        const c=Math.cos(e.heading),s=Math.sin(e.heading)
        sideStep+=((dx*c+dz*s)/length-sideStep)*.28
        forward+=((dx*s-dz*c)/length-forward)*.28
      }
    }
    root.position.set(e.x,e.base,e.z)
    root.rotation.y=Math.PI-e.heading
    const walk=e.gait
    cycle+=e.stride
    e.stride=0
    chest.position.y=Math.cos(t*2+e.phase)*.13+Math.abs(Math.sin(cycle))*.29*walk
    chest.rotation.x=e.wind*.057-e.flash*.92
    chest.rotation.z=Math.sin(cycle)*.029*walk
    for(const leg of legs) {
      const wave=Math.sin(cycle)*leg.s
      leg.joint.rotation.x=wave*.45*walk*forward
      if(boss)leg.joint.rotation.z=-wave*.38*walk*sideStep
      leg.shin.rotation.x=Math.max(0,Math.cos(cycle)*leg.s)*.52*walk
    }
    if(boss){
      chest.rotation.z+=sideStep*.095*walk
      for(const pod of pods)pod.rotation.x=e.cast?.id==='volley'?-.36*e.wind:0
      if(e.cast?.id==='rush')chest.rotation.x+=.23*e.wind
      if(e.cast?.id==='salvo')chest.rotation.x-=.07*Math.abs(Math.sin(e.cast.t*24))
    }
    eye.material.opacity=.39+.57*e.wind
    eye.scale.setScalar(14+e.wind*11)
    heart.material.opacity=.26+.64*e.wind
    flash.visible=e.flash>0
    flash.material.opacity=e.flash*7.5
  }
}
