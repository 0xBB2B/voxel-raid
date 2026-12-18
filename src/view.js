import * as T from 'three'
import { atmosphere, Blocks, group, shade, glow, disposeTree, tint } from './blocks.js'
import { warden } from './warden.js'
import { cameraMotion } from './camera.js'
import { teamColors } from './protocol.js'
import { operator, pulseModel } from './hero.js'
import { kits, knife, pistol } from './progress.js'
import { buildEnvironment } from './environment.js'
import { crate } from './scenery.js'
import { blastRadius, emptyCache, inspectionTime } from './raid.js'
import { createInspection } from './relics.js'
import { clamp, ease, mix, random, pick } from './util.js'

function drone(parent) {
  const node=group(parent)
  const body=group(node)
  const b=new Blocks(15)
  const gunmetal=0x212935, trim=0x141924, accent=0xd4462e, plate=0x586069
  b.box(0,-.31,0,1.07,.69,.86,gunmetal)
  b.box(0,.27,0,.99,.17,.87,accent)
  b.box(0,.41,0,.78,.09,.62,plate)
  b.box(0,.02,.43,1.05,.28,.1,trim)
  b.box(0,.074,.51,.79,.146,.08,0xff3a22,-1.5)
  b.box(0,.09,.56,.19,.119,.035,0xffcf76,-1.37)
  b.box(0,-.28,.46,.44,.19,.13,plate)
  b.box(0,-.245,.55,.28,.09,.053,0x262a32)
  for(const s of [-1,1]){
    b.box(.394*s,-.28,.38,.25,.34,.27,accent)
    b.box(.386*s,-.16,.53,.13,.08,.02,0xffd5a3)
    b.box(.59*s,-.18,0,.31,.37,.51,trim)
    b.box(.789*s,-.29,0,.28,.62,.59,plate)
    b.box(.79*s,-.04,0,.29,.14,.6,accent)
    b.box(.79*s,-.36,0,.23,.12,.46,trim)
    b.box(.79*s,-.432,0,.16,.08,.26,0xff5518,-1.4)
    b.box(.5*s,.37,-.06,.098,.36,.095,gunmetal)
    b.box(.5*s,.71,-.06,.112,.11,.112,0xff5842,-1.12)
  }
  b.box(0,-.41,0,.58,.14,.59,trim)
  b.box(0,-.51,0,.42,.1,.42,0xff4720,-1.3)
  b.box(0,.04,-.51,.55,.13,.23,0xb82917)
  const base=b.mesh(body,false,true)
  const flash=new T.Mesh(base.geometry,new T.MeshBasicMaterial({color:0xffc997,transparent:true,depthWrite:false}))
  body.add(flash)
  const eye=glow(body,0,.15,.6,1.3,0xff1e05,.46)
  const engine=glow(body,0,-.56,0,.92,0xfe5718,.42)
  const shadow=shade(node,0,.002,0,2.28,1.88,.48)
  return (e,t)=>{
    node.visible=e.hp>0
    if(!node.visible)return
    node.position.set(e.x,0,e.z)
    body.position.y=e.y
    shadow.position.y=e.base+.002
    body.rotation.set(.033*Math.cos(t*3.4),Math.PI-e.heading,Math.sin(t*3.72+e.phase)*.055,'YXZ')
    eye.material.opacity=.43+e.wind*.52
    eye.scale.setScalar(1.17+e.wind*1.6)
    flash.visible=e.flash>0
    flash.material.opacity=e.flash*7
    flash.material.depthFunc=T.LessEqualDepth
    shadow.material.opacity=.65-e.y*.12
    engine.material.opacity=.48+Math.cos(t*23)*.12
  }
}

