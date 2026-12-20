import { ammoGrades, fillStacks, medkit, sameSupply, stackLimit } from './ammo.js'
import { armor, armorLevels, byValue, emptyGear, goldRounds, isRelic, items, kits, knife, pistol, sell, warehouseCapacity } from './progress.js'

export const warehouseColumns=12
export const weapons=[...kits,knife]
export const outfit={primary:'主武器',secondary:'副武器',knife:'近战武器',helmet:'头盔',vest:'护甲'}
export const inDepot=key=>/^w\d+$/.test(key)
const pocket=key=>/^p[0-4]$/.test(key)
export function itemSize({type,id}){
  if(type==='gun')return [[4,2],[3,2],[5,1],[2,1],[2,1]][id]
  if(type==='gear')return [2,id==='helmet'?2:3]
  if(type==='item')return [items[id].w,items[id].h]
  return [1,1]
}
export function priceOf({type,id,count=1,level,hp}){
  if(type==='gear')return Math.floor(armor[id].prices[level]*hp/armor[id].durability[level])
  if(type==='gun')return weapons[id].price||0
  if(type==='ammo')return ammoGrades[id].price*count
  if(type==='med')return medkit.price*count
  return items[id].price*count
}

// 每行用一组位标记已占的格子，先放大件，必要时转向填入空位。
function locate(rows,w,h){
  const mask=(1<<w)-1
  for(let row=0;row<=rows.length-h;row++){
    let used=0
    for(let y=row;y<row+h;y++)used|=rows[y]
    for(let col=0;col<=warehouseColumns-w;col++){
      const bits=mask<<col
      if(used&bits)continue
      for(let y=row;y<row+h;y++)rows[y]|=bits
      return {col,row,w,h}
    }
  }
}

// 空格被分割时按形状重排大件，单格补给可以填入任何剩余位置。
function repack(rows,entries){
  const grid=rows.map(()=>0),full=(1<<warehouseColumns)-1
  const singles=[],groups=new Map()
  let spare=rows.length*warehouseColumns
  for(const item of entries){
    if(item.size===1){singles.push(item);continue}
    const [a,b]=itemSize(item),w=Math.max(a,b),h=Math.min(a,b)
    const key=w+'x'+h
    if(!groups.has(key))groups.set(key,{shapes:w===h?[[w,h]]:[[w,h],[h,w]],list:[]})
    groups.get(key).list.push(item)
    spare-=item.size
  }
  const capacity=rows.length*warehouseColumns
  const priority=({list})=>list[0].size*list.length>capacity/2+spare?capacity:list[0].size
  const types=[...groups.values()].sort((a,b)=>priority(b)-priority(a))
  // 给难以拼满的组合设置搜索上限，避免阻塞拖动。
  let budget=150000
  function place(row,left,gaps){
    if(!left)return true
    if(--budget<0)return false
    while(grid[row]===full)row++
    const empty=full^grid[row],bit=empty&-empty,col=31-Math.clz32(bit)
    for(const {shapes,list} of types){
      if(!list.length)continue
      const item=list.pop()
      for(const [w,h] of shapes){
        if(col+w>warehouseColumns||row+h>grid.length)continue
        const mask=((1<<w)-1)<<col
        let fits=true
        for(let i=row;i<row+h;i++)if(grid[i]&mask){fits=false;break}
        if(!fits)continue
        for(let i=row;i<row+h;i++)grid[i]|=mask
        if(place(row,left-1,gaps)){
          Object.assign(item,{col,row,w,h})
          return true
        }
        for(let i=row;i<row+h;i++)grid[i]^=mask
      }
      list.push(item)
    }
    if(!gaps)return false
    grid[row]|=bit
    const ok=place(row,left,gaps-1)
    grid[row]^=bit
    return ok
  }
  if(!place(0,entries.length-singles.length,spare))return false
  for(const s of singles)Object.assign(s,locate(grid,1,1))
  rows.splice(0,rows.length,...grid)
  return true
}

