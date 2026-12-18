import test from 'node:test'
import assert from 'node:assert/strict'
import { Raid, inspectionTime } from '../src/raid.js'
import { generateLoot, items, newProfile, pack, readProfile, relicIds, secureCapacity, secureColumns, sell, settle, worth } from '../src/progress.js'
import { random } from '../src/util.js'

function setup(list=[],p=newProfile()){
  const r=new Raid(p,158)
  r.enemies=[]
  r.opened={opened:true,items:[...list],pending:[],scan:0}
  return r
}
const restore=p=>readProfile(JSON.stringify(p))
const tick=(r,n,input={})=>{for(let i=0;i<n;i++)r.step(1/60,input)}

test('金条保留原价，低一档物资的最高售价不超过高一档最低售价的一半',()=>{
  const tiers=[0,1,2,3,4,5].map(t=>items.filter(i=>i.tier===t&&i.ammo==null).map(i=>i.price))
  assert.deepEqual(tiers[4],[5880,8200])
  for(let i=1;i<tiers.length;i++){
    assert.ok(Math.min(...tiers[i-1])>0)
    assert.ok(Math.max(...tiers[i-1])*2<=Math.min(...tiers[i]))
  }
  const bag=[0,1,2,3,4,5,6,7,8,9,10]
  const r=setup(),p=newProfile(),money=p.money
  r.capacity=24
  r.bag=bag
  r.finish('win')
  assert.equal(settle(p,r).value,worth(bag))
  assert.equal(sell(p,-1),worth(bag)-items[10].price)
  assert.equal(p.money,money+worth(bag)-items[10].price)
  assert.equal(p.stash[10],1)
})

test('安全箱是独立的两行两列，可放一个四格、两个两格或四个一格物品',()=>{
  assert.deepEqual([secureCapacity,secureColumns],[4,2])
  for(const list of [[10],[8,9],[1,0,6],[0,5,6,7]]){
    const r=setup([...list,0])
    r.bag=Array(r.capacity).fill(0)
    for(let i=0;i<list.length;i++)assert.ok(r.take(0,true))
    assert.equal(r.secureUsed,4)
    assert.deepEqual(r.secure,list)
    assert.ok(pack(r.secure,4,2))
    assert.equal(r.take(0,true),false)
    assert.equal(r.store(0),false)
    assert.equal(r.retrieve(0),false)
    assert.deepEqual(r.opened.items,[0])
    assert.deepEqual(r.secure,list)
    assert.equal(r.bag.length,r.capacity)
  }
})

test('未搜出的物资不能存入，批量拾取只放背包，取回和再存入不复制物资',()=>{
  const r=setup([0,5,1])
  r.opened.pending=[10]
  assert.equal(r.take(3,true),false)
  assert.equal(r.takeAll(),false)
  assert.deepEqual(r.secure,[])
  assert.deepEqual(r.bag,[5,1,0])
  assert.ok(r.store(1))
  assert.deepEqual(r.bag,[5,0])
  assert.deepEqual(r.secure,[1])
  assert.ok(r.retrieve(0))
  assert.deepEqual(r.bag,[5,0,1])
  assert.equal(r.store(-1),false)
  assert.equal(r.retrieve(0),false)
  assert.equal(r.take(0,true),false)
})

test('安全箱在各种结局只入库一次，普通背包仅在成功撤离后带出',()=>{
  for(const result of ['win','down','timeout','abandon']){
    const p=newProfile(),r=setup([1,5,0,7])
    assert.ok(r.take(0,true))
    assert.ok(r.take(0,true))
    assert.ok(r.take(0,true))
    assert.ok(r.takeAll())
    const win=result==='win'
    if(result==='down')r.hit(200,{x:1,z:0})
    else r.finish(result)
    assert.equal(r.retrieve(0),false)
    assert.equal(r.store(0),false)
    assert.equal(settle(p,r).value,worth([1,5,0])+(win?items[7].price:0))
    assert.equal(settle(p,r),undefined)
    const saved=restore(p)
    assert.equal(saved.stats.wins,Number(win))
    assert.equal(saved.history[0].secured,worth([1,5,0]))
    for(const id of [1,5,0])assert.equal(saved.stash[id],1)
    assert.equal(saved.stash[7],Number(win))
    assert.equal(sell(saved,-1),saved.stats.total)
  }
})