function supply(scene,c) {
  const node=group(scene,c.x,c.y,c.z)
  const b=new Blocks()
  const box=c.kind==='case'||c.kind==='safe',safe=c.kind==='safe'
  if(box) {
    crate(b,0,0,0,1.08,0,safe)
  } else {
    const color=c.kind==='boss'?0xffbe3e:c.kind==='elite'?0xe09b28:c.kind==='drop'?0x637654:0x434950
    b.box(0,.03,0,.85,.36,.6,color,16)
    b.box(0,.35,0,.77,.16,.54,tint(color,1.4),16)
    for(const s of [-1,1]) b.box(s*.23,.01,0,.113,.51,.62,0x1d232a)
    b.box(0,.22,0,.29,.08,.61,0x6fffb6,-1)
    if(c.kind==='boss')b.box(0,.5,0,.39,.14,.38,0xffcd57,-1.2)
  }
  const closed=b.mesh(node,box,true)
  let opened
  shade(node,0,.002,0,box?1.92:1.36,box?1.34:.97,.65)
  const light=glow(node,0,box?.78:.48,0,1.67,safe?0xffb838:0xffcb62,.28)
  const ring=new Blocks()
  for(const s of [-1,1])for(const j of [-1,1]){
    ring.box(s*.62,.028,j*.521,.32,.022,.04,0xffca39,-1)
    ring.box(s*.76,.028,j*.376,.04,.022,.295,0xffca39,-1)
  }
  const trim=ring.mesh(node,false,false)
  return t=>{
    const empty=emptyCache(c)
    node.visible=box||!empty
    if(box&&c.opened&&!opened){
      const lid=new Blocks()
      crate(lid,0,0,0,1.08,0,safe,true)
      opened=lid.mesh(node,false,true)
      closed.visible=false
    }
    light.visible=trim.visible=!empty
    light.material.opacity=.31+Math.sin(t*3)*.12
  }
}

function boltAction(model){
  const handle=group(model,5.15,.98,-2.24)
  const metal=new Blocks(2)
  metal.box(0,-.55,-.22,2.12,1.1,.7,0x929fae)
  metal.box(0,-.34,-1.27,.58,.68,1.85,0x555e6b)
  metal.box(0,-.77,-2.47,1.29,1.54,1.19,0x242a38)
  metal.box(0,-.48,-3.07,.79,.96,.17,0xe5c2ff,-1)
  metal.mesh(handle,false,false)

  const glove=new Blocks(2)
  glove.box(0,-2.16,0,4.27,4.32,4.56,0x252f2b)
  for(let j=0;j<4;j++)glove.box(-1.54+j,1.18,.73,.87,1.46,3.23,0x41473e)
  glove.box(1.25,-.86,1.86,1.67,2.06,1.36,0x343e3a)
  glove.box(2.28,-2.02,-.35,1.26,3.94,4.18,0x17232a)
  glove.box(9.83,-2.03,-.4,14,3.83,4.05,0x555f3e)
  glove.box(3.5,-2.06,-.4,.43,3.91,4.15,0xd6791d)
  const hand=glove.mesh(model,false,false)
  hand.scale.setScalar(.82)
  return t=>{
    const ramp=(from,to)=>T.MathUtils.smoothstep(t,from,to)
    const grip=ramp(.04,.23)-ramp(.72,.9)
    const lift=ramp(.18,.33)-ramp(.63,.76)
    const slide=ramp(.31,.46)-ramp(.5,.66)
    const angle=lift*.98
    handle.rotation.x=angle
    handle.position.x=5.15+slide*3.81
    hand.position.set(mix(7.3,handle.position.x,grip),
      mix(-2.52,.38+Math.sin(angle)*2.47,grip),
      mix(-.82,-3.64-Math.cos(angle)*2.47,grip))
    hand.rotation.set(angle*.25,.65*grip,-.79*grip,'YXZ')
    return ramp(0,.22)-ramp(.73,.96)
  }
}

