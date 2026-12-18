import { icon, coin, badge, landscape } from './art.js'
import { startLabel, toolButton } from './home.js'
import { ammoArt, gearArt, itemArt, weaponArt } from './items.js'
import { ammoCount, ammoGrades, ammoLimit, ammoStack, carriedAmmo, carriedMeds, medkit } from './ammo.js'
import { maps } from './maps.js'
import { cargoGrid } from './cargo.js'
import { cargoNames, lowHealth } from './raid.js'
import { armor, armorLevels, columns, expansionCost, goldRounds, isRelic, items, protection, relicIds, secureCapacity, tiers, upgrades, worth, kits, canClaimPistol, pistol, knife, warehouseCapacity, warehousePrices } from './progress.js'
import { clockText, fmt } from './util.js'
import { keycap } from './hud.js'
import { atSlot, inDepot, outfit, preferredSlot, priceOf, repairPrice, warehouse, warehouseColumns, weapons } from './warehouse.js'
import { itemTip } from './item-tip.js'
import { galleryContent } from './gallery.js'

const gradeName=level=>({3:'蓝色',4:'紫色',5:'金色'})[level]
const cash=n=>`<span class="cash">${coin}${fmt(n)}</span>`
export const btn=(id,label,kind='',off=false)=>`<button data-action="${id}" class="btn ${kind}" ${off?'disabled':''}>${label}</button>`
export const panel=(title,symbol,main,foot='',cls='',close=true,status='')=>`
  <section class="panel ${cls}" role="dialog" aria-modal="true" aria-label="${title}">
    <div class="panel-top"><h2>${icon(symbol)}${title}</h2>${status}${close?toolButton('back','close','关闭'):''}</div>
    <div class="panel-body">${main}</div>
    ${foot?`<footer>${foot}</footer>`:''}
  </section>`
const livePanel=(title,symbol,main,foot,cls,close=true)=>panel(title,symbol,main,foot,cls,close,`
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
    ['R','换弹'],['H','使用医疗包'],['Tab / B','查看背包和口袋'],['M','战术地图'],['Esc','菜单 / 返回'],['P','菜单 / 继续'],['滚轮 / Z','狙击镜变倍']]
  return panel('行动指南','book',`
    <div class="steps">${steps.map(([i,t,s],j)=>`<div><h3>${icon(i)} 0${j+1}　${t}</h3><p>${s}</p></div>`).join('')}</div>
    ${touch?'<p>左侧摇杆移动，推到底冲刺。点右下角切换武器，轻点画面开火或挥刀，长按连续攻击，滑动转向。点「开镜」切换瞄准，使用狙击镜时点倍率切换。按住左右探头键可以侧身。靠近电闸后点「拉闸」。</p>':`
      <div class="key-list">${keys.map(([k,t])=>`<div>${keycap(k)}<span>${t}</span></div>`).join('')}</div>`}
    <p>大厅点「好友组队」可与 1 至 3 名好友合作。房主选图，全员准备后出发。联机时菜单不会暂停，队友互不伤害。一人拉闸，全队通电。局域网房主离开会结束房间。</p>
    <p>离场后点「观战队友」跟随第一人称视角。队友打开背包或搜索物资时，可同步查看物品，无法替队友操作。点「下一位」切换队友，按 Esc 返回结算。</p>
    <p>宝箱和哨兵每局随机布置。困难模式的二层供电室可能有熔炉督军。横移躲开锁定连射，离开红圈避开三联轰炸和冲锋震地。击败后搜索战利箱。金弹放进背包后，关箱打开背包即可装入口袋，也能整盒带出。</p>
    <p>普通哨兵开火后很快就会命中。重装哨兵会标出炮弹落点，看到警报请离开红圈。炮弹撞到障碍会提前爆炸，墙和楼板能挡住爆炸伤害。</p>
    <p>${touch?'长按物品':'鼠标移到物品上'}可查看名称和价值。搜物资、整理背包和查看地图时，行动仍在继续，哨兵也会攻击。关箱会保留搜索进度，已发现的物品可以先拿走。</p>
    <p>命中步行哨兵头部或飞行哨兵正面的红色目镜，可造成 1.5 倍伤害，并响起特别的命中音效。</p>
    <p>在补给商店的「弹药补给」免费领白弹或购买其他等级的子弹。进仓库拖到人物口袋，每格最多放 120 发同级弹药或 6 个医疗包。主武器最多带 ${ammoLimit} 发。主武器从左到右用弹，跳过空格和药包。出发前可拖动口袋里的弹药调整顺序。</p>
    <p>医疗包需在补给商店购买并放入口袋，使用后回复 ${medkit.heal} 点生命。</p>
    <p>把物品拖到 2×2 安全箱里即可保护物资。拖动时完整框住已搜出的物品即可互换，框内可以有空格。拖到三个容器外松手，物品会掉在脚下。死亡、超时或放弃行动时，箱内物资会带回仓库，其他随身物品会掉落。</p>
    <p>可在补给商店免费领取星火手枪，或在行动中切到手枪位领取。手枪每局自带 ${pistol.rounds} 发独立弹药。短刀可近距离挥砍。生命值降至 ${lowHealth} 或以下时，屏幕边缘会泛红，并响起心跳声。</p>
    <p>在困难模式首次拾取红色物资后，关闭面板即可检视。带出后可在仓库单件出售，收藏室会保留展示。</p>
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
  const tag=action?'button':'div'
  return `<${tag} ${attr} class="item ${place?'packed':''}" ${itemTip(item.name,item.price)}
    ${place&&action?`data-cargo="${index}" draggable="false"`:''}
    ${action==='store'&&id===goldRounds?'data-equip="pack-rounds"':''}
    style="--tier:${color};${place?gridStyle(place):''}" aria-label="${hint} ${rarity}色 · ${item.name} · 价值 ${item.price}">
    ${itemArt(item.art)}
  </${tag}>`
}

