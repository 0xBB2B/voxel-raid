import * as T from 'three'
import { Blocks, canvasTexture, clouds, group, tint, glow } from './blocks.js'
import { cable, pine, grass, daisies, tower, relay, ridges, rock, snow, lawn } from './scenery.js'
import { shuttle } from './shuttle.js'
import { inStation, station } from './station.js'
import { stationModel } from './station-model.js'
import { random, pick, TAU } from './util.js'

function ground(scene,world,winter) {
  const rng=random(5243)
  const width=world.edge*2+12,units=width*16
  const tex=canvasTexture(2048,2048,ctx=>{
    ctx.scale(2048/units,2048/units)
    const brush=(c,x,y,w,d)=>{
      ctx.fillStyle=c
      ctx.fillRect(Math.floor(x),Math.floor(y),Math.ceil(w),Math.ceil(d))
    }
    const m=v=>Math.round(units/2+16*v)
    const grassColor=winter?['#cbdcec','#d3dfec','#c3d7e7','#c7dbea']:['#668f38','#6d953c','#719a42','#659243','#729439']
    const pathColor=winter?['#a5b8c4','#a3b7c6','#a0afbe']:['#ae8856','#b89763','#b58f5c','#ad8657']
    brush(grassColor[0],0,0,units,units)
    for(let y=0;y<width;y++)for(let x=0;x<width;x++){
      brush(pick(rng,grassColor),x*16,y*16,16,16)
      brush(pick(rng,grassColor),x*16+rng()*8,y*16+rng()*8,8,8)
    }
    for(const s of world.roads) {
      const x=m(s.x-s.w*.5),y=m(s.z-s.d*.5), w=s.w*16,h=s.d*16
      brush(pathColor[0],x,y,w,h)
      for(let i=0;i<w*h/72;i++){
        const a=x+rng()*w-7,b=y+rng()*h-7
        brush(pick(rng,pathColor),a,b,rng()*14+2,rng()*14+2)
      }
      for(const side of [-1,1]) {
        const c=winter?'#829bac69':'#6c4c2e54'
        if(w>h)brush(c,x,y+h*.5+side*15,w,6)
        else brush(c,x+w*.5+side*15,y,6,h)
      }
      for(let j=0;j<w*h/190;j++){
        brush(winter?'#d7e3e8':'#cdaa79',x+rng()*w,y+rng()*h,1+rng()*3,1+rng()*2)
      }
    }
    for(const s of [...world.buildings,station]) {
      brush('#686c67',m(s.x-s.w/2),m(s.z-s.d/2),16*s.w,16*s.d)
      for(let i=0;i<s.w;i++)for(let j=0;j<s.d;j++)
        brush(rng()>.5?'#868679':'#878880',m(s.x-s.w/2+i),m(s.z-s.d/2+j),15,15)
    }
    for(const s of world.walls) {
      if (s.y>0||s.type==='chest'||s.type==='deck')continue
      const x=m(s.x)-8*s.w,y=m(s.z)-8*s.d
      for(const r of [3,7,11,17]) {
        brush('#101f3215',x-r,y-r,s.w*16+2*r,s.d*16+2*r)
      }
    }
    for(let j=0;j<247000;j++) {
      brush(pick(rng,['#080e2313','#ffffde22','#070d1615','#ffffd012']),units*rng(),units*rng(),1+rng()*3,1+rng()*3)
    }
  })
  tex.minFilter=T.LinearMipmapLinearFilter
  tex.anisotropy=4
  const m=new T.Mesh(new T.PlaneGeometry(width,width),new T.MeshLambertMaterial({map:tex}))
  m.rotation.x=-Math.PI*.5
  m.receiveShadow=true
  scene.add(m)
}

