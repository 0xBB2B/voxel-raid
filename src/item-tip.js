import { coin } from './art.js'
import { clamp, fmt } from './util.js'

export const itemTip=(name,value)=>`data-item-name="${name}" data-item-value="${value??0}"`

export function setupItemTips(overlay,cancelDrag){
  const tip=document.createElement('div')
  tip.className='item-tip'
  tip.setAttribute('role','tooltip')
  tip.innerHTML=`<b></b><span class="cash">${coin}<span></span></span>`
  const name=tip.querySelector('b'),price=tip.querySelector('.cash span')
  let card,mouse,press,skipClick=false
  function hide(){
    card=null
    tip.remove()
  }
  function reset(){
    hide()
    mouse=null
    clearTimeout(press?.timer)
    press=null
  }
  function show(el,x,y,touch=false){
    if(!el?.isConnected||!overlay.contains(el))return hide()
    if(el!==card){
      card=el
      name.textContent=el.dataset.itemName
      price.textContent=fmt(Number(el.dataset.itemValue))
      tip.style.setProperty('--tier',el.style.getPropertyValue('--tier')||el.style.getPropertyValue('--kit')||el.style.getPropertyValue('--accent')||'#dcecf5')
      document.body.append(tip)
    }
    const w=tip.offsetWidth,h=tip.offsetHeight
    const left=touch?x-w/2:x+w+24<=innerWidth?x+16:x-w-14
    const top=touch?y-h-34:y+h+26<=innerHeight?y+17:y-h-12
    tip.style.transform=`translate(${clamp(left,8,innerWidth-w-8)}px,${clamp(top,8,innerHeight-h-8)}px)`
  }
  function hover(e){
    if(e.pointerType==='touch'||press||e.buttons)return
    mouse={x:e.clientX,y:e.clientY}
    show(e.target.closest('[data-item-name]'),mouse.x,mouse.y)
  }
  overlay.addEventListener('pointerover',hover)
  overlay.addEventListener('pointermove',hover)
  overlay.addEventListener('pointerleave',e=>{if(e.pointerType!=='touch')reset()})
  overlay.addEventListener('focusin',e=>{
    if(press||!e.target.matches('[data-item-name]:focus-visible'))return
    const rect=e.target.getBoundingClientRect()
    mouse=null
    show(e.target,rect.left+rect.width/2,rect.bottom)
  })
  overlay.addEventListener('focusout',hide)
  // 触屏长按查看，移动手指则交回原有的拖放和滚动操作。
  document.addEventListener('pointerdown',e=>{
    reset()
    skipClick=false
    if(e.pointerType!=='touch')return
    const el=e.target.closest('[data-item-name]')
    if(!el||!overlay.contains(el))return
    const x=e.clientX,y=e.clientY
    press={x,y,id:e.pointerId,timer:setTimeout(()=>{
      cancelDrag()
      skipClick=true
      show(el,x,y,true)
    },420)}
  },true)
  document.addEventListener('pointermove',e=>{
    if(press&&Math.hypot(e.clientX-press.x,e.clientY-press.y)>=6)reset()
  },true)
  document.addEventListener('pointerup',e=>{if(e.pointerId===press?.id)reset()},true)
  document.addEventListener('click',e=>{
    if(skipClick&&e.detail){
      e.preventDefault()
      e.stopImmediatePropagation()
      skipClick=false
    }
  },true)
  overlay.addEventListener('scroll',reset,true)
  overlay.addEventListener('pointercancel',reset)
  window.addEventListener('blur',reset)
  window.addEventListener('resize',reset)
  return {reset,refresh(){
    if(mouse)show(document.elementFromPoint(mouse.x,mouse.y)?.closest('[data-item-name]'),mouse.x,mouse.y)
    else if(card&&!card.isConnected)reset()
  }}
}
