import test from 'node:test'
import assert from 'node:assert/strict'
import { controls } from '../src/input.js'

// 模拟输入事件和异步鼠标锁定通知，不依赖浏览器或图形环境。
function controlsTest(t,start='play'){
  const doc=globalThis.document=new EventTarget()
  globalThis.window=new EventTarget()
  t.after(()=>{delete globalThis.document;delete globalThis.window})
  let screen=start,look=0
  const stack=[]
  const events=[]
  const canvas={requestPointerLock(){events.push('lock')}}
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
  const input=controls({canvas,profile:{sensitivity:50},touch:false,current:()=>screen,action,turn:x=>look+=x})
  function key(code,down=true,repeat=false){
    const e=Object.assign(new Event(down?'keydown':'keyup',{cancelable:true}),{code,repeat})
    doc.dispatchEvent(e)
    return e.defaultPrevented
  }
  return {key,events,change,action,doc,read:()=>input.consume(1/60),look:()=>look,
    screen:()=>screen}
}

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
