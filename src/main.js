import * as T from 'three'
import { lobbyLight } from './lighting.js'
import { createLobby } from './lobby.js'
import { createView } from './view.js'
import { homeContent } from './home.js'
import { createGallery, roomContent } from './gallery.js'
import { collectionRoom } from './rooms.js'
import { needsSpace } from './warehouse.js'
import { extractTime, Raid } from './raid.js'
import { maps } from './maps.js'
import { ammoCount, ammoGrades, buyAmmo, readAmmo, returnAmmo, selectAmmo } from './ammo.js'
import { inStation, upper } from './station.js'
import { readProfile, profileKey, settle, buy, sell, upgrades, equip, kits, pistol, canClaimPistol, armor, buyArmor, buyMedkit, items, secureCapacity, expandWarehouse, warehouseCapacity } from './progress.js'
import { cargoDrag } from './drag.js'
import { controls } from './input.js'
import { Sounds } from './audio.js'
import { HUD } from './hud.js'
import { createFpsMeter } from './fps.js'
import * as panels from './panels.js'
import { clockText, fmt } from './util.js'

const $=selector=>document.querySelector(selector)
const canvas=$('#scene'), home=$('#lobby'), overlay=$('#overlay'), hudEl=$('#hud'), loading=$('#loading')
const toast=$('#toast')
let toastTimer
function notify(text) {
  toast.textContent=text
  toast.hidden=false
  clearTimeout(toastTimer)
  toastTimer=setTimeout(()=>toast.hidden=true,2480)
}
let profile,storage=true,refund=0
try {profile=readProfile(localStorage.getItem(profileKey),amount=>refund=amount)}
catch {profile=readProfile();storage=false}
function save(){
  try{localStorage.setItem(profileKey,JSON.stringify(profile))}
  catch{
    if(storage)notify('浏览器已限制本地存储，本次进度仅在当前页面有效')
    storage=false
  }
}

