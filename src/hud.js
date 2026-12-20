import { teamColors } from './protocol.js'
import { Vector3 } from 'three'
import { clamp, clockText, distance, fmt, wrapAngle } from './util.js'
import { icon, coin } from './art.js'
import { Radar } from './radar.js'
import { blastRadius, cargoNames, emptyCache, extractTime, lowHealth } from './raid.js'
import { armor, items, tiers, worth } from './progress.js'
import { ammoGrades } from './ammo.js'
import { bossBody, visible } from './physics.js'
import { bossName } from './boss.js'
import { inStation, upper } from './station.js'

export const keycap=key=>`<kbd>${key}</kbd>`
const bar=id=>`<div class="bar"><i id="${id}"></i></div>`
const ctrl=(id,symbol,label)=>`<button class="control ${id}" data-control="${id}" aria-label="${label}">${icon(symbol)}<span>${label}</span>${id==='heal'||id==='bag'?`<b id="count-${id}"></b>`:''}</button>`
const markup=(r,touch)=>`
  ${r.online?'<div id="fireteam"></div>':''}
  <div id="damage"></div>
  <canvas id="marks"></canvas>
  <div class="radar">
    <canvas id="radar" width="360" height="360"></canvas>
    <div><b id="location">${r.map.name}</b>${keycap('M')}</div>
    <span>N</span>
  </div>
  <div id="time">${icon('time')}<b id="remaining"></b></div>
  <div id="goals">
    <div class="get-out" id="goal">${icon('bolt')}<span id="objective"></span></div>
    <div class="mission-title">${icon('target')}可选委托</div>
    <div id="collect"><i></i>搜索物资箱<b id="count-crates"></b></div>
    <div id="destroy"><i></i>击毁哨兵<b id="count-kills"></b></div>
  </div>
  <div class="vitals">
    <div class="hud-bag">${icon('pack')}<strong id="slots"></strong>${keycap('Tab')}<span>${coin}<b id="value"></b></span></div>
    <div class="hud-armor">${Object.keys(armor).filter(slot=>r.player.gear[slot].level).map(slot=>
      `<span style="color:${tiers[r.player.gear[slot].level-1][1]}">${icon(slot)}${armor[slot].name} <b id="${slot}"></b></span>`).join('')}</div>
    <div class="health">${icon('health')}<b id="health-value"></b>${bar('hp')}</div>
    <div class="stamina">${bar('run')}</div>
  </div>
  <div id="meds">${keycap('H')}${icon('med')}<b id="doses"></b></div>
  <nav class="slots" aria-label="切换武器">${['主武器','手枪','短刀'].map((label,i)=>
    `<button id="slot-${i+1}" data-control="slot${i+1}" ${!i&&!r.primary||i===2&&!r.blade?'disabled':''}>${keycap(i+1)}${label}</button>`).join('')}</nav>
  <div class="weapon"><div><span id="held-name"></span> <b id="held-range"></b></div>
    <div class="ammo-readout" id="rounds"><small id="grade"></small><strong id="ammo"></strong><span id="reserve" title="备用弹"></span>${keycap('R')}</div>
    <div id="melee" hidden>${icon('knife')}${r.spectator?'近战':touch?'点按挥刀':'左键挥刀'}</div>
    <div class="charge"><i id="power"></i></div>
  </div>
  <div class="tip" id="hint"></div>
  <div id="inspect-label" hidden>首次检视<b id="inspect-name"></b></div>
  <div id="scope-readout" hidden><strong id="magnification"></strong>${touch||r.spectator?'':'滚轮 / Z 变倍'}</div>
  <div class="prompt" id="prompt" hidden></div>
  <div id="action" hidden><b></b>${bar('progress')}</div>
  <div id="evac" hidden><b></b>${bar('evac-progress')}</div>
  <div id="feed" hidden></div>
  <div id="blast-alert" hidden>${icon('target')}<span id="warning-text"></span></div>
  ${touch?`<div class="touch">
    <div id="stick" data-control="stick"><i></i></div>
    ${ctrl('aim','target','开镜')}${ctrl('jump','jump','跳跃')}
    ${ctrl('peekLeft','peekLeft','左探')}${ctrl('peekRight','peekRight','右探')}
    <button id="zoom-control" class="control zoom" data-control="zoom" hidden></button>
    ${ctrl('heal','med','治疗')}${ctrl('reload','reload','换弹')}${ctrl('pause','pause','暂停')}
    ${ctrl('map','map','地图')}${ctrl('bag','pack','背包')}${ctrl('interact','box','搜索')}
    </div>`:''}`
