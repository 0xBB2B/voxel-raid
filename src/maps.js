import { random, distance, pick, inside } from './util.js'
import { populate } from './spawns.js'
import { buildStation, station } from './station.js'

export const maps = [
  {id:0,name:'松岭哨站',difficulty:'简单',hard:false,winter:false,limit:720,stationName:'北岭调度楼',
    desc:'东侧接驳站开局即可撤离。哨兵反应稍慢，物资以白、绿、蓝为主，金色少见。'},
  {id:1,name:'霜谷矿场',difficulty:'困难',hard:true,winter:true,limit:600,stationName:'矿务中心',
    desc:'前往矿务中心二层拉闸，再从矿道西口撤离。供电室可能遇到熔炉督军。哨兵反应快，高级物资多。'}
]
const forest = {
  exit:{x:72,z:12,name:'东侧接驳站'},
  sectors:[[-22,33,'伐木场'],[23,24,'货运区'],[-14,-8,'通信站'],[23,-24,'维修厂'],[-34,-27,'营地']],
  buildings:[[-19,30,13,10], [19,24,12,10], [-14,-7,14,14], [20,-20,16,10], [-37,-20,10,12]],
  towers:[[-8,18],[30,-39],[-44,22]],
  relays:[[-24,-11],[50,14]],
  containers:[[7.2,38,0],[10.8,33,0],[-12,40,0],[17,14,1],[20,14,1],[24,14,1],[28,14,1],
    [34,25,0],[32,36,0],[37,32,1],[-27,9,0],[-38,5,1],[-32,0,0],
    [9,1,1],[12,-5,1],[19,1,0],[32,-19,1],[38,-31,0],[4,-35,1],[-11,-33,0],[-24,-34,1]],
  blocks:[[-4.1,39,4.6,1.3,1.1],[3.75,29,4.6,1.2,1.08],[-3.6,22,3.8,1,1.36],
    [-11,23,2,1.6,1.9],[5,16,1.4,5,1.6],[8,23,1.2,2.2,1.1],
    [-12,7,2,2,1.6],[-6,4,4.9,1.1,1.1],[4,-5,5,1.2,1.52],[-4,-15,1.4,5.2,1.7],
    [-27,1,2,4,1.32],[-37,13,3.5,2,1.25],[-24,23,3,1.5,1.17],
    [33,11,1.6,2,1.2],[39,1,2.4,2,1.71],[27,-7,1.6,3.8,1.55],[16,-11,3.4,1.1,1.1],
    [19,-35,5,1.1,1.3],[-35,-34,4,2,2.1],[-11,-21,3,1,1.16],[-21,-26,1,4.6,1.21]],
  caches:[[-1.27,42],[-10,21],[-19,31],[-28,24],[19,25],[23,9],[32,29],
    [42,8],[-35,3],[-14,-8,1],[-25,-15],[-34,-23],[5,-10],[17,-2],[23,-21,1],
    [-12,-36],[32,-36],[7,-44],[-43,-30],[35,-24]],
  drones:[[0,23,4],[13,15,5],[-20,20,5],[-4,7,6],[34,8,4],[-34,9,4],[-15,-2,3,1],
    [-36,-11,6],[23,-12,5],[4,-22,5],[-32,-36,5],[36,-16,6],[-12,-29,5],[1,-42,6]],
  roads:[[0,1,6.4,109],[-3,12,91,5],[-29,0,5,88],[31,0,5,92],[-2,-29,88,5],[0,36,79,4.2]]
}
const mine = {
  exit:{x:-72,z:19,name:'矿道西口'},
  sectors:[[-22,27,'装卸站'],[25,26,'冷库'],[9,0,'精炼厂'],[-24,-21,'旧矿场'],[20,-31,'中转站']],
  buildings:[[-22,28,12,10],[26,30,12,12],[11,-2,15,11],[-23,-22,12,10],[19,-34,13,12]],
  towers:[[12,20],[-39,-29],[-9,-8],[40,4]],
  relays:[[-32,32],[27,-37],[-13,-41]],
  containers:[[-7.6,38,0],[-14,35,1],[-17,35,1],[13,38,0],[33,18,0],[36,22,0],[23,14,1],
    [6,25,1],[7,13,1],[4,13,1],[-32,11,0],[-31,5,0],[-22,2,1],[-19,2,1],[-10,7,0],
    [30,-8,0],[37,-8,0],[13,-17,0],[19,-17,0],[-6,-25,1],[-4,-35,0],[-37,-16,0],[-31,-36,1]],
  blocks:[[4.1,39,4.7,1.2,1.13],[-4,30,4.4,1.2,1.1],[6.4,32,2.1,2,1.58],[-8,21,2,2,1.7],
    [2.7,17,4,1.1,1.7],[-1.8,7,1.21,4.1,1.2],[-28,17,3.8,1.1,1.3],[-39,14,3,1,2.5],
    [18,16,1.2,4,1.1],[31,1,1.5,5,1.16],[23,-13,4.1,1.6,1.15],[-29,-3,2,2,1.94],
    [-10,-14,2,2,1.13],[7,-12,4,1,1.1],[-14,-28,1,4,1.24],[-24,-36,3,1,1.22],
    [-38,-2,2,2,1.27],[32,-33,1,3,1.05],[-5,-45,5,2,1.89]],
  caches:[[1.27,42],[-22,28],[-27,20],[-39,9],[-11,10],[27,31,1],[20,15],[9,20],
    [13,-4,1],[29,-4],[36,-17],[17,-35,1],[-2,-20],[-20,-19,1],[-35,-21],[-9,-31],
    [-31,1],[-17,-42],[32,-30],[12,-20],[41,23]],
  drones:[[0,23,5],[-23,19,4],[24,21,6],[32,10,3],[-36,10,5],[-13,11,4],[9,0,3,1],
    [-1,-7,4],[25,-7,6],[36,-20,4],[30,-36,6],[-1,-29,4],[-23,-20,3,1],[-36,-10,6],
    [-27,-35,6],[17,-25,6],[42,17,4],[-26,-6,4]],
  roads:[[0,3,6,102],[0,19,94,5.1],[0,-11,96,5.1],[-36,0,4.8,86],[25,-8,5.2,62],[4,-30,81,5.2],[0,41,72,4.3]]
}

