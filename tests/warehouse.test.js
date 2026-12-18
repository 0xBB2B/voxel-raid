import test from 'node:test'
import assert from 'node:assert/strict'
import { ammoCount, carriedAmmo, carriedMeds } from '../src/ammo.js'
import { armor, buy, collected, expandWarehouse, expansionCost, goldRounds, items, newProfile, readProfile, sell, settle, warehouseCapacity, warehousePrices } from '../src/progress.js'
import { armory, inventoryPanel, loadout, stash } from '../src/panels.js'
import { Raid } from '../src/raid.js'
import { atSlot, claim, equipStock, fillPockets, moveStock, priceOf, purchase, repair, sellStock, unpack, warehouse } from '../src/warehouse.js'

const reload=p=>readProfile(JSON.stringify(p))

function stockMaterials(p,kind){
  for(const {id,count} of expansionCost(p,kind).materials)p.stash[id]=count
}

test('七档扩容逐项核对材料和费用，缺任一项不扣款，成功只消耗所需数量',()=>{
  const steps=[
    [0,0,2500,{coil:2,steel:1}],
    [0,1,6800,{steel:2,battery:1,radio:1}],
    [0,2,12600,{radio:2,lens:2,crystal:1}],
    ['warehouse',0,2000,{steel:2,oil:1}],
    ['warehouse',1,6000,{coil:3,oil:2,battery:1}],
    ['warehouse',2,12000,{battery:2,drive:2,chip:1}],
    ['warehouse',3,24000,{drive:3,chip:2,bullion:1}]
  ]
  for(const [kind,level,price,materials] of steps){
    const p=newProfile(),depot=kind==='warehouse'
    if(depot)p.warehouseLevel=level
    else p.levels[0]=level
    const expand=()=>depot?expandWarehouse(p):buy(p,0)
    const cost=()=>expansionCost(p,kind)
    const reject=()=>{
      const before=JSON.stringify(p)
      assert.equal(cost().ready,false)
      assert.equal(expand(),false)
      assert.equal(JSON.stringify(p),before)
    }
    assert.equal(cost().price,price)
    assert.deepEqual(Object.fromEntries(cost().materials.map(m=>[items[m.id].art,m.count])),materials)
    p.money=price-1
    stockMaterials(p,kind)
    reject()
    p.money=price+50
    for(const {id} of cost().materials){
      p.stash[id]--
      reject()
      p.stash[id]++
    }
    for(let i=0;i<=10;i++)p.stash[i]++
    assert.ok(cost().ready)
    assert.ok(expand())
    assert.equal(p.money,50)
    assert.deepEqual(p.stash.slice(0,11),Array(11).fill(1))
    assert.equal(p.levels[0],depot?0:level+1)
    assert.equal(p.warehouseLevel,depot?level+1:0)
    const saved=reload(p)
    assert.deepEqual(saved.stash,p.stash)
    assert.equal(new Raid(saved,9).capacity,depot?12:16+level*4)
    assert.equal(warehouseCapacity(saved),depot?120+level*24:96)
    if(!cost()){
      p.money=100000
      const before=JSON.stringify(p)
      assert.equal(expand(),false)
      assert.equal(JSON.stringify(p),before)
    }
  }
})

test('同一批材料只能交一次，旧存档已扩容的等级无需补交',()=>{
  const p=reload({levels:[0],warehouseLevel:0,money:10000,stash:[2,2,1]})
  assert.ok(expansionCost(p,0).ready)
  assert.ok(expansionCost(p,'warehouse').ready)
  assert.ok(buy(p,0))
  assert.equal(expandWarehouse(p),false)
  assert.equal(p.money,7500)
  assert.deepEqual(p.stash.slice(0,3),[0,1,1])
  const old=reload({levels:[3],warehouseLevel:4,money:100})
  assert.equal(new Raid(old,7).capacity,24)
  assert.equal(warehouseCapacity(old),192)
  assert.equal(old.money,100)
})

