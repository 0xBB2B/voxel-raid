import { columns, items, pack, secureCapacity, secureColumns } from './progress.js'
import { clamp } from './util.js'

// 物品按原有数组结算，格子位置只在本局保留。搜索完成时，已知和待搜两段的分界向后移。
const placements=new WeakMap()
const contents=g=>g.list.concat(g.pending)
const remember=(g,layout)=>placements.set(g.list,{ids:contents(g),layout})
const bottom=layout=>layout.reduce((rows,s)=>Math.max(rows,s.row+s.h),0)
const fits=(layout,spot)=>layout.every(s=>s.col>=spot.col+spot.w||spot.col>=s.col+s.w||
  s.row>=spot.row+spot.h||spot.row>=s.row+s.h)

function space(layout,cols,rows,{w,h},target){
  const shapes=w===h?[[w,h]]:[[w,h],[h,w]]
  for(const [width,height] of shapes){
    if(width>cols||height>rows)continue
    const cell=(col,row)=>({col,row,w:width,h:height})
    if(target){
      const pos=cell(clamp(target.col,0,cols-width),clamp(target.row,0,rows-height))
      if(fits(layout,pos))return pos
    }else{
      for(let row=0;row<=rows-height;row++)for(let col=0;col<=cols-width;col++){
        const pos=cell(col,row)
        if(fits(layout,pos))return pos
      }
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
  let pos=target&&space(layout,dest.cols,dest.rows,shape,target)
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

export function applyMove({src,dest,index,id,layout}){
  if(src!==dest){
    src.list.splice(index,1)
    remember(src,src.layout.filter((_,i)=>i!==index))
    if(dest)dest.list.push(id)
  }
  if(dest)remember(dest,layout)
}
