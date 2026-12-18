import { Blocks, group, shade, tint, glow } from './blocks.js'
import { kits, pistol, tiers } from './progress.js'
import { random, pick } from './util.js'

const coal=0x151d25, rubber=0x263039, iron=0x394551, edge=0x586470, olive=0x696f45,
  moss=0x535c3e, leaf=0x848a56, khaki=0xa69b67, weave=0x394333, shadow=0x2c3429,
  orange=0xf57a17, gold=0xffae27, porcelain=0xeee3b8

function camo(b,x,y,z,w,h,d,seed) {
  const rng = random(seed)
  // 迷彩块会随机落在同一格，每格只生成一层。
  function patches(width,threshold,draw){
    const cells=new Map()
    for(let k=0;k<width*h/3;k++){
      const i=Math.floor(rng()*width),j=Math.floor(rng()*h)
      const len=Math.min(width-i,rng()>threshold?2:1)
      const c=pick(rng,[moss,leaf,weave,olive])
      for(let n=0;n<len;n++)cells.set(j*width+i+n,c)
    }
    for(const [id,c] of cells)draw(id%width+.5,Math.floor(id/width),c)
  }
  patches(w,.6,(i,j,c)=>b.box(x-w/2+i,y+j,z+d/2+.008,1,1,.018,c))
  patches(d,.7,(i,j,c)=>{
    for(const s of [-1,1])b.box(x+(w/2+.008)*s,y+j,z-d/2+i,.018,1,1,c)
  })
}

function boot(parent,side) {
  const pivot = group(parent,4.42*side,0,side<0?1.35:-1.39)
  pivot.rotation.y=.23*side+.11
  const b=new Blocks(1.7)
  b.box(0,0,.85,6.4,1.2,8.7,coal)
  b.box(0,1,.85,6.3,2.25,8.4,0x37372d)
  b.box(0,3,0,6.1,2.2,6.1,0x493f30)
  for(let i=0;i<3;i++) {
    b.box(0,.12,3.7-i*3,6.62,.65,1.55,0x20272a)
    b.box(0,2.4+i*.8,3.15,4,.38,.35,0x67583e)
  }
  b.box(0,1.1,4.6,6.34,1.65,1.28,rubber)
  b.box(0,4.6,0,6.6,1,6.6,shadow)
  b.box(0,5.4,0,5.94,9.96,6.1,moss)
  camo(b,0,5.44,0,6,9,6,61+side)
  for(const y of [6,9,13.2]) b.box(0,y,0,6.24,.84,6.45,0x30382c)
  b.box(0,6.04,3.21,4.08,4.56,1.2,coal)
  b.box(0,6.65,3.9,4.82,3.38,1,rubber)
  b.box(0,7.18,4.42,3.52,2.36,.32,0x454f50)
  b.box(0,8.72,4.6,3.55,.3,.11,edge)
  b.box(side*3.15,10,.07,1.6,4,4.9,weave)
  b.box(side*3.45,12.6,.07,1.44,1.36,5.15,olive)
  b.box(side*4.23,11.68,.07,.23,1.66,1.3,shadow)
  b.mesh(pivot)
  shade(pivot,0,0,1,11,15,.84)
  return pivot
}