const dirs=['北','东北','东','东南','南','西南','西','西北']
const vec=new Vector3()
function proj(camera,x,y,z,w,h){
  vec.set(x,y,z).project(camera)
  if(vec.z>1||vec.z< -1||Math.abs(vec.x)>1||Math.abs(vec.y)>1)return null
  return [(.5+vec.x*.5)*w,(.5-vec.y*.5)*h]
}

function compass(g,w,u,yaw) {
  const cx=w/2, y=31*u
  const angle=yaw*180/Math.PI, range=Math.min(w*.26,364*u)
  g.textAlign='center'
  g.shadowColor='#0c151d'
  g.shadowBlur=4
  g.shadowOffsetY=1.3
  for(let i=Math.floor(angle/5)-15;i<=Math.floor(angle/5)+15;i++){
    const dx=(i*5-angle)*5.1*u
    if(Math.abs(dx)>range)continue
    const deg=(i*5+720)%360
    g.globalAlpha=clamp((range-Math.abs(dx))/(range*.22),0,1)
    g.fillStyle='#fff'
    const big=deg%45===0, med=deg%15===0
    if(med) {
      g.font=(big?'800 ':'600 ')+((big?16:12)*u)+'px sans-serif'
      g.fillText(big?dirs[deg/45]:deg,cx+dx,y)
    }
    g.fillRect(cx+dx,y+6*u,1.45*u,(med?9:4)*u)
  }
  g.globalAlpha=1
  g.beginPath()
  g.moveTo(cx-6*u,y+22*u);g.lineTo(cx+6*u,y+22*u);g.lineTo(cx,y+14*u)
  g.fillStyle='#ffca41';g.fill()
  g.shadowBlur=0;g.shadowOffsetY=0
}

function tag(g,x,y,u,label,color,symbol) {
  g.font='bold '+15*u+'px sans-serif'
  g.textBaseline='middle'
  const w=g.measureText(label).width+43*u
  g.fillStyle='rgba(10,24,30,.76)'
  g.fillRect(x-w/2,y-14*u,w,28*u)
  g.fillStyle=color;g.fillRect(x-w/2,y-14*u,27*u,28*u)
  g.fillStyle='#101d25'
  g.fillText(symbol,x-w/2+13.5*u,y+u)
  g.fillStyle=color
  g.fillText(label,x+13*u,y+u)
  g.textBaseline='alphabetic'
}

