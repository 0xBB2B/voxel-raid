import test from 'node:test'
import assert from 'node:assert/strict'
import { newProfile, profileKey, readProfile, settle } from '../src/progress.js'
import { loadProgress } from '../src/save.js'
import { moveStock, purchase, warehouse } from '../src/warehouse.js'
import { Raid } from '../src/raid.js'

const solo='voxel-raid:profile:1',cooperative='voxel-raid:cooperative:1'
const round='ab'.repeat(16)
function storage(a,b){
  const data=new Map()
  if(a)data.set(solo,JSON.stringify(a))
  if(b)data.set(cooperative,JSON.stringify(b))
  return {
    getItem:key=>data.get(key)??null,
    save:p=>data.set(profileKey,JSON.stringify(p))
  }
}

test('没有存档只创建一套起步物资，只有一种旧档时保留该档的进度',()=>{
  assert.deepEqual(loadProgress(storage()).profile,newProfile())
  const p=newProfile()
  p.money=721
  p.levels=[2]
  p.xp=300
  p.equipped=-1
  p.pockets.fill(null)
  p.lastRound=round
  assert.deepEqual(loadProgress(storage(p)).profile,p)
  assert.deepEqual(loadProgress(storage(null,p)).profile,p)
  assert.deepEqual(loadProgress(storage(p,newProfile())).profile,p)
  assert.deepEqual(loadProgress(storage({...newProfile(),sensitivity:16},p)).profile,{...p,sensitivity:16})
})

test('旧档合并保留两份原件、等级和装备耐久，刷新不会再次入库或补发新手装备',()=>{
  const p=newProfile(),q=newProfile()
  p.money=4000
  p.xp=80
  p.levels[0]=2
  p.stash[5]=3
  p.gear.helmet={level:3,hp:15}
  p.collection=[10]
  p.inspected=[10,11]
  p.stats={raids:3,kills:5,wins:2,total:2300,best:1600}
  q.money=3100
  q.xp=100
  q.levels[0]=1
  q.warehouseLevel=3
  q.gear.helmet={level:4,hp:25}
  q.stash[5]=2
  q.collection=[11]
  q.inspected=[11,12]
  q.stats={raids:4,kills:16,wins:1,total:3100,best:2400}
  q.pockets[1]={type:'ammo',id:2,count:73}
  q.reserve=[{type:'gun',id:1}]
  q.lastRound=round
  const old=storage(p,q)
  const {profile:r,merged}=loadProgress(old)
  assert.ok(merged)
  assert.equal(r.money,4600)
  assert.equal(r.xp,180)
  assert.deepEqual(r.levels,[2])
  assert.equal(r.warehouseLevel,3)
  assert.deepEqual(r.stats,{raids:7,kills:21,wins:3,total:5400,best:2400})
  assert.deepEqual(r.collection,[10,11])
  assert.deepEqual(r.inspected,[10,11,12])
  assert.equal(r.stash[5],5)
  assert.equal(r.equipped,0)
  assert.deepEqual(r.gear.helmet,p.gear.helmet)
  assert.deepEqual(r.pockets,p.pockets)
  assert.deepEqual(r.reserve,[{type:'gun',id:1},{type:'ammo',id:2,count:73},{type:'gear',id:'helmet',level:4,hp:25}])
  assert.equal(r.lastRound,round)
  old.save(r)
  assert.deepEqual(loadProgress(old).profile,r)
  assert.equal(loadProgress(old).migrate,undefined)
  assert.deepEqual(JSON.parse(old.getItem(solo)),p)
  assert.deepEqual(JSON.parse(old.getItem(cooperative)),q)
})

test('两个满仓合并后，超出的物品可在待整理区保留、配装和再次读档',()=>{
  const a=newProfile(),b=newProfile()
  for(const p of [a,b]){
    p.warehouseLevel=4
    p.reserve=Array.from({length:192},()=>({type:'med',id:0,count:6}))
  }
  b.equipped=2
  b.gear.vest={level:4,hp:25}
  const p=loadProgress(storage(a,b)).profile
  assert.equal(p.reserve.length,386)
  assert.equal(warehouse(p).used,192)
  assert.equal(warehouse(p).pending.length,192+5+6)
  assert.ok(moveStock(p,'w383','p4'))
  assert.deepEqual(p.pockets[4],{type:'med',id:0,count:6})
  assert.ok(!purchase(p,'gun',0))
  assert.deepEqual(readProfile(JSON.stringify(p)),p)
})

test('联机成功带出的物品可在单人使用，单人损失会传给联机，重连不会重复结算',()=>{
  const db=storage()
  const p=newProfile()
  const r=new Raid(p,2)
  r.online=true
  r.round=round
  r.bag=[1,6,10]
  r.inspected.add(10)
  r.pockets[0].count=37
  r.kills=3
  r.finish('win')
  settle(p,r)
  db.save(p)
  const next=loadProgress(db).profile
  assert.equal(next.stash[10],1)
  assert.deepEqual(next.inspected,[10])
  const soloRaid=new Raid(next,3)
  assert.equal(soloRaid.pockets[0].count,37)
  soloRaid.secure.push(9)
  soloRaid.finish('down')
  settle(next,soloRaid)
  db.save(next)
  const current=loadProgress(db).profile
  assert.equal(current.equipped,-1)
  assert.equal(current.stash[9],1)
  assert.equal(current.stats.raids,2)
  const before=structuredClone(current)
  const repeat=settle(current,{...r,settled:false})
  assert.equal(repeat.xp,0)
  assert.equal(repeat.bonus,0)
  assert.deepEqual(current,before)
})
