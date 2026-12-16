import * as T from 'three'
import { Blocks, group } from './blocks.js'
import { items } from './progress.js'

const gold=0xf5ab30, brass=0x9a5522, ivory=0xffe294, black=0x17212f, steel=0x566e8e, silver=0xb9d8e9
const tau=2*Math.PI

function jewel(parent,rings,sides,palette){
  const vertices=[],colors=[]
  const triangle=(a,b,c,index)=>{
    vertices.push(...a,...b,...c)
    const color=new T.Color(palette[index%palette.length])
    for(let i=0;i<3;i++)colors.push(color.r,color.g,color.b)
  }
  const point=([y,r,offset],i)=>{
    const a=(i+offset)*tau/sides
    return [Math.sin(a)*r,y,Math.cos(a)*r]
  }
  for(let j=1;j<rings.length;j++)for(let i=0;i<sides;i++){
    const lo=rings[j-1],hi=rings[j],a=point(lo,i),b=point(lo,i+1),c=point(hi,i),d=point(hi,i+1)
    const shade=(i*7+j*3+Math.floor(i/2))
    if(lo[1])triangle(a,b,c,shade)
    if(hi[1])triangle(c,b,d,shade+2)
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  geo.computeVertexNormals()
  const crystal=new T.Mesh(geo,new T.MeshPhongMaterial({vertexColors:true,flatShading:true,shininess:45,specular:0xaccfff,side:T.DoubleSide}))
  parent.add(crystal)
  return crystal
}

function solarCore(root){
  const frame=new Blocks(2),fire=0xff4b20
  for(let i=0;i<8;i++){
    frame.at(0,0,0,0,0,i*tau/8,b=>{
      b.box(0,7.5,0,6.6,1.9,4.1,black)
      b.box(0,8,0,5.6,1.64,4.52,i%2?brass:0xc33723)
      b.box(0,8.27,0,4.01,.58,4.68,fire,-1.12)
      b.box(0,9.56,0,3.2,.66,3.5,steel)
      for(const s of [-1,1])b.box(s*2.39,8.4,0,.56,.6,4.69,ivory)
    })
  }
  frame.mesh(root)
  const orbit=group(root),coil=new Blocks(2)
  for(let i=0;i<12;i++)coil.at(0,0,0,0,0,i*tau/12,b=>{
    b.box(0,5.47,0,3.35,1.33,1.58,gold)
    b.box(0,5.63,0,1.65,.82,1.84,ivory,-1.28)
  })
  coil.mesh(orbit)
  const nucleus=jewel(root,[[-4.7,0,0],[-1.2,3.6,0],[1.6,3.25,.5],[4.7,0,0]],6,[0xfd2b13,0xffbf31,0xfff6bd,0xff6113])
  return t=>{
    orbit.rotation.set(.47*Math.cos(t*1.6),t*1.2,Math.sin(t)*.22)
    nucleus.rotation.set(.45,t*-.89,.62)
    nucleus.scale.setScalar(1+.041*Math.sin(t*3.1))
  }
}

function tide(root){
  const b=new Blocks(2),aqua=0x5ffbff
  for(let i=-6;i<=6;i++){
    b.at(0,-.5,0,0,0,i*Math.PI/9,p=>{
      p.box(0,-8.3,0,2.86,1.24,2.45,steel)
      p.box(0,-8.15,0,2.49,.87,2.76,silver)
      if(i%2===0)p.box(0,-8,0,.9,.69,2.9,aqua,-1.3)
    })
  }
  for(const side of [-1,1]){
    b.box(6.16*side,3.42,0,1.66,1.44,1.9,ivory)
    b.box(6.16*side,4.83,0,.9,1.34,1.08,aqua,-1.18)
    b.box(3.6*side,-8.86,0,1.48,2.25,2.01,gold)
  }
  b.box(0,-9.67,0,8.75,1.33,4.6,silver)
  b.box(0,-10.11,0,9.67,.64,5.55,steel)
  b.mesh(root)
  const drop=jewel(root,[[-6.71,0,0],[-5.04,4.09,0],[-1.42,5.21,.5],[2.1,3.61,0],[8.75,0,.5]],9,
    [0x123eab,0x369cfb,0x94fffd,0x089bc8,0x154dd2,0x49ebff,0x97dafa])
  return t=>{
    drop.rotation.y=t*.44
    drop.position.y=Math.sin(t*2)*.26
  }
}

function heart(root){
  const b=new Blocks(2),reds=[0x7a1130,0xbd1736,0xe82847,0xff4868,0xff8d9c]
  const outline=[1,2,3,4,5,6,7,8,8,8,8,7,6,5]
  for(let j=0;j<outline.length;j++){
    const edge=outline[j],notch=Math.max(0,j-10)
    for(let x=-edge;x<edge;x++){
      const d=Math.abs(x+.5)
      if(d<notch)continue
      const border=d>edge-1||d<notch+1&&j>=10||j===13
      const depth=border?3.88:5.45+Math.min(4,Math.floor(Math.min(edge-d,14-j)))
      const shade=Math.max(0,Math.min(4,Math.floor((j+2)/4)-(x>0?1:0)+(x+j*5)%3))
      b.box(x+.5,j-7,0,1,1,depth,border?(x<0?ivory:gold):reds[shade])
      if(!border&&x===-1+(j%4===0?1:0))b.box(x+.5,j-7,0,.51,.99,depth+.15,gold)
    }
  }
  for(const z of [-4.95,4.95]){
    b.box(-4,1.51,z,.69,3.09,.4,0xffebdf,-1.2)
    b.box(-4,2.68,z,2.9,.65,.42,0xffebdf,-1.2)
  }
  b.box(0,-8.26,0,2.43,1.4,3.53,brass)
  b.box(0,-9.22,0,1.6,1.06,2.3,ivory)
  b.mesh(root)
}

function crown(root){
  const b=new Blocks(2)
  for(let i=0;i<8;i++){
    const tall=i%2===0
    b.at(0,0,0,tau*i/8,0,0,p=>{
      p.box(0,-6.2,7.38,6.38,3.46,1.7,brass)
      p.box(0,-5.87,7.42,6.33,2.68,1.84,gold)
      p.box(0,-5.09,7.5,5.78,1.24,2.07,0x85233b)
      for(const dy of [-6.4,-3.21])p.box(0,dy,7.52,6.46,.7,2.2,ivory)
      for(const x of [-2.14,2.14])p.box(x,-4.89,8.54,.77,.86,.54,ivory)
      p.box(0,-5.5,8.5,2.04,2.05,.91,brass)
      p.box(0,-5.21,8.85,1.45,1.47,.82,0x32efba,-1.08)
      const n=tall?6:4
      for(let k=0;k<n;k++)p.box(0,-2.5+k*1.24,7.35+k*.2,5.72-k*(4.36/n),1.3,1.76,k%2?gold:0xfcc355)
      p.box(0,-1.5,8.65,1.42,tall?3.93:2,1,brass)
      p.box(0,-1.21,9.2,.87,tall?3.17:1.53,.6,0x29cea1,-1.07)
      p.box(0,n*1.24-2.86,7.34+n*.2,2,1.56,2.04,ivory)
    })
  }
  b.mesh(root)
}

function pulse(root){
  const b=new Blocks(2),mint=0x57ffbc,cream=0xf3e1bf
  b.box(0,-7,0,14,14,8.31,steel)
  b.box(0,-6,0,14.35,12,8.62,cream)
  b.box(0,-7.26,0,14.58,1.9,8.93,0xea642d)
  b.box(0,-5.32,0,14.6,.42,8.91,black)
  b.box(-.87,-1.46,4.42,10,6.55,1.03,steel)
  b.box(-.87,-1.01,5,9,5.63,.4,0x103033)
  for(let i=0;i<3;i++)b.box(5,3.37-i*1.27,4.45,1.6,.74,.64,i===0?mint:0xff8131,-1.12)
  for(let i=0;i<7;i++)b.box(-5.12+i*.83,-4.37,4.4,.48,1.97,.42,black)
  for(let i=0;i<2;i++){
    b.box(2.04+i*2.91,-4.23,4.57,1.96,2.03,1.21,steel)
    b.box(2.04+i*2.91,-3.91,5.1,1.32,1.41,.83,i?0xff7033:0x8da1b8)
  }
  for(const s of [-1,1]){
    b.box(3.78*s,7,0,1.4,2.52,2.05,black)
    b.box(5.25*s,-8.03,0,2,1,7.66,black)
  }
  b.box(0,9.18,0,8.87,1.24,2.16,black)
  b.box(0,9.57,0,6.52,.88,2.24,steel)
  b.box(0,-1.76,-4.45,5.41,1.66,.42,0xdb5231)
  b.box(0,-3.6,-4.47,1.66,5.41,.42,0xdb5231)
  for(let j=0;j<24;j++){
    const a=j*Math.PI/23
    b.box(7.4+2.74*Math.sin(a),-2.24+5.78*Math.cos(a),.24+1.36*Math.sin(a),1.34,.97,1.37,j%3===0?steel:black)
  }
  const wave=[0,0,0,.62,-.61,1.85,-1.36,.35,0,0,0,.85,0,0,0]
  wave.forEach((v,i)=>b.box(-4.9+i*.57,1.66+Math.min(v,wave[i-1]||0),5.24,.6,Math.abs(v-(wave[i-1]||0))+.26,.16,mint,-1.12))
  b.mesh(root)
  const sweep=new Blocks()
  sweep.box(0,-.65,5.36,.19,4.91,.16,0x72ffdc,-1)
  const line=sweep.mesh(root)
  return t=>line.position.x=-5.11+(t*.56%1)*8.49
}

export function relicModel(parent,id){
  const root=new T.Group(),body=group(root)
  const build={core:solarCore,tide,heart,crown,pulse}[items[id].art]
  const animate=build(body)
  const bounds=new T.Box3().setFromObject(body)
  const size=bounds.getSize(new T.Vector3())
  body.position.sub(bounds.getCenter(new T.Vector3()))
  root.scale.setScalar(2/Math.max(size.x,size.y,size.z))
  parent.add(root)
  return {root,animate,bottom:-size.y*root.scale.y/2}
}

export function exhibitLights(scene){
  const main=new T.DirectionalLight(0xffedda,2.63)
  main.position.set(-3,5,4)
  const rim=new T.DirectionalLight(0x8ddcff,2.08)
  rim.position.set(3,3,-3)
  scene.add(main,rim,new T.HemisphereLight(0xf4fbff,0xbcb1e5,1.86))
}

function inspectionGlove(parent,side){
  const wrist=group(parent)
  const b=new Blocks(6),cloth=0x38443e,pad=0x212d30
  b.box(0,-.28,0,.56,.34,.95,cloth)
  b.box(0,-.24,.38,.53,.22,.44,pad)
  b.box(0,-.62,.66,.62,.58,.62,pad)
  b.box(0,-.57,.65,.64,.13,.65,0xeb8325)
  b.at(0,-.5,.68,0,-.61,side*.34,p=>{
    p.box(0,-2.47,0,.66,2.53,.68,0x525d3f)
    p.box(0,-.3,0,.72,.15,.72,cloth)
  })
  for(let i=0;i<4;i++){
    b.at(side*(.18-i*.122),0,-.42+i*.024,side*.09,-.56,0,p=>{
      p.box(0,-.09,-.11,.125,.22,.43,pad)
      p.box(0,.12,-.23,.124,.28-i*.025,.21,cloth)
    })
  }
  b.at(-side*.21,0,.24,0,.18,-side*.32,p=>{
    p.box(0,-.12,0,.23,.45,.25,cloth)
    p.box(0,.23,0,.2,.2,.22,pad)
  })
  b.mesh(wrist,false,false)
  return wrist
}

export function createInspection(){
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(38,1,.05,15)
  exhibitLights(scene)
  const pose=group(scene),display=group(pose)
  const left=inspectionGlove(pose,-1),right=inspectionGlove(pose,1)
  const models=new Map()
  let active
  return {scene,camera,update(id,fraction,aspect){
    if(!models.has(id))models.set(id,relicModel(display,id))
    const model=models.get(id)
    if(active!==model){
      if(active)active.root.visible=false
      active=model
      active.root.visible=true
    }
    if(camera.aspect!==aspect){
      camera.aspect=aspect
      camera.updateProjectionMatrix()
    }
    camera.position.z=4.45/Math.min(1,aspect*1.24)
    const f=fraction,raise=T.MathUtils.smoothstep(f,0,.19)-T.MathUtils.smoothstep(f,.81,1)
    const turn=Math.sin(f*tau-.72)
    pose.position.set(.12*turn,-.15-3.3*(1-raise)+.035*Math.cos(f*tau*2),.14*Math.sin(f*Math.PI))
    pose.rotation.z=turn*.09
    const size=items[id].w*items[id].h>1?.79:.63
    display.scale.setScalar(size)
    display.rotation.set(.18+.16*Math.sin(f*tau*1.7),-.9*turn,.055*Math.cos(f*tau))
    model.animate?.(f*3)
    for(const hand of [left,right]){
      const side=hand===left?-1:1
      hand.position.set(side*(.24+.13*size+.18*(1-raise)),model.bottom*size+.015,.1+side*turn*.16)
      hand.rotation.set(-.03,side*.15+turn*.16,side*(.22+.21*(1-raise)))
    }
  }}
}
