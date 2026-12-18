import * as T from 'three'
import { Blocks, canvasTexture, glow } from './blocks.js'
import { floorHeight, powerEntry, stairs, station } from './station.js'
import { relay } from './scenery.js'

const iron=0x263943,steel=0x45606b,amber=0xffae27,cream=0xd5d9cf,light=0xffebae
const H=floorHeight,Z=station.z
function sign(parent,text,x,y,z,w,h,angle=0,color='#ffca42'){
  const size=512,height=Math.round(size*h/w)
  const tex=canvasTexture(size,height,g=>{
    g.fillStyle='#162733'
    g.fillRect(0,0,size,height)
    g.fillStyle=color
    g.fillRect(0,0,13,height)
    g.fillRect(0,height-4,size,4)
    g.font='900 '+Math.floor(Math.min(height*.69,size*.94/text.length))+'px "PingFang SC", sans-serif'
    g.textAlign='center'
    g.textBaseline='middle'
    g.fillText(text,size*.51,height*.52,size*.91)
  })
  tex.minFilter=T.LinearMipmapLinearFilter
  const label=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:tex}))
  label.rotation.y=angle
  label.position.set(x,y,z)
  parent.add(label)
}

function equipment(b,{x,y,z,w,h,d}){
  b.box(x,y,z,w,h,d,iron,10)
  for(const s of [-1,1]){
    const side=x+s*w*.51
    b.box(side,y+.1,z,.06,h-.17,d*.95,steel,10)
    for(let j=0;j<d-.55;j+=1){
      const p=z-d/2+j+.55
      b.box(side+s*.035,y+.19,p,.067,h-.31,.86,iron)
      for(let i=.33;i<h-.16;i+=.34){
        b.box(side+s*.073,y+i,p,.032,.065,.67,0x62747d)
        b.box(side+s*.092,y+i,p+.25,.018,.05,.13,i>1.4?0x48ffd4:0xf5af36,-1.1)
      }
    }
    for(let i=.17;i<h-.12;i+=.33)b.box(x,y+i,z+s*d*.51,w*.89,.08,.035,steel)
  }
}

