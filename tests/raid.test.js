import test from 'node:test'
import assert from 'node:assert/strict'
import { emptyCache, Raid } from '../src/raid.js'
import { carriedAmmo, carriedMeds, medkit } from '../src/ammo.js'
import { atSlot, moveStock, purchase, repair, repairPrice } from '../src/warehouse.js'
import { buyAmmo, buyArmor, buyMedkit, equip, owned } from './prepare.js'
import { maps } from '../src/maps.js'
import { floorHeight, station } from '../src/station.js'
import { direction, free, rayBox, visible, wallDistance, wardenScale } from '../src/physics.js'
import { armor, buy, columns, generateLoot, goldRounds, items, kits, newProfile, occupied, pack, readProfile, sell, settle, tiers, worth } from '../src/progress.js'
import { distance, random } from '../src/util.js'

const tick=(r,s,input={})=>{
  for(let i=0;i<Math.round(s*60);i++)r.step(1/60,input)
}
const raid=()=>new Raid(newProfile(),158)
for(const {id,name} of maps){
  test(name+'的两层补给点、电闸和唯一撤离点均有步行路线',()=>{
    const r=new Raid({...newProfile(),map:id}),w=r.world
    assert.equal(w.edge,90)
    assert.equal(w.exits.length,1)
    assert.equal(w.lever.y,floorHeight)
    const remaining=new Set(r.caches)
    const visited=new Set(),queue=[{...w.spawn,y:0}]
    const key=({x,y,z})=>[x,y,z].join(',')
    for(let i=0;i<queue.length;i++){
      const point=queue[i],{x,y,z}=point
      if(Math.max(Math.abs(x),Math.abs(z))>=w.edge||visited.has(key(point)))continue
      if(y&&(Math.abs(z-station.z)>=station.d/2||Math.abs(x)>=station.w/2))continue
      if(!free(w.walls,x,z,y,1.78,.34))continue
      visited.add(key(point))
      for(const c of remaining){
        if(c.y===y&&distance(c,point)<2.77&&visible(w.walls,{x,y:y+1.56,z},{...c,y:y+.86}))remaining.delete(c)
      }
      queue.push({x:x+1,y,z},{x:x-1,y,z},{x,y,z:z+1},{x,y,z:z-1})
      if(Math.abs(x)===13){
        if(!y&&z===-55)queue.push({x,y:floorHeight,z:-66})
        if(y&&z===-66)queue.push({x,y:0,z:-55})
      }
    }
    for(const p of w.drones)assert.ok(free(w.walls,p.x,p.z,p.base+(p.ground?0:.9),p.elite?2.8:p.ground?2.2:1.17,p.elite?.77:p.ground?.64:.54),JSON.stringify(p))
    assert.ok(visited.has(key({...w.exits[0],y:0})))
    Object.assign(r.player,{x:2,y:floorHeight,z:w.lever.z})
    assert.ok(visited.has(key(r.player)))
    assert.equal(r.findInteraction(),w.map.hard?w.lever:null)
    assert.deepEqual([...remaining],[])
    for(const goal of [...r.caches,w.lever,w.exits[0]]){
      const end=r.route(w.spawn,goal).at(-1)
      assert.ok(end)
      if(goal===w.exits[0]){
        assert.ok(distance(goal,end)<goal.radius)
        continue
      }
      Object.assign(r.player,end)
      r.player.yaw=Math.atan2(goal.x-end.x,end.z-goal.z)
      if(goal===w.lever&&!w.map.hard)assert.notEqual(r.findInteraction(),goal)
      else assert.equal(r.findInteraction(),goal)
    }
  })
}
function faceCache(r,cache){
  r.player.yaw=Math.atan2(cache.x-r.player.x,r.player.z-cache.z)
}
function nearCase(r){
  r.enemies=[]
  const c=r.caches.find(box=>box.kind==='case')
  Object.assign(r.player,r.route(r.player,c).at(-1))
  faceCache(r,c)
  r.step(1/60)
  return c
}
test('靠近普通箱立即打开，搜物资时行动继续计时，落地物品可直接捡回',()=>{
  const r=raid()
  const box=nearCase(r)
  assert.equal(r.nearby,box)
  r.startAction('interact')
  assert.equal(r.action,null)
  assert.equal(r.opened,box)
  assert.equal(r.searched,1)
  assert.equal(r.player.meds,0)
  assert.equal(r.take(0),false)
  assert.equal(r.takeAll(),false)
  const t=r.elapsed
  tick(r,15)
  assert.equal(r.player.meds,0)
  assert.ok(Math.abs(r.elapsed-t-15)<1e-8)
  assert.ok(r.takeAll())
  const n=r.bag.length
  assert.ok(n>=2)
  r.closeLoot()
  r.step(1/60)
  assert.equal(r.nearby,null)
  r.drop(0)
  r.startAction('interact')
  assert.equal(r.opened.kind,'drop')
  assert.ok(r.takeAll())
  assert.equal(r.bag.length,n)
})
test('满包不会吞掉物品，交换后能带走更高价值的物资',()=>{
  const r=raid()
  r.bag=Array(r.capacity).fill(0)
  r.opened={opened:true,items:[10,5]}
  assert.equal(r.takeAll(),false)
  assert.deepEqual(r.opened.items,[10,5])
  r.drop(2)
  assert.equal(r.take(0),false)
  for(let i=0;i<3;i++)r.drop(1)
  assert.equal(r.take(0),true)
  assert.deepEqual(r.opened.items,[5,0,0,0,0])
  assert.equal(r.used,r.capacity)
  assert.ok(r.bag.includes(10))
})
test('墙体阻挡能量脉冲，击毁哨兵后生成一次掉落',()=>{
  const p=newProfile()
  assert.ok(buyAmmo(p,3,60))
  assert.ok(moveStock(p,'p1','p0'))
  const r=new Raid(p,158)
  const e=r.enemies[0]
  Object.assign(e,{x:0,z:46,wait:3})
  r.player.pitch=0
  const wall={x:0,z:61,y:0,w:2,h:3,d:1}
  r.world.walls.push(wall)
  tick(r,.2,{aim:true})
  r.fire()
  assert.equal(e.hp,e.max)
  r.world.walls.pop()
  tick(r,.57,{fire:true,aim:true})
  assert.equal(e.hp,0)
  assert.equal(r.kills,1)
  assert.equal(r.caches.at(-1).kind,'patrol')
  assert.equal(r.player.ammo,kits[0].charge-5)
  r.startAction('reload');tick(r,1.4)
  assert.equal(r.player.ammo,kits[0].charge)
})
test('无护盾时直接损失生命，购买的医疗包生效一次，失败丢失当局物资',()=>{
  const p=newProfile()
  assert.ok(buyMedkit(p))
  const r=new Raid(p,158)
  r.bag=[10]
  r.hit(50,{x:1,z:0})
  assert.ok(!('shield' in r.player))
  assert.equal(r.player.health,50)
  r.startAction('heal');tick(r,1.8)
  assert.equal(r.player.health,100)
  assert.equal(r.player.meds,0)
  r.hit(105,{x:1,z:0})
  assert.equal(r.result,'down')
  settle(p,r)
  assert.equal(p.stash[10],0)
  assert.equal(p.stats.wins,0)
  assert.equal(p.stats.raids,1)
})
test('医疗包需购买，余额不足时不扣款，整叠后仍可入库，使用中断时不消耗',()=>{
  const p=newProfile()
  assert.equal(carriedMeds(p),0)
  const empty=new Raid(p,23)
  empty.hit(70,{x:0,z:1})
  empty.startAction('heal')
  assert.equal(empty.action,null)
  p.money=medkit.price-1
  assert.equal(buyMedkit(p),false)
  assert.equal(p.money,medkit.price-1)
  p.money=(medkit.stack+1)*medkit.price
  for(let i=0;i<medkit.stack;i++)assert.ok(buyMedkit(p))
  assert.equal(p.money,medkit.price)
  assert.equal(purchase(p,'med',0,1),true)
  assert.equal(p.reserve.at(-1).count,1)
  const r=new Raid(readProfile(JSON.stringify(p)),45)
  r.enemies=[]
  r.startAction('heal')
  assert.equal(r.action,null)
  r.hit(70,{x:0,z:1})
  r.startAction('heal')
  tick(r,.9)
  r.step(1/60,{fire:true})
  assert.equal(r.action,null)
  assert.equal(r.player.meds,medkit.stack)
  assert.equal(r.player.health,30)
  r.startAction('heal')
  tick(r,1.7)
  assert.equal(r.player.health,30+medkit.heal)
  r.finish('win')
  settle(p,r)
  const next=new Raid(readProfile(JSON.stringify(p)))
  assert.equal(next.player.meds,medkit.stack-1)
})

