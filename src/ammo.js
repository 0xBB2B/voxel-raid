export const ammoLimit=300
export const ammoGrades=[
  {name:'白弹',color:'#e0e9ef',price:0},
  {name:'绿弹',color:'#60e2a2',price:1},
  {name:'蓝弹',color:'#66bbff',price:2},
  {name:'紫弹',color:'#cd8bff',price:4},
  {name:'金弹',color:'#ffcb43',price:8}
]

// 每级数量都包含已装入弹匣的部分。换弹不改变总量，发射才扣除。
export const ammoCount=ammo=>ammo.counts.reduce((sum,n)=>sum+n,0)
export const emptyAmmo=()=>({grade:0,counts:ammoGrades.map(()=>0)})
export const ammoDamage=(base,grade)=>base*(grade+1)/5
export function availableGrade(ammo){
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

export function buyAmmo(profile,grade,amount){
  if(!Number.isInteger(grade)||!ammoGrades[grade]||!Number.isInteger(amount)||amount<=0)return false
  const ammo=profile.ammunition,cost=ammoGrades[grade].price*amount
  if(amount+ammoCount(ammo)>ammoLimit||cost>profile.money)return false
  profile.money-=cost
  ammo.counts[grade]+=amount
  ammo.grade=grade
  return true
}

export function returnAmmo(profile,grade){
  const ammo=profile.ammunition
  if(!Number.isInteger(grade)||!ammo.counts[grade])return false
  profile.money+=ammo.counts[grade]*ammoGrades[grade].price
  ammo.counts[grade]=0
  ammo.grade=Math.max(0,availableGrade(ammo))
  return true
}

export function selectAmmo(ammo,grade){
  if(!Number.isInteger(grade)||!ammo.counts[grade]||grade===ammo.grade)return false
  ammo.grade=grade
  return true
}
