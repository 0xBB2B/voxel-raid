import test from 'node:test'
import assert from 'node:assert/strict'
import { buyAmmo, returnAmmo } from '../src/ammo.js'
import { buyArmor, buyMedkit, equip, expandWarehouse, newProfile, pistol, readProfile, sell, settle, warehouseCapacity, warehousePrices } from '../src/progress.js'
import { Raid } from '../src/raid.js'
import { needsSpace, warehouse } from '../src/warehouse.js'

const reload=p=>readProfile(JSON.stringify(p))

test('仓库从 96 格开始升级，逐级扣款，旧档保留背包等级，满级和余额不足时不扣款',()=>{
  const p=reload({levels:[2,1],stash:[8,1],money:0})
  assert.equal(warehouseCapacity(p),96)
  assert.deepEqual(p.levels,[2,1])
  assert.equal(expandWarehouse(p),false)
  assert.equal(p.money,0)
  for(const [i,price] of warehousePrices.entries()){
    p.money=price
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

test('商店购买的枪、护甲、药包和弹药在仓库可查，重复补给叠放，手枪不会占用主武器弹药格',()=>{
  const p=newProfile()
  p.money=30000
  assert.ok(equip(p,2))
  assert.ok(equip(p,pistol.id))
  for(const slot of ['helmet','vest'])assert.ok(buyArmor(p,slot,2))
  assert.ok(buyArmor(p,'helmet',3))
  assert.ok(buyMedkit(p))
  assert.ok(buyMedkit(p))
  assert.ok(buyAmmo(p,2,90))
  assert.ok(buyAmmo(p,2,15))
  const {stock,used}=warehouse(reload(p))
  assert.equal(used,8)
  assert.deepEqual(stock.map(i=>i.key),['gun0','gun2','gun3','gearhelmet','gearvest','med0','ammo0','ammo2'])
  assert.equal(stock.find(i=>i.key==='med0').count,2)
  assert.equal(stock.find(i=>i.key==='ammo2').count,105)
  assert.ok(returnAmmo(p,2))
  assert.equal(warehouse(p).used,7)
  assert.equal(sell(p,-1),0)
  assert.equal(warehouse(p).used,7)
})

test('物资按实际大小入库，满仓仍保留带出物资，扩容和单件出售可以腾出位置',()=>{
  const p=newProfile()
  p.stash[0]=94
  assert.equal(warehouse(p).used,96)
  assert.equal(needsSpace(p,'equip',1),true)
  assert.equal(needsSpace(p,'equip',pistol.id),false)
  assert.equal(needsSpace(p,'rounds',0),false)
  assert.equal(needsSpace(p,'rounds',1),true)
  const r=new Raid(p,82)
  r.bag=[3,9,8]
  r.secure=[10]
  r.finish('win')
  settle(p,r)
  const state=warehouse(reload(p))
  assert.equal(state.used,96)
  assert.equal(state.stock.reduce((s,i)=>s+i.size,0),96)
  assert.equal(state.pending[0].count,6)
  assert.equal(state.stock.filter(item=>item.id===10&&item.type==='item').length,0)
  assert.equal(sell(p,0,1),40)
  assert.equal(warehouse(p).pending[0].count,5)
  assert.equal(sell(p,10,1),0)
  assert.ok(expandWarehouse(p))
  assert.deepEqual(warehouse(reload(p)).pending,[])
  assert.equal(warehouse(p).used,101)
  assert.equal(sell(p,-1),state.total-40)
  assert.equal(p.stash[10],1)
  assert.equal(warehouse(p).used,2)
})

test('仓库接受超量旧档，待整理不复制成海量格子，失败只结算安全箱',()=>{
  const p=newProfile()
  p.stash[2]=1000000000
  const r=new Raid(p,98)
  r.bag=[0,2,11]
  r.secure=[9,12]
  r.finish('down')
  settle(p,r)
  const saved=reload(p)
  const state=warehouse(saved)
  assert.equal(state.stock.length,48)
  assert.equal(state.used,96)
  assert.equal(state.pending[0].count,1000000000-47)
  assert.equal(saved.stash[9],1)
  assert.equal(saved.stash[0],0)
  assert.equal(saved.stash[11],0)
  assert.equal(saved.stash[12],1)
})