export function stationModel(scene,world){
  const group=new T.Group()
  scene.add(group)
  const b=new Blocks(9),winter=world.map.winter,accent=winter?0x1c8fbc:0xd85e1d
  const stripe=(s,y,height,pad,color)=>b.box(s.x,y,s.z,s.w+pad,height,s.d+pad,color)
  for(const s of world.walls){
    const {x,y,z,w,d,h,type}=s
    if(type==='facade'||type==='partition'){
      b.box(x,y,z,w,h,d,type==='facade'?0x95a4a1:cream)
      for(let level=0;level<2;level++){
        const base=level*H
        if(base<y||base>=y+h)continue
        stripe(s,base,.34,.05,iron)
        stripe(s,base+.34,.78,.03,steel)
        stripe(s,base+1.17,.18,.035,level?amber:accent)
        stripe(s,base+3.85,.27,.07,iron)
      }
    }else if(type==='step'){
      b.box(x,0,z,w,h,d,steel)
      b.box(x,h-.04,z,w,.04,d,0x899b9f)
      b.box(x,h-.045,z+.22,w,.05,.067,amber,-.96)
    }else if(type==='slab'){
      b.box(x,y,z,w,h,d,0x576873)
      for(let j=-d*.5+1;j<d*.5;j+=2)b.box(x,y+h+.001,z+j,w,.004,.031,0x374953)
      for(let j=-w*.5+1;j<w*.5;j+=2)b.box(x+j,y+h+.006,z,.023,.003,d,0x374953)
    }else if(type==='stairSide'){
      b.box(x,y,z,w,h,d,steel)
      stripe(s,y+h-.14,.16,.05,amber)
      if(h>2)for(const k of [0,H])stripe(s,k+1.1,.2,.02,amber)
    }else if(type==='cabinet'){
      equipment(b,s)
    }else if(type==='stationRoof'){
      b.box(x,y,z,w,h,d,iron)
      stripe(s,y+h,.12,.14,winter?0xe9f7ff:0x879594)
    }else if(type==='reception'){
      b.box(x,y,z,w,h,d,iron)
      stripe(s,h-.16,.19,.07,amber)
      for(let i=-1;i<=1;i++){
        b.box(x+i*1.48,h,z,.18,.34,.19,steel)
        b.box(x+i*1.48,h+.15,z,.96,.52,.13,iron)
        b.box(x+i*1.48,h+.2,z+.075,.82,.38,.025,0x348ba1,-.92)
      }
    }
  }
  for(const side of [-1,1]){
    const out=Z+side*15
    for(let i=-4;i<=4;i++){
      const x=i*4.45
      b.box(x,4.31,out+side*.37,4.48,.49,.57,accent)
      if(i===0)continue
      b.box(x,0,out+side*.32,.46,9.26,.36,iron)
      for(const level of [0,1]){
        const y=H*level+1.64
        b.box(x,y,out+side*.3,3.72,1.83,.21,iron)
        for(let k=-1;k<=1;k++){
          b.box(x+k*1.18,y+.14,out+side*.421,1.08,1.49,.052,winter?0x366381:0x2d515e)
          b.box(x+k*1.18,y+1.42,out+side*.46,1.08,.18,.035,0x75a4af)
        }
        b.box(x,y-.09,out+side*.4,3.96,.17,.42,0x667d84)
      }
    }
    for(let i=-3;i<=3;i++){
      b.box(side*20.3,0,Z+4*i,.33,9.22,.51,iron)
      b.box(side*20.3,4.31,Z+4*i,.41,.49,4.1,accent)
    }
    b.box(side*2.54,0,Z+15.23,.36,3.52,.57,iron)
    b.box(side*2.54,.2,Z+15.51,.17,2.97,.06,amber,-1.04)
    b.box(side*10.4,9.44,Z-5,5,1.76,4,steel)
    for(let i=0;i<6;i++)b.box(side*10.4,9.68+i*.24,Z-2.96,4.5,.094,.22,iron)
    b.box(side*19.75,9.48,Z+14.5,.15,1,.15,iron)
    b.box(side*19.75,10.45,Z+14.5,.25,.28,.25,0xff4d2f,-1.52)
    glow(group,side*19.75,10.55,Z+14.5,2.15,0xff412a,.52)
    b.box(side*6.29,0,Z+15.71,.32,8.9,.23,accent)
    b.box(side*5.5,0,Z+15.71,.15,8.9,.23,accent)
    b.box(side*4.53,H+.02,Z-1.1,.13,.03,5.8,amber)
    for(let j=0;j<6;j++)b.box(side*4.53,H+.02,powerEntry+1+j*1.7,.13,.03,1.1,amber)
    for(let j=0;j<3;j++)b.box(side*(5.4+j*1.28),H+.02,powerEntry,.85,.03,.18,amber)
    for(let j=0;j<3;j++){
      b.box(side*2.8,H+.06,Z+14.12-j*.44,.14,3.78,.13,steel)
      b.box(side*2.8,H+3.66-j*.17,Z+12.49,.14,.13,3.6,steel)
    }
  }
  b.box(0,3.42,Z+15.75,7.1,.38,2.02,iron)
  b.box(0,3.42,Z+16.76,6.9,.1,.07,light,-1.15)
  b.box(0,4.35,Z+15.49,10.85,3.81,.48,iron)
  b.box(0,8.14,Z+15.57,10.86,.17,.51,amber)
  relay(b,-15,9.45,Z+3,13.1)
  // 两侧楼梯领入北廊，琥珀色地标通往供电室。
  for(const s of stairs){
    const dir=Math.sign(s.x)
    sign(group,'↑  2F   供电室',s.x,3.5,Z+7.2,4.12,.81)
    sign(group,'1F  ↓  出口',s.x,H+3.3,Z-2.1,3.96,.72,Math.PI,'#79f8c4')
    sign(group,dir<0?'北廊  →':'←  北廊',s.x,H+2.49,Z-14.7,3.42,.89)
    sign(group,'通往 2F',dir*8.25,2.37,Z+10,2.86,.72,-dir*Math.PI/2)
    b.box(s.x,3.88,Z+7.18,4.22,.12,.15,iron)
    b.box(s.x,H+3.63,Z-2.08,4.19,.13,.13,iron)
    for(let j=1;j<=4;j++){
      b.box(dir*(j*2.63),.024,Z+10,1.8,.02,.15,amber,-.94)
      b.box(dir*(j*2.63),H+.013,Z-8,1.8,.02,.15,amber,-.94)
    }
    for(const side of [-1,1]){
      b.beam([s.x+side*2.04,.79,Z+6.75],[s.x+side*2.04,5.21,Z-1.84],.076,amber,-.95)
      for(let j=-1;j<7;j+=2)b.box(s.x+side*2.04,(7-j)*.5,Z+j,.083,.74,.083,steel)
    }
  }
  for(const y of [0,H])for(const z of [-12,-7,0,7.7,12]){
    for(const x of [-13,0,13]){
      if(Math.abs(x)===13&&z===0)continue
      b.box(x,y+4.04,Z+z,3.94,.16,.58,iron)
      b.box(x,y+4.02,Z+z,3.62,.04,.37,0xf1fbff,-1.22)
    }
  }
  b.box(0,H+3.55,Z-4.09,4.2,.14,.19,iron)
  b.box(0,H+3.61,Z+11,5.18,.13,.11,steel)
  b.box(0,H+3.61,Z+11,1.35,.58,.11,iron)
  for(const s of [-1,1]){
    b.box(s*1.48,H+.021,Z+11,.11,.017,2.53,amber,-.94)
    b.box(0,H+.021,Z+11+s*1.23,2.92,.017,.11,amber,-.94)
  }
  sign(group,world.map.stationName,0,6.37,Z+15.75,10.1,2.63)
  sign(group,'↑  主入口  1F',0,4.18,Z+15.78,4.61,.83)
  sign(group,'←   二层楼梯   →',0,2.9,Z+6.42,5.9,.92)
  sign(group,'南门出口  ↑',0,3.86,Z+14.64,3.8,.67,Math.PI,'#78e5cf')
  sign(group,'供电室    ↑',0,H+3.15,Z-4.21,3.87,.81,Math.PI)
  sign(group,'⚡  撤离电源',0,H+3.12,Z+11,5.18,.91,Math.PI)
  sign(group,'←  供电室  →',0,H+2.74,powerEntry-.26,4.58,.73,Math.PI)
  sign(group,'←  楼梯  →',0,H+2.4,Z-14.7,4.4,.84,0,'#68ffd0')
  b.mesh(group)
}
