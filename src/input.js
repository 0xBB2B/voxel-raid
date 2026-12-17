import { clamp } from './util.js'

const keys=new Set(['KeyW','KeyA','KeyS','KeyD','KeyQ','KeyE','KeyR','KeyH','KeyC','KeyB','KeyM','KeyP','KeyF',
  'Space','Tab','ShiftLeft','ShiftRight','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','KeyZ',
  'Digit1','Digit2','Digit3','Numpad1','Numpad2','Numpad3'])
const tapSlop=9,holdToFire=.2
const withinTap=(t,e)=>Math.hypot(e.clientX-t.x,e.clientY-t.y)<=tapSlop
export function controls({canvas,profile,touch,current,action,turn,lobby}) {
  const held=new Set(), touches=new Map()
  let dx=0,dz=0,click=false,press=null,left=false,right=false,jump=false
  let slot=0
  let mouseX=0,mouseY=0,carryX=0,carryY=0
  let rotation=null,wasLocked=false,releasing=false,locking=false,aimButton=null
  let closingEscape=false,nativeFirst=false,lastEscape=-Infinity
  function reset() {
    held.clear()
    dx=dz=0
    mouseX=mouseY=carryX=carryY=0
    press=null
    slot=0
    click=left=right=jump=false
    aimButton?.classList.remove('active')
    aimButton=null
    for(const t of touches.values()){
      t.el?.classList.remove('active')
      if(t.name==='stick')t.el.firstChild.style.transform=''
    }
    touches.clear()
    if(rotation)lobby.stop()
    rotation=null
  }
  const play=()=>current()==='play'
  function lock() {
    if(!play()||touch||closingEscape||locking||releasing||document.pointerLockElement===canvas||!canvas.requestPointerLock)return
    locking=true
    try{
      const req=canvas.requestPointerLock()
      req?.catch(()=>{locking=false})
    }catch{locking=false}
  }
  function release() {
    wasLocked=false
    if(document.pointerLockElement===canvas&&!releasing){
      releasing=true
      document.exitPointerLock()
    }
  }
  // 一次 Esc 可能按任意顺序触发按键、鼠标解锁和退出全屏通知。
  function escape(native=false){
    const now=performance.now()
    if((native||nativeFirst)&&now-lastEscape<250)return
    lastEscape=now
    nativeFirst=native
    const s=current()
    if(s==='result')return
    if(s==='home')return action('settings')
    if(s!=='play')return action('back')
    if(press==='interact'){press=null;return}
    action('pause')
  }
  document.addEventListener('fullscreenchange',()=>{
    if(!document.fullscreenElement&&['play','bag','loot','map'].includes(current()))escape(true)
  })
  document.addEventListener('pointerlockerror',()=>{locking=false})
  document.addEventListener('pointerlockchange',()=>{
    const locked=document.pointerLockElement===canvas
    locking=false
    if(!locked&&releasing){
      releasing=false
      if(play())lock()
      return
    }
    if(locked&&!play()){release();return}
    if(!locked&&wasLocked&&play()){
      escape(true)
      reset()
    }
    wasLocked=locked
  })
  function blur(){
    nativeFirst=closingEscape=false
    reset()
    if(play()&&document.hidden)action('pause')
  }
  window.addEventListener('blur',blur)
  document.addEventListener('visibilitychange',()=>{if(document.hidden)blur()})
  document.addEventListener('keydown',e=>{
    if(e.metaKey||e.altKey||e.ctrlKey)return
    const code=e.key==='Escape'?'Escape':e.code,s=current()
    if(code==='Escape'){
      e.preventDefault()
      e.stopPropagation()
      if(e.repeat)return
      closingEscape=true
      escape()
      return
    }
    closingEscape=false
    if(!play()){
      if(s==='home'||s==='result')return
      const take=s==='loot'&&code==='KeyF'
      const close=(s==='pause'&&code==='KeyP')||(s==='map'&&code==='KeyM')||
        (s==='bag'&&(code==='Tab'||code==='KeyB'))
      if(take||close){
        e.preventDefault()
        e.stopPropagation()
        if(e.repeat)return
        action(take?'all':'back')
      }
      return
    }
    if(!keys.has(code))return
    e.preventDefault()
    held.add(code)
    if(e.repeat)return
    if(code==='KeyP')action('pause')
    else if(code==='Tab'||code==='KeyB')action('bag')
    else if(code==='KeyM')action('map')
    else{
      if(!document.pointerLockElement)lock()
      if(code.startsWith('Digit')||code.startsWith('Numpad'))slot=Number(code.at(-1))
      else if(code==='Space')jump=true
      else if(code==='KeyZ')action('zoom')
      else if(code==='KeyF')press='interact'
      else if(code==='KeyH')press='heal'
      else if(code==='KeyR')press='reload'
    }
  })
  document.addEventListener('keyup',e=>{
    held.delete(e.code)
    if(e.code==='Escape'||e.key==='Escape'){
      nativeFirst=false
      if(!closingEscape)return
      closingEscape=false
      lock()
    }
  })
  const motion=(x,y,m=1)=>{
    const k=(.00065+profile.sensitivity*.000033)*m
    turn(x*k,y*k)
  }
  document.addEventListener('contextmenu',e=>{if(play()||e.target===canvas)e.preventDefault()})
  let wheelTime=-Infinity
  document.addEventListener('wheel',e=>{
    if(!play()||!e.deltaY||e.ctrlKey||e.metaKey)return
    e.preventDefault()
    if(e.timeStamp-wheelTime<130)return
    wheelTime=e.timeStamp
    action(e.deltaY<0?'zoomIn':'zoomOut')
  },{passive:false})
  document.addEventListener('mousedown',e=>{
    if(!play()||touch||e.target!==canvas)return
    e.preventDefault()
    closingEscape=false
    if(!document.pointerLockElement)lock()
    if(e.button===0)left=click=true
    if(e.button===2)right=true
  })
  document.addEventListener('mouseup',e=>{
    if(e.button===0)left=false
    if(e.button===2)right=false
  })
  document.addEventListener('mousemove',e=>{
    if(!play()||touch)return
    if(document.pointerLockElement===canvas||e.target===canvas||e.buttons){
      mouseX+=e.movementX
      mouseY+=e.movementY
    }
  })
  // 每个画面处理一次鼠标位移。只把少量位移分到紧邻的下一帧，开枪时立即对准。
  function flushMouse(dt){
    if(!mouseX&&!mouseY&&!carryX&&!carryY)return
    const distance=Math.hypot(mouseX,mouseY)
    const smooth=profile.smoothMouse&&!click&&distance>0&&dt>0&&dt<.05
    const weight=smooth?Math.min(.5,.006/dt,6/distance,1-20*dt):0
    const nextX=mouseX*carryX<0?0:mouseX*weight
    const nextY=mouseY*carryY<0?0:mouseY*weight
    motion(mouseX+carryX-nextX,mouseY+carryY-nextY)
    carryX=nextX
    carryY=nextY
    mouseX=mouseY=0
  }
  document.addEventListener('pointerdown',e=>{
    if((current()==='home'||current()==='loadout')&&e.target===canvas) {
      if(rotation||e.button>0)return
      rotation={id:e.pointerId,x:e.clientX,y:e.clientY,lastX:e.clientX,moved:false}
      canvas.setPointerCapture?.(e.pointerId)
      return
    }
    if(!play()||!touch)return
    const el=e.target.closest('[data-control]')
    const name=el?.dataset.control||'turn'
    if(el||e.target===canvas)e.preventDefault()
    else return
    if(['map','bag','pause','zoom'].includes(name)){action(name);return}
    if(name.startsWith('slot')){slot=Number(name.at(-1));return}
    if(name==='jump')jump=true
    if(['reload','heal','interact'].includes(name))press=name
    if(name==='aim'){
      aimButton=aimButton?null:el
      el.classList.toggle('active',!!aimButton)
    }
    if(name==='stick'&&[...touches.values()].some(a=>a.name==='stick'))return
    const info={name,el,x:e.clientX,y:e.clientY,held:0}
    if(name==='stick'){
      const rect=el.getBoundingClientRect()
      info.x=rect.left+rect.width*.5
      info.y=rect.top+rect.height*.5
      info.size=rect.width*.4
      stick(info,e)
    }
    touches.set(e.pointerId,info)
    if(name!=='aim')el?.classList.add('active')
    if(e.target.setPointerCapture)e.target.setPointerCapture(e.pointerId)
  },{passive:false})
  function stick(t,e) {
    dx=(e.clientX-t.x)/t.size
    dz=(t.y-e.clientY)/t.size
    const m=Math.max(1,Math.hypot(dx,dz))
    dx/=m;dz/=m
    t.el.firstChild.style.transform='translate('+dx*t.size+'px,'+-dz*t.size+'px)'
  }
  document.addEventListener('pointermove',e=>{
    if(current()==='home'||current()==='loadout') {
      if(rotation&&rotation.id===e.pointerId){
        rotation.moved||=!withinTap(rotation,e)
        if(rotation.moved)lobby.drag(e.clientX-rotation.lastX)
        rotation.lastX=e.clientX
      }
      lobby.hover(e.clientX/innerWidth-.5,e.clientY/innerHeight-.5)
      return
    }
    const t=touches.get(e.pointerId)
    if(!t)return
    if(t.name==='stick')stick(t,e)
    if(t.name==='turn'&&!t.dragging){
      if(withinTap(t,e))return
      t.dragging=true
    }
    if(t.name==='turn'||t.name==='aim'){
      motion(e.clientX-t.x,e.clientY-t.y,clamp(1410/innerWidth,1.24,2.75))
      t.x=e.clientX;t.y=e.clientY
    }
  })
  function end(e){
    if(rotation&&rotation.id===e.pointerId){
      const tap=e.type==='pointerup'&&!rotation.moved&&withinTap(rotation,e)
      rotation=null
      lobby.stop()
      if(tap&&current()==='home'&&lobby.hitHero(e.clientX,e.clientY))action('loadout')
      return
    }
    const t=touches.get(e.pointerId)
    if(!t)return
    if(t.name==='turn'&&e.type==='pointerup'&&!t.dragging&&!t.firing&&withinTap(t,e)&&play())click=true
    if(t.name==='stick'){dx=dz=0;t.el.firstChild.style.transform=''}
    if(t.name!=='aim')t.el?.classList.remove('active')
    touches.delete(e.pointerId)
  }
  document.addEventListener('pointerup',end)
  document.addEventListener('pointercancel',end)
  document.addEventListener('lostpointercapture',end)
  function consume(dt){
    const down=key=>held.has(key)?1:0
    if(slot===3&&aimButton){
      aimButton.classList.remove('active')
      aimButton=null
    }
    const sx=down('ArrowRight')-down('ArrowLeft'),sy=down('ArrowDown')-down('ArrowUp')
    if(sx||sy)turn(sx*dt*1.96,sy*dt*1.37)
    let fire=left||click,lean=down('KeyE')-down('KeyQ')
    touches.forEach(t=>{
      // 轻点抬手发射，先滑动只转向。停留后可边压枪边连射。
      if(t.name==='turn'&&!t.dragging){
        t.held+=dt
        if(t.held>=holdToFire)t.firing=true
      }
      if(t.firing)fire=true
      if(t.name==='peekLeft')lean--
      if(t.name==='peekRight')lean++
    })
    const input={forward:down('KeyW')-down('KeyS')+dz,right:down('KeyD')-down('KeyA')+dx,
      crouch:held.has('KeyC'),sprint:held.has('ShiftLeft')||held.has('ShiftRight')||Math.hypot(dx,dz)>.89,
      jump,aim:right||!!aimButton,lean,fire,action:press,slot}
    slot=0
    click=jump=false
    press=null
    return input
  }
  return {lock,release,reset,consume,flushMouse}
}