test('仓库从 96 格开始升级，逐级扣款，旧档保留背包等级，满级和余额不足时不扣款',()=>{
  const p=reload({levels:[2,0],stash:[8,1],money:0})
  assert.equal(warehouseCapacity(p),96)
  assert.deepEqual(p.levels,[2])
  assert.equal(expandWarehouse(p),false)
  assert.equal(p.money,0)
  for(const [i,price] of warehousePrices.entries()){
    p.money=price
    stockMaterials(p,'warehouse')
    assert.ok(expandWarehouse(p))
    assert.equal(p.money,0)
    assert.equal(warehouseCapacity(reload(p)),96+(i+1)*24)
  }
  p.money=90000
  assert.equal(expandWarehouse(p),false)
  assert.equal(p.money,90000)
  assert.equal(reload({...p,warehouseLevel:1e8}).warehouseLevel,warehousePrices.length)
  assert.equal(reload({...p,warehouseLevel:-1}).warehouseLevel,0)
})

const supplyKey=(p,type,id)=>'w'+p.reserve.findIndex(s=>s.type===type&&s.id===id)
function checkGrid(p){
  const {stock,used,capacity}=warehouse(p),seen=new Set()
  for(const item of stock){
    const {row,col,w,h,size}=item
    assert.equal(w*h,size)
    assert.ok(row>=0&&col>=0&&col+w<=12&&row+h<=capacity/12)
    for(let y=row;y<row+h;y++)for(let x=col;x<col+w;x++){
      const i=y*12+x
      assert.equal(seen.has(i),false)
      seen.add(i)
    }
  }
  assert.equal(seen.size,used)
}

test('每件枪械和防具单独占地，换装后仓库保留未携带的装备',()=>{
  const p=newProfile()
  p.money=50000
  for(const id of [0,1,2])assert.ok(purchase(p,'gun',id))
  for(const slot of ['helmet','vest'])assert.ok(purchase(p,'gear',slot,4))
  assert.equal(warehouse(p).used,29)
  for(const [i,shape] of [[0,[4,2]],[1,[3,2]],[2,[5,1]],[3,[2,2]],[4,[2,3]]]){
    const s=warehouse(p).stock.find(it=>it.key==='w'+i)
    assert.deepEqual([s.w,s.h],shape)
  }
  checkGrid(p)
  const before=JSON.stringify(p)
  for(const [from,to] of [['w0','secondary'],['w4','helmet'],['w3','p4'],['w0','p1'],['p0','vest'],['p0','p5']]){
    assert.equal(moveStock(p,from,to),false)
  }
  assert.equal(JSON.stringify(p),before)
  assert.ok(moveStock(p,'w2','primary'))
  assert.equal(p.equipped,2)
  assert.equal(warehouse(p).used,32)
  assert.ok(moveStock(p,'primary','depot'))
  assert.equal(p.equipped,-1)
  assert.equal(warehouse(p).used,37)
  assert.equal(p.reserve.filter(s=>s.type==='gun').length,4)
  assert.deepEqual(reload(p),p)
})