function container(b,{x,z,turn,color:c},winter) {
  const edge=0x2d393b,bar=0x9ca2a1
  b.at(x,0,z,turn?Math.PI/2:0,0,0,p=>{
    p.box(0,.05,0,6.42,2.78,2.73,c,10)
    p.box(0,0,0,6.54,.13,2.87,tint(c,.62),10)
    p.box(0,2.76,0,6.54,.15,2.87,tint(c,.68),10)
    if(winter)p.box(0,2.91,0,6.58,.12,2.91,0xe2edf7,14)
    for(let j=0;j<16;j++){
      p.box(-2.83+j*.38,.13,0,.22,2.64,2.831,tint(c,1.14),10)
    }
    for(const s of [-1,1]){
      for(const v of [-1,1]){
        p.box(3.16*s,.08,1.32*v,.24,2.73,.24,tint(c,.57),12)
        p.box(3.16*s,2.66,1.32*v,.26,.25,.26,edge)
        p.box(3.17*s,.04,.64*v,.13,2.69,1.17,tint(c,.87),10)
        for(const j of [-1,1]){
          p.box(3.26*s,.26,.64*v+j*.36,.069,2.32,.072,bar,14)
          p.box(3.27*s,.58,.64*v+j*.28,.081,.088,.26,edge)
        }
        p.box(2.66*s,.37,1.43*v,.48,.1,.032,0xf8d176)
      }
      p.box(-2.09,1.9,1.43*s,1.16,.54,.034,0xe1e1d4,13)
      for(let j=0;j<5;j++)p.box(-2.5+j*.15,2.19,1.45*s,.08,.14,.015,edge)
      p.box(-2.15,1.98,1.45*s,.86,.08,.015,edge)
      for(let j=0;j<3;j++)p.at(1.78+j*.36,1.68,s*1.43,0,0,-.28,q=>q.box(0,0,0,.17,.71,.036,0xf3db99))
    }
  })
}

function barricade(b,s,i,winter){
  const {x,z,w,d,h}=s, long=w>d
  const a=long?w:d, depth=long?d:w
  b.at(x,0,z,long?0:Math.PI/2,0,0,p=>{
    if(a<3) {
      p.box(0,0,0,a,h,depth,0x866544,8)
      for(const side of [-1,1]){
        p.box(a*.44*side,0,0,.16,h+.025,depth+.025,0x5d4a33,12)
        p.box(0,0,depth*.43*side,a+.02,h+.03,.16,0x604936,12)
      }
      for(const y of [.04,h-.2])p.box(0,y,0,a+.06,.16,depth+.06,0xaa8550,12)
      for(let k=1;k<h/.3-1;k++)p.box(0,k*.3,0,a+.013,.024,depth+.013,0x6e5137)
      p.box(0,h*.52,0,.66,.25,depth+.033,0xe7d7a7,16)
    } else {
      p.box(0,0,0,a,.34,depth,0x818177,10)
      p.box(0,.34,0,a-.13,h-.34,depth-.31,0xa6a694,8)
      const c=i%3===0?0xf2ae34:0xc06436
      p.box(0,h-.36,0,a-.1,.24,depth-.28,c)
      for(let j=-a*.5+.28;j<a*.5-.28;j+=.46) {
        p.at(j,h-.36,0,0,0,-.38,q=>q.box(0,0,0,.21,.26,depth-.26,0x303435))
      }
    }
    if(winter)p.box(0,h,0,a+.04,.05,depth,0xe8f2fd,10)
  })
}