function helmet(parent) {
  const head=group(parent,0,28,.2)
  const b=new Blocks(1.8)
  b.box(0,0,-.55,13.8,11.8,12.5,coal)
  b.box(0,.6,4.55,13.45,6.8,4,rubber)
  // 面罩，颌部格栅与侧边滤芯
  b.box(0,-.46,6.7,6.7,4.7,1.32,coal)
  b.box(0,.18,7.22,5.34,3.5,1.2,iron)
  b.box(0,1.1,7.88,4,2,.18,coal)
  for(let i=-1;i<=1;i++) b.box(i*1.16,1.23,8,.48,1.76,.18,0x46525b)
  for(const s of [-1,1]) {
    b.box(s*4.93,.55,6.2,3.08,3.26,1.28,iron)
    b.box(s*4.93,1.1,6.99,2.64,2.3,.45,coal)
    b.box(s*4.93,1.65,7.26,1.6,1.32,.34,edge)
    b.box(s*4.93,1.9,7.47,.94,.77,.14,0x232d33)
    b.box(s*6.46,1.8,3.3,1.85,3,6.1,0x3d4333)
  }
  // 镜片的色带与像素反光
  b.box(0,4.05,6,15.36,6.3,3.54,0x101823)
  b.box(0,4.4,7.55,14.6,5.54,1.2,0x50371f)
  const glass=[0xffa715,0xff7006,0xff8708,0xffb416,0xffd138,0xffe364,0xffc126,0xee7e0c]
  for(let i=0;i<glass.length;i++) {
    const w = i===0 ? 12.3 : 13.82
    b.box(0,4.72+i*.59,8.165,w,.59,.18,glass[i],-1.05)
    for(const s of [-1,1]) b.box(7*s,4.72+i*.59,7.06,.5,.59,1.86,tint(glass[i],.65),-.94)
  }
  b.box(0,4.49,8.36,3,.64,.32,coal)
  b.box(0,5.03,8.34,1.76,.42,.22,coal)
  for(const [x,y,w,h,c] of [[-4.56,7.3,3.86,.62,0xfff7bc],[-5.9,6.7,1.18,.7,0xfff7bc],
    [-1.49,7.3,1.3,.62,0xffffc4],[-2.3,6.7,1,.6,0xffdb52],[5.2,6.46,2.3,.64,0xffc627],
    [4.27,5.84,1.06,.62,0xffb11a],[2.5,7.9,1.45,.6,0xffdd55]]) {
    b.box(x,y,8.28,w,h,.08,c,-1.08)
  }
  b.box(0,9.3,-.16,16.36,3.28,15.75,weave)
  b.box(0,11.53,-.25,16,3,15,olive)
  camo(b,0,11.53,-.25,16,3,15,154)
  b.box(0,14.49,-.33,14,1.19,13.58,0x727b4d)
  b.box(0,15.58,-.39,10.47,.54,11.5,leaf)
  b.box(0,9.17,6.77,16.66,1.14,3.63,shadow)
  b.box(0,10.29,6.99,16.85,1.17,3.55,olive)
  b.box(0,10.74,8.77,16.91,.22,.07,leaf)
  b.box(0,10.77,8.22,4.34,2.65,1.54,coal)
  b.box(0,11.4,8.88,3.37,1.4,.65,iron)
  b.box(0,11.78,9.25,2.56,.66,.18,rubber)
  b.box(.72,11.89,9.37,.55,.41,.08,0x87e7ed,-1)
  for (const s of [-1,1]){
    b.box(7.33*s,4.6,-.23,2.36,6.3,12.1,shadow)
    b.box(8.45*s,8.53,-.23,1.04,2.24,13.64,coal)
    b.box(8.83*s,9.39,-.23,.42,.67,11.42,iron)
    b.box(8.04*s,2.8,-.9,2.3,6.3,6.53,coal)
    b.box(9*s,3.37,-.9,1.56,5.34,5.4,weave)
    b.box(9.84*s,4.26,-.9,.47,3.72,4.3,olive)
    b.box(10.12*s,4.95,-.9,.25,2.3,2.84,shadow)
    b.box(10.28*s,5.64,-.9,.15,.96,1.73,khaki)
    b.box(8.17*s,11.75,2.24,.6,1.92,4.4,shadow)
    b.box(8.52*s,12.29,2.7,.21,.72,1.9,gold)
    b.box(8.55*s,12.29,1.01,.21,.72,.55,gold)
    b.box(7.13*s,7.9,5.23,1.12,1.42,2.13,iron)
    b.box(7.31*s,8.3,6.28,.57,.66,.27,edge)
  }
  b.box(8.69,3.36,-4.27,1.32,6,1.45,iron)
  b.box(8.69,9.3,-4.27,.72,5,.75,coal)
  b.box(8.69,14.28,-4.27,.45,4.48,.46,rubber)
  b.box(8.69,18.66,-4.27,.56,.91,.57,coal)
  b.beam([9.38,4.41,1.12],[8.14,1.15,6.12],.45,coal)
  b.beam([8.14,1.15,6.12],[5.14,.48,8.54],.43,coal)
  b.box(4.76,-.14,8.57,2.38,1.23,1.3,rubber)
  b.mesh(head)
  glow(head,-3,7,9,9,0xff981c,.13)
  return head
}

