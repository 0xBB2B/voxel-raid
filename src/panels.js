import { icon, coin, badge, landscape } from './art.js'
import { startLabel, toolButton } from './home.js'
import { ammoArt, gearArt, itemArt, weaponArt } from './items.js'
import { ammoCount, ammoGrades, ammoLimit } from './ammo.js'
import { maps } from './maps.js'
import { cargoGrid } from './cargo.js'
import { cargoNames, lowHealth } from './raid.js'
import { armor, armorPrice, columns, isRelic, items, medkit, protection, relicIds, secureCapacity, tiers, upgrades, worth, kits, canClaimPistol, pistol, knife, warehouseCapacity, warehousePrices } from './progress.js'
import { clockText, fmt } from './util.js'
import { keycap } from './hud.js'
import { warehouse } from './warehouse.js'
import { galleryContent } from './gallery.js'

const cash=n=>`<span class="cash">${coin}${fmt(n)}</span>`
const btn=(id,label,kind='',off=false)=>`<button data-action="${id}" class="btn ${kind}" ${off?'disabled':''}>${label}</button>`
const panel=(title,symbol,main,foot='',cls='',close=true,status='')=>`
  <section class="panel ${cls}" role="dialog" aria-modal="true" aria-label="${title}">
    <div class="panel-top"><h2>${icon(symbol)}${title}</h2>${status}${close?toolButton('back','close','关闭'):''}</div>
    <div class="panel-body">${main}</div>
    ${foot?`<footer>${foot}</footer>`:''}
  </section>`
const livePanel=(title,symbol,main,foot,cls)=>panel(title,symbol,main,foot,cls,true,`
  <div class="live-status">
    <b id="live-state"></b>
    <span title="生命值">${icon('med')}<b id="live-hp"></b></span>
    ${cls.includes('loot')?'':`<span title="行动剩余时间">${icon('time')}<b id="live-time"></b></span>`}
  </div>`)
const next=btn('back','返回','muted')
export function guide(touch){
  const steps=[
    ['box','搜','靠近物资即可开箱，箱内逐件搜索。白、绿、蓝、紫、黄、红依次变稀有，越稀有搜得越久。'],
    ['target','打','所有枪械都能腰射，冲锋枪腰射最准。开镜更准。狙击枪每匣 10 发，每枪自动拉栓，可切换 2、4、8 倍镜。哨兵听到动静会追来。'],
    ['exit','撤','简单模式可以直接撤离。困难模式先到北侧大楼二层供电室拉闸。进入绿色撤离区停留 5 秒。']
  ]
  const keys=[['W A S D','移动'],['鼠标 / 方向键','转向'],['Q / E','按住左 / 右探头'],
    ['左键','开火 / 挥刀'],['1 / 2 / 3','主武器 / 手枪 / 短刀'],['右键','按住开镜'],['F','搜箱、拾取、拉闸'],
    ['Shift','按住冲刺'],['空格','跳跃'],['C','按住蹲下'],
    ['R','换弹'],['H','使用医疗包'],['Tab / B','背包 / 切换子弹'],['M','战术地图'],['Esc','暂停 / 继续 / 返回'],['P','暂停 / 继续'],['滚轮 / Z','狙击镜变倍']]
  return panel('行动指南','book',`
    <div class="steps">${steps.map(([i,t,s],j)=>`<div><h3>${icon(i)} 0${j+1}　${t}</h3><p>${s}</p></div>`).join('')}</div>
    ${touch?'<p>左侧摇杆移动，推到底冲刺。点右下角切换武器，轻点画面开火或挥刀，长按连续攻击，滑动转向。点「开镜」切换瞄准，使用狙击镜时点倍率切换。按住左右探头键可以侧身。靠近电闸后点「拉闸」。</p>':`
      <div class="key-list">${keys.map(([k,t])=>`<div>${keycap(k)}<span>${t}</span></div>`).join('')}</div>`}
    <p>普通哨兵开火后很快就会命中。重装哨兵会标出炮弹落点，看到警报请离开红圈。炮弹撞到障碍会提前爆炸，墙和楼板能挡住爆炸伤害。</p>
    <p>搜物资、整理背包和查看地图时，行动仍在继续，哨兵也会攻击。关箱会保留搜索进度，已发现的物品可以先拿走。</p>
    <p>命中步行哨兵头部或飞行哨兵正面的红色目镜，可造成 1.5 倍伤害，并响起特别的命中音效。</p>
    <p>在补给商店的「弹药补给」免费领白弹或购买其他等级的子弹。主武器弹匣和备用弹合计最多 ${ammoLimit} 发。打开背包可切换子弹，当前等级打完后自动换上剩余等级最高的子弹。</p>
    <p>医疗包需在大厅补给商店购买，使用后回复 ${medkit.heal} 点生命。</p>
    <p>把物品拖到 2×2 安全箱里即可保护物资。覆盖格数相同的整件物品时，松手即可互换。拖到三个容器外松手，物品会掉在脚下。死亡、超时或放弃行动时，箱内物资会带回仓库，其他随身物品会掉落。</p>
    <p>可在补给商店免费领取星火手枪，或在行动中切到手枪位领取。手枪每局自带 ${pistol.rounds} 发独立白弹。短刀可近距离挥砍。生命值降至 ${lowHealth} 或以下时，屏幕边缘会泛红，并响起心跳声。</p>
    <p>红色物资只能收藏。在困难模式搜到后，关闭面板即可首次检视。带出后点击大厅最右侧箭头，在收藏室查看。</p>
    <p>成功撤离后，物资会存入仓库。搜过 3 个箱子可额外获得 800 行动币，击毁 2 个哨兵可再得 600。这两项委托均可选。</p>
  `,btn('back','知道了','gold-btn'),'wide')
}