function knifeView(scene,camera,node){
  const b=new Blocks(1.8)
  // 深色刀脊、浅色刃面和发光嵌条。
  b.box(0,0,0,2.1,7.52,.55,0x516675)
  b.box(-1.09,.75,0,.44,6.78,.38,0xe5faff)
  b.box(.87,0,0,.55,8.06,.66,0x243641)
  for(let j=0;j<5;j++){
    const w=2.2-j*.4
    b.box(.94-w/2,7.5+j*.48,0,w,.48,.46,0x718996)
    b.box(.86-w,7.5+j*.48,0,.38,.48,.33,0xe5faff)
  }
  b.box(.21,1.2,0,.26,6.53,.6,0x7dffe7,-1.12)
  b.box(-.52,1.23,0,.52,5.48,.58,0x94b7c7)
  for(let j=0;j<3;j++)b.box(1.16,.9+j*.76,0,.42,.43,.47,0x263840)
  b.box(0,-.54,0,4.38,.86,1.24,0x18252f)
  b.box(0,.13,0,3.94,.24,1.09,0xfc9e24)
  b.box(0,-6.7,0,1.84,6.26,1.3,0x34454b)
  b.box(0,-6.68,0,2.2,.58,1.52,0xf39821)
  b.box(.59,-5.66,.24,3.54,4.67,3.41,0x212d30)
  for(let i=0;i<4;i++){
    b.box(-.96,-5.34+i*1.07,.57,2.06,.94,2.78,0x3a4948)
    b.box(-1.76,-5.15+i*1.07,1.18,.73,.6,1.62,0x596557)
  }
  b.box(.72,-2.52,1.86,2.76,1.35,.96,0x4a5757)
  b.mesh(node,false,false)
  node.scale.setScalar(.031)
  // 刀和手掌一起转动，袖口跟随掌根，前臂指向画面右下方的肘部。
  const arm=group(scene)
  const sleeve=new Blocks(1.8)
  sleeve.box(0,0,0,3.04,2.68,3.04,0x212d30)
  sleeve.box(0,1.78,0,4.18,2.02,4.18,0x202d32)
  sleeve.box(0,3.8,0,4.04,24,4.04,0x536040)
  sleeve.box(0,4.14,0,4.13,.33,4.13,0x343f33)
  sleeve.mesh(arm,false,false)
  arm.scale.copy(node.scale)
  const up=new T.Vector3(0,1,0),direction=new T.Vector3()
  return {scene,camera,update(p,action,_dt,shake,swing){
    const t=swing?swing.t/swing.duration:0
    const ramp=(start,end)=>T.MathUtils.smoothstep(t,start,end)
    const cut=ramp(.14,.48)-ramp(.51,1),lift=ramp(0,.15)-ramp(.15,.38)
    const reach=Math.sin(t*Math.PI),narrow=clamp(1-camera.aspect,0,.65)
    const lower=action?Math.sin(action.t/action.duration*Math.PI):0
    const bob=shake?Math.sin(p.walk)*Math.min(1,p.speed*.2)*.012:0
    node.position.set((.26-.25*narrow)*(1-1.58*cut)+.052*lift,
      -.198-.17*narrow+.08*reach+.057*lift-.23*lower+bob,-.64-.26*narrow-.09*reach)
    node.rotation.set(-.32-.38*reach,.17-.53*cut,.73-.69*lift+.79*cut-.45*lower,'YXZ')
    node.updateMatrix()
    arm.position.set(1.76,-4.32,.51).applyMatrix4(node.matrix)
    direction.set(.5-.21*narrow,-.49-.13*narrow,-.24).sub(arm.position)
    arm.quaternion.setFromUnitVectors(up,direction.normalize())
  }}
}

