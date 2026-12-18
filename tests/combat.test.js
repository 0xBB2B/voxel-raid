import { buyAmmo, buyMedkit, equip, owned } from './prepare.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import { ammoCount, ammoDamage, carriedAmmo, readAmmo } from '../src/ammo.js'
import { Sounds } from '../src/audio.js'
import { HUD } from '../src/hud.js'
import { knife, newProfile, pistol, settle } from '../src/progress.js'
import { lowHealth, Raid, switchTime } from '../src/raid.js'

function arena(profile=newProfile()){
  const r=new Raid(profile,819)
  r.enemies=[]
  return r
}
function frames(r,count,input={}){
  for(let i=0;i<count;i++)r.step(1/60,input)
}
function draw(r,slot){
  assert.ok(r.switchWeapon(slot))
  frames(r,Math.ceil(switchTime*60))
  assert.equal(r.slot,slot)
  assert.equal(r.switching,null)
}

test('主副武器保留各自弹匣，手枪自带弹药，换弹中切刀不改余量或主弹等级',()=>{
  const p=newProfile()
  assert.ok(buyAmmo(p,3,42))
  const r=arena(p)
  r.fire()
  const main=[r.player.ammo,r.grade,r.reserve]
  const stock=readAmmo(r.ammunition)
  assert.ok(r.startAction('reload',0))
  draw(r,2)
  assert.equal(r.action,null)
  assert.equal(r.kit,pistol)
  assert.equal(r.damage,ammoDamage(pistol.power,2))
  r.fire()
  for(let i=0;i<=4;i++)assert.equal(r.startAction('reload',i),undefined)
  assert.ok(r.startAction('reload'))
  frames(r,9)
  draw(r,3)
  assert.equal(r.kit,knife)
  assert.equal(r.startAction('reload'),undefined)
  draw(r,1)
  assert.deepEqual([r.player.ammo,r.grade,r.reserve],main)
  draw(r,2)
  assert.deepEqual([r.player.ammo,r.reserve,r.grade],[15,80,null])
  assert.ok(r.startAction('reload'))
  frames(r,75)
  assert.deepEqual([r.player.ammo,r.reserve,r.grade],[16,79,null])
  assert.deepEqual(r.ammunition,stock)
})

test('切枪时短按攻击在拔出后执行一次，打开物品栏则清除待执行的攻击',()=>{
  const r=arena()
  r.step(1/60,{slot:2,fire:true})
  assert.equal(r.switching.prev.id,0)
  assert.equal(r.pistolRounds,96)
  frames(r,45)
  assert.equal(r.pistolRounds,95)
  assert.equal(r.events.filter(e=>e.type==='fire').length,1)
  r.step(1/60,{slot:3,fire:true})
  frames(r,30,{browsing:true,fire:true,slot:1})
  assert.equal(r.slot,3)
  assert.equal(r.swing,null)
  assert.ok(!r.events.some(e=>e.type==='swing'))
})

test('快速切刀和手枪无法跳过狙击枪拉栓',()=>{
  const p=newProfile()
  assert.ok(equip(p,2))
  const r=arena(p)
  r.fire()
  frames(r,7)
  const bolt=r.action
  assert.equal(bolt.type,'bolt')
  for(const slot of [3,1,2,1])r.step(1/60,{slot})
  frames(r,18)
  assert.equal(r.action,bolt)
  r.fire()
  assert.equal(r.player.ammo,9)
  frames(r,60)
  assert.equal(r.action,null)
  assert.equal(r.events.filter(e=>e.type==='bolt').length,2)
  r.fire()
  assert.equal(r.player.ammo,8)
  assert.equal(r.pistolRounds,96)
})

test('持刀倒地会失去两把随身枪和主弹，保留仓库武器、安全箱和下局常备短刀',()=>{
  const p=newProfile()
  assert.ok(equip(p,1))
  const r=arena(p)
  draw(r,2)
  r.fire()
  draw(r,3)
  r.secure=[7]
  r.bag=[1]
  r.hit(200,{x:0,z:1})
  assert.equal(settle(p,r).win,false)
  assert.deepEqual(owned(p),[true,false,false,false])
  assert.equal(p.stash[7],1)
  assert.equal(p.stash[1],0)
  assert.equal(ammoCount(carriedAmmo(p)),0)
  const next=arena(p)
  assert.equal(next.kit,knife)
  draw(next,2)
  assert.equal(next.pistolRounds,96)
  draw(next,3)
})