export function settings(p,touch) {
  const toggle=(key,label)=>`<div class="pref"><strong>${label}</strong><button role="switch" aria-label="${label}" aria-checked="${p[key]}" class="toggle" data-action="toggle-${key}"><i></i></button></div>`
  const slider=(key,label)=>`<label class="pref"><strong>${label}</strong><input type="range" min="0" max="100" value="${p[key]}" name="${key}"><output>${p[key]}</output></label>`
  return panel('游戏设置','settings',`
    ${slider('sensitivity','转向灵敏度')}
    ${touch?'':toggle('smoothMouse','鼠标平滑')}
    ${toggle('steadyCamera','稳定视角')}
    <p>稳定视角可关闭走路和受击时的镜头晃动，冲刺时视野保持不变。</p>
    ${toggle('sound','游戏音效')}${slider('volume','音效音量')}
    <div class="pref"><strong>画面质量</strong><div class="choice">${[['low','流畅'],['auto','自动'],['high','高清']].map(([k,n])=>btn('quality-'+k,n,p.quality===k?'picked':'')).join('')}</div></div>
    ${toggle('showFps','显示实时帧数（FPS）')}
    ${toggle('hints','新手提示')}
    <p>设置自动保存在当前浏览器。若画面卡顿，可选择「流畅」。</p>
  `,btn('back','完成','gold-btn'),'compact')
}
export function selectMap(p) {
  return panel('选择行动区域','map',`
    <div class="select-map">${maps.map(m=>`<button class="route ${m.id===p.map?'selected':''}" data-action="map-${m.id}">
      <div class="route-picture">${landscape(m.winter,'choice'+m.id)}${m.id===p.map?`<b>${icon('check')}当前区域</b>`:''}</div>
      <h3>${m.name} <span class="difficulty ${m.hard?'hard':''}">${m.difficulty}</span></h3>
      <div class="map-info">${icon('time')}${clockText(m.limit)} <em></em> 180 × 180 米 <em></em> 单撤离点</div>
      <p>${m.desc}</p>
    </button>`).join('')}</div>
  `,`<p>选择地图后，在大厅开始行动。</p>${next}`,'wide')
}
const gridStyle=s=>`grid-column:${s.col+1}/span ${s.w};grid-row:${s.row+1}/span ${s.h}`
function itemCard(id,index,action='',place=null){
  const item=items[id],[rarity,color]=tiers[item.tier]
  const hint={take:'拾取',swap:'放回',store:'存入安全箱',retrieve:'取回背包'}[action]||''
  const attr=action?`data-action="${action}-${index}"`:''
  const size=place||item
  const tag=action?'button':'div'
  const title=`${hint} ${rarity}色 · ${item.name} · 占 ${size.w*size.h} 格`
  const content=`${itemArt(item.art)}<b>${item.name}</b><small>${isRelic(id)?'<strong class="rare-label">仅收藏</strong>':cash(item.price)}</small>`
  return `<${tag} ${attr} class="item ${place?'packed':''}"
    ${place?`data-cargo="${index}" draggable="false"`:''}
    style="--tier:${color};${place?gridStyle(place):''}" ${place?'aria-description':'title'}="${title}">
    <span class="rarity">${rarity}</span><i>${size.w}×${size.h}</i>
    ${place?`<span class="packed-content">${content}</span>`:content}
  </${tag}>`
}

