import * as T from 'three'
import { Blocks, glow, group, shade } from './blocks.js'
import { collected, items, relicIds } from './progress.js'
import { relicModel } from './relics.js'

// 装备间和收藏室共用金属墙板、地砖和侧灯，展桌及人物均为独立的三维模型。
function room(){
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(36,1,.1,55)
  scene.background=new T.Color(0x08151f)
  scene.fog=new T.FogExp2(0x0a1c29,.048)
  const key=new T.DirectionalLight(0xffebcd,3.5),rim=new T.DirectionalLight(0x83deff,3.1)
  key.position.set(-3,5,4)
  rim.position.set(2,2,-3)
  scene.add(key,rim,new T.HemisphereLight(0xe1eeff,0x8ca5b5,1.69))
  const b=new Blocks(6)
  b.box(0,-.24,0,30,.16,18,0x080f17)
  b.box(0,-.4,-3.7,28,11,.38,0x0c151e)
  for(let i=-10;i<=10;i++){
    const x=i*1.38
    for(let j=-3;j<=5;j++)b.box(x,-.08,j*1.38,1.36,.08,1.36,0x15232f)
    b.box(x,.15,-3.48,1.34,6,.23,0x142330)
    b.box(x,.53,-3.31,1.06,3.42,.15,0x0e1b25)
    b.box(x,.24,-3.34,1.29,.05,.07,0x69aaa9,-.67)
    for(let j=0;j<5;j++)b.box(x,3.38+j*.115,-3.22,.91,.068,.04,0x1d3342)
  }
  for(const sign of [-1,1]){
    for(const n of [2.07,4.83,7.59]){
      const x=sign*n
      b.box(x,0,-3.04,.34,6,.62,0x1c3041)
      b.box(x,.8,-2.68,.13,3.45,.14,0x4f727c)
      b.box(x,.9,-2.59,.073,3.25,.06,0x89e0ff,-1.3)
      b.box(x,0,-2.85,.59,.69,.96,0x162431)
      glow(scene,x,2.4,-2.51,3,0x4e9cff,.24)
    }
    for(let n=0;n<5;n++)b.box(sign*(2.4+n*.26),.38,-3.15,.15,.08,.11,0xffaa3a,-.84)
  }
  b.mesh(scene,false,false)
  glow(scene,0,2.35,-2.55,6,0x6ebcfa,.23)
  return {scene,camera}
}

export function operatorRoom(){
  const studio=room(),{camera,scene}=studio
  const base=new Blocks()
  base.box(0,.001,0,2.58,.024,1.85,0x263745)
  base.box(0,.025,0,2.48,.019,1.76,0x111e28)
  for(const s of [-1,1]){
    base.box(0,.045,s*.84,2.44,.005,.023,0x71ffd4,-.82)
    base.box(s*1.21,.045,0,.023,.005,1.67,0x71ffd4,-.82)
    for(let j=0;j<4;j++)base.box(s*(.74+j*.12),.045,.69,.068,.003,.11,0xf3b450,-.85)
  }
  base.mesh(scene,false,false)
  shade(scene,0,.045,.02,2.2,1.54,.87)
  camera.position.set(0,1.34,5.85)
  studio.frame=rect=>{
    const w=innerWidth,h=innerHeight
    const fit=Math.max(1,Math.min(rect.height,rect.width*1.53))
    camera.fov=2*Math.atan(h/fit*.269)*180/Math.PI
    camera.setViewOffset(w,h,(w-rect.left-rect.right)/2,(h-rect.top-rect.bottom)/2,w,h)
  }
  return studio
}

function displayTable(scene,id){
  const root=group(scene),accent=new T.Color(items[id].accent).getHex()
  const b=new Blocks(12)
  b.box(0,.002,0,1.32,.11,1.06,0x2a3947)
  b.box(0,.112,0,1.07,.11,.86,0x111c28)
  b.box(0,.222,0,1.16,.55,.9,0x3c5059)
  b.box(0,.273,.46,.86,.43,.04,0x14202b)
  b.box(0,.772,0,1.28,.1,1,0x101e28)
  b.box(0,.872,0,1.46,.13,1.17,0x546574)
  b.box(0,1.002,0,1.35,.055,1.06,0x162630)
  for(const s of [-1,1]){
    b.box(s*.56,.203,.445,.12,.57,.11,0x243543)
    b.box(s*.61,1.059,0,.03,.008,.92,accent,-1.1)
    b.box(0,1.059,s*.46,1.24,.008,.03,accent,-1.1)
    b.box(s*.632,.897,.588,.095,.07,.02,accent,-1.3)
  }
  b.mesh(root,false,false)
  shade(root,0,.001,0,2.1,1.68)
  glow(root,0,1.08,.05,1.45,accent,.21)
  return {id,root}
}

