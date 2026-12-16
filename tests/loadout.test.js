import test from 'node:test'
import assert from 'node:assert/strict'
import { ammoCount, buyAmmo, emptyAmmo } from '../src/ammo.js'
import { buyArmor, buyMedkit, canClaimPistol, equip, kits, minWeaponPrice, newProfile, pistol, readProfile, settle } from '../src/progress.js'
import { Raid } from '../src/raid.js'

const reload=p=>readProfile(JSON.stringify(p))
function loseGear(p,result='down'){
  const r=new Raid(p,39)
  r.bag=[1,8,3]
  if(result==='down')r.hit(1000,{x:1,z:0})
  else r.finish(result)
  assert.equal(r.result,result)
  assert.equal(settle(p,r).win,false)
  return r
}

test('死亡、超时和主动放弃清空全部随身物品，仓库、余额和永久升级不受影响',()=>{
  for(const result of ['down','timeout','abandon']){
    const p=newProfile()
    p.money=10000
    p.levels=[1,2]
    p.stash[8]=2
    assert.ok(equip(p,1))
    assert.ok(equip(p,0))
    assert.ok(buyArmor(p,'helmet',2))
    assert.ok(buyArmor(p,'vest',1))
    for(let i=0;i<3;i++)assert.ok(buyMedkit(p))
    for(let i=1;i<=4;i++)assert.ok(buyAmmo(p,i,40))
    const before=reload(p)
    const r=loseGear(p,result)
    assert.equal(ammoCount(r.ammunition),250)
    assert.equal(r.player.meds,3)
    const restored=reload(p)
    assert.deepEqual(restored,p)
    assert.deepEqual(restored.owned,[false,true,false,false])
    assert.equal(restored.equipped,-1)
    assert.equal(restored.meds,0)
    assert.deepEqual(restored.ammunition,emptyAmmo())
    assert.deepEqual(restored.gear,newProfile().gear)
    for(const key of ['money','stash','levels'])assert.deepEqual(restored[key],before[key])
    assert.ok(equip(restored,1))
    assert.equal(restored.money,before.money)
  }
})

test('旧档已有武器保留，初始步枪只赠送一次，余额恰好够买时可原价买回',()=>{
  const old=readProfile(JSON.stringify({owned:[true,false,true],equipped:2}))
  assert.deepEqual(old.owned,[true,false,true,false])
  assert.equal(old.equipped,2)
  const p=newProfile()
  p.money=1000
  assert.equal(minWeaponPrice,1000)
  assert.equal(kits[0].price,minWeaponPrice)
  loseGear(p)
  const saved=reload(p)
  assert.equal(canClaimPistol(saved),false)
  assert.equal(equip(saved,pistol.id),false)
  assert.equal(equip(saved,0),true)
  assert.equal(saved.money,0)
  assert.equal(canClaimPistol(saved),true)
  assert.equal(ammoCount(saved.ammunition),0)
})

test('余额不足时可免费领一把手枪，无弹附送 16 发白弹，死亡后可再领且不会重复结算',()=>{
  for(const money of [0,minWeaponPrice-1]){
    const p=newProfile()
    p.money=money
    loseGear(p)
    for(let i=0;i<2;i++){
      assert.equal(equip(p,0),false)
      assert.ok(canClaimPistol(p))
      assert.ok(equip(p,pistol.id))
      assert.equal(canClaimPistol(p),false)
      assert.equal(equip(p,pistol.id),false)
      assert.equal(p.money,money)
      assert.deepEqual(p.ammunition,{grade:0,counts:[16,0,0,0,0]})
      const r=new Raid(reload(p),39)
      assert.equal(r.kit,pistol)
      assert.deepEqual([r.player.ammo,r.reserve],[16,0])
      r.fire()
      r.hit(1000,{x:0,z:1})
      assert.equal(settle(p,r).win,false)
      assert.equal(p.owned[pistol.id],false)
      assert.equal(ammoCount(p.ammunition),0)
      assert.equal(settle(p,r),undefined)
      assert.deepEqual(reload(p),p)
    }
  }
})

test('已有子弹时领手枪不改变弹药，仓库重新装备也不补弹，成功撤离保留手枪',()=>{
  const p=newProfile()
  assert.ok(buyAmmo(p,4,210))
  assert.ok(equip(p,pistol.id))
  assert.equal(ammoCount(p.ammunition),300)
  assert.equal(p.ammunition.grade,4)
  const r=new Raid(p,39)
  r.fire()
  r.finish('win')
  settle(p,r)
  assert.equal(ammoCount(p.ammunition),299)
  assert.equal(p.ammunition.counts[4],209)
  const saved=reload(p)
  assert.equal(saved.equipped,pistol.id)
  saved.ammunition=emptyAmmo()
  saved.money=3000
  assert.ok(equip(saved,0))
  assert.ok(equip(saved,pistol.id))
  assert.equal(ammoCount(saved.ammunition),0)
  assert.equal(saved.money,3000)
})

test('手枪射速低于步枪、高于狙击枪，每匣 16 发且使用有限备用弹',()=>{
  const p=newProfile()
  p.money=0
  assert.ok(equip(p,pistol.id))
  const r=new Raid(p,105)
  r.enemies=[]
  assert.equal(r.player.ammo,16)
  assert.ok(kits[0].cooldown<pistol.cooldown&&pistol.cooldown<kits[2].cooldown)
  const times=[]
  for(let frame=0;frame<360&&!r.action;frame++){
    const count=ammoCount(r.ammunition)
    r.step(1/60,{fire:true})
    if(ammoCount(r.ammunition)<count)times.push(r.elapsed)
  }
  assert.equal(times.length,16)
  for(let i=1;i<times.length;i++)assert.ok(Math.abs(times[i]-times[i-1]-.28)<1/60)
  assert.equal(r.action.type,'reload')
  assert.equal(r.reserve,74)
  r.updateAction(pistol.reload,{})
  assert.deepEqual([r.player.ammo,r.reserve],[16,58])
})