function handsView(kit) {
  const scene=new T.Scene()
  const camera=new T.PerspectiveCamera(59,1,.008,10)
  const light=new T.DirectionalLight(0xffecd0,2.99)
  light.position.set(-2,4,-3)
  const amb=new T.HemisphereLight(0xe2f2ff,0xbeb9ac,2.08)
  scene.add(light,amb)
  const node=group(scene)
  if(kit===knife)return knifeView(scene,camera,node)
  const model=group(node)
  model.rotation.y=-Math.PI/2
  model.scale.setScalar(.037)
  const compact=kit===pistol
  pulseModel(model,kit.id,true)
  const bolt=kit.bolt?boltAction(model):null
  const b=new Blocks(2)
  b.box(-7.73,-3.58,.44,4.37,3.66,4.85,0x2b3737)
  for(let i=0;i<4;i++)b.box(-9.2+i,-2.31,2.67,.87,3.05,1.23,0x363b36)
  b.box(-7.72,-3.78,1.19,4.66,1.26,4.78,0x151f27)
  b.at(-7.9,-3.54,1.14,-.69,0,-.88,p=>{
    p.box(0,-12,0,4.66,12,5.22,0x555f3e)
    p.box(0,-4.28,0,4.72,1.57,5.27,0x252e2b)
    p.box(0,-2.38,0,4.7,.45,5.26,0xeb7616)
  })
  if(compact){
    b.mesh(model,false,false).position.set(8.84,-1.05,0)
    const glove=new Blocks(2)
    glove.box(3.51,-6.38,-.82,4.27,4.32,4.56,0x252f2b)
    glove.mesh(model,false,false)
  }else{
    if(!bolt)b.box(7.3,-4.68,-.82,4.27,4.32,4.56,0x252f2b)
    b.mesh(model,false,false)
  }
  const flash=glow(model,compact?-10:-17,.33,0,compact?6.8:10.42,compact?0x74ebff:0xffb139,.92)
  const blast=new Blocks()
  blast.box(-17.71,-.25,0,2.14,1.16,1.16,0xffe396,-1.4)
  blast.box(-19.66,.05,0,2.72,.54,.54,0xffaa37,-1.29)
  const flare=blast.mesh(model,false,false)
  if(compact)flare.position.x=7
  let recoil=0
  return { scene,camera, fire(){recoil=[1,.78,1.61,.86][kit.id]}, update(p,action,dt,shake) {
    node.visible=kit.id!==2||p.aim<.86
    const sway=shake?Math.min(1,p.speed*.19)*(1-p.aim*.8):0
    const cycling=action?.type==='bolt'
    const tilt=bolt?bolt(cycling?action.t/action.duration:0):0
    const f=action&&!cycling?Math.sin(action.t/action.duration*Math.PI):0
    const reload=action?.type==='reload'?f:0
    const other=action&&action.type!=='reload'?f:0
    const offset=clamp(.216*camera.aspect,.126,.286)
    const narrow=clamp((1.3-camera.aspect)*.86,0,.78)
    node.position.set(mix(offset,0,p.aim)+Math.sin(p.walk)*sway*.018+reload*.096-tilt*(offset+.045),
      mix(-.265-.23*narrow,compact?-.14:-.1674,p.aim)+Math.cos(p.walk*2)*sway*.016-.17*f+.011*recoil+tilt*(.025+.14*narrow),
      mix(-.687-.225*narrow,-.683-.18*narrow,p.aim)+.056*recoil+.075*f-.16*tilt)
    node.rotation.set(recoil*.064-mix(.039+.08*narrow,0,p.aim)+.37*reload-.78*other,
      (.18-.096*narrow)*(1-p.aim)+.017*sway*Math.sin(p.walk)-.4*tilt,
      -.04*(1-p.aim)+reload*.97-.23*other+.24*tilt,'YXZ')
    flare.visible=flash.visible=recoil>.48
    flash.material.opacity=recoil
    recoil=ease(recoil,0,15,dt)
  }}
}

