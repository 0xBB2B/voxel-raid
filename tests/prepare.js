import { kits, pistol } from '../src/progress.js'
import { claim, fillPockets, moveStock, purchase } from '../src/warehouse.js'

// 战斗用例通过商店入库、仓库配装来准备随身物品。
export function equip(p,id){
  if(id===pistol.id)return claim(p,id)
  let i=p.reserve.findIndex(s=>s.type==='gun'&&s.id===id)
  if(i<0){
    if(!purchase(p,'gun',id))return false
    i=p.reserve.length-1
  }
  return moveStock(p,'w'+i,'primary')
}
export function owned(p){
  return kits.map(k=>p.equipped===k.id||k===pistol&&p.sidearm||p.reserve.some(s=>s.type==='gun'&&s.id===k.id))
}
export function buyArmor(p,slot,level){
  return purchase(p,'gear',slot,level)&&moveStock(p,'w'+(p.reserve.length-1),slot)
}
function supply(p,type,id,n){
  if(!purchase(p,type,id,n))return false
  return fillPockets(p,'w'+p.reserve.findIndex(s=>s.type===type&&s.id===id))
}
export const buyAmmo=(p,id,n)=>supply(p,'ammo',id,n)
export const buyMedkit=p=>supply(p,'med',0,1)