export function collectionRoom(){
  const hall=room()
  const {scene,camera}=hall
  const frame=group(scene,0,-.88,0),crest=new Blocks()
  const vertices=[[-.72,3.85],[-.43,4.21],[.43,4.21],[.72,3.85],[0,3.13]]
  for(const [a,b] of [[0,1],[1,2],[2,3],[3,4],[4,0],[0,3],[1,4],[2,4]]){
    crest.beam([...vertices[a],-3.04],[...vertices[b],-3.04],.042,0xff9983,-1.06)
  }
  for(const s of [-1,1])crest.box(1.37*s,3.83,-3.02,.79,.035,.04,0xfe816b,-.96)
  crest.mesh(frame,false,false)
  glow(frame,0,3.82,-2.99,2.75,0xff674c,.24)
  const riser=group(scene),steps=new Blocks()
  steps.box(0,0,-2.04,5.56,.65,1.88,0x20333f)
  steps.box(0,.65,-2.04,5.66,.07,1.94,0x365059)
  steps.box(0,.54,-1.092,5.46,.04,.02,0x65c3d6,-.7)
  steps.mesh(riser,false,false)
  const tables=relicIds.map(id=>displayTable(scene,id))
  const point=new T.Vector3(),rotation=new T.Quaternion()
  let buttons
  function resize(){
    if(!buttons)return
    const aspect=innerWidth/innerHeight
    const portrait=aspect<1.1
    riser.visible=portrait
    frame.position.y=portrait?-.18:-.88
    camera.aspect=aspect
    const width=portrait?5.85:10.18
    camera.position.set(0,portrait?5.94:3,portrait?7.55:7.22)
    camera.lookAt(0,portrait?1.29:1.2,0)
    rotation.copy(camera.quaternion)
    const distance=camera.position.distanceTo(point.set(0,1.15,0))
    camera.fov=2*Math.atan(Math.max(width/aspect,portrait?7.36:4.65)/2/distance)*180/Math.PI
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    tables.forEach(({root},i)=>{
      if(portrait){
        const back=i<3
        root.position.set(back?(i-1)*1.88:(i-3.5)*1.87,back?.72:0,back?-1.94:1.93)
      }else root.position.set((i-2)*1.78,0,(i-2)**2*.116-.18)
      const button=buttons[i]
      const project=(x,y,z)=>point.set(x,y,z).add(root.position).project(camera)
      const x=project(0,1.06,0).x
      const hitWidth=(project(.76,1.06,0).x-x)*100
      const top=(1-project(0,2.38,.12).y)*50
      const bottom=(1-project(0,.38,.5).y)*50
      button.style.left=(1+x)*50+'%'
      button.style.top=top+'%'
      button.style.width=hitWidth+'%'
      button.style.height='calc('+(bottom-top)+'% + 2em)'
    })
  }
  function show(el,profile){
    buttons=[...el.querySelectorAll('.table-link')]
    for(const table of tables){
      const owned=collected(profile,table.id)
      if(owned&&!table.exhibit){
        const mount=group(table.root)
        mount.scale.setScalar(.504)
        table.exhibit=relicModel(mount,table.id)
        mount.position.y=1.13-table.exhibit.bottom*.504
        shade(table.root,0,1.066,0,1.19,.86)
      }
      if(table.exhibit)table.exhibit.root.visible=owned
    }
    resize()
  }
  function update(time,turn){
    camera.quaternion.copy(rotation)
    camera.rotateY(turn)
    for(const {exhibit} of tables)if(exhibit?.root.visible){
      exhibit.root.rotation.y=Math.sin(time*.59)*.38
      exhibit.animate?.(time)
    }
  }
  return {...hall,show,resize,update}
}