function effects(scene) {
  const rand=random(917)
  const sparks=[]
  const pools=[]
  const geo=new T.BoxGeometry(1,1,1)
  const palette=[0xffc143,0xfff7bb,0xff7234,0x252f35,0x60fff9,0xff3920,0xe49cff].map(c=>new T.MeshBasicMaterial({color:c}))
  function acquire(position,size,life,idx) {
    const node=pools.pop()||new T.Mesh(geo,palette[idx])
    node.material=palette[idx]
    node.scale.setScalar(size);node.position.copy(position)
    node.rotation.set(0,0,0)
    scene.add(node)
    const fx={node,v:new T.Vector3(),life,size}
    sparks.push(fx)
    return fx
  }
  function burst(point,n) {
    for(let j=0;j<n;j++) {
      const size=(n>12?.16:.065)*(.4+rand())
      const fx=acquire(point,size,.18+rand()*.39,pick(rand,[0,1,2,3,3]))
      fx.v.set((rand()-.5)*6,rand()*4,(rand()-.5)*6)
    }
  }
  const zAxis=new T.Vector3(0,0,1),direction=new T.Vector3()
  function trace(start,end,width,life,color,clearance=0){
    const length=direction.subVectors(end,start).length()-clearance
    if(length<=0)return
    const beam=acquire(start,width,life,color)
    direction.normalize()
    beam.node.position.addScaledVector(direction,length*.5)
    beam.node.scale.z=length
    beam.node.quaternion.setFromUnitVectors(zAxis,direction)
    beam.fixed=true
  }
  function circle(inner,outer,color){
    const material=new T.MeshBasicMaterial({color,transparent:true,depthWrite:false,side:T.DoubleSide})
    const mesh=new T.Mesh(new T.RingGeometry(inner,outer,64),material)
    mesh.rotation.x=-Math.PI/2
    scene.add(mesh)
    return mesh
  }
  const zones=[],flashes=[],shells=[]
  function targets(raid){
    let count=0
    for(const target of raid.blastTargets()){
      if(!zones[count]){
        const fill=circle(0,blastRadius,0xff2518)
        const rim=circle(blastRadius-.15,blastRadius,0xff4928)
        const pulse=circle(.95,1,0xffc07c)
        zones.push({fill,rim,pulse})
      }
      const {fill,rim,pulse}=zones[count++]
      const radius=target.radius??blastRadius
      fill.scale.setScalar(radius/blastRadius)
      rim.scale.setScalar(radius/blastRadius)
      const t=raid.elapsed*2.5%1
      for(const mesh of [fill,rim,pulse]){
        mesh.visible=true
        mesh.position.set(target.x,target.y-.145,target.z)
      }
      fill.material.opacity=.16+.09*Math.sin(t*6.28)
      rim.material.opacity=.97
      pulse.material.opacity=.88*(1-t)
      pulse.scale.setScalar(radius*t)
    }
    for(;count<zones.length;count++){
      const {fill,rim,pulse}=zones[count]
      fill.visible=rim.visible=pulse.visible=false
    }
  }
  function explode(point,radius){
    let fx=flashes.find(f=>f.life<=0)
    if(!fx){
      fx={wave:circle(.9,1,0xffab48),flash:glow(scene,0,0,0,3.5,0xff8028,1)}
      flashes.push(fx)
    }
    fx.life=.42
    fx.radius=radius
    fx.wave.position.copy(point)
    fx.flash.position.copy(point)
    for(let i=0;i<42;i++){
      const piece=acquire(point,.08+rand()*.24,.28+rand()*.45,pick(rand,[0,1,2,2,3,5]))
      const angle=rand()*Math.PI*2,speed=2+rand()*7
      piece.v.set(Math.cos(angle)*speed,rand()*6,Math.sin(angle)*speed)
    }
  }
  function shell(){
    const obj=group(scene)
    for(let i=0;i<5;i++){
      const block=new T.Mesh(geo,palette[i===0?1:i<3?2:5])
      block.position.z=-i*.36
      block.scale.setScalar(.35-i*.06)
      obj.add(block)
    }
    glow(obj,0,0,0,2.3,0xff5510,1)
    return obj
  }
  return {
    event(e,camera) {
      if(e.type==='fire'){
        if(e.hit||e.point.y<2)burst(e.point,e.kill?29:5)
        const start=new T.Vector3(.19,-.13,-.9).applyQuaternion(camera.quaternion).add(camera.position)
        trace(start,e.point,e.kit===2?.055:.025,.06,e.kit===2?6:e.kit===1?4:1)
      }
      if(e.type==='allyFire')trace(e.origin,e.point,e.kit===2?.044:.021,.079,1)
      if(e.type==='slash')burst(e.point,e.kill?23:8)
      if(e.type==='impact'){
        if(e.origin)trace(e.origin,e.point,.015,.095,2,e.hit?1.2:0)
        if(!e.hit)burst(e.point,4)
      }
      if(e.type==='explosion')explode(e.point,e.radius)
      if(e.type==='bossCast'&&e.cast.id==='salvo')trace(e.cast.origin,e.cast.aim,.034,e.cast.delay,5,.42)
    },
    tick(dt,raid) {
      for(let j=sparks.length-1;j>=0;j--){
        const fx=sparks[j]
        fx.life-=dt
        if(fx.life<=0) {
          scene.remove(fx.node)
          pools.push(fx.node)
          sparks.splice(j,1)
        }else if(!fx.fixed) {
          fx.v.y-=dt*11
          fx.node.position.addScaledVector(fx.v,dt)
          fx.node.rotation.y+=dt*5
          fx.node.scale.setScalar(Math.min(1,fx.life*7)*fx.size)
        }
      }
      targets(raid)
      for(const fx of flashes){
        if(fx.life<=0)continue
        fx.life-=dt
        const t=Math.max(0,fx.life/.42)
        fx.wave.visible=fx.flash.visible=t>0
        fx.wave.scale.setScalar(fx.radius*(1-t*t))
        fx.wave.material.opacity=t
        fx.flash.scale.setScalar(2+4*(1-t))
        fx.flash.material.opacity=t*t
      }
      let count=0
      for(const shot of raid.shots)if(shot.target){
        const obj=shells[count++]??=shell()
        obj.visible=true
        obj.position.copy(shot)
        obj.quaternion.setFromUnitVectors(zAxis,direction.copy(shot.v))
        obj.rotateZ(raid.elapsed*12)
      }
      for(;count<shells.length;count++)shells[count].visible=false
    },
    dispose(){geo.dispose();palette.forEach(m=>m.dispose())}
  }
}

