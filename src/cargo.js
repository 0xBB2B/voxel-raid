import { columns, items, pack, secureCapacity, secureColumns } from './progress.js'
import { clamp } from './util.js'

// 物品按原有数组结算，格子位置只在本局保留。搜索完成时，已知和待搜两段的分界向后移。
const placements=new WeakMap()
const contents=g=>g.list.concat(g.pending)
const remember=(g,layout)=>placements.set(g.list,{ids:contents(g),layout})
export function syncLayout(list,pending,layout){
  remember({list,pending},layout)
}
const bottom=layout=>layout.reduce((rows,s)=>Math.max(rows,s.row+s.h),0)
const overlaps=(a,b)=>a.col<b.col+b.w&&b.col<a.col+a.w&&a.row<b.row+b.h&&b.row<a.row+a.h
const shapes=({w,h})=>w===h?[[w,h]]:[[w,h],[h,w]]

function space(layout,cols,rows,shape){
  for(const [w,h] of shapes(shape)){
    for(let row=0;row<=rows-h;row++)for(let col=0;col<=cols-w;col++){
      const pos={col,row,w,h}
      if(!layout.some(s=>overlaps(s,pos)))return pos
    }
  }
}

export function cargoGrid(raid,zone){
  const safe=zone==='secure',loot=zone==='loot'
  const list=loot?raid.opened?.items:safe?raid.secure:zone==='bag'?raid.bag:null
  if(!list)return
  const cols=safe?secureColumns:columns
  const capacity=safe?secureCapacity:raid.capacity
  const g={zone,list,cols,pending:loot?raid.opened.pending||[]:[]}
  const ids=contents(g),cache=placements.get(list)
  if(cache&&cache.ids.length===ids.length&&cache.ids.every((id,i)=>id===ids[i])){
    g.layout=cache.layout
  }else{
    if(loot){
      g.layout=[]
      for(const id of ids)g.layout.push(space(g.layout,cols,bottom(g.layout)+2,items[id]))
    }else g.layout=pack(ids,capacity,cols)
    remember(g,g.layout)
  }
  g.rows=loot?Math.max(3,bottom(g.layout)):capacity/cols
  return g
}

// 从抓住的那一格计算落点。指向同样大小的一整件时，贴齐它的边界。
function landing(dest,target,w,h,hit){
  if(hit&&hit.w===w&&hit.h===h)return hit
  function start(point,grip,size,limit){
    const cell=Math.floor(point)
    const anchor=grip===undefined?cell:Math.round(point-grip*size)
    return clamp(clamp(anchor,cell-size+1,cell),0,limit-size)
  }
  const col=start(target.col,target.grip?.x,w,dest.cols)
  const row=start(target.row,target.grip?.y,h,dest.rows)
  return {col,row,w,h}
}

// 按相对位置换回整件物品，空格也随目标区域一起移动。
function exchange(src,index,dest,pos){
  const origin=src.layout[index],rotate=origin.w!==pos.w
  const swap=[]
  for(const [i,s] of dest.layout.entries()){
    if(!overlaps(s,pos))continue
    if(src===dest&&i===index)return
    const x=s.col-pos.col,y=s.row-pos.row
    if(x<0||y<0||x+s.w>pos.w||y+s.h>pos.h)return
    const back={col:origin.col+(rotate?y:x),row:origin.row+(rotate?x:y),
      w:rotate?s.h:s.w,h:rotate?s.w:s.h}
    swap.push({index:i,id:dest.list[i],pos:back})
  }
  if(swap.length)return swap
}

// 反向拖单格物品时，用它原位旁边的空格接住两格物品。
function receivePair(src,index,dest,hit,cell){
  const other=dest.layout.indexOf(hit)
  if(other>=dest.list.length)return
  const origin=src.layout[index]
  const offset=cell.col-hit.col+cell.row-hit.row
  for(const [w,h] of shapes(hit)){
    for(const end of [offset,1-offset]){
      const col=origin.col-end*(w-1),row=origin.row-end*(h-1)
      if(col<0||row<0||col+w>src.cols||row+h>src.rows)continue
      const pos={col,row,w,h}
      if(src.layout.some((s,i)=>i!==index&&overlaps(s,pos)))continue
      return {index:other,id:dest.list[other],pos}
    }
  }
}

// 先计算落点，确认能全部放下再变更物资。未知格只占位，不能取走。
export function planMove(raid,from,index,to,target){
  if(raid.result||!Number.isInteger(index)||index<0)return
  const src=cargoGrid(raid,from)
  const id=src?.list[index]
  if(id===undefined)return
  if(to==='ground')return {src,index,id}
  const dest=from===to?src:cargoGrid(raid,to)
  if(!dest)return
  const same=dest===src
  if(same&&!target)return
  const layout=dest.layout.slice()
  if(same)layout.splice(index,1)
  const shape=src.layout[index]
  let pos
  if(target){
    const cell={col:Math.floor(target.col),row:Math.floor(target.row),w:1,h:1}
    const hit=layout.find(s=>overlaps(s,cell))
    if(hit&&shape.w*shape.h===1&&hit.w*hit.h===2){
      const pair=receivePair(src,index,dest,hit,cell)
      if(pair)return {src,dest,index,id,pos:cell,preview:hit,swap:[pair]}
    }
    for(const [w,h] of shapes(shape)){
      if(w>dest.cols||h>dest.rows)continue
      const spot=landing(dest,target,w,h,hit)
      if(!layout.some(s=>overlaps(s,spot))){
        pos=spot
        break
      }
      // 拖到待搜索格上时，不自动转向交换其他物品。
      if(dest.pending.length&&dest.layout.slice(dest.list.length).some(s=>overlaps(s,spot)))break
      if(!overlaps(spot,cell))continue
      const swap=exchange(src,index,dest,spot)
      if(swap)return {src,dest,index,id,pos:spot,swap}
    }
  }
  if(!pos&&!same){
    const rows=to==='loot'?dest.rows+2:dest.rows
    pos=space(layout,dest.cols,rows,shape)
  }
  const at=same?index:dest.list.length
  if(pos)layout.splice(at,0,pos)
  else {
    if(same||to==='loot')return
    const compact=pack([...dest.list,id],dest.cols*dest.rows,dest.cols)
    if(!compact)return
    return {src,dest,index,id,layout:compact,pos:compact[at]}
  }
  return {src,dest,index,id,layout,pos}
}

export function applyMove({src,dest,index,id,layout,pos,swap}){
  if(swap){
    const back=src.layout.slice()
    if(src===dest){
      back[index]=pos
      for(const item of swap)back[item.index]=item.pos
    }else{
      src.list.splice(index,1,...swap.map(item=>item.id))
      back.splice(index,1,...swap.map(item=>item.pos))
      const next=dest.layout.slice()
      for(let i=swap.length-1;i>0;i--){
        dest.list.splice(swap[i].index,1)
        next.splice(swap[i].index,1)
      }
      dest.list[swap[0].index]=id
      next[swap[0].index]=pos
      remember(dest,next)
    }
    remember(src,back)
    return
  }
  if(src!==dest){
    src.list.splice(index,1)
    remember(src,src.layout.filter((_,i)=>i!==index))
    if(dest)dest.list.push(id)
  }
  if(dest)remember(dest,layout)
}