function hangar(b,s,i,winter) {
  const {x,z,w,d,h}=s
  const beam=0x344149
  const c=[0xd0661f,0x2a7385,0xc34f1a,0x3d686f,0xc69730][i%5]
  for(const a of [-1,1]) {
    b.box(x+w*.5*a,0,z,.52,.97,d,beam,10)
    for(const j of [-1,1]) {
      b.box(x+(w* .25+.84)*a,0,z+j*d*.5,w*.5-1.67,1.05,.47,beam,10)
      b.box(x+w*.5*a,0,z+j*d*.5,.68,h,.68,beam,10)
      b.box(x+a*1.71,0,z+j*d*.5,.22,3.28,.62,beam,10)
      b.box(x+w*.5*a,1.02,z+j*1.5,.53,1.44,.16,beam,10)
    }
    b.box(x,3.31,z+a*d*.5,w+.52,.62,.49,c,8)
    b.box(x+a*w*.5,3.31,z,.49,.62,d+.53,c,8)
    b.box(x,3.21,z+a*d*.5,3.69,.14,.67,beam,10)
    b.box(x,3.26,z+a*(d*.5+.39),1.63,.093,.13,0xffdc76,-1.1)
    b.box(x-3.02,1.83,z+a*(d*.5+.32),1.41,1.22,.12,c)
    const digits=[
      ['010','110','010','010','111'],['111','001','111','100','111'],['111','001','011','001','111'],
      ['101','101','111','001','001'],['111','100','111','001','111'],
      ['111','100','111','101','111'],['111','001','010','010','010'],
      ['111','101','111','101','111'],['111','101','111','001','111'],
      ['010','101','101','101','010']
    ]
    const num=String(i+1)
    for(let digit=0;digit<num.length;digit++)for(let k=0;k<3;k++)for(let j=0;j<5;j++)if(digits[(Number(num[digit])+9)%10][j][k]==='1'){
      b.box(x-3.02+(k-1+(digit-(num.length-1)*.5)*4)*a*.174,1.98+(4-j)*.183,z+a*(d*.5+.39),.177,.185,.035,0xfff1cb)
    }
    for(let j=-w*.5+1.7;j<=w*.5-1.5;j+=1.4){
      if(Math.abs(j)>2)b.box(x+j,0,z+a*d*.5,.09,h,.515,0x616963,10)
    }
  }
  b.box(x,h+.28,z,w+.62,.09,d+.62,winter?0xe6edf2:0x6b7776,9)
  b.box(x+.22*w,h+.35,z,2.12,.89,1.74,0xb5b4a7,10)
  for(let j=0;j<4;j++)b.box(x+.22*w,h+.51+j*.16,z,1.72,.074,1.76,beam)
  b.box(x-.3*w,h+.35,z-.33*d,.25,1.75,.25,beam)
  b.box(x-.3*w,h+2,z-.33*d,.36,.19,.36,0xff4c23,-1)
  for(let j=1;j<4;j++)b.box(x-.23*w,0,z+d*.5-j*.29,.3,.025,.13,0xf7bf38)
}

function boundary(scene,winter,rng,edge) {
  const env=new Blocks()
  for(let side=0;side<4;side++)env.at(0,0,0,side*Math.PI*.5,0,0,b=>{
    ridges(b,324+side,-edge-39,edge*2+85,46,winter)
    for(let i=-Math.ceil(edge/4);i<=Math.ceil(edge/4);i++){
      const x=i*4,z=-edge-3.7-rng()*1.4
      const h=2.38+Math.round(rng()*3)
      b.box(x,-.2,-edge-2.85,4.04,h,5.21,pick(rng,rock),3)
      b.box(x,h-.2,-edge-2.85,4.05,.46,5.24,pick(rng,winter?snow:lawn),6)
      b.box(x,-.2,z-2,4.3,h+1+Math.floor(rng()*4),3.3,pick(rng,rock),4)
      pine(b,rng,x,h+.26,z+1,5+rng()*7,winter,false)
      pine(b,rng,x+2,h+1,z-1,7+rng()*9,winter,false)
      if(i%9===0)relay(b,x,h,z,15)
    }
  })
  env.mesh(scene,false,true)
}

function nature(scene,world,winter,rng){
  const sections=new Map()
  function chunk(x,z){
    const key=Math.floor(x/22)+','+Math.floor(z/22)
    if(!sections.has(key))sections.set(key,new Blocks())
    return sections.get(key)
  }
  for(const t of world.trees) {
    const b=chunk(t.x,t.z)
    pine(b,rng,t.x,0,t.z,t.h,winter,true,2.97)
    for(let i=0;i<4;i++)grass(b,rng,t.x+(rng()-.5)*2,0,t.z+(rng()-.5)*2,.38+rng()*.17,winter)
  }
  for(const {x,z,w,d,h} of world.rocks) {
    const b=chunk(x,z)
    b.box(x,0,z,w,h*.75,d,pick(rng,rock),6)
    b.box(x,h*.75,z,w*.84,h*.25,d*.84,pick(rng,rock),6)
    if(winter)b.box(x,h,z,w*.88,.09,d*.88,0xe3eef6,9)
  }
  const ignored=[...world.roads,...world.buildings]
  for(let j=0;j<3400;j++) {
    const x=(rng()*2-1)*world.edge,z=(rng()*2-1)*world.edge
    if(inStation({x,z})||ignored.some(s=>Math.abs(x-s.x)<s.w*.5&&Math.abs(z-s.z)<s.d*.5))continue
    const b=chunk(x,z)
    if(!winter&&rng()<.093)daisies(b,rng,x,0,z,.52)
    else if(rng()<.21)b.box(x,0,z,.27,.085,.19,pick(rng,winter?snow:rock),10)
    else grass(b,rng,x,0,z,.14+rng()*.48,winter)
  }
  for(const b of sections.values())b.mesh(scene)
}