function inventory(list) {
  return '<div class="item-grid">'+list.map(id=>itemCard(id)).join('')+'</div>'
}

function gearStatus(slot,part){
  return part.level?`${part.level} 级 · ${part.hp?part.hp+' / '+armor[slot].durability[part.level]:'已损坏'}`:'未穿戴'
}


export function loadout(p){
  const primary=kits[p.equipped]===pistol?null:kits[p.equipped]
  const grade=ammoGrades[p.ammunition.grade],total=ammoCount(p.ammunition)
  const side=p.owned[pistol.id]
  const part=(verb,art,name,detail,color='#b8ccdc')=>`<button class="worn-part" data-action="${verb}" style="--tier:${color}">
    ${art}<span>${name}<b>${detail}</b></span>${icon('next')}</button>`
  const slot=(n,title,k,detail,verb,available=true)=>{
    const el=verb?'button':'div'
    return `<${el} class="weapon-slot ${available?'':'vacant'}" ${verb?`data-action="${verb}"`:''} style="--kit:${k?.color||'#82f9d6'}">
      <div><small>${n}</small>${title}${verb?icon('next'):icon('check')}</div>
      ${k?weaponArt(k):'<span class="empty-weapon">＋</span>'}
      <strong>${k?.name||'未装备'} <em>${detail}</em></strong>
    </${el}>`
  }
  return `<section class="loadout-view" aria-label="出战装备">
    <header class="scene-heading">
      ${btn('back',icon('next')+'返回大厅','leave-room')}
      <h2>出战装备</h2>${cash(p.money)}
    </header>
    <section class="gear-parts">
      <h3>${badge} 独行者 <small>Lv. ${1+Math.floor(p.xp/500)}</small></h3>
      ${Object.entries(p.gear).map(([key,g])=>part('shop-armor',gearArt(key,g.level),armor[key].name,gearStatus(key,g),tiers[g.level-1]?.[1])).join('')}
      ${part('shop-armor',icon('med'),'医疗包',p.meds+' 个','#60e2a2')}
      ${part('shop-ammo',ammoArt,'主武器弹药',total?grade.name+'优先 · 共 '+total+' 发':'未携带',grade.color)}
      ${part('shop-upgrade',icon('pack'),'行动背包',upgrades[0].values[p.levels[0]]+' 格 · 安全箱 '+secureCapacity+' 格')}
    </section>
    <div class="operator-stage"><span>${icon('turn')} 拖动旋转角色</span></div>
    <section class="equipped-slots">
      ${slot(1,'主武器',primary,primary?'弹匣 '+primary.charge+' 发':'选择武器','armory',!!primary)}
      ${slot(2,'副武器',pistol,side?'白弹 · '+pistol.rounds+' 发':'免费领取',side?null:'equip-'+pistol.id,side)}
      ${slot(3,'近战武器',knife,'常备 · '+knife.range+' 米')}
    </section>
    <footer>${btn('armory',icon('vest')+'补给商店')}${btn('stash',icon('box')+'仓库')}
      ${btn('start',startLabel(p,'开始行动')+icon('next'),'gold-btn')}</footer>
  </section>`
}

const shopTabs=[['weapon','武器装备'],['armor','防具医疗'],['ammo','弹药补给'],['upgrade','升级扩容']]
function shopFrame(p,tab,content,foot,cls=''){
  const tabs=shopTabs.map(([id,label])=>`<button data-action="shop-${id}" aria-pressed="${id===tab}">${label}</button>`).join('')
  return panel('补给商店','vest',`<nav class="shop-tabs">${tabs}</nav>`+content,
    `<p>${foot}</p>${btn('back','完成','gold-btn')}`,'large shop '+cls,true,cash(p.money))
}