export const raidSeed=()=>Math.floor(Math.random()*0x100000000)

export function makeWorld(id,seed=raidSeed()) {
  const plan = id===1?mine:forest
  const map=maps[id],rng=random(901+id*32)
  const walls=[], buildings=[], trees=[], rocks=[], towers=[], relays=[]
  const edge=90,spawn={x:0,z:77}
  const exits=[{...plan.exit,code:'撤',radius:3.8}]
  const sectors=plan.sectors.map(([x,z,name])=>({x,z,name}))
  const caches=plan.caches.map(([x,z,rare])=>({x,z,y:0,kind:rare?'safe':'case'}))
  const drones=plan.drones.map(([x,z,range,elite],i)=>({x,z,base:0,range,elite:!!elite,ground:!!elite||i%3===2}))
  const roads=plan.roads.map(([x,z,w,d])=>({x,z,w,d}))
  const exitSide=map.winter?-1:1
  const outerBuildings=[]
  roads[0]={x:0,z:16,w:6.4,d:128}
  roads.push({x:0,z:59,w:150,d:5},{x:0,z:-43,w:152,d:5},{x:0,z:-70,w:144,d:4.5},
    {x:0,z:plan.exit.z,w:148,d:5})
  sectors.push({...station,name:map.stationName})
  for(const s of [-1,1]){
    roads.push({x:58*s,z:-5,w:5,d:149},{x:73*s,z:-4,w:4.6,d:149})
    outerBuildings.push([46*s,69,16,11],[45*s,-59,15,13],[68*s,-24,14,14])
    sectors.push({x:46*s,z:69,name:s===exitSide?'南部货场':'物资库'},
      {x:45*s,z:-59,name:s===exitSide?'变压站':'检修库'},{x:68*s,z:-24,name:s===exitSide?'转运场':'中继站'})
    for(const [x,z,rare] of [[14,63],[38,54],[46,69],[75,48],[68,-24,1],[45,-59,1],[68,-73],[31,-53],[53,0],[79,1]]){
      caches.push({x:s*x,y:0,z,kind:rare?'safe':'case'})
    }
    for(const [x,z,ground] of [[22,58],[46,66,1],[59,36],[55,-6,1],[65,-18],[51,-49,1],[34,-67],[22,-42,1]]){
      drones.push({x:x*s,z,base:0,range:5.4,ground:!!ground,elite:false})
    }
  }
  drones.unshift({x:0,z:46,base:0,range:5,ground:false,elite:false})
  drones.push({x:65*exitSide,z:plan.exit.z-6,base:0,range:4.5,ground:true,elite:false})
  function wall(x,z,w,d,h,type,y=0,extra={}) {
    const result={x,z,w,d,h,type,y,...extra}
    walls.push(result)
    return result
  }
  for(const [x,z,w,d] of [...plan.buildings,...outerBuildings]){
    const h=4.48
    buildings.push({x,z,w,d,h})
    const segment=(w-3.35)*.5
    for(const s of [-1,1]) {
      const end=z+s*d*.5
      for(const v of [-1,1]) wall(x+v*(w-segment)*.5,end,segment,.44,h,'wall')
      wall(x,end,3.35,.44,h-3.12,'wall',3.12)
      const side=x+s*w*.5
      for(const v of [-1,1])wall(side,z+v*(d+3)*.25,.44,(d-3)*.5,h,'wall')
      wall(side,z,.44,3,1.05,'wall')
      wall(side,z,.44,3,h-2.34,'wall',2.34)
    }
    wall(x,z,w+.87,d+.87,.3,'roof',h)
  }
  for(const [x,z] of [...plan.towers,[26,69],[-31,50],[77,-49],[-69,37]]) {
    towers.push({x,z})
    for(const a of [-1,1])for(const b of [-1,1]) wall(x+a*1.37,z+b*1.37,.56,.56,5,'support')
    wall(x,z,5,5,3.21,'deck',4.92)
  }
  for(const [x,z] of plan.relays) {
    relays.push({x,z})
    wall(x,z,3.2,3.2,1.16,'plinth')
  }
  const freight=[[11,67,0],[-12,68,0],[23,47,1],[-21,54,0],[41,47,0],[-41,47,0],
    [56,39,1],[-63,38,1],[-78,28,1],[78,24,1],[63,3,0],[-52,-17,1],
    [67,-35,0],[-67,-35,0],[34,-57,1],[-34,-57,1],[60,-64,1],[-60,-64,1],[65,-61,0]]
  for(const [x,z,turn] of [...plan.containers,...freight]) wall(x,z,turn?2.87:6.54,turn?6.54:2.87,2.91,'container',0,
    {turn,color:pick(rng,[0x376670,0xa74d25,0x455949,0x435e79,0x9b652e])})
  for(const [x,z,w,d,h] of plan.blocks)wall(x,z,w,d,h,'barricade')
  for(const s of [-1,1]){
    for(const [x,z,w,d,h] of [[5,65,4,1,1.25],[6,54,5,1,1.55],[32,57,1,4,1.4],
      [59,22,3,1,1.54],[78,-6,1,4,1.32],[60,-39,2,2,1.6],[23,-59,2,2,1.4],[6,-46,5,1,1.25]]){
      wall(x*s,z,w,d,h,'barricade')
    }
  }
  const lever=buildStation(wall,caches,drones,map.winter)
  const noBuild=[...caches,...drones,spawn,lever,...towers,...relays]
  for(let i=0;i<1010;i++){
    const x=Math.floor(rng()*edge*2)-edge,z=Math.floor(rng()*edge*2)-edge
    const big=rng()>.77
    const r=big?1.52:.65
    if(Math.hypot(x,z-spawn.z)<10||inside(x,z,station,r+4)||roads.some(s=>inside(x,z,s,.88))||
       exits.some(e=>distance({x,z},e)<8.25)||
       noBuild.some(p=>distance({x,z},p)<r+2.35)||
       buildings.some(s=>inside(x,z,s,r+3.5)) || walls.some(s=>inside(x,z,s,r+1.4)))continue
    if(big) {
      const w=1.7+rng()*1.73,d=1.7+rng()*1.6
      rocks.push(wall(x,z,w,d,1.16+rng()*2.36,'rock'))
    } else {
      const height=5+rng()*5
      const w=height*.078
      trees.push(wall(x,z,w,w,height,'tree'))
    }
  }
  const world={map,walls,buildings,trees,rocks,towers,relays,exits,lever,sectors,spawn,roads,edge}
  populate(world,seed,caches,drones)
  for(const c of world.caches)wall(c.x,c.z,1.28,.89,.78,'chest',c.y)
  return world
}