function switchboard(scene,lever){
  const node=group(scene,lever.x,lever.y,lever.z)
  const b=new Blocks(13),dark=0x202e35,steel=0x657783,amber=0xf5a723
  b.box(0,0,0,1.24,.14,.92,0x435057)
  b.box(0,.14,0,1.08,1.61,.71,amber)
  b.box(0,1.65,0,1.16,.13,.8,dark)
  b.box(0,.18,0,1.1,.18,.75,dark)
  for(const side of [-1,1]){
    b.box(0,.46,side*.349,.88,1.11,.085,dark)
    b.box(0,.55,side*.394,.67,.87,.06,steel)
    b.box(0,.68,side*.43,.26,.61,.039,dark)
    for(let i=0;i<4;i++)b.box(.55*side,.51+i*.087,0,.043,.038,.44,dark)
    for(let i=-2;i<=2;i++)b.box(i*.19,.2,side*.387,.09,.13,.025,amber)
    for(const x of [-.37,.37])for(const y of [.53,1.34])b.box(x,y,side*.396,.046,.046,.03,0xadc0c4)
    b.box(0,1.46,side*.393,.78,.11,.05,0x0c1c25)
  }
  b.box(0,1.76,0,.42,.1,.4,dark)
  b.box(0,1.99,0,.34,.04,.29,dark)
  b.mesh(node)
  const handles=[-1,1].map(side=>{
    const pivot=group(node,0,.98,side*.45)
    pivot.rotation.y=side<0?Math.PI:0
    const handle=new Blocks()
    for(const x of [-.19,.19])handle.box(x,0,0,.056,.37,.078,0xc7d1d0)
    handle.box(0,.29,0,.58,.12,.13,0xe94b24)
    for(const x of [-.307,.307])handle.box(x,.28,0,.072,.14,.15,dark)
    return handle.mesh(pivot)
  })
  const lamps=[0xffba25,0x4efcbb].map(color=>{
    const lights=group(node),led=new Blocks()
    led.box(0,1.86,0,.29,.13,.25,color,-1.32)
    led.box(0,1.479,0,.65,.068,.86,color,-1.32)
    led.mesh(lights,false,false)
    const halo=glow(lights,0,1.95,0,2.28,color,.48)
    return {lights,halo}
  })
  return (t,powered,pull)=>{
    handles.forEach(h=>{h.rotation.x=.43+2.26*(powered?1:pull)})
    lamps.forEach(({lights,halo},i)=>{
      lights.visible=!!i===powered
      halo.material.opacity=powered?.46:.51+.22*Math.sin(t*5)
    })
  }
}