function weaponShop(p){
  const option=k=>{
    const fixed=k===knife,owned=fixed||p.owned[k.id],active=fixed||(k===pistol?owned:p.equipped===k.id)
    const available=owned||k.price<=p.money
    const text=active?icon('check')+'已装备':owned?'装备':k===pistol?'免费领取':available?'购买并装备 '+cash(k.price):'还差 '+cash(k.price-p.money)
    const info=fixed?'常备 · 距离 '+k.range+' 米':k===pistol?'独立白弹 '+pistol.charge+' + '+(pistol.rounds-pistol.charge)+' 发':
      '弹匣 '+k.charge+' 发　射程 '+k.range+' 米'
    return `<button class="kit ${active?'equipped':''}" ${fixed?'':`data-action="equip-${k.id}"`} style="--kit:${k.color||'#82f9d6'}" ${active||!available?'disabled':''}>
      <b>${k.name}${k.tag?`<small>${k.tag}</small>`:''}</b>
      ${weaponArt(k)}<span>${info}</span><div>${text}</div>
    </button>`
  }
  return shopFrame(p,'weapon',`<section class="shop-weapons"><h3>1　主武器</h3>
    <div class="kits">${kits.filter(k=>k!==pistol).map(option).join('')}</div>
    <div class="side-kits"><section><h3>2　副武器</h3>${option(pistol)}</section>
      <section><h3>3　近战武器</h3>${option(knife)}</section></div></section>`,
    '购入后自动装备。出战失败会掉落随身枪械，仓库中未携带的枪械保留。')
}

function upgradeShop(p){
  const rows=upgrades.map((u,i)=>{
    const lv=p.levels[i],price=u.prices[lv]
    return `<div class="upgrade">${icon(u.icon)}<div>
      <b>${u.name} <small>Lv.${lv+1}</small></b>
      <p>${u.stat}${u.showValues?' '+u.values[lv]+(price?' → '+u.values[lv+1]:''):''}</p>
      </div>${btn('buy-'+i,price?cash(price):'已满级','upgrade-btn',!price||price>p.money)}</div>`
  })
  const n=warehouseCapacity(p),price=warehousePrices[p.warehouseLevel]
  rows.push(`<div class="upgrade">${icon('box')}<div>
    <b>仓库扩容 <small>Lv.${p.warehouseLevel+1}</small></b>
    <p>仓库格数 ${n}${price?' → '+(n+24):''}</p></div>
    ${btn('expand',price?cash(price):'已满级','upgrade-btn',!price||price>p.money)}</div>`)
  return shopFrame(p,'upgrade',rows.join(''),'永久升级，撤离失败也会保留。','shop-upgrades')
}
export function armory(p,tab,quantity){
  if(tab==='ammo')return ammoShop(p,quantity)
  if(tab==='armor')return armorShop(p)
  if(tab==='upgrade')return upgradeShop(p)
  return weaponShop(p)
}

function ammoShop(p,quantity){
  const ammo=p.ammunition,total=ammoCount(ammo),space=ammoLimit-total
  const amount=Math.min(quantity||space,space)
  const choices=[1,10,30,60,0].map(n=>btn('amount-'+n,n?n+' 发':'补满',
    n===(quantity>space?0:quantity)?'picked':'',n>space||!space)).join('')
  const rows=ammoGrades.map(({name,color,price},i)=>{
    const count=ammo.counts[i],active=count>0&&ammo.grade===i,cost=amount*price
    const label=!space?'携带已满':!price?'免费领 '+amount+' 发':
      cost>p.money?'还差 '+cash(cost-p.money):'买 '+amount+' 发 '+cash(cost)
    return `<div class="ammo-row ${active?'preferred':''}" style="--tier:${color}">
      ${ammoArt}
      <div class="ammo-spec"><strong>${name}</strong>
        <small>${price?price+' 币 / 发':'免费'}</small></div>
      <span class="stock">${count} 发</span>
      ${btn('prefer-'+i,active?icon('check')+'优先':'设为优先','priority',!count||active)}
      ${btn('refund-'+i,'退回','',!count)}
      ${btn('rounds-'+i+'-'+amount,label,'order',!space||cost>p.money)}
    </div>`
  }).join('')
  return shopFrame(p,'ammo',`
    <h3><span>主武器　${total} / ${ammoLimit} 发</span></h3>
    <div class="ammo-meter">${ammoGrades.map((g,i)=>`<i style="width:${100*ammo.counts[i]/ammoLimit}%;background:${g.color}"></i>`).join('')}</div>
    <div class="amounts"><b>购买数量</b><div class="choice">${choices}</div></div>
    ${rows}
    <p>主武器优先使用新购买的子弹，可在背包里切换。点「退回」原价退回该等级的余弹。手枪每局自带 ${pistol.rounds} 发白弹，单独计算。</p>
  `,space?'弹匣内的子弹计入上限，还可带 '+space+' 发。':'已达上限，退回部分子弹后可再购买。','ammo-shop')
}

