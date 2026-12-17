import { cargoGrid, planMove } from './cargo.js'

// 拖动由面板外层接收。搜索完成或受到攻击时，即使卡片刷新也能继续拖动。
export function cargoDrag(overlay,current,transfer,quick){
  let drag,blockedClick
  const exchange=document.createElement('div')
  exchange.className='swap-preview'
  exchange.setAttribute('aria-hidden','true')
  const clear=()=>{
    exchange.remove()
    for(const el of overlay.querySelectorAll('.drag-source,.drop-ok,.drop-full,.landing')){
      el.classList.remove('drag-source','drop-ok','drop-full','landing')
    }
  }
  function cancel(){
    if(!drag)return
    const {ghost,pointer}=drag
    drag=null
    ghost?.remove()
    if(overlay.hasPointerCapture(pointer))overlay.releasePointerCapture(pointer)
    clear()
  }
  function destination(x,y){
    const el=document.elementFromPoint(x,y)
    if(!el)return
    const zone=el.closest('[data-zone]')
    if(!zone&&el.closest('button'))return
    const to=zone?.dataset.zone||'ground'
    const grid=zone?.querySelector('.pack-grid')
    let target
    if(grid){
      const {cols,rows}=cargoGrid(current(),to)
      const rect=grid.getBoundingClientRect()
      if(x>=rect.left&&x<rect.right&&y>=rect.top&&y<rect.bottom){
        const col=(x-rect.left+grid.scrollLeft)*cols/grid.scrollWidth
        const row=(y-rect.top+grid.scrollTop)*rows/grid.scrollHeight
        target={col,row,grip:drag.grip}
      }
    }
    return {to,zone,grid,target}
  }
  function preview(){
    if(!drag?.ghost)return
    clear()
    const {from,index,x,y,ghost}=drag
    overlay.querySelector('[data-zone="'+from+'"] [data-cargo="'+index+'"]')?.classList.add('drag-source')
    const where=destination(x,y)
    ghost.classList.toggle('discarding',where?.to==='ground')
    ghost.hidden=false
    if(!where)return
    const {to,zone,grid,target}=where
    const plan=planMove(current(),from,index,to,target)
    zone?.classList.add(plan?'drop-ok':'drop-full')
    if(plan?.pos&&grid){
      const {col,row,w,h}=plan.pos,cols=plan.dest.cols
      if(plan.swap){
        ghost.hidden=true
        exchange.style.gridArea=`${row+1} / ${col+1} / span ${h} / span ${w}`
        grid.append(exchange)
        return
      }
      for(let j=0;j<h;j++)for(let k=0;k<w;k++){
        grid.children[(row+j)*cols+col+k]?.classList.add('landing')
      }
    }
  }
  overlay.addEventListener('pointerdown',e=>{
    const card=e.target.closest('[data-cargo]')
    if(!card||e.button!==0||drag)return
    e.preventDefault()
    const rect=card.getBoundingClientRect()
    const from=card.closest('[data-zone]').dataset.zone,index=Number(card.dataset.cargo)
    const grip={x:(e.clientX-rect.left)/rect.width,y:(e.clientY-rect.top)/rect.height}
    drag={from,index,id:cargoGrid(current(),from).list[index],pointer:e.pointerId,grip,
      startX:e.clientX,startY:e.clientY,card,rect,action:card.dataset.action}
    if(e.isTrusted)overlay.setPointerCapture(e.pointerId)
  })
  function move(e){
    if(!drag||drag.pointer!==e.pointerId)return
    const {rect,startX,startY}=drag
    drag.x=e.clientX
    drag.y=e.clientY
    if(!drag.ghost){
      if(Math.hypot(drag.x-startX,drag.y-startY)<6)return
      const ghost=drag.ghost=drag.card.cloneNode(true)
      ghost.removeAttribute('data-action')
      ghost.removeAttribute('data-cargo')
      ghost.classList.add('floating-item')
      ghost.setAttribute('aria-hidden','true')
      ghost.tabIndex=-1
      ghost.style.width=rect.width+'px'
      ghost.style.height=rect.height+'px'
      ghost.style.fontSize=window.getComputedStyle(overlay.querySelector('.inventory-panel')).fontSize
      document.body.append(ghost)
    }
    drag.ghost.style.left=(drag.x-startX+rect.left)+'px'
    drag.ghost.style.top=(drag.y-startY+rect.top)+'px'
    preview()
  }
  document.addEventListener('pointermove',move)
  document.addEventListener('pointerup',e=>{
    if(!drag||drag.pointer!==e.pointerId)return
    move(e)
    const {from,index,id,ghost,action,pointer}=drag
    const where=destination(e.clientX,e.clientY)
    blockedClick=pointer
    cancel()
    const raid=current()
    if(!raid||cargoGrid(raid,from)?.list[index]!==id)return
    if(!ghost)quick(action)
    else if(where)transfer(from,index,where.to,where.target)
  })
  document.addEventListener('pointerdown',()=>{blockedClick=null},true)
  document.addEventListener('click',e=>{
    if(blockedClick!=null&&e.detail&&(!e.pointerId||e.pointerId===blockedClick)){
      e.preventDefault()
      e.stopImmediatePropagation()
      blockedClick=null
    }
  },true)
  for(const type of ['lostpointercapture','pointercancel']){
    overlay.addEventListener(type,e=>{if(drag?.pointer===e.pointerId&&
      (type==='pointercancel'||e.target===overlay))cancel()})
  }
  window.addEventListener('blur',cancel)
  window.addEventListener('resize',cancel)
  return {cancel,preview,get active(){return !!drag}}
}