// 肩、肘和握把都在上身的局部坐标中，举枪和探头时手臂跟着握把走。
function combatArm(upper,side,color){
  const shoulder=new T.Vector3(side*8.6,24.2,0)
  const elbow=new T.Vector3(),grip=new T.Vector3(),direction=new T.Vector3()
  const axis=new T.Vector3(0,0,1)
  const sleeve=new Blocks(),cuff=new Blocks()
  sleeve.box(0,0,4.8,5.9,6.7,10.7,0x616944)
  sleeve.box(0,0,3.5,6.25,7.05,2.2,color,-1)
  sleeve.box(0,0,8.9,6.05,6.8,2.3,0x313a30)
  cuff.box(0,0,4.5,4.8,5,10,0x535c3e)
  cuff.box(0,0,7,5,5.16,2,0x263039)
  cuff.box(0,0,9.5,4.2,4.35,3.1,0x151d25)
  const arm=sleeve.mesh(upper),wrist=cuff.mesh(upper)
  function join(mesh,a,b){
    direction.subVectors(b,a)
    mesh.position.copy(a)
    mesh.scale.z=direction.length()*.1
    mesh.quaternion.setFromUnitVectors(axis,direction.normalize())
  }
  return (hands,kit,aim)=>{
    const blade=kit===knife.id,compact=kit===pistol.id
    if(blade)grip.set(side<0?0:13,side<0?0:-2,side<0?9:4)
    else if(compact)grip.set(side*.94,-5.4,side<0?6:8.1)
    else grip.set(side*.7,-4.15,side<0?8:19)
    grip.applyQuaternion(hands.quaternion).add(hands.position)
    elbow.set(side*(10.2-aim),14.4+aim*4+(grip.y-17)*.36,Math.max(1,grip.z*.47))
    join(arm,shoulder,elbow)
    join(wrist,elbow,grip)
  }
}

