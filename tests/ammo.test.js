import test from 'node:test'
import assert from 'node:assert/strict'
import { ammoCount, ammoGrades, ammoLimit, carriedAmmo, carriedMeds, readAmmo } from '../src/ammo.js'
import { buy, kits, newProfile, readProfile, settle } from '../src/progress.js'
import { Raid } from '../src/raid.js'
import { purchase, sellStock } from '../src/warehouse.js'
import { buyAmmo, equip } from './prepare.js'

function emptyStock(){
  const p=newProfile()
  assert.equal(sellStock(p,'p0'),0)
  return p
}

test('白弹免费，付费弹单价逐级翻倍，五个等级各占一格，仓库可继续购买',()=>{
  const p=emptyStock()
  assert.deepEqual(ammoGrades.map(g=>g.name),['白弹','绿弹','蓝弹','紫弹','金弹'])
  assert.equal(ammoLimit,600)
  p.money=3600
  for(const [i,price] of [0,4,8,16,32].entries()){
    const balance=p.money
    assert.ok(buyAmmo(p,i,60))
    assert.equal(p.money,balance-60*price)
    assert.equal(carriedAmmo(p).grade,0)
  }
  assert.equal(p.money,0)
  assert.equal(ammoCount(carriedAmmo(p)),300)
  assert.ok(purchase(p,'ammo',0,1200))
  assert.equal(p.reserve.length,10)
  assert.equal(ammoCount(carriedAmmo(p)),300)
  const r=new Raid(p)
  assert.equal(r.player.ammo+r.reserve,300)
  assert.equal(r.player.ammo,kits[0].charge)
})

test('零余额可领白弹，越限、余额不足和异常数量不改变存档',()=>{
  const p=emptyStock()
  p.money=32
  assert.ok(buyAmmo(p,4,1))
  assert.ok(buyAmmo(p,0,298))
  assert.equal(p.money,0)
  const before=JSON.stringify(p)
  for(const [grade,n] of [[4,1],[0,99999999],[0,0],[0,-1],[0,NaN],[0,.5],[1,Infinity],[2,'1'],[5,1],[-1,1],[1.5,1]]){
    assert.equal(purchase(p,'ammo',grade,n),false)
  }
  assert.equal(JSON.stringify(p),before)
  assert.equal(sellStock(p,'p0'),32)
  assert.equal(p.money,32)
  assert.equal(carriedAmmo(p).grade,0)
  assert.equal(sellStock(p,'p0'),null)
  assert.ok(buyAmmo(p,0,2))
  assert.equal(p.money,32)
})

test('新档和旧档起始 90 发白弹，用尽重读仍为零，异常存档不能超限',()=>{
  assert.deepEqual(carriedAmmo(newProfile()),{grade:0,counts:[90,0,0,0,0]})
  const old=readProfile('{"money":37,"meds":2}')
  assert.equal(old.money,37)
  assert.equal(carriedMeds(old),2)
  assert.deepEqual(carriedAmmo(old),carriedAmmo(newProfile()))
  assert.equal(ammoCount(carriedAmmo(readProfile(JSON.stringify(emptyStock())))),0)
  assert.deepEqual(readAmmo({counts:[300,32.5,-1,40,120,999],grade:7}),{counts:[300,0,0,40,120],grade:4})
  assert.deepEqual(readAmmo({counts:['80',0,3,0,null],grade:3}),{counts:[0,0,3,0,0],grade:2})
})

test('三种主武器的实际命中伤害都按升级后的基础值乘对应倍率，最后一发也正确',()=>{
  for(const k of kits.filter(kit=>kit.price))for(const [grade,rate] of [.2,.4,.6,.8,1].entries()){
    const p=emptyStock()
    if(k.id)assert.ok(equip(p,k.id))
    p.money=12000
    assert.ok(buy(p,1))
    assert.ok(buyAmmo(p,grade,1))
    const r=new Raid(p,100),e=r.enemies[0]
    r.enemies=[e]
    r.world.walls=[]
    r.player.pitch=0
    r.spreadRand=()=>0
    Object.assign(e,{x:r.player.x,z:r.player.z-5,hp:200})
    r.fire()
    const expected=Math.round((k.power+3)*rate*10)/10
    assert.equal(r.damage,expected)
    assert.equal(e.hp,Math.round((200-expected)*10)/10)
    assert.equal(r.reserve+r.player.ammo,0)
    if(k.bolt){
      assert.equal(r.action.type,'bolt')
      r.updateAction(k.cooldown,{})
      assert.equal(r.player.ammo,0)
    }
    assert.equal(r.action,null)
  }
})