function satchel(b,x,y,z,w,h,c) {
  b.box(x,y,z,w,h*.66,2.5,c)
  b.box(x,y+h*.6,z+.13,w+.16,h*.4,2.8,tint(c,1.35))
  // 包盖、织带和搭扣的正面依次向前错开，避免转动时同一像素交替着色。
  b.box(x,y+.65,z+1.4,w*.32,h*.77,.42,shadow)
  b.box(x,y+h*.4,z+1.67,w*.38,.92,.29,0x777255)
}

function torso(parent) {
  const b=new Blocks(1.5)
  b.box(0,13.89,0,13,13,7.9,weave)
  b.box(0,14,0,14.3,2.49,9,shadow)
  b.box(0,14.16,4.38,3.18,2.08,1,iron)
  b.box(0,14.68,4.88,1.83,1.22,.26,coal)
  b.box(0,17,0,14.02,9,9.75,0x3c4232)
  b.box(0,18.5,4.61,11.1,6.42,1.97,0x565942)
  for(let j=0;j<3;j++) b.box(0,19.13+j*1.75,5.6,10.5,.89,.32,shadow)
  for(const s of [-1,1]) {
    b.box(s*5.25,19,.55,2.73,8.98,9.93,olive)
    b.box(s*5.25,21,5.54,2.17,5.4,.48,khaki)
    b.box(s*5.25,22.31,5.81,2.42,1.5,.5,shadow)
    b.box(s*5.25,22.68,6.09,1.28,.8,.22,olive)
    satchel(b,6.22*s,13.82,4.03,3.3,4.1,weave)
  }
  satchel(b,-2.83,16.43,6.04,3.85,5.38,olive)
  satchel(b,1.58,16.56,6.12,3.85,5.31,0x736d47)
  b.box(.12,23.51,5.38,5.11,1.83,1.13,coal)
  for(let i=-1;i<=1;i++)b.box(.09+i*1.24,24,6,.68,.86,.2,i===-1?orange:porcelain)
  // 背包、背带和信标
  b.box(0,14.2,-6.84,14.1,13.8,6.54,shadow)
  b.box(0,16.5,-8.54,14.9,10.3,5.25,olive)
  b.box(0,24.1,-7.62,15.6,4.38,6.75,moss)
  for(const s of [-1,1]) {
    satchel(b,8.04*s,15.44,-6.72,3.6,8.6,moss)
    b.box(s*5.03,15.03,-10.53,1.77,13.67,1.75,shadow)
    b.box(s*8.04,18.66,-7.35,3.85,1.35,4.3,shadow)
  }
  b.box(7.38,23,-7.44,3.05,5.3,3.92,iron)
  b.box(7.68,27.36,-7.44,1.44,4.17,1.55,coal)
  b.box(7.68,31.34,-7.44,.6,6,.75,rubber)
  b.box(7.68,36.42,-7.44,.79,1.28,.82,orange)
  b.box(0,25.56,.6,13.34,2.41,10.42,0xb74613)
  b.box(-.61,26.77,1,13.42,1.75,11.1,orange)
  b.box(-1.84,25.58,6.05,6.66,1.58,1.42,0xe86316)
  b.box(-5.29,23.82,5.93,3.3,2.9,1.33,orange)
  b.box(-5.52,22.98,5.98,2.77,.91,1.46,0xef6415)
  b.mesh(parent)
}