function indicators(g,w,h,u,camera,raid,warning) {
  const p=raid.player
  g.textAlign='center'
  const list=raid.powered?[...raid.world.exits]:[raid.world.lever,...raid.world.exits]
  if(raid.waypoint&&!raid.waypoint.exit)list.push({...raid.waypoint,code:'◆'})
  const placed=[]
  for(const e of list) {
    if(e===raid.extracting||p.aim>.6||warning)continue
    const point=e.code==='◆',switchTarget=e===raid.world.lever
    const diff=wrapAngle(Math.atan2(e.x-p.x,p.z-e.z)-p.yaw)
    const d=distance(p,e)
    const on=proj(camera,e.x,(e.y||0)+(point?2.5:switchTarget?2.63:4.2),e.z,w,h)
    if(switchTarget&&on&&upper(p)&&d<5.5&&visible(raid.world.walls,raid.eye,{...e,y:e.y+2}))continue
    const pad=(switchTarget?84:68)*u
    const x=clamp(on?.[0]??(diff>0?w:0),pad,w-pad)
    let y=on?clamp(on[1]-(d>12?h*.061:0),h*.196,h*.57):h*.42
    if(switchTarget)y=Math.min(y,h*.305)
    if(x<224*u||x>w-259*u)y=Math.max(y,h*.36)
    while(placed.some(a=>Math.abs(x-a[0])<150*u&&Math.abs(y-a[1])<33*u))y+=34*u
    placed.push([x,y])
    const label=switchTarget?'2F ':point||raid.powered?'':'锁定 '
    const str=(raid.waypoint?.exit===e.code?'◆ ':'')+label+Math.ceil(Math.hypot(d,(e.y||0)-p.y))+' m'
    const color=point?'#81dcff':switchTarget?'#ffca3d':raid.powered?'#76fac1':'#c3d1dc'
    tag(g,x,y,u,(on?'':diff<0?'‹ ':'')+str+(on||diff<0?'':' ›'),color,e.code)
  }
  for(const c of raid.caches) {
    const d=distance(c,p)
    if(emptyCache(c)||d>18||d<1.38||p.aim>.6)continue
    const pt=proj(camera,c.x,c.y+1.17,c.z,w,h)
    if(!pt||!visible(raid.world.walls,raid.eye,{x:c.x,y:c.y+.97,z:c.z}))continue
    const [x,y]=pt
    const col=c.kind==='boss'?'#ffae38':c.kind==='safe'||c.kind==='elite'?'#ec99ff':'#ffcf3e'
    g.save()
    g.translate(x,y);g.rotate(Math.PI/4)
    g.fillStyle='#192125d5';g.fillRect(-8*u,-8*u,16*u,16*u)
    g.fillStyle=col;g.fillRect(-5*u,-5*u,10*u,10*u)
    g.restore()
    if(d<9&&d>2.86){
      g.shadowColor='black';g.shadowBlur=4
      g.fillStyle='white';g.font='700 '+14*u+'px sans-serif'
      g.fillText(cargoNames[c.kind]+'  '+Math.round(d)+' m',x,y-21*u)
      g.shadowBlur=0
    }
  }
  for(const a of raid.teammates||[]){
    if(a.result)continue
    const pt=proj(camera,a.x,a.y+a.eye+.76,a.z,w,h)
    if(!pt)continue
    const d=Math.round(distance(a,p))
    if(d<1)continue
    const title=p.aim>.56?d+' m':a.name+'　'+d+' m'
    tag(g,pt[0],pt[1],u*.88,title,a.online?teamColors[a.id]:'#bbb',String(a.id+1))
  }
  for(const e of raid.enemies){
    if(!e.hp||(!e.elite&&e.wind<=.22)||e.alert<=0&&distance(e,p)>(raid.scoped?raid.kit.range:20))continue
    const pt=proj(camera,e.x,e.ground?e.base+(e.boss?bossBody.height+.27:e.elite?3.1:2.54):e.y+1.13,e.z,w,h)
    if(!pt||!visible(raid.world.walls,raid.eye,e))continue
    const [x,y]=pt
    g.font='800 '+14*u+'px sans-serif';g.shadowBlur=4
    g.fillStyle=e.boss?'#ffd277':e.target?'#ffab69':'#ffd2b3'
    g.fillText(e.boss?'◆ '+bossName+' ◆':e.target?'重装哨兵 · 蓄力':e.elite?'重装哨兵':'!',x,y-6*u)
    g.shadowBlur=0
  }
}