function inventory(list) {
  return '<div class="item-grid">'+list.map(id=>itemCard(id)).join('')+'</div>'
}

function gearStatus(slot,part){
  return part.level?`${gradeName(part.level)} · ${part.hp} / ${armor[slot].durability[part.level]}`:'未穿戴'
}
function gearTip(slot,part){
  return part.level?itemTip(gradeName(part.level)+armor[slot].name,priceOf({type:'gear',id:slot,...part})):''
}

export function loadout(p){
  const primary=kits[p.equipped]===pistol?null:kits[p.equipped]
  const ammo=carriedAmmo(p),grade=ammoGrades[ammo.grade],total=ammoCount(ammo)
  const side=p.sidearm
  const part=(verb,art,name,detail,color='#b8ccdc',tip='')=>`<button class="worn-part" data-action="${verb}" style="--tier:${color}" ${tip}>
    ${art}<span>${name}<b>${detail}</b></span>${icon('next')}</button>`
  const slot=(n,title,k,detail,verb,available=true)=>{
    const el=verb?'button':'div'
    return `<${el} class="weapon-slot ${available?'':'vacant'}" ${verb?`data-action="${verb}"`:''} style="--kit:${k?.color||'#82f9d6'}"
      ${k?itemTip(k.name,k.price):''} aria-label="${title} ${k?.name||'未装备'} ${detail}">
      <div><small>${n}</small>${title}${verb?icon('next'):icon('check')}</div>
      ${k?weaponArt(k):'<span class="empty-weapon">＋</span>'}
      <strong>${k?'':'未装备'}<em>${detail}</em></strong>
    </${el}>`
  }
  return `<section class="loadout-view" aria-label="出战装备">
    <header class="scene-heading">
      ${btn('back',icon('next')+'返回大厅','leave-room')}
      <h2>出战装备</h2>${cash(p.money)}
    </header>
    <section class="gear-parts">
      <h3>${badge} 独行者 <small>Lv. ${1+Math.floor(p.xp/500)}</small></h3>
      ${Object.entries(p.gear).map(([key,g])=>part('stash',gearArt(key,g.level),armor[key].name,gearStatus(key,g),tiers[g.level-1]?.[1],gearTip(key,g))).join('')}
      <div class="loadout-pockets"><div>口袋 · 医疗包 ${carriedMeds(p)}　${total?'首发'+grade.name+' · '+total+' 发':'无主弹'}</div>${pocketRow(p.pockets,null,'loadout')}</div>
      ${part('shop-upgrade',icon('pack'),'行动背包',upgrades[0].values[p.levels[0]]+' 格 · 安全箱 '+secureCapacity+' 格')}
    </section>
    <div class="operator-stage"><span>${icon('turn')} 拖动旋转角色</span></div>
    <section class="equipped-slots">
      ${slot(1,'主武器',primary,primary?'弹匣 '+primary.charge+' 发':'选择武器','stash',!!primary)}
      ${slot(2,'副武器',pistol,side?'自带 '+pistol.rounds+' 发':'免费领取',side?'stash':'claim-'+pistol.id,side)}
      ${slot(3,'近战武器',knife,p.blade?'近战 · '+knife.range+' 米':'免费领取',p.blade?'stash':'claim-'+knife.id,p.blade)}
    </section>
    <footer>${btn('armory',icon('vest')+'补给商店')}${btn('stash',icon('box')+'仓库')}
      ${btn('start',startLabel(p,'开始行动')+icon('next'),'gold-btn')}</footer>
  </section>`
}

