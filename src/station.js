// 墙体、楼梯和楼板同时用于绘制、碰撞、楼层地图和哨兵寻路。
export const floorHeight=4.5
export const station={x:0,z:-63,w:40,d:30}
export const stairs=[-13,13].map(x=>({x,z:station.z+2.5,w:4.4,d:9}))
// 供电室从两侧楼梯的内墙延伸到南侧外墙。
export const powerRoom={x:0,z:station.z+8.65,w:21.6,d:12.7}
export const powerEntry=powerRoom.z-powerRoom.d/2
export const inStation=p=>Math.abs(p.x)<station.w/2&&Math.abs(p.z-station.z)<station.d/2
export const upper=p=>inStation(p)&&p.y>=floorHeight/2

// 用脚下最高一级台阶作为落脚高度，楼梯两端各留出一步衔接平地。
export function stairHeight(x,z,r){
  for(const s of stairs){
    if(Math.abs(x-s.x)>s.w/2||Math.abs(z-s.z)>s.d/2+r+1)continue
    const tread=Math.ceil((s.z+s.d/2-z+r)*2-1e-6)
    return Math.max(0,Math.min(18,tread))*.25
  }
  return null
}

export function buildStation(wall,caches,drones,winter){
  const H=floorHeight,Z=station.z
  const room=(x,z,w,d,h,y=0,type='partition')=>wall(x,Z+z,w,d,h,type,y)
  // 外墙留出南门和东西两侧通往后廊的门洞。
  room(0,-15,40,.52,H*2,0,'facade')
  for(const s of [-1,1]){
    room(s*11.25,15,17.5,.52,H*2,0,'facade')
    room(s*20,-12,.52,6,H*2,0,'facade')
    room(s*20,5,.52,20,H*2,0,'facade')
    room(s*20,-7,.52,4,H*2-3.25,3.25,'facade')
  }
  room(0,15,5,.52,H*2-3.4,3.4,'facade')
  room(0,0,41,31,.35,H*2,'stationRoof')
  room(0,-8.5,40,13,.3,H-.3,'slab')
  room(0,11,40,8,.3,H-.3,'slab')
  room(0,2.5,21.6,9,.3,H-.3,'slab')
  for(const {x} of stairs){
    room(Math.sign(x)*17.6,2.5,4.8,9,.3,H-.3,'slab')
    for(const s of [-1,1])room(x+s*2.2,2.5,.24,9,5.5,0,'stairSide')
    room(x,7,4.4,.24,1,H,'stairSide')
    for(let i=0;i<18;i++)room(x,6.75-i*.5,4.4,.5,(i+1)*.25,0,'step')
  }
  // 一层接待厅、仓储间和后廊。二层从北侧连廊绕过机柜进入供电室。
  for(const s of [-1,1]){
    room(s*8,13.5,.38,3,H)
    room(s*8,1.5,.38,13,H)
    room(s*8,-12.5,.38,5,H)
    room(s*5.25,5,5.5,.38,H)
    room(s*5.25,-4,5.5,.38,H)
    room(s*17.6,-2,4.8,.38,H)
    room(s*8,-13,.38,4,H,H)
    room(s*8,-4,.38,4,H,H)
    const sideWall=s*powerRoom.w/2
    room(sideWall,2.5,.24,9,H-1,H+1)
    room(sideWall,7.5,.24,1,H,H)
    room(sideWall,13.5,.24,3,H,H)
    room(s*9.4,-2,2.8,.38,H,H)
    room(s*5,-4,6,.38,H,H)
    room(s*17.6,-2,4.8,.38,H,H)
    room(s*16,11,.5,4,2.15,H,'cabinet')
    room(s*10,-12,2,2.7,1.3,H,'cabinet')
    room(s*2.35,.36,1.16,2.8,2.95,H,'cabinet')
    room(s*7.35,7.6+s*1.4,1.48,2.15,2.42,H,'cabinet')
    room(s*6.6,-10,1.22,5.1,2.35,0,'cabinet')
  }
  room(0,powerEntry-Z,7,.46,H,H)
  room(0,6.5,5.9,1.28,1.27,0,'reception')
  room(0,1,2.8,3.7,2.78,0,'cabinet')
  room(0,-12,5.3,1.12,1.65,H,'cabinet')
  const side=winter?-1:1
  const lever={x:0,y:H,z:Z+11,name:'二层供电室',kind:'lever',code:'闸'}
  room(lever.x,11,1.12,.76,1.78,H,'lever')
  for(const [x,z,up,rare] of [[-17.5,12],[18,4],[5,2,0,1],[-12,-12],[3,-12],[13,11,1,1],[-17,-12,1],[5.8,-12,1],[0,.36,1,1],[-4,13,1,1]]){
    caches.push({x:x*side,z:z+Z,y:up?H:0,kind:rare?'safe':'case'})
  }
  for(const [x,z,up,elite] of [[-6,10],[5,-7],[12,-7,1],[-5,3,1],[4.8,11,1,1]]){
    drones.push({x:x*side,z:Z+z,base:up?H:0,range:4,elite:!!elite,ground:true})
  }
  return lever
}