test('挥刀到达目标时只命中一次，不能隔墙、超出距离或在切枪后命中',()=>{
  const r=new Raid(newProfile(),5)
  const e=r.enemies[0]
  r.enemies=[]
  draw(r,3)
  r.enemies=[e]
  const p=r.player
  p.pitch=0
  Object.assign(e,{x:p.x,z:p.z-2,y:r.eye.y,base:0,hp:knife.power})
  const wall={x:p.x,z:p.z-1,y:0,w:4,h:4,d:.25}
  const n=r.caches.length
  const attack=()=>{
    p.cooldown=0
    r.fire()
    r.updateWeapon(.11,{})
    assert.equal(e.hp,knife.power)
    r.updateWeapon(.05,{})
    r.updateWeapon(.4,{})
  }
  r.world.walls=[wall]
  attack()
  r.world.walls=[]
  e.z=p.z-knife.range-1
  attack()
  e.z=p.z-2
  p.cooldown=0
  r.fire()
  r.switchWeapon(1)
  r.updateWeapon(.6,{})
  r.switchWeapon(3)
  r.updateWeapon(.6,{})
  attack()
  assert.equal(e.hp,0)
  assert.equal(r.kills,1)
  assert.equal(r.caches.length,n+1)
  assert.equal(r.events.filter(ev=>ev.type==='slash').length,1)
  assert.equal(ammoCount(r.ammunition),90)
  assert.equal(r.pistolRounds,0)
})

test('低血量时在物资面板仍有心跳，血量越少越快，治疗或结束后停止',()=>{
  const p=newProfile()
  assert.ok(buyMedkit(p))
  const r=arena(p)
  const beats=()=>r.events.filter(e=>e.type==='heartbeat').length
  r.player.health=lowHealth+1
  frames(r,120)
  assert.equal(beats(),0)
  function interval(health){
    r.player.health=health
    const times=[]
    for(let i=0;i<180;i++){
      r.step(1/60,{browsing:true})
      if(r.pulse===1)times.push(i)
    }
    assert.ok(times.length>=3)
    return times[2]-times[1]
  }
  const slow=interval(lowHealth)
  assert.ok(interval(3)<slow)
  assert.ok(beats()>=6)
  assert.ok(r.startAction('heal'))
  frames(r,110)
  assert.ok(r.player.health>lowHealth)
  assert.equal(r.pulse,0)
  const healed=beats()
  frames(r,90)
  r.hit(200,{x:0,z:1})
  frames(r,90)
  assert.equal(beats(),healed)
})

test('心跳合成两次错开的低音，静音时不创建声音',()=>{
  const audio=new Sounds({sound:true})
  const tones=[]
  audio.tone=(...args)=>tones.push(args)
  audio.play({type:'heartbeat'})
  assert.ok(tones[0][0]>tones[0][1])
  assert.ok(tones[1][5]>.1&&tones[1][5]<.3)
  const muted=new Sounds({sound:false})
  muted.ctx={createGain(){assert.fail('静音时不应生成声音')}}
  muted.play({type:'heartbeat'})
})

test('普通与重装哨兵按头部与身体分别判定，瞄准头盔造成一次 1.5 倍伤害',()=>{
  for(const elite of [false,true]){
    const profile=newProfile()
    assert.ok(buyAmmo(profile,4,40))
    const r=new Raid(profile,18),e=r.enemies.find(enemy=>enemy.ground)
    r.world.walls=[]
    r.enemies=[e]
    r.spreadRand=()=>0
    for(const base of [0,4.5]){
      Object.assign(e,{x:r.player.x,z:r.player.z-6,base,elite})
      r.player.y=base
      for(const [height,factor] of [[1,1],[elite?2.27:1.83,1.5]]){
        e.hp=300
        r.player.pitch=Math.atan2(height-r.player.eye,6)
        r.player.cooldown=0
        r.fire()
        assert.equal(e.hp,300-r.damage*factor)
        assert.equal(r.events.at(-1).headshot,factor===1.5)
      }
    }
  }
})