const shopTabs=[['weapon','武器装备'],['armor','防具医疗'],['ammo','弹药补给'],['upgrade','升级扩容']]
function shopFrame(p,tab,content,foot,cls=''){
  const tabs=shopTabs.map(([id,label])=>`<button data-action="shop-${id}" aria-pressed="${id===tab}">${label}</button>`).join('')
  return panel('补给商店','vest',`<nav class="shop-tabs">${tabs}</nav>`+content,
    `<p>${foot}</p>${btn('stash','仓库配装','gold-btn')}${btn('back','完成')}`,'large shop '+cls,true,cash(p.money))
}

function weaponShop(p){
  const option=k=>{
    const fixed=k===knife,free=!k.price,active=fixed?p.blade:k===pistol?p.sidearm:false
    const available=free||k.price<=p.money
    const count=p.reserve.filter(s=>s.type==='gun'&&s.id===k.id).length
    const text=active?icon('check')+'已装备':free?(count?'从仓库装备':'免费领取'):available?'购买入库 '+cash(k.price):'还差 '+cash(k.price-p.money)
    const info=fixed?'距离 '+k.range+' 米':k===pistol?'独立弹药 '+pistol.rounds+' 发':
      '弹匣 '+k.charge+' 发 · 库存 '+count
    return `<button class="kit ${active?'equipped':''}" data-action="${free?'claim':'gun'}-${k.id}" style="--kit:${k.color||'#82f9d6'}" ${active||!available?'disabled':''}
      ${itemTip(k.name,k.price)} aria-label="${k.name} ${info} ${k.price||0} 行动币">
      <b>${k.tag||'近战'}</b>
      ${weaponArt(k)}<span>${info}</span><div>${text}</div>
    </button>`
  }
  return shopFrame(p,'weapon',`<section class="shop-weapons"><h3>1　主武器</h3>
    <div class="kits">${kits.filter(k=>k!==pistol).map(option).join('')}</div>
    <div class="side-kits"><section><h3>2　副武器</h3>${option(pistol)}</section>
      <section><h3>3　近战武器</h3>${option(knife)}</section></div></section>`,
    '进入仓库拖动换装，未带出的枪械保留。')
}

