import { buyAmmo, buyArmor, buyMedkit, equip, owned } from './prepare.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import { ammoCount, carriedAmmo, carriedMeds, emptyAmmo, emptyPockets } from '../src/ammo.js'
import { canClaimPistol, kits, newProfile, pistol, readProfile, settle } from '../src/progress.js'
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
    p.levels=[1]
    p.stash[8]=2
    assert.ok(equip(p,1))
    assert.ok(equip(p,0))
    assert.ok(buyArmor(p,'helmet',3))
    assert.ok(buyArmor(p,'vest',3))
    for(let i=0;i<3;i++)assert.ok(buyMedkit(p))
    for(let i=1;i<=3;i++)assert.ok(buyAmmo(p,i,40))
    const before=reload(p)
    const r=loseGear(p,result)
    assert.equal(ammoCount(r.ammunition),210)
    assert.equal(r.player.meds,3)
    const restored=reload(p)
    assert.deepEqual(restored,p)
    assert.deepEqual(owned(restored),[false,true,false,false])
    assert.equal(restored.equipped,-1)
    assert.equal(carriedMeds(restored),0)
    assert.deepEqual(carriedAmmo(restored),emptyAmmo())
    assert.deepEqual(restored.gear,newProfile().gear)
    for(const key of ['money','stash','levels'])assert.deepEqual(restored[key],before[key])
    assert.ok(equip(restored,1))
    assert.equal(restored.money,before.money)
  }
})

test('旧档已有武器保留，初始步枪只赠送一次，余额恰好够买时可原价买回',()=>{
  const old=readProfile(JSON.stringify({owned:[true,false,true],equipped:2}))
  assert.deepEqual(owned(old),[true,false,true,false])
  assert.equal(old.equipped,2)
  const p=newProfile()
  p.money=1000
  assert.equal(kits[0].price,1000)
  loseGear(p)
  const saved=reload(p)
  assert.ok(canClaimPistol(saved))
  assert.ok(equip(saved,pistol.id))
  assert.ok(equip(saved,0))
  assert.equal(saved.money,0)
  assert.equal(saved.equipped,0)
  assert.equal(owned(saved)[pistol.id],true)
  assert.equal(ammoCount(carriedAmmo(saved)),0)
})

test('任意余额可免费领手枪，独立配发 96 发，死亡后可再领',()=>{
  for(const money of [0,999,1000,123456]){
    const p=newProfile()
    p.money=money
    loseGear(p)
    for(let i=0;i<2;i++){
      assert.ok(canClaimPistol(p))
      assert.ok(equip(p,pistol.id))
      assert.equal(canClaimPistol(p),false)
      assert.equal(equip(p,pistol.id),false)
      assert.equal(p.money,money)
      assert.deepEqual(carriedAmmo(p),emptyAmmo())
      const r=new Raid(reload(p),39)
      assert.equal(r.kit,pistol)
      assert.deepEqual([r.grade,r.player.ammo,r.reserve,r.pistolRounds],[null,16,80,96])
      assert.equal(r.switchWeapon(1),false)
      r.fire()
      assert.equal(r.pistolRounds,95)
      r.hit(1000,{x:0,z:1})
      assert.equal(settle(p,r).win,false)
      assert.equal(owned(p)[pistol.id],false)
      assert.equal(ammoCount(carriedAmmo(p)),0)
      assert.equal(settle(p,r),undefined)
      assert.deepEqual(reload(p),p)
    }
  }
})

test('手枪与主武器同时装备，保留所选主武器和随身主弹，撤离后下局配齐手枪弹',()=>{
  const p=newProfile()
  p.money=6720
  assert.ok(buyAmmo(p,4,210))
  assert.ok(equip(p,pistol.id))
  assert.equal(p.equipped,0)
  assert.equal(ammoCount(carriedAmmo(p)),300)
  assert.equal(carriedAmmo(p).grade,0)
  const r=new Raid(p,39)
  r.fire()
  r.switchWeapon(2)
  r.updateWeapon(.4,{})
  r.fire()
  assert.equal(r.pistolRounds,95)
  r.finish('win')
  settle(p,r)
  assert.equal(ammoCount(carriedAmmo(p)),299)
  assert.equal(carriedAmmo(p).counts[4],210)
  assert.equal(carriedAmmo(p).counts[0],89)
  const saved=reload(p)
  assert.equal(saved.equipped,0)
  assert.equal(owned(saved)[pistol.id],true)
  assert.equal(equip(saved,pistol.id),false)
  saved.pockets=emptyPockets()
  const next=new Raid(saved,38)
  assert.deepEqual([next.slot,next.pistolRounds,next.reserve],[2,96,80])
  assert.equal(ammoCount(next.ammunition),0)
})

test('手枪每匣 16 发，打完六匣后换枪和换弹都不能补充，主武器金弹保持不变',()=>{
  const p=newProfile()
  p.money=6720
  assert.ok(buyAmmo(p,4,210))
  const r=new Raid(p,105)
  r.enemies=[]
  assert.ok(r.switchWeapon(2))
  r.updateWeapon(.4,{})
  assert.equal(r.player.ammo,16)
  assert.ok(kits[0].cooldown<pistol.cooldown&&pistol.cooldown<kits[2].cooldown)
  const times=[]
  for(let frame=0;frame<2400;frame++){
    const count=r.pistolRounds
    r.step(1/60,{fire:true})
    if(r.pistolRounds<count)times.push(r.elapsed)
    if(times.length===1)assert.equal(r.startAction('reload',4),undefined)
    if(r.action){
      assert.equal(r.action.grade,undefined)
      assert.equal(r.action.label,'手枪换弹')
      assert.equal(r.player.ammo,0)
      assert.equal(r.reserve,96-times.length)
    }
  }
  assert.equal(times.length,96)
  for(let i=1;i<times.length;i++){
    const delay=times[i]-times[i-1]
    assert.ok(Math.abs(delay-(i%16?.28:pistol.reload))<1/60)
  }
  assert.deepEqual([r.grade,r.pistolRounds,r.player.ammo,r.reserve],[null,0,0,0])
  for(const slot of [1,3,2]){
    r.step(.01,{slot})
    r.updateWeapon(.4,{})
  }
  assert.equal(r.startAction('reload'),undefined)
  assert.equal(r.player.ammo,0)
  assert.equal(r.pistolRounds,0)
  assert.equal(r.events.filter(e=>e.type==='claimed').length,1)
  assert.deepEqual(r.ammunition,carriedAmmo(p))
})