test('格子默认只显示图标和状态，提示按堆叠数和剩余耐久计价，未搜索物品保密',()=>{
  const p=newProfile()
  const gear={type:'gear',id:'helmet',level:4,hp:28}
  p.reserve=[{type:'gun',id:1},gear,{type:'ammo',id:4,count:63},{type:'med',id:0,count:4}]
  p.stash[3]=1
  const html=stash(p,'w1')
  assert.ok(html.includes('data-item-name="紫色头盔" data-item-value="'+priceOf(gear)+'"'))
  assert.ok(html.includes('data-item-name="金弹" data-item-value="2016"'))
  assert.ok(html.includes('data-item-name="医疗包" data-item-value="800"'))
  assert.ok(html.includes('data-item-name="电池组" data-item-value="'+items[3].price+'"'))
  const r=new Raid(p,3)
  r.bag=[3]
  r.secure=[1]
  r.opened={kind:'safe',items:[0],pending:[10,11],scan:0}
  const loot=inventoryPanel(r,true)
  assert.equal((loot.match(/data-item-name=/g)||[]).length,3)
  assert.ok(!loot.includes(items[10].name)&&!loot.includes(items[11].name))
  assert.equal((loot.match(/class="unknown /g)||[]).length,2)
  for(const page of [html,loot,inventoryPanel(r,false),loadout(p),armory(p,'weapon'),armory(p,'armor'),armory(p,'upgrade')]){
    const visible=page.replace(/<[^>]+>/g,'')
    assert.doesNotMatch(visible,/电池组|精钢板|铜线圈|蜂鸣冲锋枪|脉冲步枪|紫色头盔|\d+\s*×\s*\d+/)
  }
})

test('右键只绑定仓库可装备物品及行动背包里的整盒金弹',()=>{
  const p=newProfile()
  p.reserve=[{type:'gun',id:1},{type:'gear',id:'helmet',level:4,hp:23},{type:'ammo',id:0,count:30},{type:'med',id:0,count:3}]
  p.stash[0]=1
  const shortcuts=html=>Array.from(html.matchAll(/data-equip="([^"]+)"/g),m=>m[1]).sort()
  assert.deepEqual(shortcuts(stash(p)),['wear-w0','wear-w1','wear-w2','wear-w3'])
  const r=new Raid(p,3)
  r.bag=[goldRounds,0]
  r.secure=[goldRounds]
  assert.deepEqual(shortcuts(inventoryPanel(r,false)),['pack-rounds'])
  assert.ok(r.packGoldRounds())
  assert.deepEqual(shortcuts(inventoryPanel(r,false)),[])
})

test('快捷装备自动选中三种武器栏和两种防具栏，换下的装备保留原耐久',()=>{
  const p=newProfile()
  p.blade=false
  p.gear.helmet={level:3,hp:11}
  p.gear.vest={level:4,hp:25}
  p.reserve=[{type:'gun',id:2},{type:'gun',id:3},{type:'gun',id:4},
    {type:'gear',id:'helmet',level:5,hp:48},{type:'gear',id:'vest',level:3,hp:14}]
  for(const slot of ['primary','secondary','knife','helmet','vest']){
    const item=p.reserve[0]
    assert.equal(equipStock(p,'w0'),slot)
    assert.deepEqual(atSlot(p,slot),item)
  }
  assert.deepEqual(p.reserve,[{type:'gun',id:0},{type:'gear',id:'helmet',level:3,hp:11},{type:'gear',id:'vest',level:4,hp:25}])
  assert.deepEqual(reload(p),p)
})

test('快捷装入只移动所选一叠，先补同级再分到空格，口袋满时余量留在仓库',()=>{
  const p=newProfile()
  const ammo=(id,count)=>({type:'ammo',id,count}),med=count=>({type:'med',id:0,count})
  p.pockets=[null,ammo(1,110),ammo(0,90),med(5),null]
  p.reserve=[ammo(1,120),ammo(1,40),med(6),ammo(4,60)]
  assert.equal(equipStock(p,'w1'),'p1')
  assert.deepEqual(p.pockets,[ammo(1,30),ammo(1,120),ammo(0,90),med(5),null])
  assert.equal(equipStock(p,'w1'),'p3')
  assert.deepEqual(p.pockets.slice(3),[med(6),med(5)])
  assert.equal(equipStock(p,'w0'),'p0')
  assert.deepEqual(p.reserve,[ammo(1,30),ammo(4,60)])
  const before=structuredClone(p)
  for(const key of ['w0','w1','p0','primary','i1.0','w99'])assert.ok(!equipStock(p,key))
  assert.deepEqual(p,before)
  assert.deepEqual(reload(p),p)
})

test('仓库放不回换下的大件时快捷装备不会改变原配装或物品',()=>{
  const p=newProfile()
  p.reserve=[{type:'gun',id:2},...Array.from({length:91},()=>({type:'med',id:0,count:6}))]
  assert.equal(warehouse(p).used,96)
  const before=structuredClone(p)
  assert.ok(!equipStock(p,'w0'))
  assert.deepEqual(p,before)
})

test('同款防具耐久独立，换下、修复、碎裂和撤离不会覆盖其他同款',()=>{
  const p=newProfile()
  p.money=90000
  for(const slot of ['helmet','vest']){
    for(const level of [1,2,6])assert.equal(purchase(p,'gear',slot,level),false)
    for(const level of [3,4,5,5])assert.ok(purchase(p,'gear',slot,level))
  }
  assert.ok(moveStock(p,'w2','helmet'))
  const r=new Raid(p,6)
  r.hit(20,{x:1,z:0},'helmet')
  r.finish('win')
  settle(p,r)
  assert.equal(p.gear.helmet.hp,62)
  assert.ok(moveStock(p,'w2','helmet'))
  assert.equal(p.gear.helmet.hp,72)
  const key='w'+(p.reserve.length-1)
  assert.equal(atSlot(p,key).hp,62)
  assert.ok(repair(p,key))
  assert.equal(atSlot(p,key).hp,72)
  assert.equal(repair(p,key),false)
  const next=new Raid(reload(p),7)
  next.hit(140,{x:1,z:0},'helmet')
  assert.deepEqual(next.player.gear.helmet,{level:0,hp:0})
  next.finish('win')
  settle(p,next)
  assert.deepEqual(p.gear.helmet,{level:0,hp:0})
  assert.equal(atSlot(p,key).hp,72)
  checkGrid(p)
})

test('子弹不同级不合并，医疗包六个一格，重复购买只受仓容和余额限制',()=>{
  const p=newProfile()
  p.money=20000
  for(const n of [60,180,361])assert.ok(purchase(p,'ammo',2,n))
  assert.ok(purchase(p,'ammo',3,60))
  assert.ok(purchase(p,'med',0,31))
  assert.equal(warehouse(p).used,13)
  assert.deepEqual(p.reserve.map(s=>s.count),[120,120,120,120,120,1,60,6,6,6,6,6,1])
  assert.ok(unpack(p))
  assert.ok(fillPockets(p,'w0'))
  assert.equal(ammoCount(carriedAmmo(p)),600)
  assert.equal(carriedMeds(p),0)
  const r=new Raid(p,123)
  assert.equal(r.reserve+r.player.ammo,600)
  r.fire()
  r.finish('win')
  settle(p,r)
  assert.equal(carriedAmmo(reload(p)).counts[2],599)
  assert.equal(p.reserve.find(s=>s.id===2).count,1)
  assert.ok(unpack(p))
  assert.ok(fillPockets(p,supplyKey(p,'med',0)))
  const allMeds=new Raid(reload(p),42)
  assert.equal(allMeds.player.meds,30)
  assert.equal(allMeds.player.ammo,0)
  assert.equal(ammoCount(allMeds.ammunition),0)
  assert.equal(allMeds.reserve,0)
  allMeds.fire()
  assert.equal(allMeds.events.some(e=>e.type==='fire'),false)
  assert.ok(moveStock(p,supplyKey(p,'ammo',3),'p4'))
  assert.ok(moveStock(p,supplyKey(p,'ammo',2),'p1'))
  assert.ok(moveStock(p,'p4','p0'))
  assert.equal(p.pockets[0].id,3)
  assert.equal(p.pockets[1].id,2)
  assert.equal(carriedMeds(p),18)
  assert.equal(ammoCount(carriedAmmo(p)),180)
  assert.deepEqual(reload(p),p)
  const before=p.reserve.map(s=>({...s}))
  const loss=new Raid(p,21)
  loss.finish('down')
  settle(p,loss)
  assert.ok(p.pockets.every(s=>!s))
  assert.deepEqual(p.reserve,before)
})

test('仓库重排碎片空间，整件藏品和不同尺寸的防具可以刚好装满',()=>{
  const p=newProfile()
  p.stash[10]=1
  assert.ok(purchase(p,'ammo',0,92*120))
  assert.equal(warehouse(p).used,96)
  checkGrid(p)
  const q=newProfile()
  q.money=100000
  for(let i=0;i<2;i++)assert.ok(purchase(q,'gear','vest',3))
  for(let i=0;i<21;i++)assert.ok(purchase(q,'gear','helmet',3))
  assert.equal(warehouse(q).used,96)
  assert.equal(warehouse(q).pending.length,0)
  checkGrid(q)
})

test('满仓只允许同类补齐，换装和购买失败时整笔保留',()=>{
  const p=newProfile()
  p.money=10000
  assert.ok(purchase(p,'gun',2))
  assert.ok(purchase(p,'ammo',2,119))
  assert.ok(purchase(p,'ammo',0,90*120))
  assert.equal(warehouse(p).used,96)
  assert.ok(purchase(p,'ammo',2,1))
  const before=JSON.stringify(p)
  assert.equal(purchase(p,'ammo',2,1),false)
  assert.equal(purchase(p,'med',0,1),false)
  assert.equal(purchase(p,'gear','helmet',3),false)
  assert.equal(moveStock(p,'w0','primary'),false)
  assert.equal(moveStock(p,'primary','depot'),false)
  assert.equal(unpack(p),false)
  assert.equal(JSON.stringify(p),before)
  stockMaterials(p,'warehouse')
  assert.ok(warehouse(p).pending.length)
  assert.ok(expandWarehouse(p))
  assert.ok(moveStock(p,'w0','primary'))
  checkGrid(p)
})

test('仓库出售枪械、防具、弹药、药包和藏品，免费物品无法换钱，装备栏也可直接出售',()=>{
  const p=newProfile()
  p.money=100000
  for(const [type,id,n,price] of [['gun',1,1,1650],['med',0,6,1200],['ammo',4,120,3840],['gear','vest',5,7800]]){
    assert.ok(purchase(p,type,id,n))
    assert.equal(sellStock(p,'w0'),price)
    assert.equal(sellStock(p,'w0'),null)
    assert.equal(p.money,100000)
  }
  assert.ok(purchase(p,'gear','helmet',3))
  assert.ok(moveStock(p,'w0','helmet'))
  p.gear.helmet.hp=13
  assert.equal(sellStock(p,'helmet'),Math.floor(armor.helmet.prices[3]/3))
  assert.equal(p.gear.helmet.level,0)
  assert.equal(sellStock(p,'primary'),1000)
  assert.equal(sellStock(p,'p0'),0)
  assert.ok(claim(p,3))
  assert.equal(sellStock(p,'secondary'),0)
  assert.equal(sellStock(p,'knife'),0)
  assert.ok(claim(p,4))
  p.stash[10]=1
  assert.equal(sellStock(p,'i10.0'),items[10].price)
  assert.equal(p.stash[10],0)
  assert.ok(collected(reload(p),10))
  assert.equal(sellStock(p,'i10.0'),null)
})

test('旧档转换保留重复读档前后的库存、弹药等级、口袋、已有藏品和防具耐久比例',()=>{
  const old=reload({money:700,meds:6,owned:[true,true,true,true],equipped:1,
    ammunition:{grade:2,counts:[40,40,40,40,140]},stash:[0,0,0,0,0,0,0,0,0,0,1],
    gear:{helmet:{level:1,hp:6},vest:{level:6,hp:82}}})
  assert.equal(old.money,700)
  assert.equal(carriedAmmo(old).grade,2)
  assert.equal(old.equipped,1)
  assert.equal(old.sidearm,true)
  assert.deepEqual(old.reserve.filter(s=>s.type==='gun').map(s=>s.id),[0,2])
  assert.equal(carriedMeds(old),6)
  const totals=carriedAmmo(old).counts
  for(const s of old.reserve)if(s.type==='ammo')totals[s.id]+=s.count
  assert.deepEqual(totals,[40,40,40,40,140])
  assert.deepEqual(old.gear,{helmet:{level:3,hp:13},vest:{level:5,hp:63}})
  assert.deepEqual(old.collection,[10])
  assert.deepEqual(reload(old),old)
})

test('满仓带出物资进入待整理，扩容和单件出售后自动入库，巨量旧档不产生海量格子',()=>{
  const p=newProfile()
  p.stash[0]=96
  const r=new Raid(p,82)
  r.bag=[3,9,8]
  r.secure=[10]
  r.finish('win')
  settle(p,r)
  const state=warehouse(reload(p))
  assert.equal(state.used,96)
  assert.equal(state.pending[0].count,10)
  assert.equal(sell(p,0,1),40)
  assert.equal(warehouse(p).pending[0].count,9)
  stockMaterials(p,'warehouse')
  assert.ok(expandWarehouse(p))
  assert.deepEqual(warehouse(reload(p)).pending,[])
  assert.equal(warehouse(p).used,105)
  assert.equal(sell(p,-1),state.total-40)
  assert.equal(p.stash[10],1)
  assert.equal(warehouse(p).used,4)
  const huge=reload({stash:[0,0,1000000000]})
  assert.equal(warehouse(huge).stock.length,48)
  assert.equal(warehouse(huge).pending[0].count,1000000000-48)
})