export function warehouse(p){
  const capacity=warehouseCapacity(p),rows=Array(capacity/warehouseColumns).fill(0)
  const stock=[],pending=[]
  let used=0,total=0
  function place(entry){
    const [w,h]=itemSize(entry),size=w*h
    if(used+size>capacity)return false
    const spot=locate(rows,w,h)||(w!==h&&locate(rows,h,w))
    const placed={...entry,...spot,size}
    if(!spot&&!repack(rows,[...stock,placed]))return false
    stock.push(placed)
    used+=size
    return true
  }
  const reserves=p.reserve.map((s,i)=>{
    const [w,h]=itemSize(s)
    return {...s,key:'w'+i,size:w*h}
  }).sort((a,b)=>b.size-a.size)
  for(const entry of reserves)if(!place(entry))pending.push(entry)
  const ids=items.flatMap((_,id)=>p.stash[id]?[id]:[]).sort(byValue)
  for(const id of ids){
    const count=p.stash[id]
    if(!isRelic(id)&&id!==goldRounds)total+=count*items[id].price
    const [w,h]=itemSize({type:'item',id})
    for(let i=0;i<count;i++){
      const entry={type:'item',id,key:'i'+id+'.'+i,count:1}
      if(place(entry))continue
      pending.push({...entry,count:count-i,size:w*h})
      break
    }
  }
  return {capacity,stock,used,total,pending}
}

export function atSlot(p,key){
  if(inDepot(key))return p.reserve[Number(key.slice(1))]
  if(pocket(key))return p.pockets[Number(key.slice(1))]
  if(Object.hasOwn(armor,key))return p.gear[key].level?{type:'gear',id:key,...p.gear[key]}:null
  if(key==='primary')return p.equipped<0?null:{type:'gun',id:p.equipped}
  if(key==='secondary'&&p.sidearm)return {type:'gun',id:pistol.id}
  if(key==='knife'&&p.blade)return {type:'gun',id:knife.id}
  return null
}
function setSlot(p,key,item){
  if(pocket(key))p.pockets[Number(key.slice(1))]=item
  else if(key==='primary')p.equipped=item?.id??-1
  else if(key==='secondary')p.sidearm=!!item
  else if(key==='knife')p.blade=!!item
  else if(Object.hasOwn(armor,key))p.gear[key]=item?{level:item.level,hp:item.hp}:emptyGear()
}
export function preferredSlot(p,item){
  if(item.type==='gun')return item.id===knife.id?'knife':item.id===pistol.id?'secondary':'primary'
  if(item.type==='gear')return item.id
  if(item.type==='item')return
  let i=p.pockets.findIndex(s=>sameSupply(s,item)&&s.count<stackLimit(item.type))
  if(i<0)i=p.pockets.indexOf(null)
  if(i>=0)return 'p'+i
}
export function accepts(p,item,key){
  if(!item)return false
  if(key==='depot')return true
  if(pocket(key))return item.type==='ammo'||item.type==='med'
  return Object.hasOwn(outfit,key)&&preferredSlot(p,item)===key
}
export function storeStock(list,item){
  if(stackLimit(item.type)===1)return list.push(item)
  let left=fillStacks(list,item)
  while(left){
    const count=Math.min(stackLimit(item.type),left)
    list.push({...item,count})
    left-=count
  }
}
function overflow(p){
  return warehouse(p).pending.reduce((n,s)=>n+s.size*(s.type==='item'?s.count:1),0)
}
function canStore(p,reserve){
  if(reserve.length>Math.max(warehouseCapacity(p),p.reserve.length))return false
  const after=overflow({...p,reserve})
  return !after||after<=overflow(p)
}

// 先在副本上完成换装和合并，再检查换下的装备能否放回仓库。
export function moveStock(p,from,to){
  const item=atSlot(p,from),stored=inDepot(from)
  if(!item||from===to||!accepts(p,item,to)||stored&&to==='depot')return false
  const next={...p,gear:{...p.gear},pockets:p.pockets.slice(),reserve:p.reserve.map(s=>({...s}))}
  const old=atSlot(p,to)
  if(stored)next.reserve.splice(Number(from.slice(1)),1)
  else setSlot(next,from,null)
  if(to==='depot')storeStock(next.reserve,item)
  else{
    let back=old,insert=item
    if(sameSupply(old,item)&&old.count<stackLimit(item.type)){
      const n=Math.min(item.count,stackLimit(item.type)-old.count)
      insert={...old,count:old.count+n}
      back=n===item.count?null:{...item,count:item.count-n}
    }
    setSlot(next,to,insert)
    if(back){
      if(stored)storeStock(next.reserve,back)
      else setSlot(next,from,back)
    }
  }
  if((stored||to==='depot')&&!canStore(p,next.reserve))return false
  Object.assign(p,next)
  return true
}

