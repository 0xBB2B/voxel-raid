import { clamp, pick } from './util.js'
import { ammoCount, buyAmmo, emptyAmmo, readAmmo } from './ammo.js'

export const items = [
  {name:'铜线圈', price:280, tier:0, art:'coil', w:1,h:1},
  {name:'精钢板', price:360, tier:0, art:'steel', w:2,h:1},
  {name:'机油罐', price:440, tier:0, art:'oil', w:1,h:2},
  {name:'电池组', price:660, tier:1, art:'battery', w:2,h:1},
  {name:'信号模块', price:830, tier:1, art:'radio', w:1,h:2},
  {name:'加密硬盘', price:1280, tier:2, art:'drive', w:1,h:1},
  {name:'光学镜片', price:1620, tier:2, art:'lens', w:1,h:1},
  {name:'量子芯片', price:2680, tier:3, art:'chip', w:1,h:1},
  {name:'紫晶样本', price:3490, tier:3, art:'crystal', w:1,h:2},
  {name:'应急金条', price:5880, tier:4, art:'bullion', w:2,h:1},
  {name:'日曜核心', price:8800, tier:5, art:'core', w:2,h:2}
]
export const tiers = [
  ['白','#e0e9ef',.55],['绿','#60e2a2',.95],['蓝','#66bbff',1.45],
  ['紫','#cd8bff',2.1],['黄','#ffc83d',2.95],['红','#ff635d',4.2]
]
export const pistol={id:3,name:'星火手枪',tag:'射速中下',price:0,power:24,charge:16,cooldown:.28,reload:1.17,fov:55,range:32,spread:.005,hip:.062,color:'#71caff'}
export const kits = [
  {id:0,name:'脉冲步枪',tag:'均衡',price:1000,power:27,charge:24,cooldown:.126,reload:1.34,fov:45,range:85,spread:.003,hip:.086,color:'#ffad27'},
  {id:1,name:'蜂鸣冲锋枪',tag:'腰射稳定',price:1650,power:19,charge:42,cooldown:.066,reload:1.58,fov:54,range:40,spread:.005,hip:.033,color:'#60e7db'},
  {id:2,name:'棱镜狙击枪',tag:'变倍镜',price:2300,power:96,charge:9,cooldown:.46,reload:1.82,zoom:[2,4,8],range:165,spread:.00065,hip:.153,color:'#cea3ff'},
  pistol
]
export const minWeaponPrice=Math.min(...kits.filter(k=>k.price>0).map(k=>k.price))
export const canClaimPistol=p=>!p.owned[pistol.id]&&p.money<minWeaponPrice
export const upgrades = [
  {name:'扩容背包',icon:'pack',stat:'背包格数',showValues:true,values:[12,16,20,24],prices:[2500,6800,12600]},
  {name:'脉冲增幅',icon:'bolt',stat:'提升武器伤害',values:[0,3,7,11],prices:[4000,9600,16800]}
]
export const worth = list => list.reduce((sum,id)=>sum+items[id].price,0)
export const byValue = (a,b)=>items[b].price-items[a].price
export const occupied = list=>list.reduce((n,id)=>n+items[id].w*items[id].h,0)
export const columns=4

// 优先排大件，两格物资可旋转。回溯时跳过已经排查过的空位组合。
export function pack(list,capacity){
  if(occupied(list)>capacity)return null
  const order=list.map((id,index)=>({...items[id],index})).sort((a,b)=>b.w*b.h-a.w*a.h)
  const layout=[],failed=new Set()
  function place(i,used){
    if(i===order.length)return true
    const key=i+'-'+used
    if(failed.has(key))return false
    const {index,w,h}=order[i]
    const shapes=w===h?[[w,h]]:[[w,h],[h,w]]
    for(const [width,height] of shapes) {
      for(let pos=0;pos<capacity;pos++){
        const col=pos%columns,row=Math.floor(pos/columns)
        if(col+width>columns||pos+width+(height-1)*columns>capacity)continue
        let mask=0
        for(let k=0;k<height;k++)mask|=((1<<width)-1)<<(pos+k*columns)
        if(mask&used)continue
        layout[index]={col,row,w:width,h:height}
        if(place(i+1,used|mask))return true
      }
    }
    failed.add(key)
    return false
  }
  return place(0,0)?layout:null
}