function arms(parent) {
  const b=new Blocks(1.6)
  for(const s of [-1,1]){
    b.at(s*8.21,25.78,.02,s*.05,-.25,s*.17,p=>{
      p.box(0,-8,0,5.36,8.3,6.58,moss)
      p.box(0,-4.26,0,6.1,4.78,7.17,olive)
      camo(p,0,-4.22,0,6,4,7,111+s)
      p.box(0,-5.1,0,6.20,1,7.23,weave)
      p.box(0,-7.44,0,5.73,1.24,6.9,shadow)
      p.box(3.1*s,-3.94,0,.27,3.86,4.77,shadow)
      p.box(3.29*s,-3.61,0,.23,3.16,4.13,0x313a30)
      for(let j=0;j<3;j++){
        for(const k of [-1,1]) p.box(s*3.45,-1.64-j*.5,k*(1.23-j*.48),.14,.75,.87,gold)
      }
      p.box(0,-10,.24,5.61,3.36,6.4,rubber)
    })
  }
  b.at(9.4,16.4,3.8,-.6,.13,.05,p=>{
    p.box(0,-1.34,0,5.43,4.38,6.22,moss)
    p.box(0,-1.45,2.69,5.62,4.59,1.17,shadow)
    p.box(0,-1.42,1.72,5.53,4.42,.64,olive)
    p.box(0,-1.03,4.49,4.65,4.35,3.76,coal)
    p.box(0,-.48,5.53,4.72,3.46,2.44,rubber)
    for(let i=0;i<3;i++)p.box(-1.22,.07+i*.97,6.93,2.55,.8,.98,0x3b423c)
  })
  b.at(-9.1,15,.7,.19,.38,0,p=>{
    p.box(0,-1.75,2.27,5,4.56,6.55,moss)
    p.box(0,-2.05,5.36,5.41,5.11,2.16,shadow)
    p.box(0,-1.67,7.22,4.84,4.69,4.6,coal)
  })
  b.mesh(parent)
}

function starModel(parent){
  const b=new Blocks(2),blue=0x246bb3,ice=0x9bcced,light=0x6ff4ff
  b.box(-1.9,-1.67,0,14.3,3.55,3.7,coal)
  b.box(-1.94,.02,0,13.1,1.99,3.94,blue)
  b.box(-2.55,1.97,0,10.05,.48,3.65,ice)
  b.box(-8.36,-1.58,0,2.5,3.93,4.11,iron)
  b.box(-9.62,-1.07,0,.45,2.92,3.07,rubber)
  b.box(-9.86,-.55,0,.12,1.93,1.97,light,-1.2)
  b.box(-6.82,-1.2,0,.8,3.51,4.12,light,-1.1)
  for(const s of [-1,1]){
    b.box(-2.27,-.87,s*1.94,6.83,1.9,.32,edge)
    for(let i=0;i<3;i++)b.box(-4.46+i*1.14,-.48,s*2.14,.69,1.14,.16,light,-1.16)
    b.box(3.75,2.1,s*1.36,1.2,1.05,.73,rubber)
    b.box(4.38,2.56,s*1.36,.11,.44,.45,light,-1.15)
  }
  b.box(4.64,-1.22,0,2,3.63,3.98,iron)
  b.box(5.68,.11,0,.23,1.21,2.88,coal)
  b.box(5.82,.43,0,.14,.52,1.92,light,-1.2)
  b.box(-6.28,2.44,0,1.03,.63,.56,gold,-1.2)
  b.at(2.68,-1.48,0,0,0,.14,p=>{
    p.box(0,-6.22,0,3.94,6.5,3.23,rubber)
    p.box(0,-6.78,0,4.21,1.14,3.58,blue)
    for(let i=0;i<3;i++)p.box(0,-4.82+i*1.18,0,4.05,.5,3.43,edge)
  })
  return b.mesh(parent)
}