function teammate(scene,ally){
  const {obj,legs,upper,head,hands,device,equip,animate}=operator(scene,true)
  const band=new Blocks()
  const color=Number.parseInt(teamColors[ally.id].slice(1),16)
  const arms=[-1,1].map(side=>combatArm(upper,side,color))
  band.box(0,19,-6.2,11,1.8,2.6,color,-1)
  band.mesh(upper)
  device.position.set(0,0,12)
  device.rotation.set(0,Math.PI/2,0)
  const blade=new Blocks()
  blade.box(0,5.6,9,1.1,7.3,1.7,0xd2e0e1)
  blade.box(0,2,9,1.24,.78,4,0x596270)
  blade.box(0,-.25,9,1.1,4,1.1,0x151d25)
  const steel=blade.mesh(hands)
  const muzzle=group(hands)
  const flash=glow(muzzle,0,0,0,11,0xffad37,.85)
  const spark=new Blocks()
  spark.box(0,0,1.25,1.4,1.4,3.4,0xffe499,-1.6)
  spark.box(0,0,3.8,.62,.62,2.5,0xffb740,-1.4)
  spark.mesh(muzzle,false,false)
  muzzle.visible=false
  let last,walk=ally.walk,motion=0,kick=0
  function update(t,dt,follow,eye){
    obj.visible=!ally.result&&ally!==follow&&Math.hypot(eye.x-ally.x,eye.z-ally.z,eye.y-ally.y-1)>.71
    if(!obj.visible){kick=0;return}
    const key=ally.kit+'-'+ally.helmet+'-'+ally.vest
    if(key!==last){
      last=key
      equip(ally.kit,{helmet:{level:ally.helmet},vest:{level:ally.vest}})
      steel.visible=ally.kit===knife.id
      muzzle.position.set(0,-.74,ally.kit===pistol.id?17.8:ally.kit===2?31:28.6)
      flash.material.color.set(ally.kit===pistol.id?0x74ebff:0xffad37)
    }
    animate(t)
    obj.position.set(ally.x,ally.y,ally.z)
    obj.rotation.y=Math.PI-ally.yaw
    obj.scale.set(.041,.043,.041)
    const crouch=clamp((1.56-ally.eye)/.63,0,1)
    upper.position.y-=crouch*12
    upper.position.x=-ally.lean*8
    upper.rotation.z+=ally.lean*.16
    const aim=ally.aim,phase=Math.sin((ally.phase||0)*Math.PI)
    const reload=ally.motion==='reload'?phase:0,bolt=ally.motion==='bolt'?phase:0
    const lower=ally.motion==='switch'||ally.motion==='heal'||ally.motion==='pull'?phase:0
    const slash=ally.motion==='swing'?Math.sin(Math.pow(ally.phase,.63)*Math.PI):0
    head.rotation.set(-ally.pitch*.72+.09*aim,.04-.12*aim,-.12*aim)
    hands.position.set(steel.visible?-6:-3.9+2.5*aim,20.8+7.5*aim-3*lower-1.7*reload,4.6-1.4*kick+4*slash)
    hands.rotation.set(-ally.pitch+.115*(1-aim)-.115*kick+.49*lower+.22*bolt-.27*reload-.47*slash,
      .06*(1-aim)+.1*bolt+.82*slash,-.045*(1-aim)+.56*reload+.19*bolt-.74*slash,'YXZ')
    for(const arm of arms)arm(hands,ally.kit,aim)
    muzzle.visible=!steel.visible&&kick>.42
    flash.material.opacity=kick
    kick=ease(kick,0,17,dt)
    motion=ease(motion,Math.min(1,Math.abs(ally.walk-walk)/Math.max(.001,dt)*.14),15,dt)
    walk=ally.walk
    legs.forEach((leg,i)=>{
      const stride=Math.sin(walk)*(i?1:-1)*motion
      leg.scale.y=1-.65*crouch
      leg.position.y=Math.max(0,stride)*2.1
      leg.position.z=(i?-1.39:1.35)+stride*5
      leg.rotation.x=-stride*.27
    })
  }
  return {id:ally.id,update,
    fire(){kick=ally.kit===2?1.45:ally.kit===1?.78:1},
    origin(){if(obj.visible&&muzzle.visible)return muzzle.getWorldPosition(new T.Vector3())}
  }
}