const itemPools=tiers.map((_,t)=>items.flatMap((item,id)=>item.tier===t?[id]:[]))
export function generateLoot(rng,kind,winter) {
  const premium=kind==='safe'||kind==='elite'
  const n=kind==='patrol'?1:premium?3:(rng()<.4?3:2)
  const list=[]
  for(let i=0;i<n;i++){
    const roll=rng()*(winter?.8:1)
    let tier=roll<.007?5:roll<.032?4:roll<.108?3:roll<.295?2:roll<.65?1:0
    if(premium && !i) tier=roll<.085?5:roll<.32?4:3
    if(kind==='elite' && i===1) tier=roll<.17?5:4
    if(kind==='patrol' && tier===0) tier=1
    list.push(pick(rng,itemPools[tier]))
  }
  return list.sort(byValue)
}

export const protection=[0,18,25,33,42,52,64]
export const armor={
  helmet:{name:'头盔',durability:[0,18,28,39,54,72,96],prices:[0,400,850,1700,3100,5500,8900]},
  vest:{name:'护甲',durability:[0,32,48,68,94,126,164],prices:[0,650,1300,2500,4600,7800,12500]}
}
const emptyGear=()=>({level:0,hp:0})
export function armorPrice(p,slot,level){
  if(!Object.hasOwn(armor,slot)||!Number.isInteger(level)||level<1||level>tiers.length)return 0
  const {prices,durability}=armor[slot], gear=p.gear[slot]
  if(gear.level>level)return 0
  if(gear.level===level)return Math.ceil(prices[level]*(durability[level]-gear.hp)/durability[level])
  return prices[level]
}
export function buyArmor(p,slot,level){
  const price=armorPrice(p,slot,level)
  if(!price||price>p.money)return false
  p.money-=price
  p.gear[slot]={level,hp:armor[slot].durability[level]}
  return true
}

