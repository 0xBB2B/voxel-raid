import { tint } from './blocks.js'
import { pick, random } from './util.js'

const forest = [0x3f7331,0x295d37,0x23533a,0x497e38,0x2e6b41]
const frost = [0x1b4a4d,0x28545d,0x316960,0x285762]
export const lawn = [0x7cac3d,0x89b648,0x739f3f,0x8ab247,0x7eaa39,0x77a33e]
export const rock = [0x777c73,0x626860,0x737569,0x696b63,0x7d7f72]
export const snow = [0xdce6f4,0xe3ebf3,0xe5edf4,0xeef5fc,0xd0dce9]

export function pine(b,rand,x,y,z,height,winter=false,detail=true,clearance=0) {
  const unit = height/14
  const base=pick(rand,winter?frost:forest)
  const wood=pick(rand,[0x4c3422,0x6c4926,0x583821,0x5f4122])
  const r = .94+rand()*.44
  b.box(x,y,z,unit*r,height*.91,unit*r,wood,detail?8:0)
  const start=Math.max(clearance/unit,2+Math.floor(rand()*2))
  for(let j=0; j<4; j++) {
    const w = [7,5.65,4.15,2.15][j]*unit*(.8+rand()*.25)
    const level = y+(start+(12-start)*j/3)*unit
    const h = (j<3 ? 1.9+rand()*.55 : 2.03)*unit
    const c=tint(base,[.72,.9,1.08,1.32][j])
    const grain=detail ? 4 : 0
    b.box(x,level,z,w*.83,h,w*.83,c,grain)
    const gap=(12-start)*unit/3-h*.9+.065
    if(j<3&&gap>0) b.box(x,level+h*.91,z,w*.41,gap,w*.41,tint(c,.88),grain)
    if(detail && j<3) {
      for(const d of [-1,1]){
        const delta = w*(rand()-.5)*.32
        b.box(x+delta,level+unit*.32,z+d*w*.44,w*.52,1.27*unit,w*.27,tint(c,.84+rand()*.31),grain)
        b.box(x+d*w*.44,level+unit*.15,z+delta,w*.23,1.36*unit,w*.62,tint(c,.84+rand()*.31),grain)
      }
      b.box(x,level+h-.05*unit,z,w*.62,unit*.61,w*.62,tint(c,1.08),grain)
    }
    if(winter) b.box(x,level+h-.08*unit,z,w*.85,unit*.72,w*.85,pick(rand,snow),grain)
  }
}
export function grass(b,rand,x,y,z,s,winter=false) {
  const palette=winter ? [0xb4cbd1,0xdee6eb,0x8da6ad,0x728991] : [0x56862a,0x97bd34,0xbecd46,0x70a72b,0x659b28]
  for(let j=0;j<4;j++) {
    const u=s*(.14+rand()*.12)
    const h=s*(.32+rand()*.76)
    const c=pick(rand,palette)
    const px=x+(rand()-.5)*s*.96, pz=z+(rand()-.5)*s*.73
    b.box(px,y,pz,u,h,u*.78,c)
    if(rand()>.6) b.box(px,y+h,pz,u,h*.2,u*.78,tint(c,1.5))
  }
}
export function daisies(b,rand,x,y,z,s) {
  const c=pick(rand,[0xffeea0,0xfffaf2,0xfffcde,0xffb51d])
  for(let i=0;i<3;i++){
    const a=x+(rand()-.5)*s, q=z+(rand()-.5)*s
    const h=s*(.36+rand()*.48)
    b.box(a,y,q,s*.065,h,s*.065,0x4a8229)
    b.box(a,y+h,q,s*.28,s*.24,s*.25,c)
    b.box(a,y+h+s*.05,q+s*.13,s*.14,s*.14,s*.07,0xff9d0d)
  }
}
export function relay(b,x,y,z,h) {
  const iron=0x5c5350
  const u=h/30
  const size=j=>u*(1.4-1.13*j/10)
  for(let j=0;j<10;j++){
    const color=j%4<2 ? 0xbd3918 : 0xf6ebd8
    const a=size(j),c=size(j+1)
    const foot=y+j*2.78*u, top=foot+u*2.78
    for(const s of [-1,1]) for(const t of [-1,1]) {
      b.beam([x+s*a,foot,z+t*a],[x+s*c,top,z+t*c],u*.27,color)
      if(s===1)b.beam([x+s*a,foot,z+t*a],[x-s*c,top,z+t*c],u*.13,color)
      if(t===1)b.beam([x+s*a,foot,z+t*a],[x+s*c,top,z-t*c],u*.13,color)
    }
    b.box(x,foot,z,a*2.24,u*.24,a*2.24,color)
    if(j===6||j===8) {
      b.box(x,top,z,3*u,.51*u,3*u,iron)
      b.box(x+u*1.18,top,z,1.4*u,2.15*u,1.36*u,0xc8c9bc)
    }
  }
  b.box(x,y+h*.92,z,.3*u,h*.08,.3*u,iron)
  b.box(x,y+h,z,.65*u,.58*u,.65*u,0xff3713,-1.8)
}
export function cable(b,from,to,dip,width=.03) {
  let a=from
  for(let i=1;i<=12;i++) {
    const t=i/12
    const next = from.map((v,k)=>v+(to[k]-v)*t - (k===1?dip*4*t*(1-t):0))
    b.beam(a,next,width,0x22272a)
    a=next
  }
}
function flag(b,x,y,z,u,c=0xe6541a) {
  b.box(x,y,z,.11*u,3.12*u,.11*u,0x51443b)
  b.box(x,y+3.11*u,z,.18*u,.18*u,.18*u,0xe3b465)
  for(let j=0;j<5;j++) {
    b.box(x+(.21+j*.42)*u, y+(1.91-Math.sin(j*.96)*.15)*u, z+Math.sin(j*.9)*u*.16,
        .44*u,(j===4?.92:1.14)*u,.09*u,tint(c,[.85,1,.86,.74,1.15][j]))
  }
}
export function tower(b,x,y,z,u,rotation=0,winter=false) {
  b.at(x,y,z,rotation,0,0,p=>{
    const rust=0xb34a21, steel=0x364147, concrete=0xb6af94, wall=winter?0x8b9daa:0x7e8166
    for(const a of [-1,1]) for(const c of [-1,1]){
      p.box(a*1.37*u,0,c*1.37*u,.39*u,5.22*u,.39*u,steel,5)
      p.box(a*1.37*u,0,c*1.37*u,.64*u,.83*u,.64*u,concrete,4)
      p.beam([a*1.37*u,.91*u,c*1.37*u],[-a*1.37*u,4.21*u,c*1.37*u],.16*u,wall)
      p.beam([a*1.37*u,.91*u,c*1.37*u],[a*1.37*u,4.21*u,-c*1.37*u],.16*u,wall)
    }
    p.box(0,4.92*u,0,5.13*u,.46*u,5.13*u,steel,5)
    p.box(0,5.35*u,0,3.92*u,1.04*u,3.92*u,wall,5)
    p.box(0,6.34*u,0,3.9*u,.24*u,3.9*u,steel,5)
    p.box(0,6.56*u,0,3.69*u,.94*u,3.69*u,0x1d333d)
    p.box(0,7.46*u,0,4.31*u,.29*u,4.31*u,wall,5)
    p.box(0,7.73*u,0,4.62*u,.38*u,4.62*u,rust,5)
    if(winter)p.box(0,8.11*u,0,4.74*u,.18*u,4.74*u,0xe3edf9,6)
    for(const a of [-1,1]) {
      for(let j=-1;j<=1;j++){
        p.box(a*1.81*u,6.32*u,j*1.81*u,.19*u,1.22*u,.19*u,steel)
        p.box(j*1.81*u,6.32*u,a*1.81*u,.19*u,1.22*u,.19*u,steel)
      }
      for(const d of [5.74,6.16]){
        p.box(a*2.44*u,d*u,0,.093*u,.102*u,5*u,steel)
        p.box(0,d*u,a*2.44*u,5*u,.102*u,.093*u,steel)
      }
      for(let j=-2;j<=2;j++){
        p.box(a*2.44*u,5.33*u,j*1.22*u,.084*u,.87*u,.084*u,steel)
        p.box(j*1.22*u,5.33*u,a*2.44*u,.084*u,.87*u,.084*u,steel)
      }
    }
    p.box(-1.47*u,8*u,0,.09*u,1.96*u,.09*u,steel)
    p.box(-1.47*u,9.3*u,0,1.33*u,.1*u,.1*u,steel)
    p.box(-1.47*u,9.72*u,0,.96*u,.1*u,.1*u,steel)
    flag(p,.69*u,8*u,.2*u,u)
    p.box(1.05*u,3.33*u,2.51*u,1.47*u,2.3*u,.08*u,0xe1581d,6)
    p.box(1.05*u,4*u,2.56*u,.79*u,.22*u,.035*u,0xffecbb)
    p.box(1.05*u,4.42*u,2.56*u,.79*u,.22*u,.035*u,0xffecbb)
  })
}