function scope(g,w,h,u){
  const radius=Math.min(w,h)*.417
  g.save()
  g.translate(w/2,h/2)
  g.fillStyle='#050b10e6'
  g.beginPath();g.rect(-w/2,-h/2,w,h);g.arc(0,0,radius,0,Math.PI*2);g.fill('evenodd')
  g.lineWidth=9*u;g.strokeStyle='#0d161b'
  g.beginPath();g.arc(0,0,radius,0,Math.PI*2);g.stroke()
  g.fillStyle='#0c161ee8'
  for(let i=0;i<4;i++){
    g.rotate(Math.PI*.5)
    g.fillRect(-u*.75,9*u,u*1.5,radius-9*u)
    g.fillRect(-u*2.4,radius*.63,u*4.8,radius*.37)
    for(let k=1;k<=5;k++){
      const size=(k%2?4:7)*u
      g.fillRect(-size,radius*k*.102,2*size,1.6*u)
    }
  }
  g.restore()
}

function reticle(g,w,h,u,raid,hitMark,from) {
  g.save()
  g.translate(w*.5,h*.5)
  const p=raid.player
  const r=Math.max(9*u,h*raid.spread*.53)+(p.cooldown/raid.kit.cooldown)*5*u
  g.shadowColor='#000';g.shadowBlur=2
  for(let i=0;i<4;i++){
    g.rotate(Math.PI/2)
    if(p.aim<.82){
      g.fillStyle='#142027a8'
      g.fillRect(-2*u,r-u,4*u,10*u)
      g.fillStyle='#fff'
      g.fillRect(-1.1*u,r,2.2*u,8*u)
    }
    if(hitMark.until>raid.elapsed){
      g.rotate(Math.PI/4)
      g.fillStyle=hitMark.color
      g.fillRect(-1.5*u,11*u,3*u,10*u)
      g.rotate(-Math.PI/4)
    }
  }
  g.fillStyle=raid.scoped?'#ff5631':'#fff'
  g.fillRect(-2*u,-2*u,4*u,4*u)
  if(Math.abs(p.lean)>.16){
    const dir=Math.sign(p.lean)
    g.globalAlpha=Math.abs(p.lean)
    g.fillStyle='#ffd35f'
    g.beginPath();g.moveTo(dir*54*u,0);g.lineTo(dir*47*u,-5*u);g.lineTo(dir*47*u,5*u);g.fill()
    g.globalAlpha=1
  }
  if(raid.underFire>0) {
    g.rotate(from-p.yaw)
    g.strokeStyle='rgba(255,65,39,'+Math.min(1,raid.underFire*3)+')'
    g.lineWidth=5*u
    g.beginPath()
    g.arc(0,0,68*u,-1.97,-1.17)
    g.stroke()
  }
  g.restore()
}

