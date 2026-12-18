import test from 'node:test'
import assert from 'node:assert/strict'
import { ammoCount, ammoStack, carriedAmmo } from '../src/ammo.js'
import { makeWorld } from '../src/maps.js'
import { free } from '../src/physics.js'
import { generateLoot, goldRounds, isRelic, items, newProfile, readProfile, settle, unpackRounds } from '../src/progress.js'
import { Raid } from '../src/raid.js'
import { floorHeight, inStation } from '../src/station.js'
import { distance, inside, random } from '../src/util.js'
import { sellStock, warehouse } from '../src/warehouse.js'

function encounter(){
  const r=new Raid({...newProfile(),map:1},0)
  assert.ok(r.boss)
  r.enemies=[r.boss]
  Object.assign(r.player,{x:-5.1,y:floorHeight,z:-62,grounded:true})
  return r
}
function tick(r,frames){
  for(let i=0;i<frames;i++)r.step(1/60)
}
const ammo=(id,count)=>({type:'ammo',id,count})

test('两张地图每局重新选择哨兵和宝箱区域，保留出生区，指定种子可复现',()=>{
  for(const map of [0,1]){
    const start=makeWorld(map,10),again=makeWorld(map,10),next=makeWorld(map,11)
    for(const field of ['drones','caches']){
      assert.deepEqual(start[field],again[field])
      assert.notDeepEqual(start[field],next[field])
    }
    const counts=new Set(),homes=new Set(),patrols=new Set(),outdoors=new Set()
    const sector=p=>[Math.floor(p.x/20),Math.floor(p.z/20)].join(',')
    let bosses=0
    for(let n=0;n<36;n++){
      const w=makeWorld(map,n)
      const outside=w.caches.filter(c=>!inStation(c)&&!w.buildings.some(b=>inside(c.x,c.z,b)))
      const rooms=w.buildings.map(b=>w.caches.filter(c=>inside(c.x,c.z,b)).length)
      assert.equal(w.caches.length-outside.length,21)
      assert.ok(rooms.every(count=>count<=2))
      assert.equal(w.walls.filter(s=>s.type==='chest').length,w.caches.length)
      counts.add(outside.length)
      homes.add(rooms.join(''))
      patrols.add(sector(w.drones[0]))
      for(const c of outside)outdoors.add(sector(c))
      for(const c of w.caches){
        assert.ok(distance(w.spawn,c)>=30)
        assert.ok(Math.abs(c.x-w.spawn.x)>=10||c.z<=w.spawn.z-45)
      }
      assert.equal(w.drones.length,map?41:37)
      const bossesHere=w.drones.filter(e=>e.boss)
      assert.ok(bossesHere.length<=1)
      bosses+=bossesHere.length
      for(const e of w.drones){
        assert.ok(free(w.walls,e.x,e.z,e.base,e.boss?3.23:e.elite?2.8:2.2,e.boss?1.08:e.elite?.77:.64))
        assert.ok(distance(w.spawn,e)>=30)
        if(e.boss){
          assert.equal(e.base,floorHeight)
          assert.ok(Math.abs(e.x)<7&&Math.abs(e.z-w.lever.z)<3)
        }
      }
    }
    assert.deepEqual(counts,new Set([4,5,6]))
    assert.ok(homes.size>24&&patrols.size>15&&outdoors.size>30)
    if(map)assert.ok(bosses>0&&bosses<36)
    else assert.equal(bosses,0)
  }
})

test('督军锁定位置后五连射可横移躲开，三联轰炸有三个独立落点，冲锋震地可以避开',()=>{
  const r=encounter(),e=r.boss
  assert.ok(e.max>4*272)
  tick(r,60)
  assert.equal(e.cast.id,'salvo')
  const target=e.cast.aim.x
  r.player.x=-6.8
  assert.notEqual(target,r.player.x)
  tick(r,90)
  assert.equal(r.events.filter(v=>v.type==='hostile').length,5)
  assert.equal(r.player.health,100)
  tick(r,65)
  assert.equal(e.cast.id,'volley')
  const marks=[...r.blastTargets()]
  assert.equal(marks.length,3)
  assert.equal(new Set(marks.map(t=>t.x)).size,3)
  r.player.z=-66
  tick(r,90)
  assert.equal(r.events.filter(v=>v.type==='explosion').length,3)
  assert.equal(r.player.health,100)
  r.player.z=-60
  tick(r,85)
  assert.equal(e.cast.id,'rush')
  const end=e.cast.zones[0]
  r.player.z=-66
  tick(r,100)
  assert.ok(distance(end,e)<.01)
  assert.equal(r.player.health,100)
  assert.equal(e.base,floorHeight)
  assert.ok(free(r.world.walls,e.x,e.z,e.base,3.23,1.08))
})

