import { clamp, pick } from './util.js'
import { ammoGrades, ammoStack, emptyPockets, fillStacks, pocketCount, readAmmo, stackLimit } from './ammo.js'

export const items = [
  {name:'铜线圈', price:40, tier:0, art:'coil', w:1,h:1},
  {name:'精钢板', price:60, tier:0, art:'steel', w:2,h:1},
  {name:'机油罐', price:80, tier:0, art:'oil', w:1,h:2},
  {name:'电池组', price:160, tier:1, art:'battery', w:2,h:1},
  {name:'信号模块', price:220, tier:1, art:'radio', w:1,h:2},
  {name:'加密硬盘', price:480, tier:2, art:'drive', w:1,h:1},
  {name:'光学镜片', price:680, tier:2, art:'lens', w:1,h:1},
  {name:'量子芯片', price:1450, tier:3, art:'chip', w:1,h:1},
  {name:'紫晶样本', price:1950, tier:3, art:'crystal', w:1,h:2},
  {name:'应急金条', price:5880, tier:4, art:'bullion', w:2,h:1},
  {name:'日曜核心',price:32800,tier:5,art:'core',w:2,h:2,category:'能源装置',accent:'#ffb544',story:'曾为矿场的地下升降机供电。外环已经停摆，中央的日轮仍在缓缓转动。'},
  {name:'深潮之泪',price:16800,tier:5,art:'tide',w:1,h:1,category:'海蓝宝石',accent:'#53ddff',story:'从干涸的海沟里寻回的蓝晶。转动银色托架，晶面会映出一层层潮线。'},
  {name:'赤砂之心',price:21800,tier:5,art:'heart',w:1,h:1,category:'心形珠宝',accent:'#ff6185',story:'红砂矿脉深处的双生结晶。两块晶体在高温下相融，留下了一道金色的缝。'},
  {name:'曙光王冠',price:28600,tier:5,art:'crown',w:2,h:1,category:'古代金器',accent:'#ffd569',story:'由八座金色尖塔围成的礼冠。每座塔都镶着一颗祖母绿，指向失落城邦的八座城门。'},
  {name:'霜谷复苏仪',price:24800,tier:5,art:'pulse',w:1,h:2,category:'救援仪器',accent:'#73efba',story:'霜谷救援队留在雪线上的设备。老式屏幕里，还能看见最后一次搜救留下的绿色波形。'},
  {name:'金弹×120',price:ammoGrades[4].price*ammoStack,tier:4,art:'rounds',w:1,h:1,ammo:4,bossOnly:true},
  {name:'熔炉金印',price:8200,tier:4,art:'seal',w:2,h:2,bossOnly:true}
]
export const goldRounds=items.findIndex(item=>item.art==='rounds')
const seal=items.findIndex(item=>item.art==='seal')
export const isRelic=id=>items[id]?.tier===5
export const relicIds=items.flatMap((_,id)=>isRelic(id)?[id]:[])
export const tiers = [
  ['白','#e0e9ef',.55],['绿','#60e2a2',.95],['蓝','#66bbff',1.45],
  ['紫','#cd8bff',2.1],['黄','#ffc83d',2.95],['红','#ff635d',4.2]
]
export const pistol={id:3,name:'星火手枪',tag:'副武器',price:0,power:24,charge:16,rounds:96,cooldown:.28,reload:1.17,fov:55,range:32,spread:.005,hip:.062,color:'#71caff'}
export const kits = [
  {id:0,name:'脉冲步枪',tag:'均衡',price:1000,power:27,charge:24,cooldown:.126,reload:1.34,fov:45,range:85,spread:.003,hip:.086,color:'#ffad27'},
  {id:1,name:'蜂鸣冲锋枪',tag:'腰射稳定',price:1650,power:19,charge:42,cooldown:.066,reload:1.58,fov:54,range:40,spread:.005,hip:.033,color:'#60e7db'},
  {id:2,name:'棱镜狙击枪',tag:'变倍镜',price:2300,power:96,charge:10,bolt:true,cooldown:.9,reload:1.82,zoom:[2,4,8],range:165,spread:.00065,hip:.153,color:'#cea3ff'},
  pistol
]
export const knife={id:4,name:'破晓短刀',power:55,range:2.4,cooldown:.52}
export const canClaimPistol=p=>!p.sidearm
function expansion(price,materials){
  const needs=Object.entries(materials).map(([art,count])=>({id:items.findIndex(item=>item.art===art),count}))
  return {price,needs}
}
export const upgrades = [
  {name:'扩容背包',icon:'pack',values:[12,16,20,24],steps:[
    expansion(2500,{coil:2,steel:1}),
    expansion(6800,{steel:2,battery:1,radio:1}),
    expansion(12600,{radio:2,lens:2,crystal:1})
  ]}
]
export const worth = list => list.reduce((sum,id)=>sum+items[id].price,0)
export const byValue = (a,b)=>items[b].tier-items[a].tier||items[b].price-items[a].price
export const occupied = list=>list.reduce((n,id)=>n+items[id].w*items[id].h,0)
export const columns=4
export const secureColumns=2
export const secureCapacity=secureColumns*secureColumns