function armorShop(p){
  const options=Object.entries(armor).map(([slot,type])=>{
    const part=p.gear[slot]
    return `<section>
      <h3><span>${icon(slot)}${type.name}</span><small>${gearStatus(slot,part)}</small></h3>
      ${tiers.map(([,color],i)=>{
        const level=i+1,price=armorPrice(p,slot,level)
        const active=part.level===level,canBuy=price>0&&price<=p.money
        const label=active&&!price?icon('check')+'已穿戴':part.level>level?'已有高等级':
          (active?'修复 ':'购买 ')+cash(price)
        const title=price>p.money?'还差 '+fmt(price-p.money)+' 行动币':type.name+' · '+level+' 级'
        return `<div class="gear-row ${active?'worn':''}" style="--tier:${color}">
          ${gearArt(slot,level)}
          <div><strong>${level} 级${type.name}</strong><small>耐久 ${type.durability[level]}　减伤 ${protection[level]}%</small></div>
          <button class="btn gear-price" data-action="armor-${slot}-${level}" title="${title}" ${canBuy?'':'disabled'}>${label}</button>
        </div>`
      }).join('')}
    </section>`
  }).join('')
  const full=p.meds>=medkit.limit
  return shopFrame(p,'armor',`
    <div class="shop-intro">
      <div class="med-stock">${icon('med')}<div><b>医疗包　${p.meds} / ${medkit.limit}</b><small>回复 ${medkit.heal} 点生命，撤离可带回</small></div></div>
      ${btn('medkit',full?'已购满':'购买 1 个 '+cash(medkit.price),'med-buy',full||p.money<medkit.price)}
    </div>
    <div class="split armor-list">${options}</div>
  `,'购买防具后自动穿戴，替换同部位防具。撤离保留耐久，失败丢失防具。')
}

export function catalog(p){
  return panel('藏品图鉴','gem',galleryContent(p),`<p>红色物资带出后自动收藏，无法交易。未收藏时也可预览。</p>${next}`,'large gallery')
}


