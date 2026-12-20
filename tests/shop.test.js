import test from 'node:test'
import assert from 'node:assert/strict'
import { armory, stash } from '../src/panels.js'
import { ammoGrades, ammoStack, medkit } from '../src/ammo.js'
import { expansionCost, newProfile, pistol, warehouseCapacity, warehousePrices } from '../src/progress.js'
import { claim, planPurchase, purchase, warehouse } from '../src/warehouse.js'

const order=page=>page.slice(page.indexOf('<aside class="checkout"'))
const visible=html=>html.replace(/<[^>]+>/g,'').replace(/\s+/g,' ').trim()

test('选中商品只更新预览，结算区只有一个购买、领取或升级操作',()=>{
  const p=newProfile(),before=structuredClone(p)
  const actions={
    weapon:['gun-0','gun-1','gun-2','claim-3','claim-4'],
    armor:['armor-helmet-3','armor-helmet-4','armor-helmet-5','armor-vest-3','armor-vest-4','armor-vest-5'],
    ammo:['rounds-0-60','rounds-1-60','rounds-2-60','rounds-3-60','rounds-4-60','medkit-2'],
    upgrade:['buy-0','expand']
  }
  for(const [tab,list] of Object.entries(actions)){
    list.forEach((action,i)=>{
      const html=armory(p,tab,{ammo:60,med:2},i)
      assert.equal(html.match(/data-action="offer-/g).length,list.length)
      assert.ok(html.includes('data-action="offer-'+i+'" aria-pressed="true"'))
      assert.deepEqual(Array.from(html.matchAll(/data-action="((?:(?:gun|claim|armor|rounds|medkit|buy)-[^"]+|expand))"/g),m=>m[1]),[action])
      assert.ok(order(html).includes('data-action="'+action+'"'))
    })
  }
  assert.deepEqual(p,before)
})

test('入库预览的金额、占用和实际扣款一致，余额不足不改变仓库',()=>{
  const p=newProfile()
  for(const [type,id,n,slots] of [['med',0,2,1],['ammo',2,30,1],['gear','helmet',3,4]]){
    const before=structuredClone(p),used=warehouse(p).used
    const plan=planPurchase(p,type,id,n)
    assert.deepEqual(p,before)
    assert.equal(plan.slots,slots)
    assert.ok(purchase(p,type,id,n))
    assert.equal(before.money-p.money,plan.cost)
    assert.deepEqual(p.reserve,plan.reserve)
    assert.equal(warehouse(p).used-used,slots)
  }
  assert.equal(p.money,160)
  const before=structuredClone(p)
  assert.match(order(armory(p,'weapon')),/disabled>还差 840 行动币/)
  assert.equal(purchase(p,'gun',0),false)
  assert.deepEqual(p,before)
  assert.match(stash(p),/class="gear-art med-art"/)
})

test('满仓仍能合并同级弹药和医疗包，超出可叠放数量时禁止购买',()=>{
  const p=newProfile()
  p.reserve=Array.from({length:warehouseCapacity(p)-1},()=>({type:'med',id:0,count:medkit.stack}))
  p.reserve[0].count--
  p.reserve.push({type:'ammo',id:2,count:ammoStack-1})
  for(const [type,id,selected] of [['med',0,ammoGrades.length],['ammo',2,2]]){
    const preview=n=>order(armory(p,'ammo',{[type]:n},selected))
    assert.match(preview(1),/合并到已有库存/)
    assert.match(preview(2),/disabled>仓库空间不足/)
    assert.equal(planPurchase(p,type,id,1).slots,0)
    const before=structuredClone(p)
    assert.equal(purchase(p,type,id,2),false)
    assert.deepEqual(p,before)
    assert.ok(purchase(p,type,id,1))
    assert.match(preview(1),/disabled>仓库空间不足/)
  }
})

test('免费手枪优先装备仓库库存，显示独立弹量，已装备时不可重复领取',()=>{
  const p=newProfile()
  p.money=0
  const preview=()=>order(armory(p,'weapon',undefined,pistol.id))
  assert.match(visible(preview()),/免费领取并装备/)
  assert.match(visible(preview()),/独立弹药96 发/)
  assert.doesNotMatch(visible(preview()),/蓝弹|蓝色|伤害/)
  p.reserve.push({type:'gun',id:pistol.id})
  assert.match(visible(preview()),/从仓库装备/)
  assert.ok(claim(p,pistol.id))
  assert.equal(p.reserve.length,0)
  assert.match(preview(),/disabled>已装备/)
})

test('仓库扩容直达正确商品，所需材料足够才可以结算，满级显示当前容量',()=>{
  const p=newProfile()
  const preview=()=>order(armory(p,'upgrade',undefined,1))
  assert.match(stash(p),/data-action="shop-upgrade-1"/)
  assert.match(visible(preview()),/96 格 → 120 格/)
  assert.match(preview(),/disabled>扩容材料不足/)
  for(const {id,count} of expansionCost(p,'warehouse').materials)p.stash[id]=count
  assert.match(preview(),/data-action="expand"[^>]*>确认扩容/)
  p.warehouseLevel=warehousePrices.length
  assert.match(preview(),/disabled>已达到最高等级/)
  assert.doesNotMatch(preview(),/NaN|undefined|→/)
})
