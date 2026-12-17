import { armor, byValue, isRelic, items, kits, pistol, warehouseCapacity } from './progress.js'

// 仓库从实际装备、余弹和带出物资计算，避免重复记账。每种补给各占一格。
export function warehouse(p){
  const capacity=warehouseCapacity(p)
  const stock=[]
  const add=(type,id,count=1,size=1)=>stock.push({type,id,count,size,key:type+id})
  for(const k of kits)if(p.owned[k.id])add('gun',k.id)
  for(const slot of Object.keys(armor))if(p.gear[slot].level)add('gear',slot)
  if(p.meds)add('med',0,p.meds)
  p.ammunition.counts.forEach((n,i)=>{if(n)add('ammo',i,n)})
  const pending=[]
  let used=stock.length,total=0
  // 按品质依次入库，放不下的仍在存档中，腾出位置或扩容后自动补入。
  const ids=items.flatMap((_,id)=>p.stash[id]&&!isRelic(id)?[id]:[]).sort(byValue)
  for(const id of ids){
    const item=items[id],size=item.w*item.h,n=p.stash[id]
    const stored=Math.min(n,Math.floor((capacity-used)/size))
    for(let i=0;i<stored;i++)add('item',id,1,size)
    if(stored<n)pending.push({type:'item',id,count:n-stored,size,key:'item'+id})
    used+=stored*size
    total+=n*item.price
  }
  return {capacity,stock,used,total,pending}
}

export function needsSpace(p,verb,id){
  const newStack=(verb==='equip'&&kits[id]&&id!==pistol.id&&!p.owned[id])||
    (verb==='medkit'&&!p.meds)||(verb==='armor'&&p.gear[id]&&!p.gear[id].level)||
    (verb==='rounds'&&!p.ammunition.counts[id])
  if(!newStack)return false
  const {used,capacity}=warehouse(p)
  return used>=capacity
}