function materialCard({id,count,owned}){
  const item=items[id],missing=count-owned
  return `<div class="material" style="--tier:${tiers[item.tier][1]}" ${itemTip(item.name,item.price)} aria-label="${item.name}">
    ${itemArt(item.art)}
    <span>${fmt(owned)} / ${count}</span>
    <strong class="${missing>0?'negative':'positive'}">${missing>0?'缺 '+missing:icon('check')+'齐全'}</strong>
  </div>`
}
function upgradeShop(p){
  function row(kind,name,symbol,lv,capacity,nextCapacity){
    const cost=expansionCost(p,kind)
    const action=kind==='warehouse'?'expand':'buy-'+kind
    const label=!cost?'已满级':cost.ready?'确认扩容':p.money<cost.price?'行动币不足':'材料不足'
    return `<section class="upgrade">
      ${icon(symbol)}<div class="upgrade-title"><b>${name} <small>Lv.${lv+1}</small></b>
        <p>${capacity} 格${cost?' → <strong>'+nextCapacity+' 格</strong>':''}</p></div>
      ${cost?cash(cost.price):''}
      ${btn(action,label,'upgrade-btn'+(cost?.ready?' gold-btn':''),!cost?.ready)}
      ${cost?'<div class="upgrade-needs">'+cost.materials.map(materialCard).join('')+'</div>':''}
    </section>`
  }
  const rows=upgrades.map((u,i)=>{
    const lv=p.levels[i]
    return row(i,u.name,u.icon,lv,u.values[lv],u.values[lv+1])
  })
  const n=warehouseCapacity(p)
  rows.push(row('warehouse','仓库扩容','box',p.warehouseLevel,n,n+24))
  return shopFrame(p,'upgrade',rows.join(''),'已有 / 所需 · 扩容会消耗仓库材料，含待整理物资。','shop-upgrades')
}
export function armory(p,tab,quantity){
  if(tab==='ammo')return ammoShop(p,quantity)
  if(tab==='armor')return armorShop(p)
  if(tab==='upgrade')return upgradeShop(p)
  return weaponShop(p)
}

function ammoShop(p,quantity){
  const ammo=carriedAmmo(p)
  const choices=[1,10,30,60,120,600].map(n=>btn('amount-'+n,n+' 发',n===quantity?'picked':'')).join('')
  const rows=ammoGrades.map(({name,color,price},i)=>{
    const n=p.reserve.reduce((total,s)=>total+(s.type==='ammo'&&s.id===i?s.count:0),0)
    const cost=price*quantity
    return `<div class="ammo-row" style="--tier:${color}" ${itemTip(name,price)} aria-label="${name}">
      ${ammoArt}<div class="ammo-spec"><strong>${name[0]}色</strong>
        <small>${price?price+' 币 / 发':'免费'}</small></div>
      <span class="stock">库存 ${fmt(n)} 发</span>
      <span class="carry-count">随身 ${ammo.counts[i]} 发</span>
      ${btn('rounds-'+i+'-'+quantity,price?'购买 '+cash(cost):'免费领取','order',cost>p.money)}
    </div>`
  }).join('')
  return shopFrame(p,'ammo',`
    <h3><span>主武器随身弹药　${ammoCount(ammo)} 发</span><small>口袋 ${p.pockets.filter(Boolean).length} / ${p.pockets.length}</small></h3>
    <div class="amounts"><b>购买数量</b><div class="choice">${choices}</div></div>
    ${rows}
    <p>每格最多 ${ammoStack} 发同级弹药。手枪每局自带 ${pistol.rounds} 发，独立计算。</p>
  `,'购买后放入仓库，拖到口袋才能带入战局。','ammo-shop')
}