test('五种红色物资能单独出售，出售普通物资不误卖，展示记录永久保留',()=>{
  assert.equal(relicIds.length,5)
  assert.equal(new Set(relicIds.map(id=>items[id].art)).size,5)
  const p=readProfile('{"stash":[0,0,0,0,0,0,0,0,0,0,2]}')
  const r=setup(relicIds)
  assert.ok(r.take(0,true))
  assert.ok(r.takeAll())
  r.finish('win')
  settle(p,r)
  const saved=restore(p)
  assert.deepEqual(relicIds.map(id=>saved.stash[id]),[3,1,1,1,1])
  assert.ok(worth(relicIds)>0)
  saved.stash[0]=1
  assert.equal(sell(saved,-1),items[0].price)
  assert.deepEqual(saved.stash,p.stash)
  for(const id of relicIds)assert.equal(sell(saved,id),items[id].price*p.stash[id])
  assert.deepEqual(restore(saved).collection,relicIds)
  assert.equal(worth(saved.stash.flatMap((n,id)=>n?[id]:[])),0)
})

test('死亡时只解锁安全箱中的红色物资',()=>{
  const p=newProfile(),r=setup([10,11])
  r.take(0,true)
  r.take(0)
  r.hit(110,{x:1,z:0})
  settle(p,r)
  assert.equal(p.stash[10],1)
  assert.equal(p.stash[11],0)
  assert.equal(p.money,2500)
})

test('每种红色藏品首次拿到时顺次检视约三秒，搜索和背包界面不消耗检视时间',()=>{
  const p=newProfile(),r=setup([11,11,12,0])
  r.take(0,true)
  r.takeAll()
  tick(r,200)
  assert.equal(r.inspection,null)
  r.closeLoot()
  tick(r,120,{browsing:true})
  assert.equal(r.inspection,null)
  tick(r,1)
  assert.equal(r.inspection.id,11)
  assert.equal(inspectionTime,3)
  tick(r,179)
  assert.equal(r.inspection.id,11)
  tick(r,1)
  assert.equal(r.inspection.id,12)
  tick(r,180)
  assert.equal(r.inspection,null)
  assert.deepEqual(r.events.filter(e=>e.type==='inspect').map(e=>e.id),[11,12])
  p.inspected=[...r.inspected]
  const next=setup([11,12],restore(p))
  next.takeAll()
  next.closeLoot()
  tick(next,1)
  assert.equal(next.inspection,null)
})

test('检视遇到操作可立即中断，已放回的物品不会触发检视',()=>{
  const r=setup([11,12])
  r.takeAll()
  r.drop(r.bag.indexOf(11))
  r.closeLoot()
  tick(r,1)
  assert.equal(r.inspection.id,12)
  tick(r,1,{fire:true})
  assert.equal(r.inspection,null)
  assert.equal(r.player.ammo,r.kit.charge-1)
  assert.equal(r.inspected.has(11),false)
})

test('简单开局直接撤离，困难需拉闸且普通和重装哨兵的血量、反应速度均提升',()=>{
  function encounter(map,elite){
    const r=new Raid({...newProfile(),map},71)
    assert.equal(r.powered,map===0)
    const e=r.enemies.find(enemy=>enemy.elite===elite)
    Object.assign(e,{x:0,z:r.player.z-12,base:0})
    r.enemies=[e]
    r.world.walls=[]
    const fired=()=>r.events.some(event=>event.type===(elite?'cannon':'hostile'))
    while(!fired()&&r.elapsed<2)r.step(1/60)
    assert.ok(fired())
    return {hp:e.max,time:r.elapsed}
  }
  for(const elite of [true,false]){
    const easy=encounter(0,elite),hard=encounter(1,elite)
    assert.ok(hard.hp>easy.hp)
    assert.ok(hard.time<easy.time)
  }
  const r=setup()
  r.closeLoot()
  Object.assign(r.player,{x:r.world.exits[0].x,z:r.world.exits[0].z})
  tick(r,301)
  assert.equal(r.result,'win')
})

test('简单模式金色稀有，困难模式普通箱和加密箱掉落更好，红色稀有且五种均能获得',()=>{
  for(const kind of ['case','safe']){
    const rng=random(729)
    let easyGold=0,hardRed=0,easyValue=0,hardValue=0
    const found=new Set()
    for(let i=0;i<10000;i++){
      const easy=generateLoot(rng,kind,false),hard=generateLoot(rng,kind,true)
      assert.ok(easy.every(id=>items[id].tier<5))
      easyGold+=Number(easy.some(id=>items[id].tier===4))
      const red=hard.filter(id=>items[id].tier===5)
      hardRed+=Number(red.length>0)
      for(const id of red)found.add(id)
      easyValue+=worth(easy)
      hardValue+=worth(hard)
    }
    assert.ok(easyGold>10&&easyGold<500)
    assert.ok(hardRed>10&&hardRed<350)
    assert.equal(found.size,5)
    assert.ok(hardValue>easyValue)
  }
})
