import * as T from 'three'
import { atmosphere, Blocks, clouds, glow, group, shade, tint } from './blocks.js'
import { operator } from './hero.js'
import { operatorRoom } from './rooms.js'
import { pine, grass, daisies, crate, tower, relay, cable, ridges, rock, lawn } from './scenery.js'
import { random, pick, ease, clamp, TAU } from './util.js'

function hills(scene) {
  const rand=random(512)
  const ridge = new Blocks()
  ridges(ridge,194,-57,100,9.05)
  ridges(ridge,82,-44,78,5.48)
  ridge.mesh(scene,false,false)
  const trees = new Blocks()
  const land = new Blocks()
  land.box(0,-8,-21,92,2,52,0x4397a3)
  for(let i=0;i<85;i++){
    land.box((rand()-.5)*32,-6,-6-rand()*26,rand()*1.7,.012,.16,0x8bcacc)
  }
  for(let j=0;j<17;j++) {
    const z = -5-j*1.92
    const river = Math.sin(z*.36+1)*4.8-1.3
    for(let i=-16;i<17;i++){
      const x=i*1.85
      if(Math.abs(x-river)<2.55)continue
      const y= Math.min(Math.max(-5.83,Math.abs(x-river)*.27-6.24),-1.3)+
          Math.sin(x*.47+1.28+z*.25)*1.13 + Math.sin(z*.56)*.84 + Math.floor(rand()*3)*.31
      land.box(x,-9,z,1.87,y+9,2.05,pick(rand,rock),2)
      land.box(x,y,z,1.88,.28,2.06,pick(rand,lawn),4)
      if(rand()<.57 && !(Math.abs(x)<5 && j<7)) pine(trees,rand,x+rand()*.4,y+.25,z,2.03+rand()*2.26,false,j<9)
    }
  }
  for(let i=0;i<3;i++){
    const z=-22-i*1.76
    land.box(-2.88,-7,z,13.6,6.45,1.8,0x7d8073,3)
    land.box(-2.88,-.56,z,13.6,.21,1.83,0x689047,4)
    for(let j=0;j<4;j++)pine(trees,rand,-8+rand()*11,-.38,z,1.33+rand()*1.21)
  }
  relay(land,-1.68,-.28,-23,6.43)
  land.box(-4.04,-.36,-21.2,3.33,1.41,2.24,0x9b9c91,4)
  land.box(-4.04,1.03,-21.2,3.63,.25,2.54,0x39505b,4)
  land.box(-4.04,.44,-20.04,2.9,.29,.08,0x2b4755)
  land.box(-.37,-.45,-21.2,2.02,.86,1.54,0xa05935,5)
  land.box(-.37,.41,-21.2,2.15,.19,1.67,0x533936)
  for(let j=0; j<3; j++)for(let i=0; i<7; i++){
    const y = i===0? -2.8 : i===1?-1.8:-1.14
    const x=3.66+i*1.18, z=-11-j*1.74
    land.box(x,-7,z,1.19,y+7,1.76,pick(rand,rock),6)
    land.box(x,y,z,1.21,.32,1.79,pick(rand,lawn),8)
    if(i>4 || i===0&&j>0) pine(trees,rand,x,y+.32,z,2.37+rand()*1.66)
  }
  tower(land,6.46,-.82,-12,.485,-.41)
  for(const j of [0,1]) {
    cable(land,[-1.69,2.92-j*.34,-23],[5.66,1.74-j*.32,-11.68],1.45+j*.33,.028)
    cable(land,[7.66,1.97-j*.22,-12],[10.67,5.33-j*.22,-5],.9,.025)
  }
  const bridge=-14
  land.box(-3.6,-3.59,bridge,10.3,.75,1.51,0x656855,4)
  for(let i=0;i<6;i++)land.box(-8.2+i*1.84,-6.2,bridge,.61,3,1.52,0x8d8e7a)
  land.mesh(scene,false,false)
  trees.mesh(scene,false,false)
}