function armorShop(p){
  const options=Object.entries(armor).map(([slot,type])=>`<section>
      <h3><span>${icon(slot)}${type.name}</span><small>${p.gear[slot].level?'已穿戴'+gradeName(p.gear[slot].level):'未穿戴'}</small></h3>
      ${armorLevels.map(level=>{
        const price=type.prices[level]
        const count=p.reserve.filter(s=>s.type==='gear'&&s.id===slot&&s.level===level).length
        return `<div class="gear-row" style="--tier:${tiers[level-1][1]}" ${itemTip(gradeName(level)+type.name,price)}>
          ${gearArt(slot,level)}
          <div><strong>${gradeName(level)} · 库存 ${count}</strong><small>耐久 ${type.durability[level]}　减伤 ${protection[level]}%</small></div>
          ${btn('armor-'+slot+'-'+level,'购买 '+cash(price),'gear-price',price>p.money)}
        </div>`
      }).join('')}
    </section>`).join('')
  const meds=p.reserve.reduce((n,s)=>n+(s.type==='med'?s.count:0),0)
  return shopFrame(p,'armor',`
    <div class="shop-intro" ${itemTip('医疗包',medkit.price)} aria-label="医疗包">
      <div class="med-stock">${icon('med')}<div><b>库存 ${meds} 个</b><small>每格 ${medkit.stack} 个 · 每个回复 ${medkit.heal} 生命</small></div></div>
      <div class="med-orders">${[1,6,30].map(n=>btn('medkit-'+n,n+' 个 '+cash(medkit.price*n),'med-buy',p.money<medkit.price*n)).join('')}</div>
    </div>
    <div class="split armor-list">${options}</div>
  `,'每件防具单独计算耐久，耐久归零时碎裂。')
}

export function catalog(p){
  return panel('藏品图鉴','gem',galleryContent(p),`<p>带出红色物资后解锁展示，出售实物后仍可在收藏室查看。</p>${next}`,'large gallery')
}

function describe(s){
  const {type,id,count,level,hp}=s
  if(type==='gun'){
    const k=weapons[id]
    return {art:weaponArt(k),name:k.name,color:k.color||'#82f9d6',tag:'',
      info:k===knife?'近战 · '+knife.range+' 米':k===pistol?'独立弹药 '+pistol.rounds+' 发':'弹匣 '+k.charge+' 发 · 射程 '+k.range+' 米'}
  }
  if(type==='gear')return {name:gradeName(level)+armor[id].name,art:gearArt(id,level),color:tiers[level-1][1],
    tag:hp+' / '+armor[id].durability[level],info:'耐久 '+hp+' / '+armor[id].durability[level]+' · 减伤 '+protection[level]+'%'}
  if(type==='ammo'){
    const grade=ammoGrades[id]
    return {name:grade.name,art:ammoArt,color:grade.color,tag:count+' 发',info:count+' / '+ammoStack+' 发'}
  }
  if(type==='med')return {name:'医疗包',art:icon('med'),color:'#77f2bd',tag:'× '+count,info:count+' / '+medkit.stack+' 个 · 恢复 '+medkit.heal+' 生命'}
  const item=items[id]
  return {name:item.name,art:itemArt(item.art),color:tiers[item.tier][1],tag:count>1?'× '+count:'',
    info:isRelic(id)?'出售后保留收藏展示':tiers[item.tier][0]+'色物资'}
}

function pocketRow(pockets,selection,view='stash'){
  const first=pockets.findIndex(s=>s?.type==='ammo')
  return '<div class="pocket-row">'+pockets.map((s,i)=>{
    const key='p'+i,info=s&&describe(s),label=info?info.name+' '+info.tag:'空口袋'
    const attr=view==='raid'?'':`data-target="${key}" ${s?'data-from="'+key+'"':''} data-action="${view==='stash'?'focus-'+key:'stash'}" aria-pressed="${selection===key}"`
    const tag=view==='raid'?'div':'button'
    return `<${tag} class="pocket${first===i?' feeding':''}" ${attr} ${s?itemTip(info.name,priceOf(s)):''}
      style="--tier:${info?.color||'#8ca1ac'}" aria-label="口袋 ${i+1} · ${label}">
      <i>${i+1}</i>${info?info.art+'<small>'+info.tag+'</small>':'<span>＋</span>'}
    </${tag}>`
  }).join('')+'</div>'
}

