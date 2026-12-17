import test from 'node:test'
import assert from 'node:assert/strict'
import { controls } from '../src/input.js'

// 模拟输入事件和异步鼠标锁定通知，不依赖浏览器或图形环境。
function controlsTest(t,start='play',touch=false,lobby){
  const doc=globalThis.document=new EventTarget()
  globalThis.window=new EventTarget()
  globalThis.innerWidth=844
  globalThis.innerHeight=390
  t.after(()=>{delete globalThis.document;delete globalThis.window;delete globalThis.innerWidth;delete globalThis.innerHeight})
  let screen=start,look=0,pitch=0
  const stack=[]
  const events=[]
  const canvas={closest:()=>null,requestPointerLock(){events.push('lock')}}
  doc.exitPointerLock=()=>events.push('release')
  function change(locked){
    doc.pointerLockElement=locked?canvas:null
    doc.dispatchEvent(new Event('pointerlockchange'))
  }
  function action(name){
    events.push(name)
    if(['all','zoom','zoomIn','zoomOut'].includes(name))return
    if(name==='back')screen=stack.pop()
    else {stack.push(screen);screen=name}
    input.reset()
    if(screen==='play')input.lock()
    else input.release()
  }
  const profile={sensitivity:50,smoothMouse:true}
  const input=controls({canvas,profile,touch,lobby,current:()=>screen,action,turn:(x,y)=>{look+=x;pitch+=y}})
  function mouse(x,y=0,type='mousemove'){
    const e=Object.assign(new Event(type,{cancelable:true}),{movementX:x,movementY:y,button:0})
    Object.defineProperty(e,'target',{value:canvas})
    doc.dispatchEvent(e)
  }
  function pointer(type,x=100,y=100,id=1,control){
    const target=control?{
      dataset:{control},closest(){return this},classList:{add(){},remove(){},toggle(){}},
      firstChild:{style:{}},getBoundingClientRect:()=>({left:50,top:50,width:100,height:100})
    }:canvas
    const e=new Event(type,{cancelable:true})
    Object.defineProperty(e,'target',{value:target})
    doc.dispatchEvent(Object.assign(e,{clientX:x,clientY:y,pointerId:id}))
  }
  function key(code,down=true,repeat=false){
    const e=Object.assign(new Event(down?'keydown':'keyup',{cancelable:true}),{code,repeat})
    doc.dispatchEvent(e)
    return e.defaultPrevented
  }
  return {key,pointer,mouse,profile,frame:input.flushMouse,pitch:()=>pitch,
    events,change,action,doc,read:()=>input.consume(1/60),look:()=>look,
    screen:()=>screen}
}

test('点击人物进入出战装备，点空白处、取消点击和来回拖动旋转均不会误开',t=>{
  const moves=[]
  const lobby={hitHero:x=>x>50,drag:dx=>moves.push(dx),hover(){},stop(){}}
  const {pointer,screen}=controlsTest(t,'home',false,lobby)
  pointer('pointerdown',10)
  pointer('pointerup',10)
  pointer('pointerdown',100)
  pointer('pointercancel',100)
  pointer('pointerdown',100)
  pointer('pointermove',140)
  pointer('pointermove',100)
  pointer('pointerup',100)
  assert.deepEqual(moves,[40,-40])
  assert.equal(screen(),'home')
  pointer('pointerdown',100)
  pointer('pointerup',101)
  assert.equal(screen(),'loadout')
})

test('数字键和小键盘切换武器一次，按住不连切，面板内按键无效',t=>{
  const {key,read,action}=controlsTest(t)
  for(const name of ['Digit','Numpad'])for(const n of [1,2,3]){
    const k=name+n
    assert.ok(key(k))
    assert.equal(read().slot,n)
    key(k,true,true)
    assert.equal(read().slot,0)
    key(k,false)
  }
  action('bag')
  key('Digit2')
  assert.equal(read().slot,0)
})

test('触屏点击武器栏切换，不触发开火',t=>{
  const {pointer,read}=controlsTest(t,'play',true)
  pointer('pointerdown',100,90,5,'aim')
  pointer('pointerup',100,90,5,'aim')
  assert.equal(read().aim,true)
  for(const n of [3,2,1]){
    pointer('pointerdown',90,88,n,'slot'+n)
    pointer('pointerup',90,88,n,'slot'+n)
    const input=read()
    assert.equal(input.slot,n)
    assert.equal(input.aim,false)
    assert.equal(input.fire,false)
  }
})

test('鼠标按画面合并两轴位移，匀速转动更均匀，停手后最多补一帧且总角度不变',t=>{
  const {mouse,frame,look,pitch,change}=controlsTest(t)
  change(true)
  const k=.00065+50*.000033
  for(let i=0;i<48;i++){
    const start=look()
    mouse(1,-2)
    mouse(i%2?6:2,-1)
    assert.equal(look(),start)
    frame(1/120)
    if(i)assert.ok(Math.abs(look()-start-5*k)<1e-9)
  }
  frame(1/120)
  assert.ok(Math.abs(look()-240*k)<1e-9)
  assert.ok(Math.abs(pitch()+144*k)<1e-9)
  const end=look()
  for(let i=0;i<60;i++)frame(1/120)
  assert.equal(look(),end)
})

