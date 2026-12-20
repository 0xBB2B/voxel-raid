import * as T from 'three'
import { lobbyLight } from './lighting.js'
import { TeamLink } from './team-client.js'
import { TeamRaid } from './team-raid.js'
import { loadout } from './protocol.js'
import { loadProgress, preferences } from './save.js'
import { connectPanel, invitePanel, leavePanel, roomPanel, waitingPanel } from './team-ui.js'
import { createLobby } from './lobby.js'
import { createView } from './view.js'
import { homeContent } from './home.js'
import { createGallery, roomContent } from './gallery.js'
import { collectionRoom } from './rooms.js'
import { atSlot, claim, equipStock, fillPockets, moveStock, purchase, repair, sellStock, unpack } from './warehouse.js'
import { extractTime, Raid } from './raid.js'
import { maps } from './maps.js'
import { ammoCount, ammoGrades, carriedAmmo } from './ammo.js'
import { inStation, upper } from './station.js'
import { readProfile, profileKey, settle, buy, sell, upgrades, unpackRounds, syncSupplies, kits, pistol, canClaimPistol, armor, items, secureCapacity, expandWarehouse, warehouseCapacity } from './progress.js'
import { cargoDrag, outfitDrag } from './drag.js'
import { setupItemTips } from './item-tip.js'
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
let profile,link,storage=true,refund=0,merged=false
try {
  const loaded=loadProgress(localStorage,amount=>refund+=amount)
  profile=loaded.profile
  merged=loaded.merged
  if(loaded.migrate||refund)save()
}catch{profile=readProfile();storage=false}
function save(sync=true){
  if(sync)link?.record()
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
  link=new TeamLink(receiveTeam,profile)
  let raid=null,view=null,hud=null,report=null
  let screen='home',stack=[],then=0,accumulator=0,dirty=true
  const quantities={ammo:30,med:1}
  let offer=0
  let gallery,caseButton,openingAt=null
  let hall,turn,exhibit,selection,shopTab='weapon'
  const browsing=()=>screen==='loot'||screen==='bag'||screen==='map'
  const running=()=>screen==='play'||browsing()
  const animated=()=>running()||screen==='watch'||screen==='home'||screen==='loadout'||screen==='gallery'||screen==='catalog'
  const fps=createFpsMeter($('#fps'))
  const syncFps=()=>fps.show(profile.showFps&&!document.hidden)
  syncFps()
  document.addEventListener('visibilitychange',syncFps)
  const input=controls({canvas,profile,touch,current:()=>screen,action,lobby,turn:(x,y)=>raid?.look(x,y)})
  const drag=cargoDrag(overlay,()=>raid,moveItem,action)
  const cancelOutfit=outfitDrag(overlay,profile,changeKit)
  const tips=setupItemTips(overlay,()=>{drag.cancel();cancelOutfit()})
  function updatePager(){
    const stock=$('.warehouse-main')
    stock.querySelector('.stock-pager').hidden=stock.scrollHeight<=stock.clientHeight+1
  }
  function resize() {
    const density=profile.quality==='low'?.83:profile.quality==='high'?Math.min(2,devicePixelRatio):
      Math.max(.78,Math.min(devicePixelRatio,1.65,Math.sqrt(2350000/(innerWidth*innerHeight))))
    renderer.setPixelRatio(density)
    renderer.setSize(innerWidth,innerHeight,false)
    renderer.shadowMap.enabled=profile.quality!=='low'
    lobby.resize(innerWidth,innerHeight)
    if(screen==='stash')updatePager()
    if(screen==='loadout')lobby.inspect($('.operator-stage').getBoundingClientRect())
    if(screen==='gallery')hall.resize()
    view?.resize(innerWidth,innerHeight)
    hud?.resize()
    dirty=true
  }
  function showHome(){
    lobby.equip(profile.equipped<0&&profile.sidearm?pistol.id:profile.equipped,profile.gear)
    home.innerHTML=homeContent(profile,maps[profile.map])
    caseButton=home.querySelector('.case-link')
    lobby.placeCase(caseButton,0)
    openingAt=null
    home.hidden=screen==='loadout'||screen==='gallery'||stack.includes('loadout')||stack.includes('gallery')
  }
  function renderPanel(){
    const content={
      coop:()=>connectPanel(link), team:()=>roomPanel(link,profile), invite:()=>invitePanel(link),
      waiting:()=>waitingPanel(link),teamExit:leavePanel,
      watch:()=>`<div id="watch-panel"></div><div class="watch-bar">
        <div><small id="watch-state">同步视角中</small><strong id="watch-name"></strong></div>
        ${panels.btn('team-watch','下一位')+panels.btn('back','返回结算')}</div>`,
      stats:()=>panels.records(profile), help:()=>panels.guide(touch),
      settings:()=>panels.settings(profile,touch), maps:()=>panels.selectMap(profile),
      pause:()=>panels.pause(raid,link), stash:()=>panels.stash(profile,selection),
      armory:()=>panels.armory(profile,shopTab,quantities,offer),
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
    if(screen==='stash')updatePager()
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
    tips.refresh()
    if(screen==='map')hud.radar.draw($('#big-map'),true)
    if(browsing())updatePanelStatus()
  }
  function updatePanelStatus(){
    const set=(selector,value)=>{
      const el=$(selector)
      if(el.textContent!==String(value))el.textContent=value
    }
    const r=raid.watching||raid
    const danger=!hud.refs['blast-alert'].hidden
    const hurt=r.underFire>0
    const evacuating=r.extracting?'撤离 '+Math.max(0,extractTime-r.extract).toFixed(1)+' 秒':'行动中'
    set('#live-state',danger?(r.boss?.cast?.name||'炮击预警'):hurt?'正在受击':evacuating)
    set('#live-hp',r.player.health)
    if($('#live-time'))set('#live-time',clockText(r.timeLeft))
    overlay.classList.toggle('danger',danger||hurt)
  }
  function setScreen(name){
    tips.reset()
    drag.cancel()
    cancelOutfit()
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
    hudEl.hidden=!raid||name==='result'||name==='watch'||name==='waiting'
    document.body.dataset.screen=screen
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
    if(screen==='team')return teamAction('team-leave')
    if(screen==='waiting')return teamAction('team-leave')
    if(screen==='watch')raid.stopWatching()
    if(screen==='invite')link.cancelDirect()
    if(screen==='coop')link.leave()
    if(screen==='loot'){
      if(raid.online){
        raid.closing=true
        raid.command('close')
      }
      raid.closeLoot()
    }
    setScreen(stack.pop()||(raid?'play':'home'))
  }
  function releaseRaid() {
    view?.dispose()
    hudEl.innerHTML=''
    view=raid=hud=report=null
    stack=[]
  }
  function syncKit(next=null){
    unpackRounds(profile)
    selection=next
    save()
    showHome()
    dirty=true
    renderPanel()
  }
  function changeKit(from,to){
    if(to===undefined){
      to=equipStock(profile,from)
      if(!to)return notify(atSlot(profile,from)?.count?'口袋已满':'没有足够的空间放回物品')
    }else if(!moveStock(profile,from,to))return notify('没有足够的空间放回物品')
    sounds.play({type:'pickup'})
    syncKit(to==='depot'?null:to)
  }
  function start(){
    if((profile.equipped<0||!ammoCount(carriedAmmo(profile)))&&canClaimPistol(profile)){
      claim(profile,pistol.id)
      save()
    }
    sounds.play({type:'start'})
    releaseRaid()
    home.hidden=true
    light.release()
    raid=new Raid(profile)
    mountRaid()
  }
  function mountRaid(){
    view=createView(raid)
    hud=new HUD(hudEl,raid,touch,reducedMotion)
    resize()
    setScreen('play')
  }
  function leaveTeam(){
    link.leave()
    releaseRaid()
    setScreen('home')
  }
  function copyTeamCode(share=false){
    const field=share?$('#team-url'):$('#team-clipboard')
    const value=field?.value||link.code
    const fallback=()=>{
      if(!field)return notify('房间号 '+value+'，请手动转发')
      field.focus()
      field.select()
      const ok=document.execCommand?.('copy')
      notify(ok?'已复制':'请手动复制选中内容')
    }
    if(!navigator.clipboard?.writeText)return fallback()
    navigator.clipboard.writeText(value).then(()=>notify('已复制'),fallback)
  }
  function teamAction(name){
    if(name==='coop')return open('coop')
    const [,verb,id]=name.split('-')
    if(verb==='code'||verb==='direct'){
      link.name=$('#team-name').value
      if(link.mode==='code'){
        link.address=$('#team-address').value
        link.entryCode=$('#team-code').value
      }
      link.leave()
      link.mode=verb
      return renderPanel()
    }
    if(verb==='retry'){
      link.cancelDirect()
      return renderPanel()
    }
    if(verb==='create'||verb==='join'){
      const code=$('#team-code')?.value.trim()||''
      return link.connect($('#team-name')?.value||link.name,verb,code,profile.map,$('#team-address')?.value)
    }
    if(verb==='invite'){
      open('invite')
      return link.handshake('invite')
    }
    if(verb==='confirm')return link.handshake('confirm',$('#team-reply').value)
    if(verb==='copy'||verb==='share')return copyTeamCode(verb==='share')
    if(verb==='leave')return link.host&&link.team.players.length>1?open('teamExit'):leaveTeam()
    if(verb==='close')return leaveTeam()
    if(verb==='room'){
      releaseRaid()
      showHome()
      return setScreen('team')
    }
    if(verb==='ready'){
      if(!link.me.ready){
        if((profile.equipped<0||!ammoCount(carriedAmmo(profile)))&&canClaimPistol(profile))claim(profile,pistol.id)
        save()
      }
      return link.send('team',{type:'ready',ready:!link.me.ready,equipment:loadout(profile)})
    }
    if(verb==='map')return link.send('team',{type:'map',map:Number(id)})
    if(verb==='start')return link.send('team',{type:'start'})
    if(verb==='watch')watchNext()
  }
  function watchNext(){
    const previous=raid.follow
    raid.watchNext()
    if(!raid.follow)return back()
    if(previous===raid.follow)return
    if(screen!=='watch')open('watch')
    else setScreen('watch')
    $('#watch-name').textContent=raid.follow.name
    $('.watch-bar [data-action="team-watch"]').disabled=raid.alive.length<2
  }
  function watchFrame(packet){
    const r=raid.watching
    if(!r||packet.watch?.id!==raid.follow.id)return
    if(hud.raid!==r){
      hud=new HUD(hudEl,r,false,reducedMotion)
      hudEl.hidden=false
    }
    const panel=$('#watch-panel')
    const gear=r.panel==='bag'?JSON.stringify([r.slot,r.player.gear,r.pockets,r.pistolRounds]):''
    if(r.panel!==r.lastPanel||r.panel&&(packet.watch.cargo||gear!==r.lastGear)){
      const scroll=panel.querySelector('.panel-body')?.scrollTop
      const lootScroll=panel.querySelector('.cargo-loot .pack-grid')?.scrollTop
      tips.reset()
      panel.innerHTML=r.panel?panels.inventoryPanel(r,r.panel==='loot'):''
      if(r.panel&&r.lastPanel===r.panel){
        panel.firstElementChild.style.animation='none'
        if(scroll)panel.querySelector('.panel-body').scrollTop=scroll
        if(lootScroll)panel.querySelector('.cargo-loot .pack-grid').scrollTop=lootScroll
      }
      tips.refresh()
      r.lastPanel=r.panel
      r.lastGear=gear
      overlay.classList.toggle('live',!!r.panel)
      if(!r.panel)overlay.classList.remove('danger')
      $('#watch-state').textContent=r.panel==='loot'?'观战 · 搜索物资':r.panel?'观战 · 整理背包':'第一人称观战'
    }
    const label=raid.watchLabel
    if($('#watch-name').textContent!==label)$('#watch-name').textContent=label
    $('.watch-bar [data-action="team-watch"]').disabled=raid.alive.length<2
    for(const e of packet.events){
      if(e.watchId!==undefined&&e.watchId!==raid.follow.id)continue
      sounds.play(e)
      view.event(e)
      hud.event(e)
    }
  }
  function receiveTeam(type,data){
    if(type==='progress'){
      const next=readProfile(JSON.stringify(data))
      for(const key of preferences)next[key]=profile[key]
      delete profile.lastRound
      Object.assign(profile,next)
      return save(false)
    }
    if(type==='notice')return notify(data)
    if(type==='lost'){
      leaveTeam()
      return notify(data)
    }
    if(type==='drop'){
      stack=[]
      return setScreen('waiting')
    }
    if(type==='connected'){
      if(screen==='invite')back()
      return notify('队友已连接')
    }
    if(type==='failed'||type==='directError'||type==='connecting'||type==='exchange'||type==='idle'){
      if(type==='failed'||type==='directError')notify(data)
      if(['coop','waiting','invite'].includes(screen)){
        if(type==='exchange'||type==='failed'||type==='directError'&&screen==='waiting')renderPanel()
        for(const el of overlay.querySelectorAll('[data-action="team-join"],[data-action="team-create"],[data-action="team-confirm"]')){
          el.disabled=link.busy||el.dataset.action==='team-confirm'&&!link.invite
        }
        if(type==='connecting')notify('正在建立连接…')
        if(type==='exchange')toast.hidden=true
      }
      return
    }
    if(type==='team'){
      if(screen==='coop'||screen==='waiting'){
        releaseRaid()
        toast.hidden=true
        showHome()
        return setScreen('team')
      }
      if(screen==='team')renderPanel()
      return
    }
    if(type==='begin'){
      releaseRaid()
      home.hidden=true
      light.release()
      sounds.play({type:'start'})
      raid=new TeamRaid(profile,data,link)
      raid.round=data.round
      mountRaid()
      return teamFrame(data.frame,true)
    }
    if(type==='frame'&&raid?.online)teamFrame(data,false)
  }
  function teamFrame(packet,first){
    const r=raid,alive=r.alive.length,openCache=r.opened
    if(!first)r.receive(packet)
    if(r.result){
      if(!report){
        report=link.settlement?.round===r.round?link.settlement.report:settle(profile,r)
        save(false)
        toast.hidden=true
        sounds.play({type:'result',result:r.result})
        stack=[]
        return setScreen('result')
      }
      if(screen==='watch'&&r.follow?.result)return watchNext()
      if(screen==='result'&&alive!==r.alive.length)renderPanel()
      if(screen==='watch')watchFrame(packet)
      return
    }
    if(r.opened&&screen==='play')open('loot')
    else if(!r.opened&&screen==='loot'){
      setScreen(stack.pop()||'play')
    }else if(packet.cargo&&browsing()&&screen!=='map'&&openCache===r.opened)renderPanel()
    for(const e of packet.events){
      if(e.type==='message'&&screen!=='play')notify(e.message)
      else handle(e)
    }
  }
  function handle(e){
    sounds.play(e)
    view.event(e)
    hud.event(e)
    if(e.type==='loot'&&!raid.result&&!raid.online)open('loot')
    if(e.type==='inspect'&&!raid.online){
      profile.inspected=[...raid.inspected]
      save()
    }
    if(!raid.result&&(
      screen==='loot'&&e.type==='found'||
      screen==='bag'&&(e.type==='hurt'||e.type==='healed'||e.type==='charged')||
      screen==='map'&&e.type==='powered'
    ))renderPanel()
    if(raid.online)return
    if(e.type==='healed'||(e.type==='fire'||e.type==='charged')&&raid.slot===1){
      syncSupplies(profile,raid)
      save()
    }
    if(e.type==='hurt'&&e.absorbed){
      profile.gear[e.slot]={...raid.player.gear[e.slot]}
      save()
    }
    if(e.type==='claimed'){
      claim(profile,pistol.id)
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
    if(raid.online)return raid.command('move',{from,index,to,target,id})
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
    if(name==='coop'||name.startsWith('team-'))return teamAction(name)
    if((name==='armory'||name==='stash')&&stack.at(-1)===name)return back()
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
      const [,tab,index]=name.split('-')
      shopTab=tab||'weapon'
      offer=Number(index)||0
      if(screen==='stash'&&stack.at(-1)==='armory')return back()
      if(screen!=='armory')return open('armory')
      overlay.querySelector('.panel-body').scrollTop=0
      return renderPanel()
    }
    if(name==='zoom'||name==='zoomIn'||name==='zoomOut'){
      const step=name==='zoom'?0:name==='zoomIn'?1:-1
      if(raid?.online)raid.command('zoom',{step})
      else raid?.changeZoom(step)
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
      if(raid.online)return raid.command('abandon')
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
    if(name==='pack-rounds'){
      if(screen!=='bag'||drag.active)return
      if(raid.action||raid.switching)return notify('请等当前动作完成')
      if(raid.online)return raid.command('pack')
      if(!raid.packGoldRounds())return notify('口袋空间不足，请留出一格')
      sounds.play({type:'pickup'})
      syncSupplies(profile,raid)
      save()
      notify('120 发金弹已放入口袋')
      return renderPanel()
    }
    if(name==='all'){
      if(drag.active||!raid.opened.items.length&&raid.searchDuration)return
      if(raid.online)return raid.command('all')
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
    if(verb==='page'){
      const stock=$('.warehouse-main')
      stock.scrollTop+=(key==='down'?1:-1)*Math.floor(stock.clientHeight*.75)
      return
    }
    if(verb==='focus'){
      selection=key
      return renderPanel()
    }
    if(verb==='wear')return changeKit(key)
    if(verb==='unwear')return changeKit(key,'depot')
    if(verb==='unpack'||verb==='fill'){
      const ok=verb==='fill'?fillPockets(profile,key):unpack(profile)
      if(!ok)return notify(verb==='fill'?'没有可用的口袋':'仓库空间不足')
      return syncKit()
    }
    if(verb==='claim'){
      if(claim(profile,i))syncKit()
      return
    }
    if(verb==='repair'){
      if(!repair(profile,key))return notify('行动币不足')
      notify('耐久已恢复')
      return syncKit(key)
    }
    if(verb==='trade'){
      const income=sellStock(profile,key)
      if(income===null)return
      notify('已出售，获得 '+fmt(income)+' 行动币')
      return syncKit()
    }
    if(verb==='expand'||verb==='buy'){
      const depot=verb==='expand'
      if(!(depot?expandWarehouse(profile):buy(profile,i)))return notify('请检查扩容材料和行动币')
      const capacity=depot?warehouseCapacity(profile):upgrades[i].values[profile.levels[i]]
      notify((depot?'仓库':'背包')+'已扩容至 '+capacity+' 格')
      return syncKit()
    }
    if(verb==='offer'){
      offer=i
      return renderPanel()
    }
    if(verb==='amount'&&Object.hasOwn(quantities,level)){
      quantities[level]=i
      return renderPanel()
    }
    if(['rounds','medkit','armor','gun'].includes(verb)){
      const type={rounds:'ammo',medkit:'med',armor:'gear',gun:'gun'}[verb]
      const id=type==='gear'?key:type==='med'?0:i
      const n=type==='gun'?1:type==='med'?i:Number(level)
      if(!purchase(profile,type,id,n))return notify('仓库空间不足，请先出售物品或扩容')
      const label=type==='ammo'?n+' 发'+ammoGrades[i].name:type==='med'?n+' 个医疗包':
        type==='gear'?armor[id].name:kits[i].name
      notify(label+'已入库，前往仓库配装')
      return syncKit()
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
      if(key==='showFps')syncFps()
      sounds.enable();sounds.level()
    }
    if(verb==='sell'){
      const earned=sell(profile,key==='all'?-1:i)
      if(earned)notify('已出售物资，获得 '+fmt(earned)+' 行动币')
      return syncKit()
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
    if(['quality','toggle'].includes(verb)){
      save()
      if(!raid)showHome()
    }
    renderPanel()
  }

  overlay.addEventListener('contextmenu',e=>{
    const item=e.target.closest('[data-equip]')
    if(!item)return
    e.preventDefault()
    if(e.pointerType==='touch'||e.buttons&1)return
    sounds.enable()
    action(item.dataset.equip)
  })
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
      if(raid.online&&(running()||screen==='watch')){
        if(screen==='play')input.flushMouse(elapsed)
        accumulator+=elapsed
        while(accumulator>=dt){
          view.capture()
          const trigger=raid.advance(dt,t=>screen==='play'?input.consume(t):{browsing:true,bag:screen==='bag'})
          if(trigger){
            sounds.play(trigger)
            view.event(trigger)
          }
          accumulator-=dt
        }
        raid.interpolate(elapsed)
        if(screen==='watch'&&!raid.watching)return
      }else if(running()){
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
      hud.update(view.camera,screen!=='watch'&&profile.hints,view.aim)
      if(browsing()||raid.watching?.panel)updatePanelStatus()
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
  function showInvitation(){
    if(!['home','coop'].includes(screen)||!link.useInvitation())return
    if(screen==='coop')renderPanel()
    else open('coop')
  }
  showInvitation()
  window.addEventListener('hashchange',showInvitation)
  if(merged||refund){
    const message=merged?'单人和联机进度已合并，原存档已保留':''
    notify([message,refund?'升级费用已退回 '+fmt(refund)+' 行动币':''].filter(Boolean).join('。'))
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