test('督军的三种技能能造成伤害，切到下层不会被隔着楼板锁定',()=>{
  for(const turn of [0,1,2]){
    const r=encounter(),e=r.boss
    e.turn=turn
    r.player.y=0
    tick(r,180)
    assert.equal(e.cast,null)
    assert.equal(r.player.health,100)
    assert.deepEqual([e.x,e.z],[e.home.x,e.home.z])
    r.player.y=floorHeight
    r.player.z=-57
    tick(r,161)
    assert.ok(r.player.health<100)
    if(!turn)assert.equal(r.player.health,25)
  }
})

test('击杀中断督军蓄力，战利箱只能搜出一份奖励，反复开箱保留搜索进度',()=>{
  const r=encounter(),e=r.boss
  e.turn=1
  tick(r,60)
  assert.equal([...r.blastTargets()].length,3)
  e.hp=1
  r.damageEnemy({hit:e,point:e,headshot:false},'fire')
  assert.equal(e.hp,0)
  assert.equal([...r.blastTargets()].length,0)
  tick(r,100)
  assert.equal(r.player.health,100)
  const drop=r.caches.at(-1)
  assert.equal(drop.kind,'boss')
  r.reveal(drop)
  r.advanceSearch(1)
  assert.equal(r.take(0),false)
  r.closeLoot()
  r.reveal(drop)
  assert.equal(drop.scan,1)
  r.advanceSearch(10)
  assert.ok(r.takeAll())
  assert.ok(r.bag.includes(goldRounds))
  r.closeLoot()
  r.reveal(drop)
  assert.equal(r.searchDuration,0)
  assert.deepEqual(drop.items,[])
})

test('督军必掉一盒金弹与熔炉金印，其他奖励也只有金色，普通物资池不产生专属掉落',()=>{
  const rng=random(35)
  let extra=0
  for(let i=0;i<2000;i++){
    const drops=generateLoot(rng,'boss',true)
    assert.equal(drops.filter(id=>id===goldRounds).length,1)
    assert.ok(drops.some(id=>items[id].art==='seal'&&items[id].price>items[9].price))
    assert.ok(drops.every(id=>items[id].tier===4&&!isRelic(id)))
    if(drops.includes(9))extra++
    for(const kind of ['safe','case','patrol','elite']){
      assert.ok(generateLoot(rng,kind,true).every(id=>!items[id].bossOnly))
    }
  }
  assert.ok(extra>850&&extra<1150)
})

test('金弹整盒装进空口袋，按左侧新位置装填，不能重复领取，满口袋也不会吞弹',()=>{
  const r=encounter()
  r.pockets=[null,ammo(0,90),null,null,null]
  r.bag=[goldRounds]
  assert.ok(r.packGoldRounds())
  assert.equal(r.action.grade,4)
  assert.equal(r.player.ammo,0)
  r.updateAction(2,{})
  assert.equal(r.grade,4)
  assert.equal(r.player.ammo,24)
  r.fire()
  assert.equal(r.pockets[0].count,119)
  assert.equal(r.pockets[1].count,90)
  assert.equal(r.packGoldRounds(),false)
  const full=new Raid({...newProfile(),pockets:[0,1,2,3,4].map(id=>ammo(id,119))})
  full.bag=[goldRounds]
  assert.equal(full.packGoldRounds(),false)
  assert.equal(ammoCount(full.ammunition),595)
  assert.equal(full.pockets[4].count,119)
  assert.deepEqual(full.bag,[goldRounds])
})

test('金弹盒可通过安全箱保留或撤离带出，满仓时待整理，仓库腾位后可配装',()=>{
  for(const result of ['win','down']){
    const p=newProfile(),r=new Raid(p,17)
    r.bag=[goldRounds]
    if(result==='down')assert.ok(r.store(0))
    r.finish(result)
    settle(p,r)
    assert.deepEqual(p.reserve,[ammo(4,ammoStack)])
    assert.equal(carriedAmmo(p).counts[4],0)
    assert.deepEqual(readProfile(JSON.stringify(p)),p)
  }
  const p=newProfile()
  p.reserve=Array.from({length:96},()=>ammo(0,120))
  const r=new Raid(p,5)
  r.bag=[goldRounds]
  r.finish('win')
  settle(p,r)
  assert.equal(warehouse(p).pending[0].id,goldRounds)
  const saved=readProfile(JSON.stringify(p))
  assert.equal(sellStock(saved,'w0'),0)
  unpackRounds(saved)
  assert.deepEqual(saved.reserve.at(-1),ammo(4,120))
  assert.equal(saved.stash[goldRounds],0)
})