function stockInfo(p,{type,id,count}){
  if(type==='gun'){
    const gun=kits[id],equipped=p.equipped===id||gun===pistol
    return {name:gun.name,art:weaponArt(gun),color:gun.color,mark:equipped?'已装备':'可装备',
      info:(gun===pistol?'副武器':'主武器')+' · 弹匣 '+gun.charge+' 发',
      action:equipped?'':btn('equip-'+id,'装备主武器','gold-btn')}
  }
  if(type==='gear'){
    const part=p.gear[id]
    return {name:armor[id].name,art:gearArt(id,part.level),color:tiers[part.level-1][1],
      mark:part.level+' 级',info:gearStatus(id,part),action:btn('shop-armor','查看防具')}
  }
  if(type==='ammo'){
    const grade=ammoGrades[id]
    return {name:grade.name,art:ammoArt,color:grade.color,mark:count+' 发',info:'主武器弹药 · '+count+' 发',
      action:p.ammunition.grade===id?'已优先使用':btn('prefer-'+id,'设为优先','gold-btn')}
  }
  if(type==='med')return {name:'医疗包',art:icon('med'),color:'#77f2bd',mark:'× '+count,
    info:'携带 '+count+' 个 · 每个回复 '+medkit.heal+' 点生命',action:btn('shop-armor','补充医疗包')}
  const item=items[id]
  return {name:item.name,art:itemArt(item.art),color:tiers[item.tier][1],mark:count>1?'× '+count:'',
    info:tiers[item.tier][0]+'色物资 · 占 '+item.w*item.h+' 格 · 共 '+p.stash[id]+' 件',
    action:btn('one-'+id,'出售一件 '+cash(item.price),'gold-btn')+
      (p.stash[id]>1?btn('sell-'+id,'出售整组 '+cash(p.stash[id]*item.price)):'')}
}
export function stash(p,selection){
  const {capacity,stock,used,total,pending}=warehouse(p)
  const relics=relicIds.filter(id=>p.stash[id])
  const list=stock.concat(pending)
  const index=selection&&list[selection.index]?.key===selection.key?selection.index:0
  const detail=list[index]&&stockInfo(p,list[index])
  function tile(item,i){
    const {art,name,mark,color}=stockInfo(p,item)
    return `<button class="stock-cell" data-action="stock-${i}-${item.key}" data-size="${item.size}"
        aria-label="${name} ${mark}" aria-pressed="${index===i}" style="--tier:${color}">
        ${art}<b>${name}</b>${mark?`<small>${mark}</small>`:''}</button>`
  }
  const price=warehousePrices[p.warehouseLevel]
  return panel('仓库','box',`<div class="warehouse">
    <section class="warehouse-main">
      <h3>仓库物品 ${pending.length?'<small class="positive">有物资待整理</small>':''}<span>${used} / ${capacity} 格</span></h3>
      <div class="stock-grid">
        ${stock.map(tile).join('')}${'<div class="stock-empty"></div>'.repeat(capacity-used)}
      </div>
      ${pending.length?`<h3 class="pending-label">待整理 <small>腾出空间后自动入库</small></h3>
        <div class="stock-grid">${pending.map((item,i)=>tile(item,i+stock.length)).join('')}</div>`:''}
    </section>
    <aside class="stock-info" style="--tier:${detail?.color||'#b9ced6'}">
      ${detail?`<div class="stock-art">${detail.art}</div>
        <div><b>${detail.name}</b><p>${detail.info}</p></div><div class="stock-actions">${detail.action||detail.mark}</div>`:
        `<p>仓库为空，可前往补给商店购买装备。</p>`}
      <div class="depot-upgrade">${price?btn('expand','扩容 24 格 '+cash(price)):'仓库已满级'}</div>
    </aside>
  </div>`,`<button data-action="catalog" class="depot-relics">${icon('gem')}带出藏品 ${relics.length} / ${relicIds.length}
    ${relics.map(id=>itemArt(items[id].art)).join('')}${icon('next')}</button>
    ${btn('armory','补给商店')}${btn('sell-all','出售全部物资 '+cash(total),'gold-btn',!total)}`,
    'depot',true,cash(p.money))
}

function container(r,zone,action,title,symbol,capacity){
  const {cols,rows,layout,list}=cargoGrid(r,zone)
  const slots=Array.from({length:cols*rows},(_,i)=>
    `<div class="slot" style="grid-column:${i%cols+1};grid-row:${Math.floor(i/cols)+1}"></div>`)
  const cards=layout.map((place,i)=>{
    if(i<list.length)return itemCard(list[i],i,action,place)
    const scanning=i===list.length
    return `<div class="unknown ${scanning?'scanning':''}" style="${gridStyle(place)}">
      <i>${place.w}×${place.h}</i>${scanning?icon('search'):'<strong>?</strong>'}
      <span>${scanning?'搜索中':'待搜索'}</span></div>`
  })
  return `<section class="cargo cargo-${zone}" data-zone="${zone}">
    <h3><span>${icon(symbol)}${title}</span><small>${capacity}</small></h3>
    <div class="pack-grid" style="--cols:${cols}">${slots.join('')}${cards.join('')}</div>
    <div class="cargo-value">${zone==='secure'?'<span>死亡保留</span>':''}${cash(worth(list))}</div>
  </section>`
}