test('两项和三项升级旧档只退一次伤害和护盾费用，保留扩容等级与物资',()=>{
  for(const [level,damage] of [0,4000,13600,30400].entries()){
    for(const [shield,amount] of [[null,0],[0,0],[1,3200],[2,10700],[3,24700]]){
      const levels=shield===null?[2,level]:[2,shield,level]
      const old={...newProfile(),money:500,levels,warehouseLevel:1}
      old.stash[5]=11
      delete old.pockets
      const refunds=[]
      const load=data=>readProfile(JSON.stringify(data),n=>refunds.push(n))
      const p=load(old),refund=damage+amount
      assert.equal(p.money,500+refund)
      assert.equal(carriedMeds(p),0)
      assert.deepEqual(p.levels,[2])
      assert.equal(p.warehouseLevel,1)
      assert.deepEqual(p.stash,old.stash)
      assert.deepEqual(load(p),p)
      assert.deepEqual(refunds,refund?[refund]:[])
    }
  }
})

test('旧档伤害等级对主武器和手枪无效，也无法继续购买',()=>{
  const p={...newProfile(),money:60000,levels:[2,3],sidearm:true}
  assert.equal(buy(p,1),false)
  assert.equal(p.money,60000)
  for(const equipped of [0,1,2,-1]){
    const r=new Raid({...p,equipped},18)
    const fresh=new Raid({...p,equipped,levels:[0]},18)
    assert.equal(r.capacity,20)
    assert.equal(r.kit.id,equipped<0?3:equipped)
    assert.equal(r.damage,fresh.damage)
  }
  for(const invalid of [-1,1.5,'2',4,100,null]){
    const profile=readProfile(JSON.stringify({levels:[0,invalid],money:500}))
    assert.equal(profile.money,500)
    assert.deepEqual(profile.levels,[0])
  }
})

test('撤离倒计时在离开后归零，重新进入并停留 5 秒才入库',()=>{
  const r=raid(),p=newProfile()
  r.bag=[1,2,10]
  r.enemies=[]
  const e=r.world.exits[0]
  assert.ok(r.powered)
  Object.assign(r.player,{x:e.x,y:0,z:e.z})
  tick(r,3)
  assert.ok(r.extract>2.9)
  r.player.z+=5
  tick(r,.1)
  assert.equal(r.extract,0)
  r.player.z-=5
  tick(r,4.92)
  assert.equal(r.result,null)
  tick(r,.15)
  assert.equal(r.result,'win')
  assert.equal(settle(p,r).value,worth(r.bag))
  assert.equal(settle(p,r),undefined)
  assert.equal(p.stash[10],1)
  assert.equal(p.stats.wins,1)
  const value=sell(p,-1)
  assert.equal(value,worth([1,2]))
  assert.equal(sell(p,-1),0)
  assert.equal(p.money,2500+value)
})
test('超时判负，终局后计时和移动停止',()=>{
  const r=raid()
  r.elapsed=r.map.limit-.1
  tick(r,.21)
  assert.equal(r.result,'timeout')
  const t=r.elapsed
  tick(r,4,{forward:1})
  assert.equal(t,r.elapsed)
  assert.equal(r.player.z,r.world.spawn.z)
})
test('正交方向和掠过障碍边界的射线距离正确',()=>{
  const o={x:.5,y:1.2,z:2},v=direction(0,0)
  const s={x:0,y:0,z:0,w:1,h:2,d:1}
  assert.equal(rayBox(o,v,s),1.5)
  assert.equal(rayBox({...o,x:.6},v,s),Infinity)
  assert.equal(wallDistance([s],o,{x:0,y:-1,z:0},22),1.2)
})
test('背包扩容扣除金币和材料，读档保留容量，损坏的存档可恢复默认值',()=>{
  const p=newProfile()
  assert.equal(buy(p,0),false)
  assert.equal(p.money,2500)
  p.stash[0]=2
  p.stash[1]=1
  assert.equal(buy(p,0),true)
  assert.equal(p.money,0)
  assert.equal(p.stash[0]+p.stash[1],0)
  assert.equal(buy(p,0),false)
  assert.equal(new Raid(p).capacity,16)
  assert.deepEqual(readProfile(JSON.stringify(p)),p)
  assert.deepEqual(readProfile('{'),newProfile())
  assert.deepEqual(readProfile('{"stash":[-1],"levels":[0,null,100]}').levels,[0])
})