export function createView(raid) {
  let source=raid,motion=cameraMotion(raid)
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(72,1,.055,230)
  const {sun,sky}=atmosphere(scene,{winter:raid.map.winter})
  sun.shadow.autoUpdate=false
  const environment=buildEnvironment(scene,raid.world)
  const weapons=raid.online?[...kits,knife]:[raid.primary,pistol,knife].filter(Boolean)
  const models=new Map(weapons.map(kit=>[kit,handsView(kit)]))
  let hands=models.get(raid.kit)
  const fx=effects(scene)
  let inspection
  const enemies=raid.enemies.map(e=>e.ground?warden(scene,e.elite,e.boss):drone(scene))
  const allies=raid.teammates?.map(a=>teammate(scene,a))
  const traces=[]
  const crates=[]
  let lastShadowX=Infinity,lastShadowZ=Infinity
  const rng=random(7471)
  let snow
  if(raid.map.winter){
    const b=new Blocks()
    for(let i=0;i<640;i++){
      const s=.017+rng()*.041
      b.box((rng()-.5)*32,rng()*19,(rng()-.5)*32,s,s,s,0xf1fcff,-1)
    }
    snow=b.mesh(scene,false,false)
  }
  return {
    scene,camera,sun,capture(){motion.capture()},
    resize(w,h){
      camera.aspect=w/h
      for(const model of models.values()){
        model.camera.aspect=camera.aspect
        model.camera.fov=59+26*clamp(1-w/h,0,.66)
        model.camera.updateProjectionMatrix()
      }
      camera.updateProjectionMatrix()
      lastShadowX=Infinity
    },
    event(e) {
      if(e.type==='trigger'||e.type==='fire'&&!e.previewed)models.get(kits[e.kit])?.fire()
      if(e.type==='allyFire'){
        const shooter=allies?.find(a=>a.id===e.by)
        shooter?.fire()
        traces.push({shooter,event:e})
        return
      }
      fx.event(e,camera)
    },
    update(dt,steady,alpha){
      const r=raid.watching||raid,p=r.player,t=raid.playTime??r.elapsed
      if(source!==r){
        source=r
        motion=cameraMotion(r)
        lastShadowX=Infinity
      }
      const aspect=camera.aspect
      const pose=motion.sample(r.spectator?1:alpha,dt,steady,aspect<.85?85:72)
      if(pose.fov!==camera.fov){camera.fov=pose.fov;camera.updateProjectionMatrix()}
      camera.position.set(pose.x,pose.y,pose.z)
      camera.rotation.set(pose.pitch,-pose.yaw,pose.roll,'YXZ')
      camera.updateMatrixWorld()
      if(Math.abs(lastShadowX-p.x)>5||Math.abs(lastShadowZ-p.z)>5){
        lastShadowX=Math.round(p.x);lastShadowZ=Math.round(p.z)
        sun.position.set(lastShadowX-27,44,lastShadowZ+23)
        sun.target.position.set(lastShadowX,0,lastShadowZ)
        sun.shadow.needsUpdate=true
      }
      sky.position.copy(camera.position)
      const pull=r.action?.type==='pull'?r.action.t/r.action.duration:0
      environment(t,p.yaw,r.extracting,dt,r.powered,pull)
      if(snow)snow.position.set(p.x+Math.sin(t*.7),-2-(t*1.61)%7,p.z)
      enemies.forEach((fn,i)=>fn(raid.enemies[i],t))
      allies?.forEach(a=>a.update(t,dt,raid.follow,pose))
      for(const {shooter,event} of traces)fx.event({...event,origin:shooter?.origin()||event.origin},camera)
      traces.length=0
      while(crates.length<raid.caches.length)crates.push(supply(scene,raid.caches[crates.length]))
      crates.forEach(fn=>fn(t))
      const change=r.switching
      const progress=change?change.t/change.duration:1
      const lower=change?Math.sin(progress*Math.PI):0
      hands=models.get(progress<.5?change.prev:r.kit)
      hands.scene.position.y=-lower*.82
      hands.scene.rotation.z=-lower*.38
      hands.update(pose,r.action,dt,!steady,r.swing)
      this.aim=pose.aim
      if(r.inspection){
        inspection??=createInspection()
        inspection.update(r.inspection.id,r.inspection.elapsed/inspectionTime,aspect)
      }
      fx.tick(dt,r)
    },
    draw(renderer){
      renderer.render(scene,camera)
      renderer.autoClear=false
      renderer.clearDepth()
      const foreground=source.inspection?inspection:hands
      renderer.render(foreground.scene,foreground.camera)
      renderer.autoClear=true
    },
    dispose(){
      sun.shadow.dispose()
      disposeTree(scene)
      for(const model of models.values())disposeTree(model.scene)
      if(inspection)disposeTree(inspection.scene)
      fx.dispose()
    }
  }
}
