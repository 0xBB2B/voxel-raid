import test from 'node:test'
import assert from 'node:assert/strict'
import { ammoCount, ammoGrades, ammoLimit, buyAmmo, readAmmo, returnAmmo, selectAmmo } from '../src/ammo.js'
import { buy, equip, kits, newProfile, readProfile, settle } from '../src/progress.js'
import { Raid } from '../src/raid.js'

function emptyStock(){
  const p=newProfile()
  assert.ok(returnAmmo(p,0))
  return p
}

test('白弹免费，付费弹单价逐级翻倍，混带总数最多 300 发',()=>{
  const p=emptyStock()
  assert.deepEqual(ammoGrades.map(g=>g.name),['白弹','绿弹','蓝弹','紫弹','金弹'])
  assert.equal(ammoLimit,300)
  for(const [i,price] of [0,1,2,4,8].entries()){
    const balance=p.money
    assert.ok(buyAmmo(p,i,60))
    assert.equal(p.money,balance-60*price)
    assert.equal(p.ammunition.grade,i)
  }
  assert.equal(ammoCount(p.ammunition),300)
  const before=JSON.stringify(p)
  for(let i=0;i<5;i++)assert.equal(buyAmmo(p,i,1),false)
  assert.equal(JSON.stringify(p),before)
  const r=new Raid(p)
  assert.equal(r.player.ammo+r.reserve,300)
  assert.equal(r.player.ammo,kits[0].charge)
})

test('零余额可领白弹和换优先等级，越限、余额不足和异常数量不改变存档',()=>{
  const p=emptyStock()
  p.money=8
  assert.ok(buyAmmo(p,4,1))
  assert.ok(buyAmmo(p,0,298))
  assert.equal(p.money,0)
  assert.ok(selectAmmo(p.ammunition,4))
  const before=JSON.stringify(p)
  for(const [grade,n] of [[4,1],[0,2],[0,0],[0,-1],[0,NaN],[0,.5],[1,Infinity],[2,'1'],[5,1],[-1,1],[1.5,1]]){
    assert.equal(buyAmmo(p,grade,n),false)
  }
  assert.equal(selectAmmo(p.ammunition,2),false)
  assert.equal(returnAmmo(p,1),false)
  assert.equal(JSON.stringify(p),before)
  assert.ok(returnAmmo(p,4))
  assert.equal(p.money,8)
  assert.equal(p.ammunition.grade,0)
  assert.equal(returnAmmo(p,4),false)
  assert.ok(buyAmmo(p,0,2))
  assert.equal(p.money,8)
})

test('新档和旧档起始 90 发白弹，用尽重读仍为零，异常存档不能超限',()=>{
  assert.deepEqual(newProfile().ammunition,{grade:0,counts:[90,0,0,0,0]})
  const old=readProfile('{"money":37,"meds":2}')
  assert.equal(old.money,37)
  assert.equal(old.meds,2)
  assert.deepEqual(old.ammunition,newProfile().ammunition)
  assert.equal(ammoCount(readProfile(JSON.stringify(emptyStock())).ammunition),0)
  assert.deepEqual(readAmmo({counts:[300,32.5,-1,40,120,999],grade:7}),{counts:[140,0,0,40,120],grade:4})
  assert.deepEqual(readAmmo({counts:['80',0,3,0,null],grade:3}),{counts:[0,0,3,0,0],grade:2})
})

test('四种装备的实际命中伤害都按升级后的基础值乘对应倍率，最后一发也正确',()=>{
  for(const k of kits)for(const [grade,rate] of [.2,.4,.6,.8,1].entries()){
    const p=emptyStock()
    if(k.price===0)p.money=0
    if(k.id)assert.ok(equip(p,k.id))
    if(k.price===0)assert.ok(returnAmmo(p,0))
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

test('中途换弹不会多扣或多给，手动切换保留原等级余弹，装填结束才改变伤害',()=>{
  const p=emptyStock()
  assert.ok(buyAmmo(p,1,2))
  assert.ok(buyAmmo(p,4,26))
  const r=new Raid(p,100)
  r.enemies=[]
  r.fire()
  assert.deepEqual([r.player.ammo,r.reserve],[23,4])
  assert.ok(r.startAction('reload'))
  r.updateAction(r.kit.reload,{})
  assert.deepEqual([r.player.ammo,r.reserve],[24,3])
  assert.equal(r.ammunition.counts[4],25)
  assert.ok(!r.startAction('reload',3))
  assert.ok(r.startAction('reload',1))
  assert.ok(!r.startAction('reload',4))
  r.updateAction(.4,{})
  assert.equal(r.damage,r.baseDamage)
  r.updateAction(r.kit.reload,{})
  assert.equal(r.damage,r.baseDamage*.4)
  assert.deepEqual([r.player.ammo,r.reserve],[2,25])
  assert.ok(!r.startAction('reload'))
  assert.ok(r.startAction('reload',4))
  r.updateAction(r.kit.reload,{})
  assert.deepEqual(r.ammunition.counts,[0,2,0,0,25])
  assert.deepEqual([r.player.ammo,r.reserve],[24,3])
})

test('持续开火先用完当前等级，随后按最高剩余等级装填，用完后按 R 也不能补弹',()=>{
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
  assert.deepEqual(fired,[...Array(25).fill(1),4,4,3,0,0,0])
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
      assert.deepEqual(restored.ammunition,{grade:4,counts:[0,0,0,0,29]})
      assert.ok(returnAmmo(restored,4))
    }else assert.equal(ammoCount(restored.ammunition),0)
    assert.equal(returnAmmo(restored,4),false)
    assert.equal(restored.money,result==='win'?2500-8:2500-30*8)
  }
})