export const profileKey='voxel-raid:profile:1'
export const medkit={price:200,limit:6,heal:55}
export function buyMedkit(p){
  if(p.money<medkit.price||p.meds>=medkit.limit)return false
  p.money-=medkit.price
  p.meds++
  return true
}
export function newProfile() {
  return {money:2500, xp:0, meds:0, equipped:0, owned:kits.map(k=>k.id===0), levels:[0,0], stash:items.map(()=>0), stats:{raids:0,wins:0,kills:0,best:0,total:0},
    ammunition:readAmmo(),gear:{helmet:emptyGear(),vest:emptyGear()},history:[], map:0, sound:true, volume:65, sensitivity:50, quality:'auto', hints:true, shake:true}
}
export function readProfile(data,onRefund){
  const fresh=newProfile()
  if(!data)return fresh
  let raw
  try { raw=JSON.parse(data) } catch { return fresh }
  if(!raw || typeof raw!=='object')return fresh
  for(const key of ['sound','hints','shake']) if(typeof raw[key]==='boolean')fresh[key]=raw[key]
  for(const key of ['volume','sensitivity','money','xp','map']){
    if(Number.isSafeInteger(raw[key]))fresh[key]=clamp(raw[key],0,key==='map'?1:key==='money'||key==='xp'?1e12:100)
  }
  if(Array.isArray(raw.owned))fresh.owned=kits.map(k=>raw.owned[k.id]===true)
  if(Number.isInteger(raw.equipped)&&fresh.owned[raw.equipped])fresh.equipped=raw.equipped
  else if(raw.equipped===-1||!fresh.owned[0])fresh.equipped=-1
  if(['auto','high','low'].includes(raw.quality))fresh.quality=raw.quality
  if(Number.isInteger(raw.meds))fresh.meds=clamp(raw.meds,0,medkit.limit)
  fresh.ammunition=readAmmo(raw.ammunition)
  // 三项升级存档的第二项为护盾，迁移成两项时退还其累计花费。
  if(Array.isArray(raw.levels)&&raw.levels.length===3){
    const level=raw.levels[1]
    const refund=Number.isInteger(level)?[0,3200,10700,24700][level]:0
    raw.levels.splice(1,1)
    if(refund){
      fresh.money+=refund
      onRefund?.(refund)
    }
  }
  for(const slot of Object.keys(armor)){
    const part=raw.gear?.[slot]
    if(!Number.isInteger(part?.level)||!Number.isInteger(part.hp))continue
    const max=armor[slot].durability[part.level]
    if(max&&part.hp>0)fresh.gear[slot]={level:part.level,hp:Math.min(part.hp,max)}
  }
  for(const key of ['levels','stash'])fresh[key]=fresh[key].map((_,i)=>{
    const value=raw[key]?.[i]
    return Number.isSafeInteger(value)?clamp(value,0,key==='levels'?3:1e9):0
  })
  for(const key of Object.keys(fresh.stats)){
    const value=raw.stats?.[key]
    if(Number.isSafeInteger(value)&&value>=0)fresh.stats[key]=value
  }
  if(Array.isArray(raw.history)) fresh.history=raw.history.filter(e=>e && typeof e.win==='boolean' &&
    [0,1].includes(e.map) && [e.duration,e.kills,e.value].every(Number.isSafeInteger)).slice(0,6)
  return fresh
}
export function equip(profile,id){
  const kit=kits[id]
  if(!Number.isInteger(id)||!kit||profile.equipped===id)return false
  if(!profile.owned[id]){
    if(profile.money<kit.price)return false
    if(kit===pistol){
      if(!canClaimPistol(profile))return false
      if(!ammoCount(profile.ammunition))buyAmmo(profile,0,pistol.charge)
    }
    profile.money-=kit.price
    profile.owned[id]=true
  }
  profile.equipped=id
  return true
}
export function buy(profile,id){
  const up=upgrades[id], level=profile.levels[id], price=up?.prices[level]
  if(!price || profile.money<price) return false
  profile.money-=price
  profile.levels[id]++
  return true
}
export function sell(profile,index){
  let earned=0
  profile.stash.forEach((count,i)=>{
    if(i===index || index===-1) {
      earned+=items[i].price*count
      profile.stash[i]=0
    }
  })
  profile.money+=earned
  return earned
}

// 结算结果只提交一次，避免连续点击产生重复入库。
export function settle(profile,raid) {
  if(!raid.result||raid.settled)return
  raid.settled=true
  const win=raid.result==='win', value=worth(raid.bag)
  const bonus=win?raid.bounty:0
  const xp=raid.kills*24+raid.searched*15+(win?150:0)
  profile.stats.raids++
  profile.meds=win?raid.player.meds:0
  profile.ammunition=win?readAmmo(raid.ammunition):emptyAmmo()
  profile.stats.kills+=raid.kills
  profile.xp+=xp
  if(win) {
    profile.stats.wins++
    profile.stats.best=Math.max(value,profile.stats.best)
    profile.stats.total+=value
    profile.money+=bonus
    for(const id of raid.bag)profile.stash[id]++
  }
  for(const slot of Object.keys(armor)){
    const part=raid.player.gear[slot]
    profile.gear[slot]=win&&part.hp?{...part}:emptyGear()
  }
  if(!win) {
    profile.owned[raid.kit.id]=false
    profile.equipped=-1
  }
  const summary={map:raid.map.id,win,duration:Math.floor(raid.elapsed),kills:raid.kills,value}
  profile.history.unshift(summary)
  profile.history.length=Math.min(6,profile.history.length)
  return {...summary,xp,bonus}
}