test('出生点直行没有物资箱，贴墙时能沿墙面移动但不能穿过',()=>{
  const r=raid()
  tick(r,1.6,{forward:1})
  assert.ok(r.player.z<r.world.spawn.z-6)
  assert.equal(r.nearby,null)
  r.world.walls=[{x:0,y:0,z:r.player.z-3,w:8,h:3,d:1}]
  const wall=r.world.walls[0]
  tick(r,.89,{forward:1,right:1})
  assert.ok(r.player.x>2)
  assert.ok(r.player.z>=wall.z+.84)
  assert.ok(r.player.z<wall.z+1)
})
test('能跳过低矮掩体，在顶面落稳后再回到地面',()=>{
  const r=raid()
  r.world.walls=[{x:0,y:0,z:r.player.z-2.6,w:3,h:.96,d:1.2}]
  r.step(1/60,{forward:1,jump:true})
  tick(r,.55,{forward:1})
  tick(r,.33)
  assert.equal(r.player.grounded,true)
  assert.equal(r.player.y,.96)
  tick(r,.7,{forward:1})
  assert.equal(r.player.y,0)
  assert.equal(r.player.grounded,true)
})
test('未靠近时无法开箱，普通箱、加密箱和残骸在交互当帧打开',()=>{
  const r=raid()
  r.startAction('interact')
  assert.equal(r.searched,0)
  assert.equal(r.opened,null)
  tick(r,.8,{forward:1})
  for(const kind of ['case','safe','patrol','elite']){
    const c={x:r.player.x,y:0,z:r.player.z-1.8,kind,items:[],opened:false}
    r.caches=[c]
    r.step(1/60,{action:'interact'})
    assert.equal(r.opened,c)
    assert.equal(r.action,null)
    assert.equal(c.scan,0)
    assert.ok(c.pending.length)
    assert.equal(r.takeAll(),false)
    r.closeLoot()
  }
  assert.equal(r.searched,2)
})
function incoming(elite,map=0){
  const r=new Raid({...newProfile(),map},158)
  const e=r.enemies.find(enemy=>enemy.elite===elite)
  Object.assign(r.player,{x:0,z:0})
  Object.assign(e,{x:0,z:-18})
  r.enemies=[e]
  r.world.walls=[]
  return r
}

function firstShot(r){
  for(let i=0;i<120&&!r.shots.length;i++)r.step(1/60)
  assert.equal(r.shots.length,1)
}

test('开箱和整理背包时哨兵继续追击并造成伤害，面板操作不会让角色走动或开火',()=>{
  for(const loot of [false,true]){
    const r=incoming(false)
    const p=r.player
    if(loot)r.reveal(r.caches[0])
    tick(r,1.25,{browsing:!loot,fire:true,forward:1})
    assert.ok(r.enemies[0].z>-18)
    assert.equal(p.health,87)
    assert.equal(p.z,0)
    assert.equal(p.ammo,r.kit.charge)
    if(loot)assert.equal(r.opened,r.caches[0])
  }
})

test('精英炮弹在搜物资时继续飞行，致命伤害直接结算并关闭箱子',()=>{
  const r=incoming(true)
  firstShot(r)
  r.player.health=20
  r.reveal(r.caches[0])
  tick(r,1)
  assert.equal(r.result,'down')
  assert.equal(r.opened,null)
  assert.equal(r.takeAll(),false)
  assert.equal(r.events.filter(e=>e.type==='result').length,1)
})

test('搜箱过程中超时、撤离都能正常结算，结束后停止搜索',()=>{
  for(const win of [false,true]){
    const r=raid()
    r.enemies=[]
    if(win){
      r.powered=true
      const exit=r.world.exits[0]
      Object.assign(r.player,{x:exit.x,z:exit.z})
    }else r.elapsed=r.map.limit-.2
    r.reveal(r.caches[0])
    tick(r,5.2)
    assert.equal(r.result,win?'win':'timeout')
    assert.equal(r.opened,null)
    const last=r.caches[0].scan
    tick(r,1)
    assert.equal(r.caches[0].scan,last)
    assert.equal(r.events.filter(e=>e.type==='result').length,1)
  }
})

test('看背包期间治疗、换弹和拉闸按正常时间完成',()=>{
  const p={...newProfile(),map:1}
  assert.ok(buyMedkit(p))
  const r=new Raid(p,54)
  r.enemies=[]
  r.player.health=30
  r.startAction('heal')
  tick(r,1.7,{browsing:true})
  assert.equal(r.player.health,30+medkit.heal)
  assert.equal(r.player.meds,0)
  r.player.ammo=1
  r.startAction('reload')
  tick(r,r.kit.reload+.1,{browsing:true})
  assert.equal(r.player.ammo,r.kit.charge)
  Object.assign(r.player,{x:2,y:floorHeight,z:r.world.lever.z})
  r.startAction('interact')
  tick(r,1.3,{browsing:true})
  assert.equal(r.powered,true)
})