test('鼠标急转后能立刻反向，点击开火前用完位移，关闭平滑和低帧率下没有拖尾',t=>{
  const {mouse,frame,look,read,profile}=controlsTest(t)
  const k=.00065+50*.000033
  mouse(200)
  frame(1/144)
  assert.ok(look()>=194*k)
  mouse(-200)
  frame(1/144)
  assert.ok(Math.abs(look())<1e-9)
  mouse(7)
  frame(1/60)
  mouse(3)
  mouse(0,0,'mousedown')
  frame(1/60)
  assert.ok(read().fire)
  assert.ok(Math.abs(look()-10*k)<1e-9)
  mouse(0,0,'mouseup')
  mouse(10)
  frame(.1)
  assert.ok(Math.abs(look()-20*k)<1e-9)
  profile.smoothMouse=false
  mouse(-20)
  frame(1/165)
  assert.ok(Math.abs(look())<1e-9)
})

test('菜单、背包、失焦和鼠标解锁清空待转角度，恢复时镜头不跳动',t=>{
  const {mouse,frame,look,action,change}=controlsTest(t)
  for(const panel of ['pause','bag','map','loot']){
    mouse(8)
    frame(1/120)
    const before=look()
    mouse(30)
    action(panel)
    mouse(40)
    action('back')
    frame(1/120)
    assert.equal(look(),before)
  }
  change(true)
  const before=look()
  mouse(12)
  window.dispatchEvent(new Event('blur'))
  frame(1/120)
  assert.equal(look(),before)
  mouse(20)
  change(false)
  action('back')
  frame(1/120)
  assert.equal(look(),before)
})

test('触屏在画面轻点一次只开一枪，轻微手抖不移动准星，滑动来回只转向',t=>{
  const {pointer,read,look}=controlsTest(t,'play',true)
  pointer('pointerdown')
  assert.ok(!read().fire)
  pointer('pointermove',102,103)
  pointer('pointerup',103,101)
  assert.equal(look(),0)
  assert.ok(read().fire)
  assert.ok(!read().fire)
  pointer('pointerdown')
  pointer('pointermove',130)
  assert.ok(look()>0)
  for(let i=0;i<24;i++)assert.ok(!read().fire)
  pointer('pointermove',100)
  pointer('pointerup')
  assert.ok(!read().fire)
})

test('触屏长按连射时可滑动跟枪，抬手立即停火且不会补射',t=>{
  const {pointer,read,look}=controlsTest(t,'play',true)
  pointer('pointerdown')
  for(let i=0;i<9;i++)assert.ok(!read().fire)
  for(let i=0;i<6;i++)read()
  assert.ok(read().fire)
  pointer('pointermove',155)
  assert.ok(read().fire&&look()>0)
  pointer('pointerup',155)
  assert.ok(!read().fire)
})

test('摇杆和瞄准可配合另一根手指射击，取消触摸、切换面板或点功能键不开枪',t=>{
  const {pointer,read,action}=controlsTest(t,'play',true)
  pointer('pointerdown',100,60,1,'stick')
  pointer('pointerdown',100,100,2,'aim')
  pointer('pointerup',100,100,2)
  const moving=read()
  assert.ok(moving.forward>0&&moving.aim&&!moving.fire)
  pointer('pointerdown',280,140,3)
  pointer('pointerup',280,140,3)
  const shot=read()
  assert.ok(shot.forward>0&&shot.aim&&shot.fire)
  pointer('pointerup')
  for(const end of ['pointercancel','lostpointercapture']){
    pointer('pointerdown')
    pointer(end)
    pointer('pointerup')
    assert.ok(!read().fire)
  }
  pointer('pointerdown')
  action('bag')
  pointer('pointerup')
  pointer('pointerdown')
  pointer('pointerup')
  action('back')
  assert.ok(!read().fire)
})

test('F 按下只触发一次交互，长按不会开火，箱内仅收取已发现物资',t=>{
  const {key,read,events,action}=controlsTest(t)
  assert.ok(key('KeyF'))
  const first=read()
  assert.equal(first.action,'interact')
  assert.equal(first.fire,false)
  key('KeyF',true,true)
  assert.equal(read().action,null)
  assert.equal(read().fire,false)
  action('loot')
  key('KeyF',true,true)
  assert.equal(events.at(-1),'loot')
  key('KeyF',false)
  key('KeyF')
  assert.equal(events.at(-1),'all')
  key('KeyE')
  assert.equal(events.filter(e=>e==='all').length,1)
})

