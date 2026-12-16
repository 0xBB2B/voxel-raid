import { Blocks, group, glow, shade } from './blocks.js'
import { ease } from './util.js'

// 撤离区上方的双旋翼接驳机
export function shuttle(parent,angle) {
  const craft=group(parent)
  const b=new Blocks(7)
  const shell=0xbdc4ba,white=0xe5eee4,body=0x3b5357,window=0x173448,
    dark=0x252f37,orange=0xf16524,aqua=0x62ffd5
  b.box(0,-.38,0,2.36,1.43,3.76,shell)
  b.box(0,-.64,.24,2.13,.42,3.41,body)
  b.box(0,1.05,0,2.07,.24,3.21,body)
  b.box(0,-.21,1.87,2.09,1.21,1.55,white)
  b.box(0,.25,2.05,2.14,.75,1.21,window)
  b.box(0,.25,2.09,.18,.76,1.28,body)
  b.box(0,-.22,2.46,1.69,.47,.88,orange)
  b.box(0,-.06,2.93,.73,.16,.064,aqua,-1.3)
  b.box(0,-.25,-2.03,1.97,1.02,.77,body)
  b.box(0,.005,-2.42,1.42,.22,.07,dark)
  b.box(0,.03,-2.49,1.13,.15,.07,aqua,-1.12)
  b.box(0,.82,-.3,6.24,.33,1.31,body)
  b.box(0,1.15,-.3,5.22,.1,.94,white)
  const spinners=[]
  for(const s of [-1,1]){
    b.box(s*1.11,.08,-.15,.18,.73,2.59,body)
    b.box(s*1.21,.23,-.14,.12,.43,1.88,window)
    b.box(s*1.29,.32,-.14,.05,.08,1.62,aqua,-1.05)
    b.box(s*1.15,-.29,0,.2,.22,3.27,orange)
    b.box(s*1.14,.65,-2.07,.29,1.26,.97,white)
    b.box(s*1.14,1.59,-2.07,.3,.25,.99,orange)
    b.box(s*1.15,-1.08,0,.18,.89,1.72,dark)
    b.box(s*1.15,-1.17,.22,.33,.2,3.07,body)
    b.box(s*1.15,-1,.92,.38,.28,.45,white)
    b.box(s*1.15,-.94,1.16,.29,.18,.06,aqua,-1.09)
    b.box(s*3.28,.26,-.35,1.37,1.02,1.65,dark)
    b.box(s*3.28,.49,-.35,1.46,.74,1.82,orange)
    b.box(s*3.28,1.19,-.35,1.24,.41,1.34,body)
    b.box(s*3.28,.1,-.35,1.03,.17,1.23,body)
    b.box(s*3.28,.08,-.35,.67,.05,.88,aqua,-1.17)
    b.box(s*3.28,1.57,-.35,.43,.34,.43,dark)
    b.box(s*3.28,.74,.58,.6,.24,.08,0xffde78,-1.29)
    const rotor=new Blocks()
    rotor.box(0,0,0,.57,.25,.57,orange)
    for(const k of [-1,1]){
      rotor.box(1.13*k,.07,0,2.02,.067,.19,dark)
      rotor.box(2.13*k,.07,0,.24,.079,.197,0xe7c55b)
      rotor.box(0,.074,1.13*k,.19,.067,2.02,dark)
      rotor.box(0,.075,2.13*k,.197,.079,.24,0xe7c55b)
    }
    const m=rotor.mesh(craft,false,false)
    m.position.set(s*3.28,1.88,-.35)
    spinners.push(m)
    glow(craft,s*3.28,0,-.35,2.35,aqua,.58)
    glow(craft,s*1.15,-.94,1.17,1.27,aqua,.81)
  }
  b.mesh(craft,false,true)
  shade(parent,0,.014,0,9,6,.35)
  craft.position.y=7
  let descent=0
  return (t,active,dt)=>{
    descent=ease(descent,active?1:0,.87,dt)
    craft.position.y=7+.26*Math.sin(t*1.43)-2.69*descent
    craft.rotation.set(.026*Math.cos(t*.95),angle+.09*Math.sin(.5*t),.037*Math.cos(t*1.38),'YXZ')
    for(let i=0;i<2;i++)spinners[i].rotation.y=t*(i?1:-1)*17.5
  }
}