test('普通哨兵先追击，开火后两帧内打到近处目标，临时横移无法躲开',()=>{
  for(const map of [0,1]){
    const r=incoming(false,map)
    firstShot(r)
    assert.ok(r.enemies[0].z>-18)
    assert.equal(r.player.health,100)
    r.step(1/60,{right:1,sprint:true})
    assert.equal(r.player.health,map?84:87)
    assert.equal(r.shots.length,0)
    assert.equal(r.events.filter(e=>e.type==='hurt').length,1)
    assert.ok(!r.events.some(e=>e.type==='explosion'))
  }
})

test('高速攻击不会穿透薄墙，碰撞发生在墙面',()=>{
  const r=incoming(false)
  firstShot(r)
  r.world.walls.push({x:0,z:-2.2,w:6,d:.05,y:0,h:3})
  tick(r,.2)
  const impact=r.events.find(e=>e.type==='impact')
  assert.ok(impact.point.z< -2.2&&impact.point.z> -2.4)
  assert.equal(r.player.health,100)
  assert.equal(r.shots.length,0)
})

test('精英哨兵标记落点，再发射一枚炮弹，直击不重复扣血',()=>{
  for(const map of [0,1]){
    const r=incoming(true,map)
    for(let i=0;i<60&&!r.enemies[0].target;i++)r.step(1/60)
    const target=r.enemies[0].target
    assert.equal(target.z,0)
    assert.equal(r.shots.length,0)
    firstShot(r)
    assert.equal(r.shots[0].target,target)
    assert.equal(r.enemies[0].target,null)
    tick(r,.74)
    assert.deepEqual(r.events.map(e=>e.type),['alert','warning','cannon','explosion','hurt'])
    assert.equal(r.player.health,map?58:62)
    assert.equal(r.shots.length,0)
  }
})

test('炮弹落点锁定后不跟人移动，爆炸伤害随距离降低，圈外不受伤',()=>{
  const damage=[1,2,4,5,8].map(x=>{
    const r=incoming(true)
    tick(r,.7)
    r.player.x=x
    tick(r,1)
    const blast=r.events.find(e=>e.type==='explosion')
    assert.ok(Math.abs(blast.point.x)<.001&&Math.abs(blast.point.z)<.001)
    return 100-r.player.health
  })
  assert.ok(damage[0]>damage[1]&&damage[1]>damage[2]&&damage[2]>0)
  assert.deepEqual(damage.slice(3),[0,0])
})

test('炮弹先碰墙就在墙外炸，爆炸不会穿过墙或楼板',()=>{
  const r=incoming(true)
  firstShot(r)
  r.world.walls.push({x:0,y:0,z:-2,w:6,h:4,d:.25})
  tick(r,.6)
  const blast=r.events.find(e=>e.type==='explosion')
  assert.ok(blast.point.z< -2&&blast.point.z> -2.5)
  assert.equal(r.player.health,100)
  const s=raid()
  Object.assign(s.player,{x:2.1,y:floorHeight,z:s.world.lever.z})
  s.explode({damage:38,v:{x:0,z:1}},{x:2.1,y:3.7,z:s.world.lever.z})
  assert.equal(s.player.health,100)
})

test('精英哨兵蓄力中失去视野会取消攻击，已发射的炮弹可以独立落地',()=>{
  const r=incoming(true)
  tick(r,.7)
  assert.ok(r.enemies[0].target)
  r.world.walls.push({x:0,y:0,z:-9,w:12,h:4,d:.35})
  tick(r,1)
  assert.equal(r.enemies[0].target,null)
  assert.equal(r.events.some(e=>e.type==='cannon'),false)
  const fired=incoming(true)
  firstShot(fired)
  fired.enemies=[]
  tick(fired,.55)
  assert.equal(fired.events.filter(e=>e.type==='explosion').length,1)
})
test('哨兵听声调查、通知附近同伴，只追踪上次发现的位置',()=>{
  const r=raid(),[a,b,c]=r.enemies
  r.enemies=[a,b,c]
  for(const [e,z] of [[a,56],[b,48],[c,35]])Object.assign(e,{x:0,z})
  r.world.walls=[{x:0,z:63,w:12,d:1,y:0,h:4}]
  r.fire()
  assert.ok(a.alert>0)
  assert.equal(b.alert,0)
  r.player.x=3
  tick(r,.8)
  assert.equal(a.last.x,0)
  assert.equal(r.shots.length,0)
  assert.ok(a.z>56)
  r.world.walls=[]
  r.step(1/60)
  assert.ok(b.alert>0)
  assert.equal(b.last.x,3)
  assert.equal(c.alert,0)
})

test('哨兵能沿两边楼梯上下楼，楼板和隔墙后的目标不会被直接攻击',()=>{
  for(const s of [-1,1])for(const up of [true,false]){
    const r=raid(),e=r.enemies.find(a=>a.ground&&!a.elite)
    r.enemies=[e]
    Object.assign(e,{x:s*13,z:up?-54:-70,base:up?0:floorHeight})
    Object.assign(r.player,{x:s*(up?5:4),z:up?-70:-54,y:up?floorHeight:0})
    r.makeNoise(23)
    tick(r,3)
    assert.ok(e.base>0&&e.base<floorHeight)
    assert.equal(r.shots.length,0)
    assert.equal(r.player.health,100)
    tick(r,6)
    assert.equal(e.base,r.player.y)
    assert.ok(r.player.health<100)
  }
})