test('Q、E 按住探头，双键抵消，松开回正，E 不触发交互',t=>{
  const {key,read}=controlsTest(t)
  key('KeyQ')
  assert.equal(read().lean,-1)
  key('KeyE')
  assert.equal(read().lean,0)
  key('KeyQ',false)
  const e=read()
  assert.equal(e.lean,1)
  assert.equal(e.action,null)
  key('KeyE',false)
  assert.equal(read().lean,0)
})

test('Tab 打开背包，Esc 关包和关箱，松键后恢复锁定，不会额外暂停',t=>{
  const {events,change,key,action,read}=controlsTest(t)
  for(const s of ['bag','loot']){
    change(true)
    key('KeyQ')
    if(s==='bag')assert.ok(key('Tab'))
    else action(s)
    assert.equal(events.at(-1),'release')
    change(false)
    assert.ok(key('Escape'))
    assert.equal(events.at(-1),'back')
    assert.equal(read().lean,0)
    key('Escape',false)
    assert.equal(events.at(-1),'lock')
    change(true)
    key('KeyW')
    assert.equal(read().forward,1)
  }
  assert.equal(events.includes('pause'),false)
  change(false)
  assert.equal(events.includes('pause'),false)
  key('KeyP')
  assert.equal(events.at(-1),'pause')
})

test('快速关包时较晚收到的解锁通知不会触发暂停，锁定失败仍能用方向键转向',t=>{
  const {change,events,key,doc,read,look}=controlsTest(t)
  change(true)
  key('Tab')
  key('Escape')
  key('Escape',false)
  change(false)
  assert.deepEqual(events,['bag','release','back','lock'])
  doc.dispatchEvent(new Event('pointerlockerror'))
  key('ArrowRight')
  read()
  assert.ok(look()>0)
  assert.ok(!events.includes('pause'))
})

test('刚开始行动按 Esc 可暂停，再按继续，长按不连跳',t=>{
  const {events,key,change,screen}=controlsTest(t)
  change(true)
  key('Escape')
  assert.equal(screen(),'pause')
  change(false)
  key('Escape',true,true)
  assert.equal(screen(),'pause')
  key('Escape',false)
  key('Escape')
  assert.equal(screen(),'play')
  key('Escape',false)
  assert.equal(events.at(-1),'lock')
  key('Escape')
  assert.equal(screen(),'pause')
})

test('大厅 Esc 打开设置，再按返回大厅',t=>{
  const {key,screen}=controlsTest(t,'home')
  key('Escape')
  assert.equal(screen(),'settings')
  key('Escape',false)
  key('Escape')
  assert.equal(screen(),'home')
})

test('同一帧先按 F 再按 Esc 只取消待处理的交互，下一次 Esc 正常暂停',t=>{
  const {events,key,change,read,screen}=controlsTest(t)
  change(true)
  key('KeyF')
  key('Escape')
  assert.equal(read().action,null)
  change(false)
  key('Escape',false)
  assert.ok(!events.includes('pause'))
  assert.equal(screen(),'play')
  key('Escape')
  assert.equal(screen(),'pause')
})

test('浏览器拦截 Esc 只发解锁和退出全屏通知时也能暂停一次',t=>{
  const {screen,events,change,doc}=controlsTest(t)
  change(true)
  change(false)
  doc.dispatchEvent(new Event('fullscreenchange'))
  assert.equal(screen(),'pause')
  assert.equal(events.filter(a=>a==='pause').length,1)
})

test('先解锁再收到同一次 Esc 的按键通知不会把刚打开的菜单关掉',t=>{
  const {screen,change,key}=controlsTest(t)
  change(true)
  change(false)
  key('Escape')
  assert.equal(screen(),'pause')
  key('Escape',false)
  key('Escape')
  assert.equal(screen(),'play')
})

test('搜箱时浏览器先退出全屏再解锁，仍只关闭物资窗口',t=>{
  const {screen,events,change,doc,action,key}=controlsTest(t)
  change(true)
  action('loot')
  doc.dispatchEvent(new Event('fullscreenchange'))
  change(false)
  key('Escape')
  assert.equal(screen(),'play')
  assert.equal(events.filter(e=>e==='back').length,1)
  assert.ok(!events.includes('pause'))
})

test('背包、宝箱和地图关闭后，退出全屏的通知不会弹出菜单',t=>{
  const {action,key,doc,screen}=controlsTest(t)
  for(const panel of ['loot','bag','map']){
    action(panel)
    key('Escape')
    key('Escape',false)
    doc.dispatchEvent(new Event('fullscreenchange'))
    assert.equal(screen(),'play')
  }
})

test('Z 及滚轮请求变倍，打开背包时滚动不会影响瞄准镜',t=>{
  const {events,key,doc}=controlsTest(t)
  key('KeyZ')
  const wheel=()=>doc.dispatchEvent(Object.assign(new Event('wheel',{cancelable:true}),{deltaY:-120}))
  wheel()
  assert.deepEqual(events.slice(-2),['zoom','zoomIn'])
  key('Tab')
  wheel()
  assert.equal(events.at(-1),'bag')
})