test('枪械和短刀命中头部显示黄色，其他部位显示白色，击毁时仍按命中部位着色',()=>{
  const hud=Object.create(HUD.prototype)
  hud.raid={elapsed:0}
  hud.refs={feed:{}}
  for(const type of ['fire','slash']){
    for(const kill of [false,true]){
      for(const headshot of [true,false]){
        hud.raid.elapsed++
        hud.refs.feed.textContent=''
        hud.event({type,hit:{},kill,headshot})
        assert.equal(hud.hitMark.color,headshot?'#ffdb51':'#fff')
        assert.equal(hud.hitMark.until,hud.raid.elapsed+.17)
        assert.equal(!!hud.refs.feed.textContent,kill)
      }
    }
  }
  const last=hud.hitMark
  hud.event({type:'fire',hit:null})
  assert.equal(hud.hitMark,last)
})

test('头部判定遵守射程和墙体遮挡，最近的命中决定是否爆头',()=>{
  const r=new Raid(newProfile(),66)
  const [a,b]=r.enemies.filter(e=>e.ground)
  const p=r.player
  r.world.walls=[]
  r.enemies=[a,b]
  Object.assign(a,{x:p.x,z:p.z-8,base:0,elite:false})
  Object.assign(b,{x:p.x,z:p.z-4,base:0,elite:true})
  const v={x:0,y:0,z:-1}
  p.eye=1.77
  assert.equal(r.target(v).hit,b)
  assert.equal(r.target(v).headshot,false)
  b.hp=0
  assert.equal(r.target(v).headshot,true)
  a.x=p.x+.61
  assert.equal(r.target(v).hit,null)
  a.x=p.x
  r.world.walls=[{x:p.x,y:0,z:p.z-3,w:2,d:1,h:3}]
  assert.equal(r.target(v).hit,null)
  r.world.walls=[]
  a.z=p.z-r.kit.range-1
  assert.equal(r.target(v).hit,null)
})

test('飞行哨兵仅正面目镜可触发特殊伤害，背面、机身和侧翼命中为普通伤害',()=>{
  const r=new Raid(newProfile(),25),e=r.enemies[0]
  r.world.walls=[]
  r.enemies=[e]
  const p=r.player,v={x:0,y:0,z:-1}
  Object.assign(e,{x:p.x,z:p.z-6,heading:Math.PI,y:r.eye.y-.14})
  assert.equal(r.target(v).headshot,true)
  e.heading=0
  assert.equal(r.target(v).headshot,false)
  e.heading=Math.PI
  e.x+=.55
  assert.equal(r.target(v).headshot,false)
  e.x=p.x
  e.y=r.eye.y
  assert.equal(r.target(v).headshot,false)
})

test('短刀命中头部使用相同判定，专属命中声保留击毁提示并遵守静音设置',()=>{
  const r=new Raid(newProfile(),67),e=r.enemies.find(enemy=>enemy.ground)
  r.world.walls=[]
  r.enemies=[e]
  Object.assign(e,{x:r.player.x,z:r.player.z-2,base:0,hp:90,elite:false})
  r.switchWeapon(3)
  r.updateWeapon(.4,{})
  r.player.pitch=.14
  r.fire()
  r.updateWeapon(.16,{})
  assert.equal(e.hp,90-knife.power*1.5)
  const slash=r.events.at(-1)
  assert.equal(slash.type,'slash')
  assert.ok(slash.headshot)
  const audio=new Sounds({sound:true})
  const tones=[]
  audio.tone=(...a)=>tones.push(a)
  audio.play(slash)
  assert.ok(tones.some(([hz])=>hz===2630))
  tones.length=0
  audio.play({type:'fire',kit:1,hit:e,headshot:false})
  assert.ok(!tones.some(([hz])=>hz===2630))
  tones.length=0
  audio.play({type:'fire',kit:1,hit:e,headshot:true,kill:true})
  assert.ok(tones.some(([hz])=>hz===2630))
  assert.ok(tones.some(([hz])=>hz===969))
  const muted=new Sounds({sound:false})
  muted.ctx={createGain(){assert.fail('静音时不播放爆头音效')}}
  muted.play(slash)
})