test('加密箱和重装哨兵的掉落有稀有保底，最高价值物资排在前面',()=>{
  const rng=random(54)
  for(let i=0;i<100;i++){
    const vault=generateLoot(rng,'safe',!!(i%2))
    const heavy=generateLoot(rng,'elite',!!(i%2))
    assert.ok(vault[0]>=7)
    assert.ok(heavy[0]>=(i%2?9:7))
    for(const group of [vault,heavy])assert.deepEqual(group,[...group].sort((a,b)=>b-a))
  }
})
test('三种主武器的弹匣容量、紫弹伤害和自动换弹符合武器配置',()=>{
  for(const k of kits.filter(kit=>kit.price)) {
    const p=newProfile()
    if(k.id)assert.ok(equip(p,k.id))
    p.money=12000
    assert.ok(buyAmmo(p,3,90))
    assert.ok(moveStock(p,'p1','p0'))
    const r=new Raid(p,827)
    r.enemies=[]
    assert.equal(r.kit.id,k.id)
    assert.equal(r.player.ammo,k.charge)
    assert.equal(r.damage,k.power*4/5)
    for(let i=0;i<660&&r.action?.type!=='reload';i++)r.step(1/60,{fire:true,aim:true})
    assert.equal(r.player.ammo,0)
    assert.equal(r.action.type,'reload')
    tick(r,k.reload+.1)
    assert.equal(r.player.ammo,k.charge)
  }
})
test('高级装备成功带出后保留，失败只丢当前那件，仓库武器可重新装备',()=>{
  const p=newProfile()
  assert.ok(equip(p,2))
  assert.equal(equip(p,1),false)
  assert.equal(p.money,200)
  const a=new Raid(p,41)
  a.bag=[10,4]
  a.kills=2
  a.searched=3
  a.finish('win')
  assert.equal(settle(p,a).bonus,1400)
  assert.deepEqual(owned(p),[true,false,true,false])
  assert.equal(p.money,1600)
  assert.equal(sell(p,4),items[4].price)
  assert.ok(equip(p,1))
  assert.ok(equip(p,2))
  const b=new Raid(p,52)
  b.bag=[7,8]
  b.finish('abandon')
  assert.equal(settle(p,b).win,false)
  assert.equal(p.equipped,-1)
  assert.deepEqual(owned(p),[true,true,false,false])
  assert.equal(p.stash[10],1)
  assert.equal(p.stash[7],0)
  const balance=1600+items[4].price-kits[1].price
  assert.equal(p.money,balance)
  assert.deepEqual(readProfile(JSON.stringify(p)),p)
  assert.ok(equip(p,0))
  assert.equal(p.money,balance)
  assert.ok(buyAmmo(p,0,30))
  assert.equal(new Raid(p).kit.id,0)
  assert.deepEqual(readProfile(JSON.stringify(p)),p)
})

function advance(r,point){
  const p=r.player
  for(let frame=0;frame<2700&&!r.result;frame++){
    const dx=point.x-p.x,dz=point.z-p.z,d=Math.hypot(dx,dz)
    if(d<.09)return
    const enemy=r.enemies.filter(e=>e.hp&&distance(e,p)<29&&visible(r.world.walls,r.eye,e))
      .sort((a,b)=>distance(a,p)-distance(b,p))[0]
    if(enemy&&!r.action){
      p.yaw=Math.atan2(enemy.x-p.x,p.z-enemy.z)
      const targetY=enemy.boss?enemy.base+24.8*wardenScale(true,true):enemy.y
      p.pitch=Math.atan2(targetY-r.eye.y,distance(p,enemy))
      r.step(1/60,{aim:true,fire:true})
    }else{
      if(p.health<65&&p.meds&&!r.action)r.startAction('heal')
      p.yaw=0
      p.pitch=0
      r.step(1/60,{right:dx/d,forward:-dz/d,sprint:d>1})
    }
  }
  throw Error(JSON.stringify({p:[p.x,p.y,p.z],goal:point,health:p.health,k:r.kills,t:r.elapsed,result:r.result}))
}
function follow(r,goal){
  const path=r.route(r.player,goal)
  assert.ok(path.length)
  for(const waypoint of path)advance(r,waypoint)
}

test('供电室内可以在同一个位置转身选择电闸或加密箱',()=>{
  const r=new Raid({...newProfile(),map:1},158)
  const box=r.caches.find(c=>c.kind==='safe'&&c.y===floorHeight&&c.z>-51&&Math.abs(c.x)<7)
  const side=Math.sign(box.x)
  Object.assign(r.player,{x:side*2.35,y:floorHeight,z:-50.8,yaw:side*Math.PI/2})
  assert.equal(r.findInteraction().kind,'safe')
  r.player.yaw=-side*Math.PI/3
  assert.equal(r.findInteraction(),r.world.lever)
})

test('任一级台阶上的路线都指向同一楼梯的正确出口，追踪楼梯上的目标也经由平台',()=>{
  const r=raid(),{spawn,lever,exits}=r.world
  for(const x of [-13,13]){
    const top={x,z:-66,y:floorHeight},bottom={x,z:-55,y:0}
    for(let i=1;i<=18;i++){
      const point={x,y:i*.25,z:-55.75-i*.5}
      assert.deepEqual(r.route(point,lever).slice(0,2),[point,top])
      assert.deepEqual(r.route(point,exits[0]).slice(0,2),[point,bottom])
      assert.deepEqual(r.route(spawn,point).slice(-2),[bottom,point])
      assert.deepEqual(r.route(lever,point).slice(-2),[top,point])
    }
  }
})

test('大楼东西两道楼梯都能步行往返二层供电室',()=>{
  for(const s of [-1,1]){
    const r=new Raid({...newProfile(),map:1},158)
    r.enemies=[]
    Object.assign(r.player,{x:0,y:0,z:-46})
    const path=[[0,-53],[13*s,-53],[13*s,-71],[0,-71],[0,-65],[5*s,-65],[5*s,-53],[1.55*s,-53]]
    for(const [x,z] of path)advance(r,{x,z})
    assert.equal(r.player.y,floorHeight)
    assert.ok(r.canPull())
    for(const [x,z] of path.reverse())advance(r,{x,z})
    assert.equal(r.player.y,0)
    assert.equal(r.canPull(),false)
  }
})

