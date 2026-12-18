export const pocketCount=5
export const ammoStack=120
export const ammoLimit=pocketCount*ammoStack
export const medkit={price:200,stack:6,heal:55}
export const ammoGrades=[
  {name:'白弹',color:'#e0e9ef',price:0},
  {name:'绿弹',color:'#60e2a2',price:4},
  {name:'蓝弹',color:'#66bbff',price:8},
  {name:'紫弹',color:'#cd8bff',price:16},
  {name:'金弹',color:'#ffcb43',price:32}
]

// 每级数量都包含已装入弹匣的部分。换弹不改变总量，发射才扣除。
export const ammoCount=ammo=>ammo.counts.reduce((sum,n)=>sum+n,0)
export const emptyAmmo=()=>({grade:0,counts:ammoGrades.map(()=>0)})
export const ammoDamage=(base,grade)=>base*(grade+1)/5
function availableGrade(ammo){
  if(Number.isInteger(ammo.grade)&&ammo.counts[ammo.grade]>0)return ammo.grade
  for(let i=ammoGrades.length-1;i>=0;i--)if(ammo.counts[i]>0)return i
  return -1
}

export function readAmmo(data){
  if(!Array.isArray(data?.counts))return {grade:0,counts:[90,0,0,0,0]}
  const counts=ammoGrades.map(()=>0)
  let space=ammoLimit
  for(let i=counts.length-1;i>=0;i--){
    const n=data.counts[i]
    if(!Number.isSafeInteger(n)||n<=0)continue
    counts[i]=Math.min(n,space)
    space-=counts[i]
  }
  return {counts,grade:Math.max(0,availableGrade({grade:data.grade,counts}))}
}

export const stackLimit=type=>type==='ammo'?ammoStack:type==='med'?medkit.stack:1
export const sameSupply=(a,b)=>a&&b&&a.type===b.type&&a.id===b.id&&stackLimit(a.type)>1

// 同级弹药和医疗包分别叠放，未装下的部分由调用方处理。
export function fillStacks(slots,item){
  const limit=stackLimit(item.type)
  let left=item.count
  for(const slot of slots){
    if(!sameSupply(slot,item))continue
    const n=Math.min(left,limit-slot.count)
    slot.count+=n
    left-=n
    if(!left)return 0
  }
  for(let i=0;left&&i<slots.length;i++){
    if(slots[i])continue
    const count=Math.min(left,limit)
    slots[i]={...item,count}
    left-=count
  }
  return left
}

export const emptyPockets=()=>Array(pocketCount).fill(null)
export const carriedMeds=p=>p.pockets.reduce((n,s)=>n+(s?.type==='med'?s.count:0),0)
export function carriedAmmo(p){
  const ammo=emptyAmmo()
  for(const s of p.pockets)if(s?.type==='ammo')ammo.counts[s.id]+=s.count
  ammo.grade=firstAmmo(p.pockets)?.id??0
  return ammo
}

export const firstAmmo=pockets=>pockets.find(s=>s?.type==='ammo')

// 弹匣只装同级子弹，遇到下一种弹药即停止，跳过空格和药包。
export function loadable(pockets,grade){
  let count=0
  for(const s of pockets){
    if(s?.type!=='ammo')continue
    if(s.id!==grade)break
    count+=s.count
  }
  return count
}

export function consume(pockets,type){
  for(let i=0;i<pockets.length;i++){
    const index=type==='ammo'?i:pockets.length-1-i
    const item=pockets[index]
    if(item?.type!==type)continue
    item.count--
    if(!item.count)pockets[index]=null
    return item.id
  }
}