function outfitSlot(p,key,selection){
  const item=atSlot(p,key),info=item&&describe(item)
  const name=outfit[key],label=info?info.name:'未装备'
  return `<button class="outfit-slot" data-target="${key}" ${item?'data-from="'+key+'"':''} data-action="focus-${key}"
    style="--tier:${info?.color||'#8098a5'}" aria-pressed="${selection===key}" aria-label="${name} · ${label}" ${item?itemTip(info.name,priceOf(item)):''}>
    <small>${name}</small>${info?info.art:'<span>＋</span>'}
    ${info?.tag?'<em>'+info.tag+'</em>':''}
  </button>`
}

function stockTile(s,selection){
  const {name,tag,art,color}=describe(s)
  const draggable=inDepot(s.key)
  return `<button class="stock-cell ${s.size>1?'oversize':''}" data-action="focus-${s.key}" ${draggable?`data-from="${s.key}" data-equip="wear-${s.key}"`:''}
      aria-label="${name} ${tag}" ${itemTip(name,priceOf(s))} aria-pressed="${selection===s.key}"
      style="--tier:${color};${s.col==null?'':gridStyle(s)}">
      ${art}${tag?'<small>'+tag+'</small>':''}</button>`
}
function stockDetails(p,key,item){
  if(!item)return `<aside class="stock-info"><p>右键直接装备，也可拖到对应栏位。口袋从左到右用弹，每格 ${ammoStack} 发同级子弹或 ${medkit.stack} 个医疗包。</p></aside>`
  const {art,name,info,color}=describe(item)
  let actions=''
  if(item.type==='item'){
    if(p.stash[item.id]>1&&!isRelic(item.id))actions+=btn('sell-'+item.id,'出售同类 '+cash(p.stash[item.id]*items[item.id].price))
  }else{
    const repair=repairPrice(item)
    if(repair)actions+=btn('repair-'+key,'修复 '+cash(repair),'',p.money<repair)
    if(inDepot(key)){
      const slot=preferredSlot(p,item)
      if(item.type==='ammo'||item.type==='med'){
        actions+=btn('fill-'+key,'填满空口袋','',!slot)
        actions+=btn('wear-'+key,slot?'放入口袋':'口袋已满','gold-btn',!slot)
      }else actions+=btn('wear-'+key,'装备','gold-btn')
    }else{
      actions+=btn('unwear-'+key,'放回仓库')
    }
  }
  const price=priceOf({...item,count:item.type==='item'?1:item.count})
  const sale=item.type==='item'?'出售一件':item.count>1?'出售这叠':'出售'
  return `<aside class="stock-info" style="--tier:${color}"><div class="stock-art" ${itemTip(name,priceOf(item))}>${art}</div>
     <div class="stock-name"><p>${info}${item.type==='item'?' · 共 '+p.stash[item.id]+' 件':''}</p></div>
     <div class="stock-actions">${actions}${btn('trade-'+key,sale+' '+cash(price),'trade-btn')}</div>
  </aside>`
}
export function stash(p,selection){
  const {capacity,stock,used,total,pending}=warehouse(p)
  const price=warehousePrices[p.warehouseLevel],pockets=p.pockets.filter(Boolean).length
  const detail=atSlot(p,selection)||stock.concat(pending).find(s=>s.key===selection)
  const empty=Array.from({length:capacity},(_,i)=>`<div class="stock-empty" style="grid-column:${i%warehouseColumns+1};grid-row:${Math.floor(i/warehouseColumns)+1}"></div>`).join('')
  const ammo=carriedAmmo(p)
  return panel('仓库','box',`<div class="warehouse">
    <section class="warehouse-main" data-target="depot">
      <h3>仓库物品 ${pending.length?'<small class="positive">待整理</small>':''}
        <span class="stock-pager" hidden>${toolButton('page-up','next','向上翻页')}${toolButton('page-down','next','向下翻页')}</span>
        <span>${used} / ${capacity} 格</span></h3>
      <div class="stock-grid" style="--cols:${warehouseColumns}">${empty}${stock.map(s=>stockTile(s,selection)).join('')}</div>
      ${pending.length?`<h3 class="pending-label">待整理 <small>腾出空间后自动入库</small></h3>
        <div class="pending-grid">${pending.map(s=>stockTile(s,selection)).join('')}</div>`:''}
    </section>
    <section class="kit-board">
      <h3>出战装备<span>拖动更换</span></h3>
      <div class="outfit-grid">${Object.keys(outfit).map(key=>outfitSlot(p,key,selection)).join('')}</div>
      <h3 class="pocket-title">口袋 <span>${pockets} / ${p.pockets.length} 格</span>
        <button data-action="unpack" ${!pockets?'disabled':''}>全部放回</button></h3>
      ${pocketRow(p.pockets,selection)}
      <div class="stock-totals"><span>${icon('rounds')}主弹 ${ammoCount(ammo)} 发${ammoCount(ammo)?' · '+'先用'+ammoGrades[ammo.grade].name:''}</span>
        <span>${icon('med')}医疗包 ${carriedMeds(p)}</span></div>
    </section>
  </div>${stockDetails(p,selection,detail)}`,
    `<button data-action="catalog" class="depot-relics">${icon('gem')}图鉴 ${p.collection.length} / ${relicIds.length}</button>
     ${price?btn('shop-upgrade','仓库扩容 '+icon('next')):'仓库已满级'}
     ${btn('sell-all','出售普通物资 '+cash(total),'',!total)}${btn('armory','补给商店','gold-btn')}`,
    'depot',true,cash(p.money))
}