test('中途换弹只装前面的同级子弹，跳过空位和药包，不能越过不同等级提前装填',()=>{
  const p=emptyStock()
  const rounds=(id,count)=>({type:'ammo',id,count})
  p.pockets=[rounds(4,1),{type:'med',id:0,count:3},rounds(4,25),rounds(1,2),rounds(4,8)]
  p.grade=1
  const r=new Raid(readProfile(JSON.stringify(p)),100)
  r.enemies=[]
  r.fire()
  assert.deepEqual([r.player.ammo,r.reserve],[23,12])
  assert.equal(r.pockets[0],null)
  assert.equal(p.pockets[0].count,1)
  assert.ok(!r.startAction('reload',1))
  assert.ok(r.startAction('reload'))
  r.updateAction(r.kit.reload,{})
  assert.deepEqual([r.player.ammo,r.reserve],[24,11])
  assert.equal(r.ammunition.counts[4],33)
  for(let i=0;i<24;i++){r.player.cooldown=0;r.fire()}
  r.updateAction(r.kit.reload,{})
  assert.equal(r.player.ammo,1)
  r.player.cooldown=0
  r.fire()
  assert.equal(r.action.grade,1)
  assert.equal(r.grade,4)
  r.updateAction(r.kit.reload,{})
  assert.deepEqual([r.grade,r.player.ammo,r.reserve],[1,2,8])
  assert.equal(r.pockets[1].count,3)
  assert.equal(r.pockets[4].count,8)
  r.finish('win')
  settle(p,r)
  assert.deepEqual(p.pockets,[null,{type:'med',id:0,count:3},null,rounds(1,2),rounds(4,8)])
})

test('持续开火按口袋从左到右装填，用完后按 R 也不能补弹',()=>{
  const p=emptyStock()
  for(const [i,n] of [[0,3],[3,1],[4,2],[1,25]])assert.ok(buyAmmo(p,i,n))
  const r=new Raid(p,147)
  r.enemies=[]
  const fired=[]
  for(let frame=0;frame<900;frame++){
    const prev=ammoCount(r.ammunition)
    r.step(1/60,{fire:true})
    if(ammoCount(r.ammunition)!==prev)fired.push(r.ammunition.grade)
    assert.equal(r.player.ammo+r.reserve,31-fired.length)
  }
  assert.deepEqual(fired,[0,0,0,3,4,4,...Array(25).fill(1)])
  assert.equal(r.player.ammo,0)
  assert.equal(r.reserve,0)
  assert.equal(r.action,null)
  r.step(1/60,{action:'reload'})
  assert.equal(r.action,null)
  assert.equal(r.events.filter(e=>e.type==='fire').length,31)
  assert.equal(r.events.filter(e=>e.type==='message').length,1)
})

test('成功撤离保留余弹，失败时弹匣和备用弹全部掉落，读档后不能退回已丢失子弹',()=>{
  for(const result of ['win','abandon','timeout','down']){
    const p=emptyStock()
    assert.ok(buyAmmo(p,4,30))
    const r=new Raid(p,55)
    r.fire()
    r.finish(result)
    assert.ok(settle(p,r))
    assert.equal(settle(p,r),undefined)
    const restored=readProfile(JSON.stringify(p))
    if(result==='win'){
      assert.deepEqual(carriedAmmo(restored),{grade:4,counts:[0,0,0,0,29]})
      assert.equal(sellStock(restored,'p0'),29*32)
    }else assert.equal(ammoCount(carriedAmmo(restored)),0)
    assert.equal(sellStock(restored,'p0'),null)
    assert.equal(restored.money,result==='win'?2500-32:2500-30*32)
  }
})