function game(){
  const touch=matchMedia('(pointer: coarse)').matches
  const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)')
  const sounds=new Sounds(profile)
  const renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'})
  renderer.shadowMap.type=T.PCFShadowMap
  const lobby=createLobby()
  const light=lobbyLight()
  let raid=null,view=null,hud=null,report=null
  let screen='home',stack=[],then=0,accumulator=0,dirty=true
  let quantity=30
  let gallery,caseButton,openingAt=null
  let hall,turn,exhibit,selection,shopTab='weapon'
  const browsing=()=>screen==='loot'||screen==='bag'||screen==='map'
  const running=()=>screen==='play'||browsing()
  const animated=()=>running()||screen==='home'||screen==='loadout'||screen==='gallery'||screen==='catalog'
  const fps=createFpsMeter($('#fps'))
  const syncFps=()=>fps.show(profile.showFps&&animated()&&!document.hidden)
  document.addEventListener('visibilitychange',syncFps)
  const input=controls({canvas,profile,touch,current:()=>screen,action,lobby,turn:(x,y)=>raid?.look(x,y)})
  const drag=cargoDrag(overlay,()=>raid,moveItem,action)
  function resize() {
    const density=profile.quality==='low'?.83:profile.quality==='high'?Math.min(2,devicePixelRatio):
      Math.max(.78,Math.min(devicePixelRatio,1.65,Math.sqrt(2350000/(innerWidth*innerHeight))))
    renderer.setPixelRatio(density)
    renderer.setSize(innerWidth,innerHeight,false)
    renderer.shadowMap.enabled=profile.quality!=='low'
    lobby.resize(innerWidth,innerHeight)
    if(screen==='loadout')lobby.inspect($('.operator-stage').getBoundingClientRect())
    if(screen==='gallery')hall.resize()
    view?.resize(innerWidth,innerHeight)
    hud?.resize()
    dirty=true
  }
  function showHome(){
    lobby.equip(profile.equipped,profile.gear)
    home.innerHTML=homeContent(profile,maps[profile.map])
    caseButton=home.querySelector('.case-link')
    lobby.placeCase(caseButton,0)
    openingAt=null
    home.hidden=screen==='loadout'||screen==='gallery'||stack.includes('loadout')||stack.includes('gallery')
  }
  function renderPanel(){
    const content={
      stats:()=>panels.records(profile), help:()=>panels.guide(touch),
      settings:()=>panels.settings(profile,touch), maps:()=>panels.selectMap(profile),
      pause:()=>panels.pause(raid), stash:()=>panels.stash(profile,selection),
      armory:()=>panels.armory(profile,shopTab,quantity),
      loadout:()=>panels.loadout(profile),gallery:()=>roomContent(profile),
      catalog:()=>panels.catalog(profile),
      loot:()=>panels.inventoryPanel(raid,true), bag:()=>panels.inventoryPanel(raid,false),
      map:()=>panels.tactical(raid), quit:()=>panels.confirmQuit(raid),
      result:()=>panels.resultPanel(raid,report,profile)
    }
    const body=overlay.querySelector('.panel-body'),pos=body?.scrollTop
    const lootScroll=body?.querySelector('.cargo-loot .pack-grid')?.scrollTop
    const stockScroll=body?.querySelector('.warehouse-main')?.scrollTop
    const focused=document.activeElement?.dataset.action
    overlay.innerHTML=content[screen]()
    if(screen==='loadout')lobby.inspect($('.operator-stage').getBoundingClientRect())
    if(screen==='gallery'){
      hall??=collectionRoom()
      hall.show(overlay,profile)
    }
    if(screen==='catalog'){
      gallery??=createGallery()
      gallery.show(overlay,profile,exhibit)
    }
    if(body){
      overlay.firstElementChild.style.animation='none'
      if(focused)overlay.querySelector('[data-action="'+focused+'"]:not(:disabled)')?.focus({preventScroll:true})
    }
    if(pos)overlay.querySelector('.panel-body').scrollTop=pos
    if(lootScroll)overlay.querySelector('.cargo-loot .pack-grid').scrollTop=lootScroll
    if(stockScroll)overlay.querySelector('.warehouse-main').scrollTop=stockScroll
    drag.preview()
    if(screen==='map')hud.radar.draw($('#big-map'),true)
    if(browsing())updatePanelStatus()
  }
  function updatePanelStatus(){
    const set=(selector,value)=>{
      const el=$(selector)
      if(el.textContent!==String(value))el.textContent=value
    }
    const danger=!hud.refs['blast-alert'].hidden
    const hurt=raid.underFire>0
    const evacuating=raid.extracting?'撤离 '+Math.max(0,extractTime-raid.extract).toFixed(1)+' 秒':'行动中'
    set('#live-state',danger?'炮击预警':hurt?'正在受击':evacuating)
    set('#live-hp',raid.player.health)
    if(screen!=='loot')set('#live-time',clockText(raid.timeLeft))
    overlay.classList.toggle('danger',danger||hurt)
  }
  function setScreen(name){
    drag.cancel()
    const wasRunning=running()
    openingAt=null
    screen=name
    input.reset()
    if(name!=='play')input.release()
    dirty=true
    const dialog=name!=='home'&&name!=='play'
    overlay.hidden=!dialog
    overlay.classList.toggle('live',browsing())
    overlay.classList.remove('danger')
    home.inert=dialog
    hudEl.inert=dialog
    hudEl.hidden=!raid||name==='result'
    document.body.dataset.screen=screen
    syncFps()
    if(name==='home'||name==='play')lobby.inspect(null)
    if(name==='loadout'||name==='gallery')home.hidden=true
    if(dialog){
      overlay.innerHTML=''
      renderPanel()
    }else{
      overlay.innerHTML=''
      if(name==='home')showHome()
      if(name==='play'){
        toast.hidden=true
        canvas.focus({preventScroll:true})
        input.lock()
        if(!wasRunning){
          then=0
          accumulator=0
        }
      }
    }
  }
  function open(name){
    if(name==='stash')selection=null
    if(name==='map')raid.mapLayer=inStation(raid.player)?(upper(raid.player)?2:1):0
    stack.push(screen)
    setScreen(name)
  }
  function back(){
    if(screen==='result'||screen==='home')return
    if(screen==='loot')raid.closeLoot()
    setScreen(stack.pop()||(raid?'play':'home'))
  }
  function releaseRaid() {
    view?.dispose()
    hudEl.innerHTML=''
    view=raid=hud=report=null
    stack=[]
  }
  function chooseWeapon(id){
    if(!equip(profile,id))return
    save()
    showHome()
    notify(id===pistol.id?'已领取星火手枪，每局配备 '+pistol.rounds+' 发独立白弹':'已装备'+kits[id].name)
  }
  function start(){
    const unarmed=!profile.owned[profile.equipped]
    if((unarmed||!ammoCount(profile.ammunition))&&canClaimPistol(profile)){
      equip(profile,pistol.id)
      save()
    }
    sounds.play({type:'start'})
    releaseRaid()
    home.hidden=true
    light.release()
    raid=new Raid(profile)
    view=createView(raid)
    hud=new HUD(hudEl,raid,touch,reducedMotion)
    resize()
    setScreen('play')
  }
  function handle(e){
    sounds.play(e)
    view.event(e)
    hud.event(e)
    if(e.type==='loot'&&!raid.result)open('loot')
    if(e.type==='inspect'){
      profile.inspected=[...raid.inspected]
      save()
    }
    if(!raid.result&&(
      screen==='loot'&&e.type==='found'||
      screen==='bag'&&(e.type==='hurt'||e.type==='healed'||e.type==='charged')||
      screen==='map'&&e.type==='powered'
    ))renderPanel()
    if(e.type==='healed'){
      profile.meds=raid.player.meds
      save()
    }
    if(e.type==='claimed'){
      profile.owned[pistol.id]=true
      save()
    }
    if((e.type==='fire'||e.type==='charged')&&raid.slot===1){
      profile.ammunition=readAmmo(raid.ammunition)
      save()
    }
    if(e.type==='result'){
      toast.hidden=true
      report=settle(profile,raid)
      save()
      stack=[]
      setScreen('result')
    }
  }
  function moveItem(from,index,to,target){
    if(!raid||!['bag','loot'].includes(screen))return
    const id=(from==='loot'?raid.opened?.items:raid[from])?.[index]
    const item=items[id]
    if(!item)return
    if(!raid.moveItem(from,index,to,target)){
      if(from===to)return notify('这个位置放不下')
      const free=to==='secure'?secureCapacity-raid.secureUsed:raid.capacity-raid.used
      return notify(item.name+'需要 '+item.w*item.h+' 格，'+(to==='secure'?'安全箱':'背包')+'还剩 '+free+' 格')
    }
    sounds.play({type:'pickup'})
    if(to==='ground')notify(item.name+'已放到脚下')
    else if(to==='secure'&&from!==to)notify(item.name+'已存入安全箱')
    renderPanel()
  }
  function action(name) {
    if(turn)return
    if(name==='stash'&&screen==='home'&&!reducedMotion.matches){
      if(openingAt===null){
        caseButton.classList.add('opening')
        openingAt=performance.now()
        sounds.play({type:'loot'})
      }
      return
    }
    if((name==='gallery'&&screen==='home')||(name==='back'&&screen==='gallery')){
      if(reducedMotion.matches)return screen==='home'?open('gallery'):back()
      turn={start:performance.now(),enter:screen==='home',swapped:false}
      document.body.classList.add('turning')
      return
    }
    if(name==='catalog'||name.startsWith('catalog-')){
      exhibit=name==='catalog'?undefined:Number(name.split('-')[1])
      return open('catalog')
    }
    if(name==='armory'||name.startsWith('shop-')){
      shopTab=name==='armory'?'weapon':name.split('-')[1]
      if(screen!=='armory')return open('armory')
      overlay.querySelector('.panel-body').scrollTop=0
      return renderPanel()
    }
    if(name==='zoom'||name==='zoomIn'||name==='zoomOut'){
      raid?.changeZoom(name==='zoom'?0:name==='zoomIn'?1:-1)
      return
    }
    if(name==='back')return back()
    if(name==='start'||name==='retry')return start()
    if(name==='home'){
      releaseRaid()
      setScreen('home')
      return
    }
    if(['settings','help','stash','loadout','maps','stats','map','bag','pause','quit'].includes(name))return open(name)
    if(name==='abandon'){
      raid.finish('abandon')
      raid.events.splice(0).forEach(handle)
      return
    }
    if(name==='full'){
      const call=document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen()
      call.catch(()=>notify('当前窗口不能全屏，可在普通窗口中继续游戏'))
      return
    }
    if(name==='sound'){
      profile.sound=!profile.sound
      sounds.enable();sounds.level()
      save();showHome()
      return
    }
    if(name==='all'){
      if(drag.active||!raid.opened.items.length&&raid.searchDuration)return
      const before=raid.bag.length
      const done=raid.takeAll()
      const taken=raid.bag.length-before
      if(taken)sounds.play({type:'pickup'})
      if(done){
        back()
        if(taken)hud.message('已收取 '+taken+' 件物资')
        return
      }
      if(raid.opened.items.length)notify('剩余空间不足，点击背包中的物品可以放回')
      return renderPanel()
    }
    const [verb,key,level]=name.split('-')
    const i=Number(key)
    if(verb==='stock')selection={index:i,key:level}
    if(verb==='expand'){
      if(!expandWarehouse(profile))return notify('行动币不足，无法扩容')
      notify('仓库已扩容至 '+warehouseCapacity(profile)+' 格')
    }
    if(needsSpace(profile,verb,verb==='armor'?key:i))return notify('仓库已满，请先出售物资或扩容')
    if(verb==='amount')quantity=i
    if(verb==='rounds'){
      const amount=Number(level)
      if(!buyAmmo(profile,i,amount))return
      notify('已补充 '+amount+' 发'+ammoGrades[i].name+'，出战时优先使用')
    }
    if(verb==='refund'){
      if(!returnAmmo(profile,i))return
      notify('已退回全部'+ammoGrades[i].name)
    }
    if(verb==='prefer'&&!selectAmmo(profile.ammunition,i))return
    if(verb==='load'){
      if(raid.action)return notify('请等'+raid.action.label+'完成后再切换')
      if(raid.startAction('reload',i))back()
      return
    }
    if(verb==='map') {
      profile.map=i
      save();back()
      return
    }
    if(verb==='quality') {
      profile.quality=key
      resize()
    }
    if(verb==='toggle') {
      profile[key]=!profile[key]
      sounds.enable();sounds.level()
    }
    if(verb==='equip')chooseWeapon(i)
    if(verb==='medkit'&&!buyMedkit(profile))return
    if(verb==='armor'){
      const repair=profile.gear[key].level===Number(level)
      if(!buyArmor(profile,key,Number(level)))return
      notify((repair?'已修复':'已穿戴')+level+' 级'+armor[key].name)
    }
    if(verb==='buy'&&buy(profile,i))notify(upgrades[i].name+'已升至 Lv.'+(profile.levels[i]+1))
    if(verb==='sell'||verb==='one'){
      const earned=sell(profile,key==='all'?-1:i,verb==='one'?1:Infinity)
      if(earned)notify('已出售物资，获得 '+fmt(earned)+' 行动币')
    }
    if(verb==='take')return moveItem('loot',i,'bag')
    if(verb==='store')return moveItem('bag',i,'secure')
    if(verb==='retrieve')return moveItem('secure',i,'bag')
    if(verb==='swap')return moveItem('bag',i,'loot')
    if(verb==='track'){
      const e=[raid.world.lever,...raid.world.exits].find(a=>a.code===key)
      raid.waypoint={x:e.x,y:e.y||0,z:e.z,exit:e.code}
      if(e!==raid.world.lever)raid.mapLayer=0
    }
    if(verb==='layer')raid.mapLayer=i
    if(name==='unpin')raid.waypoint=null
    if(['quality','toggle','buy','sell','one','expand','armor','medkit','rounds','refund','prefer'].includes(verb)){
      save()
      if(!raid)showHome()
    }
    renderPanel()
  }

  document.addEventListener('click',e=>{
    if(e.target.id==='big-map') {
      const rect=e.target.getBoundingClientRect()
      hud.radar.setTarget((e.clientX-rect.x)/rect.width,(e.clientY-rect.y)/rect.height)
      renderPanel()
      return
    }
    const button=e.target.closest('button[data-action]')
    if(!button||button.disabled)return
    sounds.enable()
    const id=button.dataset.action
    if(!['start','sound','take','store','retrieve','swap','all','retry'].includes(id.split('-')[0]))sounds.play({type:'click'})
    action(id)
  })
  overlay.addEventListener('input',e=>{
    const k=e.target.name
    if(k!=='sensitivity'&&k!=='volume')return
    profile[k]=Number(e.target.value)
    e.target.nextElementSibling.textContent=profile[k]
    sounds.level()
    save()
  })
  document.addEventListener('fullscreenchange',()=>{
    if(!raid)showHome()
    resize()
  })
  window.addEventListener('resize',resize)
  const dt=1/60
  function frame(now){
    requestAnimationFrame(frame)
    const elapsed=then?Math.min(.14,(now-then)/1000):0
    then=now
    if(now&&profile.showFps)fps.frame(now)
    if(screen==='catalog')return gallery.draw(elapsed)
    let yaw=0
    if(turn){
      const elapsedTurn=Math.min(1,(now-turn.start)/880)
      const f=T.MathUtils.smoothstep(elapsedTurn,0,1)
      if(f>=.5&&!turn.swapped){
        turn.swapped=true
        if(turn.enter)open('gallery')
        else back()
      }
      yaw=(turn.enter?1:-1)*(turn.swapped?1-f:-f)*1.64
      document.body.style.setProperty('--shade',String(T.MathUtils.smoothstep(Math.abs(yaw),0,.63)))
      if(f===1){
        turn=null
        document.body.classList.remove('turning')
        document.body.style.removeProperty('--shade')
      }
    }
    if(screen==='gallery'){
      hall.update(now/1000,yaw)
      return renderer.render(hall.scene,hall.camera)
    }
    if(!dirty&&!animated())return
    dirty=false
    if(view){
      if(running()){
        if(screen==='play')input.flushMouse(elapsed)
        accumulator+=elapsed
        const prev=Math.floor(raid.extract)
        while(accumulator>=dt&&running()) {
          view.capture()
          raid.step(dt,screen==='play'?input.consume(dt):{browsing:true})
          accumulator-=dt
          for(const event of raid.events)handle(event)
          raid.events.length=0
        }
        if(Math.floor(raid.extract)>prev)sounds.play({type:'tick'})
      }
      if(!running())view.capture()
      view.update(elapsed,profile.steadyCamera,accumulator/dt)
      hud.update(view.camera,profile.hints,view.aim)
      if(browsing())updatePanelStatus()
      view.draw(renderer)
    } else {
      const opening=openingAt===null?0:Math.max(0,(now-openingAt)/450)
      lobby.update(now/1000,elapsed)
      if(yaw)lobby.camera.rotateY(yaw)
      if(screen==='home')lobby.placeCase(caseButton,opening)
      const active=lobby.view
      if(profile.quality==='low'||touch&&profile.quality!=='high')renderer.render(active.scene,active.camera)
      else light.draw(renderer,active)
      if(opening>=1)open('stash')
    }
  }
  resize()
  setScreen('home')
  if(refund){
    save()
    notify('护盾升级已退回 '+fmt(refund)+' 行动币')
  }
  frame(0)
  loading.hidden=true
  if(!storage)notify('浏览器限制了本地存储，本次进度仅在当前页面有效')
}

try{game()}catch(error){
  console.error(error)
  loading.hidden=false
  loading.querySelector('p').textContent='无法加载三维画面，请用支持 WebGL 2 的浏览器打开游戏，并启用图形加速。'
}