export function crate(b,x,y,z,u,yaw=0,rare=false,opened=false,lid=null) {
  const trim=0x252e32, color=rare?0xc56e17:0x555f41, line=rare?0xfdd572:0xffad19
  b.at(x,y,z,yaw,0,0,p=>{
    const top=lid||p
    p.box(0,.04*u,0,1.12*u,(lid?.46:.54)*u,.71*u,color,20)
    p.box(0,.48*u,0,1.18*u,.044*u,.75*u,trim)
    if(opened) {
      p.box(0,.58*u,0,1.11*u,.032*u,.7*u,0x171d21)
      p.at(0,.51*u,-.34*u,0,-.31,0,q=>{
        q.box(0,0,0,1.16*u,.67*u,.148*u,color,17)
        q.box(0,.072*u,.084*u,1.02*u,.53*u,.057*u,trim,17)
        for(const s of [-1,1])q.box(.34*s*u,.04*u,.13*u,.083*u,.57*u,.047*u,0x475047,16)
      })
    }else top.box(0,.52*u,0,1.18*u,.16*u,.75*u,tint(color,1.25),21)
    for(const s of [-1,1]){
      p.box(.52*s*u,0,0,.15*u,(lid?.52:.73)*u,.8*u,trim,20)
      p.box(.325*s*u,.02*u,0,.082*u,(lid?.5:.69)*u,.765*u,0x303734,15)
      if(lid){
        top.box(.52*s*u,.52*u,0,.15*u,.21*u,.8*u,trim,20)
        top.box(.325*s*u,.52*u,0,.082*u,.19*u,.765*u,0x303734,15)
      }
      p.box(.325*s*u,.37*u,.39*u,.127*u,.187*u,.069*u,0x838272,21)
      p.box(.325*s*u,.427*u,.433*u,.084*u,.083*u,.025*u,trim)
      top.box(.325*s*u,.574*u,.388*u,.091*u,.094*u,.054*u,line)
      top.box(.525*s*u,.59*u,.403*u,.107*u,.089*u,.042*u,opened?0x736b49:line)
      p.box(.59*s*u,.39*u,0,.066*u,.09*u,.41*u,trim)
    }
    p.box(0,.12*u,.369*u,.486*u,.289*u,.05*u,0x31382c)
    p.box(0,.404*u,.396*u,.33*u,.121*u,.054*u,trim)
    p.box(0,.432*u,.435*u,.22*u,.047*u,.035*u,opened?0x777669:0x7affcc,opened?0:-1.24)
    for(const s of [-1,1]){
      p.box(.149*u*s,.201*u,.4*u,.126*u,.11*u,.018*u,line)
      if(!opened)top.box(.13*u*s,.682*u,0,.07*u,.03*u,.42*u,line)
    }
    p.box(0,.16*u,.402*u,.065*u,.19*u,.02*u,line)
    p.box(0,.222*u,.402*u,.192*u,.065*u,.025*u,line)
  })
}

export function ridges(b,seed,z,width,peak,winter=false) {
  const rand=random(seed)
  const unit=width/94
  for(let j=0;j<3;j++){
    const phase=rand()*32, offset=rand()*18
    for(let i=-48;i<=48;i++) {
      const level = peak * (.56+.22*Math.cos(i*.21+phase)+.15*Math.cos(i*.43+offset)+.049*Math.cos(i*.83+phase)+.059*rand()-.15*j)
      const top=Math.max(0,Math.round(level/unit)*unit)
      const y=-15
      const q=z+(j*2+rand())*unit
      const c=tint(j===0?0x7e91a0:j===1?0x546f7b:0x456570,.83+rand()*.25)
      b.box(i*unit,y,q,unit*1.01,top-y,unit*3,c)
      if(top>peak*(winter?.34:.73)+rand()*unit) b.box(i*unit,top,q,unit*1.01,(.5+rand())*unit,unit*3,0xe5edf1)
    }
  }
}