// 一次只装入选中的那一叠，优先补齐同类口袋，装不下的留在原格。
export function equipStock(p,key){
  if(!inDepot(key))return
  const item=atSlot(p,key)
  if(!item)return
  const target=preferredSlot(p,item)
  if(!target)return
  if(!pocket(target))return moveStock(p,key,target)&&target
  const left=fillStacks(p.pockets,item)
  if(left)item.count=left
  else p.reserve.splice(Number(key.slice(1)),1)
  return target
}

export function fillPockets(p,key){
  const item=atSlot(p,key)
  if(!inDepot(key)||!item||stackLimit(item.type)===1)return false
  const pockets=p.pockets.map(s=>s&&{...s})
  let moved=0
  const reserve=[]
  for(const s of p.reserve){
    if(!sameSupply(s,item)){reserve.push(s);continue}
    const count=fillStacks(pockets,s)
    if(count)reserve.push({...s,count})
    moved+=s.count-count
  }
  if(!moved)return false
  p.pockets=pockets
  p.reserve=reserve
  return true
}

export function unpack(p){
  const reserve=p.reserve.map(s=>({...s}))
  for(const item of p.pockets)if(item)storeStock(reserve,item)
  if(!canStore(p,reserve))return false
  p.reserve=reserve
  p.pockets.fill(null)
  return true
}

// 预览与结算共用仓库排布检查，允许继续填满已有的弹药和医疗包堆叠。
export function planPurchase(p,type,id,amount=1){
  if(!Number.isSafeInteger(amount)||amount<1)return false
  let item
  if(type==='gun'&&Number.isInteger(id)&&kits[id]?.price&&amount===1)item={type,id}
  else if(type==='gear'&&Object.hasOwn(armor,id)&&armorLevels.includes(amount)){
    item={type,id,level:amount,hp:armor[id].durability[amount]}
  }else if(type==='ammo'&&Number.isInteger(id)&&ammoGrades[id]||type==='med'&&id===0){
    if(amount>warehouseCapacity(p)*stackLimit(type))return false
    item={type,id,count:amount}
  }else return false
  const cost=priceOf(item)
  const reserve=p.reserve.map(s=>({...s}))
  storeStock(reserve,item)
  if(!canStore(p,reserve))return false
  const [w,h]=itemSize(item)
  return {reserve,cost,slots:(reserve.length-p.reserve.length)*w*h}
}

export function purchase(p,type,id,amount=1){
  const plan=planPurchase(p,type,id,amount)
  if(!plan||p.money<plan.cost)return false
  p.reserve=plan.reserve
  p.money-=plan.cost
  return true
}

export function claim(p,id){
  if(id!==pistol.id&&id!==knife.id)return false
  const key=id===pistol.id?'secondary':'knife'
  if(atSlot(p,key))return false
  const i=p.reserve.findIndex(s=>s.type==='gun'&&s.id===id)
  if(i>=0)p.reserve.splice(i,1)
  setSlot(p,key,{type:'gun',id})
  return true
}
export function repairPrice(item){
  if(item?.type!=='gear')return 0
  return armor[item.id].prices[item.level]-priceOf(item)
}
export function repair(p,key){
  const item=atSlot(p,key),price=repairPrice(item)
  if(!price||p.money<price)return false
  p.money-=price
  const part=inDepot(key)?item:p.gear[key]
  part.hp=armor[item.id].durability[item.level]
  return true
}

export function sellStock(p,key){
  if(/^i\d+\.\d+$/.test(key)){
    const id=Number(key.slice(1).split('.')[0])
    return p.stash[id]?sell(p,id,1):null
  }
  const item=atSlot(p,key)
  if(!item)return null
  const income=priceOf(item)
  if(inDepot(key))p.reserve.splice(Number(key.slice(1)),1)
  else setSlot(p,key,null)
  p.money+=income
  return income
}