for(const m of maps){
  test(m.name+'实走搜箱、遇敌、'+(m.hard?'上楼拉闸':'直接前往撤离点')+'、撤离及读档',()=>{
    const p={...newProfile(),map:m.id}
    p.money=m.hard?16000:8500
    const level=m.hard?4:3,grade=m.hard?4:3
    assert.ok(buyArmor(p,'helmet',level))
    assert.ok(buyArmor(p,'vest',level))
    for(let i=0;i<(m.hard?5:3);i++)assert.ok(buyMedkit(p))
    assert.ok(buyAmmo(p,grade,210))
    assert.ok(moveStock(p,'p0','p4'))
    assert.equal(p.money,m.hard?580:340)
    const r=new Raid(p,3734)
    const first=[...r.caches].sort((a,b)=>distance(a,r.player)-distance(b,r.player))[0]
    follow(r,first)
    if(r.action)tick(r,r.action.duration-r.action.t+1/60)
    faceCache(r,first)
    r.startAction('interact')
    assert.equal(r.opened,first)
    tick(r,16)
    assert.ok(r.takeAll())
    r.closeLoot()
    let expected=worth(r.bag)
    assert.ok(expected>0)
    assert.equal(r.powered,!m.hard)
    if(m.hard){
      follow(r,r.world.lever)
      assert.equal(r.player.y,floorHeight)
      assert.ok(r.canPull())
      if(r.action)tick(r,r.action.duration-r.action.t+1/60)
      r.step(1/60,{action:'interact'})
      assert.equal(r.action?.type,'pull')
      tick(r,1.4)
      assert.equal(r.boss.hp,0)
      const cache=r.caches.find(c=>c.kind==='boss')
      follow(r,cache)
      if(r.action)tick(r,r.action.duration-r.action.t+1/60)
      faceCache(r,cache)
      r.startAction('interact')
      assert.equal(r.opened,cache)
      tick(r,10)
      assert.ok(r.take(cache.items.indexOf(goldRounds)))
      r.takeAll()
      r.closeLoot()
      const n=r.ammunition.counts[4]
      assert.ok(r.packGoldRounds())
      assert.equal(r.ammunition.counts[4],n+120)
      expected=worth(r.bag)
    }
    assert.ok(r.powered)
    follow(r,r.world.exits[0])
    assert.equal(r.extracting,r.world.exits[0])
    tick(r,5.1)
    assert.equal(r.result,'win')
    assert.ok(r.kills>0)
    settle(p,r)
    const restored=readProfile(JSON.stringify(p))
    assert.equal(restored.stats.wins,1)
    assert.equal(restored.stats.kills,r.kills)
    assert.equal(restored.stats.total,expected)
    assert.equal(carriedMeds(restored),r.player.meds)
    assert.deepEqual(carriedAmmo(restored),r.ammunition)
    assert.ok(carriedAmmo(restored).counts[grade]<210)
    assert.equal(sell(restored,-1),expected)
  })
}

test('六色物资各自计时，搜索中的物品不可见、不能提前取走',()=>{
  const r=raid()
  r.enemies=[]
  const ids=tiers.map((_,i)=>items.findIndex(it=>it.tier===i))
  assert.deepEqual(tiers.map(([color])=>color),['白','绿','蓝','紫','黄','红'])
  const c=r.opened={opened:true,items:[],pending:[...ids],scan:0}
  let previous=0
  for(const id of ids){
    const t=r.searchDuration
    assert.ok(t>previous)
    assert.ok(!emptyCache(c))
    r.step(t-.01)
    assert.deepEqual(c.items,[])
    assert.equal(r.take(0),false)
    assert.equal(r.takeAll(),false)
    r.step(.01)
    assert.deepEqual(c.items,[id])
    assert.equal(r.take(0),true)
    assert.equal(c.scan,0)
    previous=t
  }
  assert.deepEqual(r.bag,ids)
  assert.ok(emptyCache(c))
  assert.equal(r.searchDuration,0)
  assert.ok(Math.abs(r.elapsed-tiers.reduce((sum,tier)=>sum+tier[2],0))<1e-8)
})

test('中途关箱保留已搜物品和单件进度，重新打开不重复计数、不赠送医疗包',()=>{
  const r=raid()
  nearCase(r)
  r.step(1/60,{action:'interact'})
  const c=r.opened,all=[...c.pending]
  tick(r,r.searchDuration+.12)
  assert.ok(r.take(0))
  assert.equal(r.bag[0],all[0])
  assert.equal(c.items.length,0)
  const progress=c.scan
  r.closeLoot()
  tick(r,2)
  assert.equal(c.scan,progress)
  assert.equal(r.nearby,c)
  r.startAction('interact')
  assert.equal(r.opened,c)
  assert.equal(c.scan,progress)
  assert.equal(r.player.meds,0)
  assert.equal(r.searched,1)
  tick(r,20)
  assert.equal(r.player.meds,0)
  assert.deepEqual(c.items,all.slice(1))
  assert.equal(r.takeAll(),true)
  assert.deepEqual([...r.bag].sort(),all.sort())
  assert.ok(emptyCache(c))
})

test('全部拾取优先高价值，剩余空间放不下大件时会继续找小件',()=>{
  const r=raid()
  r.bag=Array(r.capacity-2).fill(0)
  const c=r.opened={opened:true,items:[5,10,9],pending:[],scan:0}
  assert.equal(r.takeAll(),false)
  assert.equal(r.used,r.capacity)
  assert.equal(r.bag.at(-1),9)
  assert.deepEqual(c.items,[5,10])
  r.drop(0)
  assert.equal(r.takeAll(),false)
  assert.equal(r.bag.at(-1),5)
  assert.deepEqual(c.items,[10,0])
})