function ledge(scene) {
  const rand=random(6463)
  const land = new Blocks(10)
  for(let j=0;j<11;j++) for(let i=-11;i<=11;i++) {
    const x=i*.56, z=2.24-j*.56
    const rise = Math.max(0,Math.abs(i)-4)
    const y = (j<7 ? 0 : -.32*Math.floor(rand()+j-6))+.22*Math.floor(rise*rand())
    const c = tint(pick(rand,lawn),.76)
    land.box(x,-3,z,.561,2.87+y,.561,pick(rand,[0x7b562c,0x876039,0x8c663f]),17)
    land.box(x,y-.13,z,.564,.13,.564,c,21)
    if(Math.abs(x-.84)<.95 && Math.abs(z)<.84) continue
    if(rand()>.46) grass(land,rand,x+rand()*.2,y,z,.134+rand()*.21)
    if(rand()>.95) daisies(land,rand,x,y,z,.33)
    if(rand()>.56) {
      for(let k=0;k<3;k++)land.box(x+rand()*.46-.23,y,z+rand()*.46-.23,
        .037+rand()*.08,rand()*.026+.009,.073,rand()>.43?0x99bd50:0x658e33)
    }
  }
  for(let i=0;i<65;i++) {
    const x=rand()*5.1-2.5, z=rand()*3-1.9
    if(Math.abs(x-.89)<.75&&Math.abs(z)<.93)continue
    const h=rand()*.17+.062
    if(i%6===0)land.box(x,0,z,h*1.42,h*.62,h,pick(rand,rock),14)
    else grass(land,rand,x,0,z,h)
  }
  for(const [x,y,z,s] of [[-3.02,-.57,-1.7,5.84],[-2.44,-1.63,-2.66,4.69],
    [-1.94,-2.61,-4.2,3.86],[3.25,-2.35,-4.7,3.22],[5.06,-1.83,-2,4.16],[2.63,-1.83,-2.5,1.92]]) {
    pine(land,rand,x,y,z,s)
  }
  for(const [x,z,s] of [[-.16,.53,.29],[1.59,.95,.22],[2.27,.45,.31],[.03,-.32,.16]])daisies(land,rand,x,0,z,s)
  for(let j=0;j<3;j++)for(let i=-5;i<=5;i++) {
    land.box(i*.56,-.22,2.8+j*.56,.56,.22,.56,tint(pick(rand,lawn),.71),18)
  }
  land.mesh(scene)
}

function pollen(parent) {
  const rng=random(37)
  const b=new Blocks()
  for(let i=0;i<78;i++) {
    const s=.004+rng()*.013
    b.box((rng()-.5)*7,rng()*2.8,-rng()*5.9,s,s,s,pick(rng,[0xffea62,0xffdc65,0xffffaf,0xffffde]),-1)
  }
  return b.mesh(parent,false,false)
}

function warehouseCase(scene,camera){
  const box=group(scene)
  box.rotation.y=-.35
  const base=new Blocks(),lid=new Blocks()
  crate(base,0,0,0,1,0,false,false,lid)
  base.box(0,.521,0,1.03,.006,.65,0x291324)
  base.mesh(box)
  const hinge=group(box,0,.52,-.375)
  lid.mesh(hinge).position.set(0,-.52,.375)
  const plinth=new Blocks(9)
  plinth.box(0,-1.6,0,1.28,1.55,.82,0x5c654e)
  plinth.box(0,-.13,0,1.38,.13,.93,0x89905f)
  const stand=plinth.mesh(box)
  shade(box,0,0,0,1.8,1.35,.76)
  const shine=glow(box,0,.76,.18,1.5,0xffc151,0)

  // 把闭合箱体的八个角投影到屏幕上。开盖时点击范围保持稳定。
  const bounds=new T.Box3(new T.Vector3(-.62,0,-.4),new T.Vector3(.62,.73,.45))
  const rect=new T.Box3(),matrix=new T.Matrix4()
  return {
    resize(portrait,heroX){
      const z=portrait?.55:-.34
      const half=(5.85-z)*Math.tan(camera.fov*Math.PI/360)*camera.aspect
      box.scale.setScalar(Math.min(.96,half*(portrait?.41:.285)))
      box.position.set(portrait?half*.64:Math.min(half*.73,heroX+1.75),portrait?.55:0,z)
      stand.visible=portrait
    },
    update(button,progress){
      hinge.rotation.x=-1.76*T.MathUtils.smoothstep(progress,0,.72)
      const rise=T.MathUtils.smoothstep(progress,.26,.92)
      shine.visible=rise>0
      shine.material.opacity=rise*.89
      camera.updateMatrixWorld()
      box.updateMatrixWorld()
      matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).multiply(box.matrixWorld)
      const {min,max}=rect.copy(bounds).applyMatrix4(matrix)
      button.style.left=Math.round((min.x+1)*innerWidth/2)+'px'
      button.style.top=Math.round((1-max.y)*innerHeight/2)+'px'
      button.style.width=Math.round((max.x-min.x)*innerWidth/2)+'px'
      button.style.height=Math.round((max.y-min.y)*innerHeight/2)+'px'
    }
  }
}

