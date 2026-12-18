import { newProfile, profileKey, readProfile, relicIds, unpackRounds } from './progress.js'
import { atSlot, outfit, storeStock } from './warehouse.js'

export const preferences=['sound','hints','smoothMouse','steadyCamera','showFps','quality','volume','sensitivity','map']
const starter=newProfile()
const white=s=>s?.type==='ammo'&&s.id===0
const rifle=s=>s?.type==='gun'&&s.id===starter.equipped

function hasProgress(p){
  return Object.keys(starter).some(k=>!preferences.includes(k)&&JSON.stringify(p[k])!==JSON.stringify(starter[k]))
}

function mergeEquipment(p,team){
  // 保留原配装和口袋顺序，另一份配装放回仓库。两份都有的新手物资只计算一次。
  let skipRifle=p.equipped===starter.equipped||p.reserve.some(rifle)
  const rounds=[...p.pockets,...p.reserve].reduce((n,s)=>n+(white(s)?s.count:0),0)
  let skipWhite=Math.min(rounds,starter.pockets[0].count)
  const stock=[...team.reserve,...team.pockets.filter(Boolean)]
  for(const key of Object.keys(outfit)){
    const item=atSlot(team,key)
    if(!item||(['secondary','knife'].includes(key)&&atSlot(p,key)))continue
    stock.push(item)
  }
  for(const s of stock){
    if(skipRifle&&rifle(s)){
      skipRifle=false
      continue
    }
    if(skipWhite&&white(s)){
      const count=Math.min(s.count,skipWhite)
      skipWhite-=count
      if(count<s.count)storeStock(p.reserve,{...s,count:s.count-count})
    }else storeStock(p.reserve,s)
  }
}

function merge(p,team){
  if(!hasProgress(team))return p
  if(!hasProgress(p)){
    for(const key of preferences)team[key]=p[key]
    return team
  }
  p.money+=team.money-Math.min(starter.money,p.money,team.money)
  p.xp+=team.xp
  p.warehouseLevel=Math.max(p.warehouseLevel,team.warehouseLevel)
  p.levels=p.levels.map((n,i)=>Math.max(n,team.levels[i]))
  p.stash=p.stash.map((n,i)=>n+team.stash[i])
  for(const key of ['collection','inspected']){
    p[key]=relicIds.filter(id=>p[key].includes(id)||team[key].includes(id))
  }
  for(const k of ['raids','wins','kills','total'])p.stats[k]+=team.stats[k]
  p.stats.best=Math.max(p.stats.best,team.stats.best)
  // 两份记录只有各自的先后顺序，按最近一局起交替保留。
  p.history=Array.from({length:6},(_,i)=>[p.history[i],team.history[i]]).flat().filter(Boolean).slice(0,6)
  if(team.lastRound)p.lastRound=team.lastRound
  mergeEquipment(p,team)
  unpackRounds(p)
  return p
}

// 新存档存在时只读取它。旧存档保留在原键下，不会在后续登录时重复入库。
export function loadProgress(storage,onRefund){
  const current=storage.getItem(profileKey)
  if(current!==null)return {profile:readProfile(current,onRefund)}
  const solo=storage.getItem('voxel-raid:profile:1')
  const team=storage.getItem('voxel-raid:cooperative:1')
  if(!solo&&!team)return {profile:newProfile()}
  const p=readProfile(solo||team,onRefund)
  if(!solo||!team)return {profile:p,migrate:true}
  return {profile:merge(p,readProfile(team,onRefund)),migrate:true,merged:true}
}