function evacuation(scene,e) {
  const obj=group(scene,e.x,0,e.z),b=new Blocks()
  const teal=0x35f9af, graphite=0x233c3f
  const off=new Blocks()
  for(let j=0;j<19;j++)off.at(0,0,0,TAU*j/19,0,0,p=>p.box(0,.035,e.radius,.63,.04,.108,0x8e9ba1))
  for(const i of [-1,1])for(const j of [-1,1]){
    off.box(i*2.33,0,j*2.33,.54,.32,.54,graphite)
    off.box(i*2.33,.32,j*2.33,.32,1.36,.32,0x415157)
    off.box(i*2.33,1.5,j*2.33,.34,.14,.34,0xef5237,-1.1)
  }
  const locked=off.mesh(scene,false,true)
  locked.position.set(e.x,0,e.z)
  for(let j=0;j<38;j++)b.at(0,0,0,TAU*j/38,0,0,p=>{
    p.box(0,.035,e.radius,.46,.04,.108,teal,-1.21)
  })
  for(const i of [-1,1])for(const j of [-1,1]){
    const x=i*2.33,z=j*2.33
    b.box(x,0,z,.54,.32,.54,graphite,10)
    b.box(x,.32,z,.32,1.36,.32,0x167262,12)
    b.box(x,1.19,z,.34,.4,.34,teal,-1.35)
    b.box(x,1.68,z,.43,.14,.43,graphite,10)
    glow(obj,x,1.44,z,1.88,teal,.69)
  }
  b.mesh(obj,false,true)
  const beam=new T.Mesh(new T.CylinderGeometry(e.radius,e.radius,11,12,1,true),
    new T.ShaderMaterial({
      vertexShader:'varying float h; void main(){h=uv.y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:'varying float h; void main(){gl_FragColor=vec4(.13,.99,.66,.19*pow(1.-h,3.));}',
      transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending
    }))
  beam.position.y=5.5;obj.add(beam)
  const arrow=new Blocks()
  for(const level of [0,.36])for(const s of [-1,1]) {
    arrow.beam([0,.31+level,0],[s*.49,level,0],.14,teal,-1.2)
  }
  const symbol=arrow.mesh(obj,false,false)
  glow(obj,0,2.7,0,4.3,teal,.29)
  const dots=new Blocks()
  for(let j=0;j<48;j++) {
    const a=j*11.83,y=(j*1.63)%4
    dots.box(Math.cos(a)*e.radius,y,Math.sin(a)*e.radius,.056,.087,.056,teal,-1)
  }
  const orbit=dots.mesh(obj,false,false)
  const fly=shuttle(obj,e.x>0?-.65:.45)
  return (t,yaw,active,dt,powered)=>{
    locked.visible=!powered
    obj.visible=powered
    if(!powered)return
    fly(t,active===e,dt)
    symbol.position.y=2.34+Math.sin(t*3)*.16
    symbol.rotation.y=-yaw
    orbit.rotation.y=.18*t
    orbit.position.y=.21+Math.sin(t*2)*.2
  }
}

export function buildEnvironment(scene,world) {
  const winter=world.map.winter
  const rand=random(winter?564:234)
  const skyCloud=clouds(scene,152,166,167,winter)
  ground(scene,world,winter)
  boundary(scene,winter,rand,world.edge)
  nature(scene,world,winter,rand)
  const b=new Blocks(8)
  for(let i=0;i<world.walls.length;i++){
    const s=world.walls[i]
    const {x,y,z,w,d,h,type}=s
    if(type==='container')container(b,s,winter)
    if(type==='barricade')barricade(b,s,i,winter)
    if(type==='plinth')b.box(x,y,z,w,h,d,0x7b7a6a)
    if(type==='roof')b.box(x,y,z,w,h,d,0x434b50)
    if(type==='wall')b.box(x,y,z,w,h,d,winter?0x9ba6a2:0xa7a895)
  }
  world.buildings.forEach((s,i)=>hangar(b,s,i,winter))
  for(const t of world.towers)tower(b,t.x,0,t.z,1,0,winter)
  for(const t of world.relays)relay(b,t.x,1.13,t.z,18.4)
  for(let i=0;i<world.relays.length;i++){
    const r=world.relays[i],t=world.towers[i]
    cable(b,[r.x,15,r.z],[t.x,8,t.z],2.61,.049)
    cable(b,[r.x,14,r.z],[t.x,7.8,t.z],3.2,.042)
  }
  b.mesh(scene)
  stationModel(scene,world)
  const board=switchboard(scene,world.lever)
  const exits=world.exits.map(e=>evacuation(scene,e))
  return (t,yaw,active,dt,powered,pull)=>{
    skyCloud.position.x=Math.sin(t*.012)*13
    board(t,powered,pull)
    exits.forEach(fn=>fn(t,yaw,active,dt,powered))
  }
}