// 虚构的方块脉冲器。手持模型与大厅展示共用造型。
export function pulseModel(parent,kit=0,held=false) {
  if(kit===pistol.id)return starModel(parent)
  const b = new Blocks(2)
  b.box(1.5,-1.76,0,16,3.82,3.45,coal)
  b.box(1.64,-.91,0,13.1,2.75,3.88,iron)
  b.box(2.4,.55,0,11.66,1.32,4.08,0x4e5d63)
  b.box(-.4,-1.58,0,4.12,1.92,4.06,0x242e38)
  b.box(-1.28,-1.09,0,2.38,.67,4.2,0xf98818)
  b.box(6.73,-1,0,3.37,.84,4.12,rubber)
  b.box(-7.33,-1.42,0,6.33,3.41,3.8,0x36444b)
  b.box(-7.33,-1.65,0,7.24,.91,3.96,coal)
  b.box(-4.59,-1.31,0,.88,3.28,3.99,orange)
  b.box(-10.32,-1.52,0,.86,3.67,3.95,coal)
  for(let j=0;j<4;j++) b.box(-9.36+j*1.09,.03,0,.62,1.14,3.99,coal)
  b.box(-12.2,-.69,0,3.04,1.85,1.85,iron)
  b.box(-14.56,-1.11,0,3.89,2.79,2.79,coal)
  b.box(-15.96,-1.25,0,1.1,3.06,3.08,rubber)
  b.box(-16.56,-.68,0,.36,1.97,1.97,0x121a21)
  b.box(-16.8,-.29,0,.18,1.27,1.27,0xff9521,-1.17)
  b.box(-13.55,-1.13,0,.52,2.82,2.82,orange)
  b.box(10.66,-.23,0,4.22,1.87,2.66,rubber)
  b.box(13.16,-1.69,0,4,3.63,3.21,0x3d4647)
  b.box(14.85,-1.96,0,1.15,4.17,3.45,coal)
  b.box(6.61,-4.96,0,2.22,3.93,2.65,rubber)
  b.at(-.28,-1.3,0,0,0,-.19,p=>{
    p.box(0,-5.72,0,3.38,5.9,2.8,rubber)
    p.box(0,-6,0,3.63,1,2.97,coal)
    for(let i=0;i<3;i++) p.box(-1+i,-4.5,0,.4,3,2.92,iron)
  })
  b.box(1.8,1.9,0,9,.51,2.93,coal)
  for(let j=0;j<8;j++) b.box(j-1.93,2.39,0,.61,.39,2.77,iron)
  b.box(2.82,2.53,0,3.75,.55,3.54,coal)
  b.box(2.82,3.08,0,2.73,.58,3.69,iron)
  b.box(2.82,5.39,0,2.43,.62,3.67,iron)
  for(const s of [-1,1]) b.box(2.82,3.65,s*1.53,2.43,1.77,.61,iron)
  if(!held)b.box(1.55,4.17,0,.08,.45,.45,0xff4714,-1.34)
  for(const j of [0,1,2])b.box(2.29+j*1.22,-.61,0,.68,.68,4.13,0x90f7f2,-1.09)
  b.box(7.1,1.04,0,1.66,.56,4.14,porcelain)
  for (const x of [-3, .82, 5.48, 7.99])b.box(x,.24,0,.51,.51,4.2,rubber)
  if(kit===1) {
    const teal=0x249b93
    b.box(6.7,-1.14,0,4.72,3.1,4.27,teal)
    b.box(6.6,.19,0,3.83,.7,4.41,coal)
    for(let i=0;i<4;i++)b.box(5.22+i*.9,.33,0,.49,.45,4.56,0x62fff1,-1.3)
    b.box(-7.36,1,0,6.51,1.29,4.23,teal)
    for(let j=0;j<4;j++)b.box(-9.64+j*1.47,2.24,0,.78,.37,3.46,rubber)
    for(const v of [-1,1]){
      b.box(-13.63,-1.7,v*1.48,5.97,3.26,1.12,iron)
      b.box(-14.89,-1.07,v*1.49,2.15,2.09,1.38,teal)
      b.box(-13.66,1.03,v*1.65,3.92,.27,.37,0x7dffff,-1.1)
      b.box(2.56,3.5,v*1.67,2.62,2.18,.58,teal)
    }
    b.box(2.84,5.82,0,2.63,.34,3.92,teal)
  }
  if(kit===2) {
    const iris=0x7856b5
    b.box(-3.56,1.83,0,14.86,.54,4.15,0xa0adbf)
    b.box(-4.55,1.94,0,8.72,.78,3.57,iris)
    for(let j=0;j<4;j++) b.box(-8+j*1.56,2.63,0,1.08,.57,3.8,rubber)
    for(const v of [-1,1]) {
      b.box(-14.63,-1.62,v*1.4,8.84,3.38,1.08,iron)
      b.box(-17.6,-1.7,v*1.37,2.26,3.82,1.51,iris)
      b.box(-14.8,.17,v*1.89,7.05,.58,.43,0xe3bcff,-1.23)
      b.box(-16.28,1.57,v*1.32,5.75,.51,1.3,0xa3acc8)
      b.box(6.54,-1.7,v*2.06,5.06,3.77,.49,iris)
      b.box(2.89,3.25,v*1.82,3.07,2.99,.7,0x7152a1)
      b.box(2.94,4.33,v*2.16,3.24,.72,.18,0xdec2ff,-1)
    }
    b.box(2.78,5.94,0,3.19,.31,4.42,0xa3acc8)
    b.box(-17.36,-.42,0,2.86,1.3,1.57,0xd99aff,-1.35)
    b.box(6.33,2,0,4.68,.42,4.76,0xb8c1d7)
  }
  return b.mesh(parent)
}