function container(r,zone,action,title,symbol,capacity){
  const {cols,rows,layout,list}=cargoGrid(r,zone)
  const slots=Array.from({length:cols*rows},(_,i)=>
    `<div class="slot" style="grid-column:${i%cols+1};grid-row:${Math.floor(i/cols)+1}"></div>`)
  const cards=layout.map((place,i)=>{
    if(i<list.length)return itemCard(list[i],i,r.spectator?'':action,place)
    const scanning=i===list.length
    return `<div class="unknown ${scanning?'scanning':''}" style="${gridStyle(place)}">
      ${scanning?icon('search'):'<strong>?</strong>'}
      <span>${scanning?'搜索中':'待搜索'}</span></div>`
  })
  return `<section class="cargo cargo-${zone}" ${r.spectator?'':`data-zone="${zone}"`}>
    <h3><span>${icon(symbol)}${title}</span><small>${capacity}</small></h3>
    <div class="pack-grid" style="--cols:${cols}">${slots.join('')}${cards.join('')}</div>
    <div class="cargo-value">${zone==='secure'?'<span>死亡保留</span>':''}${cash(worth(list))}</div>
  </section>`
}

function carriedGear(r){
  const first=r.pockets.findIndex(s=>s?.type==='ammo')
  const carried=[r.primary,r.sidearm?pistol:null,r.blade?knife:null]
  const slots=carried.map((weapon,i)=>{
    const label=['主武器','副武器','近战武器'][i]
    return `<div class="raid-weapon${r.slot===i+1?' current':''}" ${weapon?itemTip(weapon.name,weapon.price):''} aria-label="${label} ${weapon?.name||'未装备'}">
      <span>${i+1}　${label}</span>
      ${weapon?weaponArt(weapon):'<em>—</em>'}
    </div>`
  }).join('')
  const gear=Object.entries(r.player.gear).map(([slot,part])=>
    `<div style="--tier:${tiers[part.level-1]?.[1]||'#96aab7'}" ${gearTip(slot,part)}>${gearArt(slot,part.level)}<span>${armor[slot].name}<b>${gearStatus(slot,part)}</b></span></div>`).join('')
  return `<section class="cargo supplies">
    <h3><span>${icon('vest')}随身装备</span><small>医疗包 × ${r.player.meds}</small></h3>
    <div class="raid-weapons">${slots}</div>
    <div class="gear-status">${gear}</div>
    <h3 class="primary-ammo"><span>主弹 · ${ammoCount(r.ammunition)} 发</span><small>从左到右${first<0?'':' · 第 '+(first+1)+' 格'}</small></h3>
    <div class="raid-pockets">${pocketRow(r.pockets,null,'raid')}</div>
    <div class="side-ammo">手枪 · 独立弹药 <b>${r.sidearm?r.pistolRounds+' / '+pistol.rounds:'切换时免费领取'}</b></div>
  </section>`
}