function ammoSelector(r){
  const ammo=r.ammunition,loading=r.action?.type==='reload'
  const buttons=ammoGrades.map(({name,color},i)=>{
    const count=ammo.counts[i],active=count>0&&ammo.grade===i
    let state='无库存'
    if(count)state=r.slot===1?'切换':'备用'
    if(active)state=r.slot===1?'使用中':'优先'
    if(r.slot===1&&loading&&r.action.grade===i)state='装填中'
    return `<button class="${active?'loaded':''}" style="--tier:${color}" data-action="load-${i}" ${active||!count||r.slot!==1?'disabled':''}>
      ${name}<b>${count}</b><small>${state}</small>
    </button>`
  }).join('')
  return `<section class="ammo-bag">
    <h3><span>主武器弹药 · ${ammoCount(ammo)}</span><small>${r.slot===1?'点击切换':'切到主武器可换弹'}</small></h3>
    <div>${buttons}</div>
  </section>`
}

export function inventoryPanel(r,loot){
  const c=r.opened
  const gear=Object.entries(r.player.gear).map(([slot,part])=>
    `<div style="--tier:${tiers[part.level-1]?.[1]||'#96aab7'}">${gearArt(slot,part.level)}<span>${armor[slot].name}<b>${gearStatus(slot,part)}</b></span></div>`).join('')
  const left=loot?container(r,'loot','take',cargoNames[c.kind],'box',
    r.searchDuration?'逐件搜索':c.items.length?c.items.length+' 件':'已取完'):`<section class="cargo supplies">
    <h3><span>${icon('vest')}随身装备</span><small>医疗包 × ${r.player.meds}</small></h3>
    <div class="gear-status">${gear}</div>${ammoSelector(r)}
    <div class="side-ammo">手枪 · 独立白弹 <b>${r.sidearm?r.pistolRounds+' / '+pistol.rounds:'切换时免费领取'}</b></div>
  </section>`
  const searching=!!r.searchDuration
  const label=searching?'拾取已发现':c?.items.length?'全部拾取':'完成搜索'
  const bag=container(r,'bag',loot?'swap':'store','行动背包','pack',r.used+' / '+r.capacity)
  const safe=container(r,'secure','retrieve','安全箱','lock',r.secureUsed+' / '+secureCapacity)
  return livePanel(loot?'搜索物资':'背包管理',loot?'box':'pack',`
    <div class="cargo-layout" style="--bag-rows:${r.capacity/columns}">
      ${left}
      <div class="cargo-carried">${bag}${safe}</div>
    </div>`,
    `<span class="cargo-tip">同格数可互换，拖出容器丢弃</span>
     ${btn('back','关闭 '+keycap('Esc'),loot?'':'gold-btn')}
     ${loot?btn('all',label+' '+keycap('F'),'gold-btn',searching&&!c.items.length):''}`,
    loot?'inventory-panel loot':'inventory-panel')
}
export function records(p) {
  const s=p.stats,lv=Math.floor(p.xp/500)
  return panel('行动记录','stats',`
    <div class="rank">${badge}<div>独行者　<b>Lv.${lv+1}</b><p>距离下一级还需 ${500-p.xp%500} 经验</p></div></div>
    <div class="summary">${[['行动次数',s.raids],['成功撤离',s.wins],['击毁哨兵',s.kills],['最高带出价值',fmt(s.best)]].map(([k,v])=>`<div><span>${k}</span><b>${v}</b></div>`).join('')}</div>
    <h3>最近行动</h3>
    ${p.history.length?p.history.map(e=>`<div class="record"><b class="${e.win?'positive':'negative'}">${e.win?'成功撤离':'撤离失败'}</b><span>${maps[e.map].name}</span><span>${clockText(e.duration)}</span><span>击毁 ${e.kills}</span>${cash(e.win?e.value:e.secured||0)}</div>`).join(''):'<p>完成第一场行动后，就能在这里查看战绩。</p>'}
  `,next,'wide')
}
export function pause(r) {
  return panel('行动暂停','pause',`
    <p class="center">${r.map.name}　·　剩余 ${clockText(r.timeLeft)}</p>
    <div class="pause-list">${btn('back','继续行动','gold-btn')}${btn('help','行动指南')}${btn('settings','游戏设置')}${btn('quit','放弃行动','danger-btn')}</div>
  `,'','slim')
}
export function confirmQuit(r){
  return panel('放弃本次行动？','exit',`<p>放弃后将丢失${r.guns.map(k=>k.name).join('、')}、剩余子弹、${r.player.meds} 个医疗包、已穿戴的防具和背包物资。安全箱内的 ${r.secure.length} 件物资会带回仓库。仓库物品、行动币和永久升级会保留。</p>`,
    btn('back','取消')+btn('abandon','确认放弃','danger-btn'),'slim')
}
export function tactical(r) {
  const lever=r.world.lever
  return livePanel(r.map.name+' · 战术地图','map',`
    <div class="tactical"><canvas id="big-map" width="850" height="850" aria-label="点击地图标记目的地"></canvas>
    <div>
      <h3>撤离点${r.powered?'已开启':'未通电'}</h3>
      <div class="choice layers">${['全区','1F','2F'].map((text,i)=>btn('layer-'+i,text,r.mapLayer===i?'picked':'')).join('')}</div>
      ${r.powered?'':btn('track-'+lever.code,'<b>闸</b> '+lever.name,'track switch')}
      ${r.world.exits.map(e=>btn('track-'+e.code,'<b>'+e.code+'</b> '+e.name,'track'+(r.powered?'':' locked'))).join('')}
      <p>${r.powered?'进入绿色区域停留 5 秒即可撤离。':'前往'+r.map.stationName+'，从东西两侧楼梯上二层，绕过机柜进入供电室。'}</p>
      <div class="legend"><span>▲　你的位置</span><span>◆　物资箱与掉落</span><span>◆　加密物资</span><span>◆　自定义标记</span></div>
      <p>虚线指向当前目标。点击地图设置目的地，再点一次取消。</p>
      ${btn('unpin','清除标记','clear',!r.waypoint)}
    </div></div>
    `,btn('back','关闭地图 '+keycap('Esc'),'gold-btn'),'map-panel')
}
export function resultPanel(r,entry,profile){
  const {win,xp,bonus,secured}=entry
  const collected=[...r.secure,...(win?r.bag:[])].filter(isRelic)
  const text={win:'成功撤离',down:'行动失败',timeout:'撤离超时',abandon:'已放弃行动'}[r.result]
  return panel(text,win?'crown':'exit',`
    <div class="final-title ${win?'positive':'negative'}">${win?'物资已成功带出':r.secure.length?'仅带出安全箱内的物资':'随身物品已全部掉落'}</div>
    ${collected.length?`<p class="collected">${icon('gem')} 已存入收藏室　${collected.map(id=>items[id].name).join('、')}</p>`:''}
    <div class="summary">
      <div><span>行动用时</span><b>${clockText(entry.duration)}</b></div>
      <div><span>击毁哨兵</span><b>${r.kills}</b></div>
      <div><span>搜过的箱子</span><b>${r.searched}</b></div>
      <div><span>获得经验</span><b>+${xp}</b></div>
    </div>
    ${r.secure.length?`<div class="secure recovered">
      <h3><span>${icon('lock')}安全箱已带出　${r.secure.length} 件</span>${cash(secured)}</h3>
      ${inventory(r.secure)}
    </div>`:''}
    <h3>${win?'随身装备':'掉落装备'}</h3>
    <div class="carried">
      ${r.guns.map(k=>`<span>${icon('bolt')}${k.name}</span>`).join('')}
      <span>${icon('rounds')}主武器子弹 ${ammoCount(r.ammunition)} 发</span>
      <span>${icon('med')}医疗包 ${r.player.meds} 个</span>
      ${Object.entries(r.player.gear).filter(([,part])=>part.level).map(([slot,part])=>
        `<span>${icon(slot)}${part.level} 级${armor[slot].name}${win?part.hp?' · 耐久 '+part.hp:' · 已损坏':''}</span>`).join('')}
    </div>
    <h3>${win?'背包带出':'背包掉落'}　${r.bag.length} 件 ${cash(worth(r.bag))}</h3>
    ${r.bag.length?inventory(r.bag):'<p>行动背包为空。</p>'}
    <p>${win?'委托奖励　+'+cash(bonus)+'　可在仓库出售战利品。':'仓库物品、行动币和永久升级均已保留。'}</p>
    ${!win&&canClaimPistol(profile)?`<p class="positive">可免费领取${pistol.name}，每局自带 ${pistol.rounds} 发独立白弹。</p>`:''}
  `,btn('home','返回大厅')+btn('retry',startLabel(profile,'再次行动'),'gold-btn'),'wide result',false)
}