// 优先排大件，两格物资可旋转。回溯时跳过已经排查过的空位组合。
export function pack(list,capacity,cols=columns){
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
        const col=pos%cols,row=Math.floor(pos/cols)
        if(col+width>cols||pos+width+(height-1)*cols>capacity)continue
        let mask=0
        for(let k=0;k<height;k++)mask|=((1<<width)-1)<<(pos+k*cols)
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

const itemPools=tiers.map((_,t)=>items.flatMap((item,id)=>item.tier===t&&!item.bossOnly?[id]:[]))
// 按红、金、紫、蓝、绿的顺序比较累计概率，余下为白色。
const easyLoot=[0,.005,.065,.24,.62]
const hardLoot=[.004,.10,.31,.60,.86]
export function generateLoot(rng,kind,hard) {
  if(kind==='boss')return rng()<.5?[seal,9,goldRounds]:[seal,goldRounds]
  const premium=kind==='safe'||kind==='elite'
  const n=kind==='patrol'?1:premium?3:(rng()<(hard?.65:.25)?3:2)
  const [red,gold,purple,blue,green]=hard?hardLoot:easyLoot
  const list=[]
  for(let i=0;i<n;i++){
    const roll=rng()
    let tier=roll<red?5:roll<gold?4:roll<purple?3:roll<blue?2:roll<green?1:0
    if(premium && !i)tier=hard?(roll<.012?5:roll<.34?4:3):(roll<.025?4:3)
    if(kind==='elite' && i===1)tier=hard?(roll<.015?5:4):Math.max(2,tier)
    if(kind==='patrol' && tier===0) tier=1
    list.push(pick(rng,itemPools[tier]))
  }
  return list.sort(byValue)
}

export const armorLevels=[3,4,5]
export const protection=[0,0,0,33,42,52]
export const armor={
  helmet:{name:'头盔',durability:[0,0,0,39,54,72],prices:[0,0,0,1700,3100,5500]},
  vest:{name:'护甲',durability:[0,0,0,68,94,126],prices:[0,0,0,2500,4600,7800]}
}
export const emptyGear=()=>({level:0,hp:0})
export const collected=(p,id)=>p.stash[id]>0||p.collection.includes(id)
function loadPart(slot,raw,legacy){
  if(!raw||!Number.isInteger(raw.hp)||raw.hp<=0||!Number.isInteger(raw.level))return emptyGear()
  const {level,hp}=raw
  if(armorLevels.includes(level))return {level,hp:Math.min(hp,armor[slot].durability[level])}
  if(!legacy||![1,2,6].includes(level))return emptyGear()
  const oldMax=slot==='helmet'?[0,18,28,0,0,0,96]:[0,32,48,0,0,0,164]
  const next=level===6?5:3
  return {level:next,hp:Math.ceil(Math.min(1,hp/oldMax[level])*armor[slot].durability[next])}
}

export const profileKey='voxel-raid:profile:2'
const warehouseSteps=[
  expansion(2000,{steel:2,oil:1}),
  expansion(6000,{coil:3,oil:2,battery:1}),
  expansion(12000,{battery:2,drive:2,chip:1}),
  expansion(24000,{drive:3,chip:2,bullion:1})
]
export const warehousePrices=warehouseSteps.map(step=>step.price)
export const warehouseCapacity=p=>96+24*p.warehouseLevel

// 仓库和待整理物资共用 stash。商店展示和实际扣款按同一份需求核对。
export function expansionCost(p,kind){
  const step=kind==='warehouse'?warehouseSteps[p.warehouseLevel]:upgrades[kind]?.steps[p.levels[kind]]
  if(!step)return
  const materials=step.needs.map(({id,count})=>({id,count,owned:p.stash[id]??0}))
  const ready=p.money>=step.price&&materials.every(m=>m.owned>=m.count)
  return {price:step.price,materials,ready}
}
function payExpansion(p,id){
  const cost=expansionCost(p,id)
  if(!cost?.ready)return false
  p.money-=cost.price
  for(const m of cost.materials)p.stash[m.id]-=m.count
  return true
}
export function expandWarehouse(p){
  if(!payExpansion(p,'warehouse'))return false
  p.warehouseLevel++
  return true
}
const weapons=[...kits,knife]
function readStack(item){
  if(!item||!Number.isSafeInteger(item.count)||item.count<=0)return null
  const {type,id}=item
  if(type==='ammo'&&Number.isInteger(id)&&ammoGrades[id]||type==='med'&&id===0){
    return {type,id,count:Math.min(item.count,stackLimit(type))}
  }
  return null
}
function readStock(item){
  if(item?.type==='gun'&&Number.isInteger(item.id)&&weapons[item.id])return {type:'gun',id:item.id}
  if(item?.type==='gear'&&Object.hasOwn(armor,item.id)){
    const part=loadPart(item.id,item,false)
    if(part.level)return {type:'gear',id:item.id,...part}
  }
  return readStack(item)
}
function loadEquipment(p,raw){
  const legacy=!Array.isArray(raw.pockets)
  for(const slot of Object.keys(armor))p.gear[slot]=loadPart(slot,raw.gear?.[slot],legacy)
  if(!legacy){
    p.pockets=emptyPockets().map((_,i)=>readStack(raw.pockets[i]))
    // 两个满仓合并时，额外的出战装备和口袋物资也需要保存在待整理区。
    const limit=2*warehouseCapacity({warehouseLevel:warehouseSteps.length})+pocketCount+5
    p.reserve=Array.isArray(raw.reserve)?raw.reserve.slice(0,limit).map(readStock).filter(Boolean):[]
    p.equipped=[0,1,2].includes(raw.equipped)?raw.equipped:-1
    p.sidearm=raw.sidearm===true
    p.blade=raw.blade!==false
  }else{
    const owned=Array.isArray(raw.owned)?raw.owned:[true]
    p.equipped=[0,1,2].includes(raw.equipped)&&owned[raw.equipped]===true?raw.equipped:
      raw.equipped===undefined&&owned[0]===true?0:-1
    p.sidearm=owned[pistol.id]===true
    for(const id of [0,1,2])if(owned[id]===true&&id!==p.equipped)p.reserve.push({type:'gun',id})
    const ammo=readAmmo(raw.ammunition)

    p.pockets=emptyPockets()
    const extra=emptyPockets()
    const carry=item=>{
      const left=fillStacks(p.pockets,item)
      if(left)fillStacks(extra,{...item,count:left})
    }
    if(Number.isInteger(raw.meds)&&raw.meds>0)carry({type:'med',id:0,count:Math.min(6,raw.meds)})
    for(const id of new Set([ammo.grade,4,3,2,1,0]))if(ammo.counts[id])carry({type:'ammo',id,count:ammo.counts[id]})
    p.reserve.push(...extra.filter(Boolean))
  }

}

// 满仓时保留完整弹药盒，腾出一格后转成可配装的金弹。
export function unpackRounds(p){
  while(p.stash[goldRounds]&&p.reserve.length<warehouseCapacity(p)){
    p.reserve.push({type:'ammo',id:items[goldRounds].ammo,count:ammoStack})
    p.stash[goldRounds]--
  }
}

export function newProfile() {
  return {money:2500, xp:0, equipped:0,sidearm:false,blade:true, levels:[0], warehouseLevel:0, stash:items.map(()=>0), stats:{raids:0,wins:0,kills:0,best:0,total:0},
    pockets:[{type:'ammo',id:0,count:90},null,null,null,null],reserve:[],collection:[],gear:{helmet:emptyGear(),vest:emptyGear()},inspected:[],history:[], map:0, sound:true, volume:65, sensitivity:50, quality:'auto', showFps:false, hints:true, smoothMouse:true, steadyCamera:true}
}
export function readProfile(data,onRefund){
  const fresh=newProfile()
  if(!data)return fresh
  let raw
  try { raw=JSON.parse(data) } catch { return fresh }
  if(!raw || typeof raw!=='object')return fresh
  for(const key of ['sound','hints','smoothMouse','steadyCamera','showFps']) if(typeof raw[key]==='boolean')fresh[key]=raw[key]
  for(const key of ['volume','sensitivity','money','xp','map']){
    if(Number.isSafeInteger(raw[key]))fresh[key]=clamp(raw[key],0,key==='map'?1:key==='money'||key==='xp'?1e12:100)
  }
  loadEquipment(fresh,raw)
  if(['auto','high','low'].includes(raw.quality))fresh.quality=raw.quality
  if(Number.isInteger(raw.warehouseLevel))fresh.warehouseLevel=clamp(raw.warehouseLevel,0,warehousePrices.length)
  if(Array.isArray(raw.inspected))fresh.inspected=relicIds.filter(id=>raw.inspected.includes(id))
  if(typeof raw.lastRound==='string'&&/^[0-9a-f]{32}$/.test(raw.lastRound))fresh.lastRound=raw.lastRound
  // 两项旧档为背包、伤害，三项旧档为背包、护盾、伤害。只保留背包等级，其余按累计花费退款。
  const levels=raw.levels
  if(Array.isArray(levels)&&(levels.length===2||levels.length===3)){
    const paid=(level,totals)=>Number.isInteger(level)?totals[level]??0:0
    const damage=paid(levels[levels.length-1],[0,4000,13600,30400])
    const shield=levels.length===3?paid(levels[1],[0,3200,10700,24700]):0
    const refund=damage+shield
    if(refund){
      fresh.money+=refund
      onRefund?.(refund)
    }
  }
  for(const key of ['levels','stash'])fresh[key]=fresh[key].map((_,i)=>{
    const value=raw[key]?.[i]
    return Number.isSafeInteger(value)?clamp(value,0,key==='levels'?3:1e9):0
  })
  unpackRounds(fresh)
  fresh.collection=relicIds.filter(id=>fresh.stash[id]||Array.isArray(raw.collection)&&raw.collection.includes(id))
  for(const key of Object.keys(fresh.stats)){
    const value=raw.stats?.[key]
    if(Number.isSafeInteger(value)&&value>=0)fresh.stats[key]=value
  }
  if(Array.isArray(raw.history)) fresh.history=raw.history.filter(e=>e && typeof e.win==='boolean' &&
    [0,1].includes(e.map) && [e.duration,e.kills,e.value].every(Number.isSafeInteger)).slice(0,6)
    .map(({map,win,duration,kills,value,secured})=>({map,win,duration,kills,value,...Number.isSafeInteger(secured)&&{secured}}))
  return fresh
}
export function buy(profile,id){
  if(!Number.isInteger(id)||!payExpansion(profile,id))return false
  profile.levels[id]++
  return true
}
export function sell(profile,index,amount=Infinity){
  if(amount!==Infinity&&(!Number.isSafeInteger(amount)||amount<1))return 0
  let earned=0
  profile.stash.forEach((count,i)=>{
    if(i===index||index===-1&&!isRelic(i)&&i!==goldRounds) {
      if(count&&isRelic(i)&&!profile.collection.includes(i))profile.collection.push(i)
      const n=Math.min(count,amount)
      earned+=items[i].price*n
      profile.stash[i]-=n
    }
  })
  profile.money+=earned
  return earned
}

export function syncSupplies(profile,raid){
  profile.pockets=raid.pockets.map(s=>s&&{...s})
}

// 结算结果只提交一次，避免连续点击产生重复入库。
export function settle(profile,raid,round=raid.round) {
  if(!raid.result||raid.settled)return
  raid.settled=true
  const win=raid.result==='win'
  const recovered=win?raid.secure.concat(raid.bag):raid.secure
  const value=worth(recovered)
  const summary={map:raid.map.id,win,duration:Math.floor(raid.elapsed),kills:raid.kills,value,secured:worth(raid.secure)}
  if(round){
    if(profile.lastRound===round)return {...summary,xp:0,bonus:0}
    profile.lastRound=round
    profile.inspected=relicIds.filter(id=>profile.inspected.includes(id)||raid.inspected.has(id))
  }
  const bonus=win?raid.bounty:0
  const xp=raid.kills*24+raid.searched*15+(win?150:0)
  profile.stats.raids++
  if(win)syncSupplies(profile,raid)
  else{
    profile.pockets=emptyPockets()
  }
  profile.stats.kills+=raid.kills
  profile.xp+=xp
  if(win)profile.stats.wins++
  profile.stats.best=Math.max(value,profile.stats.best)
  profile.stats.total+=value
  profile.money+=bonus
  for(const id of recovered)profile.stash[id]++
  unpackRounds(profile)
  profile.collection=relicIds.filter(id=>collected(profile,id))
  for(const slot of Object.keys(armor)){
    const part=raid.player.gear[slot]
    profile.gear[slot]=win&&part.hp?{...part}:emptyGear()
  }
  profile.sidearm=win&&raid.sidearm
  if(!win)profile.equipped=-1
  profile.history.unshift(summary)
  profile.history.length=Math.min(6,profile.history.length)
  return {...summary,xp,bonus}
}