export class HUD {
  constructor(el,raid,touch,reducedMotion) {
    this.el=el
    this.raid=raid
    this.touch=touch
    this.reducedMotion=reducedMotion
    this.radar=new Radar(raid)
    el.innerHTML=markup(raid,touch)
    el.classList.toggle('mobile',touch)
    this.refs=Object.fromEntries([...el.querySelectorAll('[id]')].map(n=>[n.id,n]))
    this.marks=this.refs.marks.getContext('2d')
    this.hitMark={}
    this.from=0
    this.feedUntil=0
    this.lastRadar=-1
    this.resize()
  }
  resize() {
    this.w=innerWidth;this.h=innerHeight
    this.scale=Math.min(2,devicePixelRatio)
    const c=this.refs.marks
    c.width=this.w*this.scale;c.height=this.h*this.scale
    this.marks.setTransform(this.scale,0,0,this.scale,0,0)
    this.unit=Math.max(.68,Math.min(innerWidth/1420,innerHeight/850))
  }
  event(e) {
    const r=this.raid
    if((e.type==='fire'||e.type==='slash')&&e.hit) {
      this.hitMark={until:r.elapsed+.17,color:e.headshot?'#ffdb51':'#fff'}
      if(e.kill)this.message(e.hit.boss?'击毁'+bossName+'，可搜索督军战利箱':'击毁'+(e.hit.elite?'重装':'')+'哨兵  +24 经验')
    }
    if(e.type==='message')this.message(e.message)
    if(e.type==='hurt')this.from=Math.atan2(e.from.x,-e.from.z)
  }
  message(s) {
    this.refs.feed.textContent=s
    this.feedUntil=this.raid.elapsed+2.18
  }
  update(camera,hints,aim) {
    const r=this.raid,p=r.player,el=this.refs
    const set=(id,text)=>{
      if(el[id].textContent!==String(text))el[id].textContent=text
    }
    const fill=(id,v)=>{el[id].style.width=(100*clamp(v,0,1)).toFixed(1)+'%'}
    if(el.fireteam){
      const lag=r.link.host?'房主':r.link.ping==null?'连接中':r.link.ping+' ms'
      const info=r.teammates.map(a=>[a.health,a.result,a.online]).join('/')+lag
      if(this.teamInfo!==info){
        this.teamInfo=info
        el.fireteam.innerHTML=`<small>小队　·　${lag}</small>`+r.teammates.map(a=>{
          const status=a.result==='win'?'撤离':a.result?'离场':!a.online?'离线':a.health
          return `<div style="--ally:${teamColors[a.id]}"><b>${a.id+1}</b><span></span><strong>${status}</strong><i style="width:${clamp(a.health,0,100)}%"></i></div>`
        }).join('')
        el.fireteam.querySelectorAll('span').forEach((node,i)=>node.textContent=r.teammates[i].name)
      }
    }
    set('slots',r.used+' / '+r.capacity)
    for(const slot of Object.keys(armor))if(el[slot]){
      if(!p.gear[slot].hp)el[slot].parentElement.hidden=true
      else set(slot,p.gear[slot].hp)
    }
    set('value',fmt(worth(r.bag)+worth(r.secure)))
    set('health-value',p.health)
    set('doses',p.meds)
    const zoom=!!r.kit.zoom&&r.scoped
    el['scope-readout'].hidden=!zoom
    if(zoom)set('magnification',r.magnification+'×')
    if(this.touch){
      el['zoom-control'].hidden=!zoom
      if(zoom)set('zoom-control',r.magnification+'×')
      set('count-heal',p.meds)
      set('count-bag',r.used)
    }
    const blade=r.slot===3
    if(this.slot!==r.slot){
      this.slot=r.slot
      for(let n=1;n<=3;n++)el['slot-'+n].classList.toggle('selected',n===r.slot)
      set('held-name',r.kit.name)
      set('held-range',r.kit.range+' m')
      el.rounds.hidden=blade
      el.melee.hidden=!blade
      if(this.touch)for(const name of ['aim','reload'])this.el.querySelector('.'+name).hidden=blade
    }
    const grade=ammoGrades[r.grade],reserve=r.reserve
    set('ammo',String(p.ammo).padStart(2,'0'))
    set('reserve','/ '+reserve)
    set('grade',p.ammo||reserve?grade?.name||'自带':'无弹')
    if(this.grade!==grade){
      this.grade=grade
      el.grade.parentElement.style.setProperty('--tier',grade?.color||'var(--mint)')
    }
    set('remaining',clockText(r.timeLeft))
    set('count-crates',Math.min(r.searched,3)+' / 3')
    set('count-kills',Math.min(r.kills,2)+' / 2')
    const inside=inStation(p),second=upper(p)
    set('location',inside?r.map.stationName+(second?' 2F':' 1F'):r.map.name)
    set('objective',r.powered?'前往'+r.world.exits[0].name:inside&&!second?'沿两侧楼梯上二层':'前往二层供电室拉闸')
    el.goal.classList.toggle('locked',!r.powered)
    el.time.classList.toggle('urgent',r.timeLeft<=60)
    el.collect.classList.toggle('done',r.searched>=3)
    el.destroy.classList.toggle('done',r.kills>=2)
    el.ammo.classList.toggle('urgent',p.ammo<=5)
    el.hp.classList.toggle('red',p.health<=lowHealth)
    fill('hp',p.health/100)
    fill('run',p.stamina/100)
    fill('power',blade?1-p.cooldown/r.kit.cooldown:p.ammo/r.kit.charge)
    const pulse=this.reducedMotion.matches?0:r.pulse
    const glow=p.health<=lowHealth?.46+.27*pulse+.17*(1-p.health/lowHealth):0
    el.damage.style.opacity=Math.min(1,r.underFire*2+glow)
    el.action.hidden=!r.action||r.action.type==='bolt'
    if(!el.action.hidden){
      el.action.firstChild.textContent=r.action.label
      fill('progress',r.action.t/r.action.duration)
    }
    el.prompt.hidden=!r.nearby||!!r.action||!!r.inspection||this.touch||r.scoped
    if(!el.prompt.hidden&&this.cache!==r.nearby){
      this.cache=r.nearby
      const lever=r.nearby===r.world.lever
      el.prompt.innerHTML=keycap('F')+(lever?' 拉闸开启撤离点':' 搜索'+cargoNames[r.nearby.kind])
    }
    if(this.touch){
      const control=this.el.querySelector('[data-control="interact"]')
      control.hidden=!r.nearby||!!r.action
      if(!control.hidden&&this.cache!==r.nearby){
        this.cache=r.nearby
        const lever=r.nearby===r.world.lever
        control.innerHTML=icon(lever?'bolt':'box')+'<span>'+(lever?'拉闸':'搜索')+'</span>'
      }
    }
    el.evac.hidden=!r.extracting
    if(r.extracting){
      el.evac.firstChild.textContent=r.extracting.name+' · 撤离中 '+Math.max(0,extractTime-r.extract).toFixed(1)+' 秒'
      fill('evac-progress',r.extract/extractTime)
    }
    el.feed.hidden=r.elapsed>this.feedUntil||!this.feedUntil
    const cast=r.boss?.cast
    el['blast-alert'].hidden=!cast
    if(cast)set('warning-text',cast.name+'　'+cast.hint)
    else for(const target of r.blastTargets()){
      if(Math.hypot(p.x-target.x,p.y+p.height*.5-target.y,p.z-target.z)<(target.radius??blastRadius)){
        set('warning-text','炮击预警　离开红圈')
        el['blast-alert'].hidden=false
        break
      }
    }
    el['inspect-label'].hidden=!r.inspection
    if(r.inspection)set('inspect-name',items[r.inspection.id].name)
    el.hint.hidden=!hints||r.elapsed>25&&!inside||!!r.action||!!r.nearby||!!r.extracting||p.aim>.5||!!r.inspection
    if(!el.hint.hidden) {
      const basic='WASD 移动　 F 交互　 1 / 2 / 3 切换武器　 Q / E 探头　 Esc '+(r.online?'菜单':'暂停')
      const text=this.touch?'点按开火，长按连射，滑动转向':basic
      const lever='前往'+r.map.stationName+'二层，'+(this.touch?'点按拉闸':'按 F 拉闸　 M 地图')
      const floorHint=!second?'从大厅两侧楼梯上二层，沿黄线找电闸':
        distance(p,r.world.lever)<5.5?'靠近黄色电闸，'+(this.touch?'点按拉闸':'按 F 拉闸'):'穿过北廊，绕过机柜进入供电室'
      const exitHint=second?'从北廊下楼，前往绿色撤离点':'在绿色撤离区停留 5 秒'
      set('hint',r.powered?(!r.map.hard&&r.elapsed<8&&!r.searched?text:exitHint):inside?floorHint:r.searched||r.elapsed>10?lever:text)
    }
    if(r.elapsed-this.lastRadar>=.067) {
      this.radar.draw(el.radar)
      this.lastRadar=r.elapsed
    }
    const g=this.marks
    g.clearRect(0,0,this.w,this.h)
    indicators(g,this.w,this.h,this.unit,camera,r,!el['blast-alert'].hidden)
    if(r.kit.id===2&&aim>=.86)scope(g,this.w,this.h,this.unit)
    compass(g,this.w,this.unit,p.yaw)
    if(!r.inspection)reticle(g,this.w,this.h,this.unit,r,this.hitMark,this.from)
  }
}