export function inventoryPanel(r,loot){
  const c=r.opened
  const left=loot?container(r,'loot','take',cargoNames[c.kind],'box',
    r.searchDuration?'逐件搜索':c.items.length?c.items.length+' 件':'已取完'):carriedGear(r)
  const searching=!!r.searchDuration
  const label=searching?'拾取已发现':c?.items.length?'全部拾取':'完成搜索'
  const bag=container(r,'bag',loot?'swap':'store','行动背包','pack',r.used+' / '+r.capacity)
  const safe=container(r,'secure','retrieve','安全箱','lock',r.secureUsed+' / '+secureCapacity)
  return livePanel(loot?'搜索物资':'背包管理',loot?'box':'pack',`
    <div class="cargo-layout" style="--bag-rows:${r.capacity/columns}">
      ${left}
      <div class="cargo-carried">${bag}${safe}</div>
    </div>`,
    r.spectator?'':`${!loot&&r.bag.includes(goldRounds)?btn('pack-rounds','金弹装入口袋'):'<span class="cargo-tip">含空格也可互换，拖出容器丢弃</span>'}
     ${btn('back','关闭 '+keycap('Esc'),loot?'':'gold-btn')}
     ${loot?btn('all',label+' '+keycap('F'),'gold-btn',searching&&!c.items.length):''}`,
    loot?'inventory-panel loot':'inventory-panel',!r.spectator)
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
export function pause(r,link) {
  return panel(r.online?'小队行动中':'行动暂停','pause',`
    ${r.online?'<p class="center negative">联机时游戏继续，请注意周围敌人</p>':''}
    <p class="center">${r.map.name}　·　剩余 ${clockText(r.timeLeft)}</p>
    <div class="pause-list">${btn('back','继续行动','gold-btn')}${btn('help','行动指南')}${btn('settings','游戏设置')}${link?.host&&!link.code&&r.teammates.some(a=>!a.online&&!a.result)?btn('team-invite','重新邀请队友'):''}${btn('quit','放弃行动','danger-btn')}</div>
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
    ${collected.length?`<p class="collected">${icon('gem')} 已存入收藏室　${collected.length} 件</p>`:''}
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
      ${r.guns.map(k=>`<span ${itemTip(k.name,k.price)} aria-label="${k.name}">${weaponArt(k)}</span>`).join('')}
      <span>${icon('rounds')}主武器子弹 ${ammoCount(r.ammunition)} 发</span>
      <span ${itemTip('医疗包',r.player.meds*medkit.price)}>${icon('med')}${r.player.meds} 个</span>
      ${Object.entries(r.player.gear).filter(([,part])=>part.level).map(([slot,part])=>
        `<span ${gearTip(slot,part)}>${icon(slot)}${gradeName(part.level)}${win?' · 耐久 '+part.hp:''}</span>`).join('')}
    </div>
    <h3>${win?'背包带出':'背包掉落'}　${r.bag.length} 件 ${cash(worth(r.bag))}</h3>
    ${r.bag.length?inventory(r.bag):'<p>行动背包为空。</p>'}
    <p>${win?'委托奖励　+'+cash(bonus)+'　可在仓库出售战利品。':'仓库物品、行动币和永久升级均已保留。'}</p>
    ${!win&&canClaimPistol(profile)?`<p class="positive">可免费领取${pistol.name}，每局自带 ${pistol.rounds} 发独立弹药。</p>`:''}
  `,r.online?btn('team-leave','返回单机')+btn('team-room','返回队伍','gold-btn')+
    (r.alive.length?btn('team-watch','观战队友','picked'):''):
    btn('home','返回大厅')+btn('retry',startLabel(profile,'再次行动'),'gold-btn'),'wide result',false)
}