test('背包按形状排放，自动旋转和重排后不会重叠、越界或改变物品',()=>{
  assert.equal(pack([10,10,10],12),null)
  assert.equal(occupied([10,9,7]),7)
  const rng=random(933)
  for(const cap of [12,16,20,24]){
    for(let i=0;i<80;i++){
      const list=[]
      for(let j=0;j<cap;j++){
        const id=Math.floor(rng()*items.length)
        if(pack([...list,id],cap))list.push(id)
      }
      const layout=pack(list,cap),cells=new Set()
      assert.equal(layout.length,list.length)
      layout.forEach(({col,row,w,h},k)=>{
        const item=items[list[k]]
        assert.deepEqual([w,h].sort(),[item.w,item.h].sort())
        assert.ok(col+w<=columns)
        for(let y=row;y<row+h;y++)for(let x=col;x<col+w;x++){
          const slot=y*columns+x
          assert.ok(slot>=0&&slot<cap&&!cells.has(slot))
          cells.add(slot)
        }
      })
      assert.equal(cells.size,occupied(list))
    }
  }
})

test('四种装备都能直接腰射，冲锋枪腰射最集中，每种开镜后都更准',()=>{
  for(const {id,charge,hip,spread} of kits){
    const r=new Raid({...newProfile(),equipped:id===3?-1:id,sidearm:id===3},18)
    r.step(1/60,{fire:true})
    assert.equal(r.player.ammo,charge-1)
    assert.equal(r.spread,hip)
    tick(r,kits[id].bolt?kits[id].cooldown+.3:.3,{aim:true})
    assert.ok(r.scoped)
    assert.ok(Math.abs(r.spread-spread)<1e-8&&r.spread<hip)
    tick(r,.65)
    r.step(1/60,{fire:true})
    assert.equal(r.player.ammo,charge-2)
    assert.equal(r.scoped,false)
  }
  assert.ok(kits.every(k=>k.id===1||k.hip>kits[1].hip))
})

test('四种装备的命中判定分别受各自最大游戏距离限制',()=>{
  assert.deepEqual(kits.map(k=>k.range),[85,40,165,32])
  for(const {id,range} of kits){
    const r=new Raid({...newProfile(),equipped:id===3?-1:id,sidearm:id===3},18)
    const p=r.player,e=r.enemies[0]
    r.world.walls=[]
    r.enemies=[e]
    p.pitch=0
    r.spreadRand=()=>0
    e.x=p.x
    e.z=p.z-range-2
    r.fire()
    assert.equal(e.hp,e.max)
    assert.equal(r.events.at(-1).point.z,p.z-range)
    r.updateAction(r.kit.cooldown,{})
    p.cooldown=0
    e.z=p.z-range+1
    r.fire()
    assert.ok(e.hp<e.max)
  }
})

test('狙击枪满匣十发，长按开火每枪都要先拉栓，最后一枪拉完才换弹',()=>{
  const r=new Raid({...newProfile(),equipped:2},18)
  r.enemies=[]
  assert.equal(r.player.ammo,10)
  tick(r,.3,{aim:true})
  r.changeZoom(1)
  for(let i=0;i<10;i++){
    assert.ok(r.scoped)
    assert.equal(r.magnification,4)
    r.fire()
    assert.equal(r.action.type,'bolt')
    tick(r,.4,{fire:true,aim:true})
    assert.equal(r.player.ammo,9-i)
    assert.ok(!r.scoped)
    assert.equal(r.action.type,'bolt')
    tick(r,.55,{aim:true})
    assert.equal(r.action?.type,i===9?'reload':undefined)
    assert.equal(r.reserve,80)
  }
  assert.equal(r.events.filter(e=>e.type==='fire').length,10)
  assert.equal(r.events.filter(e=>e.type==='bolt'&&e.closing).length,10)
  tick(r,r.kit.reload,{aim:true})
  assert.ok(r.scoped)
  assert.equal(r.player.ammo,10)
  assert.equal(r.reserve,70)
})

test('拉栓期间按换弹会等到锁定，背包内仍推进动作，弹药数量守恒',()=>{
  const r=new Raid({...newProfile(),equipped:2},18)
  r.enemies=[]
  r.fire()
  r.step(1/60,{action:'reload'})
  assert.equal(r.action.type,'bolt')
  tick(r,.94,{browsing:true})
  assert.equal(r.action.type,'reload')
  tick(r,r.kit.reload,{browsing:true})
  assert.equal(r.player.ammo,10)
  assert.equal(r.reserve,79)
})

test('狙击镜仅在瞄准时变倍，视野按 2、4、8 倍缩放，滚轮在两端停住',()=>{
  const r=new Raid({...newProfile(),equipped:2},18)
  const tangent=fov=>Math.tan(fov*Math.PI/360)
  r.changeZoom(1)
  assert.equal(r.magnification,2)
  assert.equal(r.fieldOfView(72),72)
  tick(r,1,{aim:true})
  for(const [step,multiple] of [[-1,2],[1,4],[1,8],[1,8],[-1,4],[0,8],[0,2]]){
    r.changeZoom(step)
    assert.equal(r.magnification,multiple)
    assert.ok(Math.abs(tangent(72)/tangent(r.fieldOfView(72))-multiple)<.00001)
  }
  tick(r,1)
  assert.ok(Math.abs(r.fieldOfView(72)-72)<.00001)
})

test('冲锋枪可腰射，实际命中点分布比开镜时更分散',()=>{
  const measure=aim=>{
    const r=new Raid({...newProfile(),equipped:1},21)
    r.world.walls=[]
    r.enemies=[]
    r.player.pitch=0
    tick(r,.35,{aim})
    tick(r,1.5,{aim,fire:true})
    const shots=r.events.filter(e=>e.type==='fire')
    assert.ok(shots.length>20)
    return shots.reduce((sum,e)=>sum+Math.abs(e.point.x)/(r.eye.z-e.point.z),0)/shots.length
  }
  const hip=measure(false),sight=measure(true)
  assert.ok(sight>0&&hip>sight*4)
})