export function operator(parent,combat=false) {
  const obj = group(parent)
  obj.scale.setScalar(.056)
  const legs=[boot(obj,-1),boot(obj,1)]
  const upper=group(obj)
  torso(upper)
  const head=helmet(upper)
  const trim=new Blocks(),plates=new Blocks()
  for(const side of [-1,1]){
    trim.box(side*5.18,10.88,8.8,5.3,.45,.14,0xffffff)
    trim.box(side*8.51,12.21,2.19,.29,1.03,3.16,0xffffff)
    plates.box(side*5.25,22.46,6.24,2.08,1.11,.23,0xffffff)
    plates.box(side*5.25,23.92,5.89,2.11,.44,.24,0xffffff)
  }
  const accents={helmet:trim.mesh(head),vest:plates.mesh(upper)}
  for(const mesh of Object.values(accents))mesh.material=mesh.material.clone()
  const hands=group(upper)
  if(!combat)arms(hands)
  const device=group(hands,-1.29,18.22,9.42)
  device.rotation.set(.065,.207,.295,'YXZ')
  const devices=kits.map(k=>pulseModel(device,k.id))
  devices[pistol.id].position.x=4.3
  const fist = new Blocks(2)
  fist.box(-7.67,-2.74,0,4.08,2.73,4.54,coal)
  fist.box(-7.89,-2.69,1.87,3.92,2.78,1.67,rubber)
  for(let j=0;j<4;j++){
    fist.box(-9.26+j*.91,-1.9,2.49,.78,2.68,.87,0x41473e)
    fist.box(-9.26+j*.91,-1.97,2.91,.75,1.18,.28,0x555942)
  }
  const glove=fist.mesh(device)
  return {obj,legs,upper,head,hands,device, equip(id,gear){
    devices.forEach((model,i)=>{model.visible=i===id})
    glove.visible=!combat&&id>=0
    if(id===pistol.id)glove.position.set(15.45,-2.54,0)
    else glove.position.set(0,0,0)
    for(const [slot,mesh] of Object.entries(accents)){
      const level=gear[slot].level
      mesh.visible=!!level
      if(level)mesh.material.color.set(tiers[level-1][1])
    }
  }, animate(t) {
    const breath=Math.sin(t*1.9)
    upper.position.y=breath*.119
    upper.rotation.z=.013+Math.sin(t*.86)*.006
    head.rotation.y=.115+Math.sin(t*.67)*.057
    head.rotation.x=.047+Math.cos(t*1.03)*.018
    hands.position.y=breath*.068
    hands.rotation.x=.012*Math.cos(t*1.9)
  }}
}