export function createLobby() {
  const scene = new T.Scene()
  const camera = new T.PerspectiveCamera(31,1,.5,225)
  const {sun,rim}=atmosphere(scene,{lobby:true})
  sun.position.set(-6.8,6.1,2.2)
  sun.intensity=4.05
  rim.position.set(3,2,-4)
  rim.intensity=1.84
  const cloud = clouds(scene,54,26,80)
  hills(scene)
  ledge(scene)
  const hero = operator(scene)
  const supply=warehouseCase(scene,camera)
  let studio,inspecting=false,homeX=0
  const particles = pollen(scene)
  const focus = {x:0, y:0}
  const rest = -.74
  let angle=rest, goal=rest, dragging=false, reset=0
  let aspect=1, portrait=false
  const fly = new T.Group()
  scene.add(fly)
  for(let i=0;i<6;i++) {
    const b=new Blocks()
    const c=0x3c5663
    b.box(0,0,0,.09,.08,.28,c)
    for(const s of [-1,1]) b.beam([0,.04,0],[s*.26,.16,0],.065,c)
    const m=b.mesh(fly,false,false)
    m.position.set((i-3)*1.02+.32*Math.cos(i*2),Math.cos(i*2)*.62,Math.sin(i*8)*2.36)
  }
  return {
    scene,camera,sun,equip:hero.equip,placeCase:supply.update,
    get view(){return inspecting?studio:this},
    hitHero(x,y){
      const ray=new T.Raycaster()
      camera.updateMatrixWorld()
      hero.obj.updateWorldMatrix(true,true)
      ray.setFromCamera({x:2*x/innerWidth-1,y:1-2*y/innerHeight},camera)
      const hits=[]
      hero.obj.traverseVisible(obj=>{
        if(!hits.length&&obj.isMesh)ray.intersectObject(obj,false,hits)
      })
      return hits.length>0
    },
    inspect(rect){
      if(rect){
        studio??=operatorRoom()
        studio.frame(rect)
      }
      if(inspecting===!!rect)return
      inspecting=!!rect
      this.view.scene.add(hero.obj)
      hero.obj.position.set(inspecting?0:homeX,inspecting?.047:0,0)
    },
    resize(w,h) {
      aspect=w/h
      portrait=aspect<.98
      camera.aspect=aspect
      camera.fov=portrait ? 53 : 33+clamp(1.5-aspect,0,.5)*13
      camera.updateProjectionMatrix()
      const half=5.85*Math.tan(camera.fov*Math.PI/360)*aspect
      homeX=portrait?-half*.17:Math.min(half*.275,1.44)
      if(!inspecting)hero.obj.position.x=homeX
      supply.resize(portrait,homeX)
    },
    drag(dx){dragging=true;goal+=dx*.014;reset=3.8},
    stop(){dragging=false},
    hover(x,y){focus.x=x;focus.y=y},
    update(t,dt) {
      if(!dragging && (reset-=dt)<0)goal=rest+Math.round((angle-rest)/TAU)*TAU
      angle=ease(angle,goal,dragging?24:4,dt)
      hero.obj.rotation.y=angle+Math.sin(.42*t)*.017
      hero.animate(t)
      camera.position.set(focus.x*.046,1.29+focus.y*.034,5.85)
      camera.lookAt(0,portrait?1.04:1.235,0)
      cloud.position.x=Math.sin(t*.012)*8
      particles.position.set(Math.sin(t*.4)*.48,Math.sin(t*.58)*.16,Math.cos(t*.3)*.29)
      fly.position.set(2.91+Math.cos(t*.09)*1.42,4.38+Math.sin(t*.37)*.16,-18)
      fly.children.forEach((o,i)=>o.rotation.z=Math.sin(4*t+i)*.16)
    }
  }
}