test('探头随朝向左右移动视角和发射起点，松开回正，头部受墙体约束',()=>{
  const r=raid(),p=r.player
  r.world.walls=[]
  r.enemies=[]
  p.pitch=0
  const origin=r.eye
  tick(r,.5,{lean:-1,aim:true})
  assert.ok(r.eye.x<origin.x-.55)
  r.fire()
  assert.ok(r.events.at(-1).point.x<0)
  tick(r,.5,{lean:1,aim:true})
  assert.ok(r.eye.x>origin.x+.55)
  r.fire()
  assert.ok(r.events.at(-1).point.x>0)
  assert.equal(p.x,origin.x)
  assert.equal(p.z,origin.z)
  p.yaw=Math.PI/2
  tick(r,.5,{lean:1})
  assert.ok(r.eye.z>origin.z+.55)
  r.world.walls.push({x:0,z:origin.z+.51,w:4,d:.1,y:0,h:3})
  tick(r,.1,{lean:1})
  assert.ok(r.eye.z<=origin.z+.281)
  tick(r,.5)
  assert.deepEqual(r.eye,origin)
})

test('头盔和护甲只开放蓝紫金，余额不足或等级无效不扣款',()=>{
  const p=newProfile()
  p.money=5000
  assert.ok(buyArmor(p,'helmet',3))
  assert.ok(buyArmor(p,'vest',3))
  const left=5000-armor.helmet.prices[3]-armor.vest.prices[3]
  assert.equal(p.money,left)
  for(const [slot,level] of [['helmet',1],['vest',2],['vest',3],['helmet',6],['helmet',-1],['helmet',7],['unknown',1]]){
    assert.equal(buyArmor(p,slot,level),false)
    assert.equal(p.money,left)
  }
  assert.deepEqual(readProfile(JSON.stringify(p)),p)
  const old={...p}
  delete old.gear
  const migrated=readProfile(JSON.stringify(old))
  assert.deepEqual(migrated.gear,newProfile().gear)
  assert.equal(migrated.money,p.money)
  const corrupt=readProfile(JSON.stringify({gear:{helmet:{level:30,hp:800},vest:{level:1,hp:1234}}}))
  assert.equal(corrupt.gear.helmet.level,0)
  assert.equal(corrupt.gear.vest.hp,armor.vest.durability[3])
})

test('头盔和护甲分别生效，穿戴状态随撤离结果保存，受损后可修复',()=>{
  const profile=newProfile()
  profile.money=50000
  buyArmor(profile,'helmet',3)
  buyArmor(profile,'vest',5)
  const r=new Raid(profile,57)
  const {helmet,vest}=r.player.gear
  const from={x:0,z:1}
  assert.deepEqual(r.player.gear,profile.gear)
  r.hit(30,from,'helmet')
  assert.equal(helmet.hp,29)
  assert.equal(vest.hp,126)
  r.hit(25,from,'vest')
  assert.equal(vest.hp,113)
  assert.equal(helmet.hp,29)
  assert.equal(r.player.health,68)
  r.finish('win')
  settle(profile,r)
  const saved=readProfile(JSON.stringify(profile))
  assert.deepEqual(saved.gear,r.player.gear)
  const cost=repairPrice(atSlot(saved,'helmet'))
  assert.ok(cost>0&&cost<armor.helmet.prices[3])
  assert.ok(repair(saved,'helmet'))
  assert.equal(saved.money,profile.money-cost)
  assert.equal(saved.gear.helmet.hp,39)
  const next=new Raid(saved)
  next.finish('abandon')
  settle(saved,next)
  assert.deepEqual(saved.gear,newProfile().gear)
})

test('探出掩体的头部可被单独命中，耐久耗尽后不再抵消伤害',()=>{
  const p=newProfile()
  p.money=5000
  buyArmor(p,'helmet',3)
  buyArmor(p,'vest',3)
  p.gear.helmet.hp=1
  const r=new Raid(p,6)
  tick(r,.5,{lean:1})
  const shot=()=>({x:r.eye.x,y:r.eye.y,z:r.eye.z-1,v:{x:0,y:0,z:1},life:2,speed:14,damage:10})
  for(let i=0;i<2;i++){
    r.shots.push(shot())
    r.shotsTick(.1)
  }
  assert.equal(r.player.health,81)
  assert.deepEqual(r.player.gear.helmet,{level:0,hp:0})
  assert.equal(r.player.gear.vest.hp,p.gear.vest.hp)
  r.finish('win')
  settle(p,r)
  assert.equal(p.gear.helmet.level,0)
})

for(const {id,name} of maps.filter(m=>m.hard)){
  test(name+'只有一处撤离区，不能隔层、隔墙、远程或中断后通电',()=>{
    const profile={...newProfile(),map:id}
    const r=new Raid(profile,80)
    r.enemies=[]
    const {exits,lever}=r.world,e=exits[0]
    assert.equal(exits.length,1)
    Object.assign(r.player,{x:e.x,z:e.z})
    r.startAction('interact')
    tick(r,6)
    assert.equal(r.extract,0)
    assert.equal(r.powered,false)
    assert.equal(r.result,null)
    assert.equal(r.lockedZone,e)
    Object.assign(r.player,{x:2.4,z:lever.z})
    assert.equal(r.canPull(),false)
    r.player.y=floorHeight
    r.world.walls.push({x:1.25,z:lever.z,w:.2,d:3,y:floorHeight,h:3})
    assert.equal(r.canPull(),false)
    r.world.walls.pop()
    r.startAction('interact')
    assert.equal(r.action.type,'pull')
    tick(r,1.6,{right:1})
    assert.equal(r.powered,false)
    assert.equal(r.action,null)
    r.player.x=2.4
    r.startAction('interact')
    tick(r,1)
    assert.equal(r.powered,false)
    tick(r,.35)
    assert.equal(r.powered,true)
    assert.equal(r.canPull(),false)
    Object.assign(r.player,{x:e.x,z:e.z,y:0})
    tick(r,.12)
    assert.equal(r.extracting,e)
    assert.ok(r.extract>0)
    assert.equal(new Raid(profile,80).powered,false)
  })
}
