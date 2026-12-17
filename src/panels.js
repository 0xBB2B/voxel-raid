import { icon, coin, badge, landscape } from './art.js'
import { ammoEntry, startLabel, toolButton } from './home.js'
import { ammoArt, gearArt, itemArt } from './items.js'
import { ammoCount, ammoGrades, ammoLimit } from './ammo.js'
import { maps } from './maps.js'
import { cargoNames } from './raid.js'
import { armor, armorPrice, columns, isRelic, items, medkit, pack, protection, secureCapacity, secureColumns, tiers, upgrades, worth, kits, canClaimPistol, minWeaponPrice, pistol } from './progress.js'
import { clockText, fmt } from './util.js'
import { keycap } from './hud.js'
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
    <span title="行动剩余时间">${icon('time')}<b id="live-time"></b></span>
  </div>`)
const next=btn('back','返回','muted')
export function guide(touch){
  const steps=[
    ['box','搜','靠近物资即可开箱，箱内逐件搜索。白、绿、蓝、紫、黄、红依次变稀有，越稀有搜得越久。'],
    ['target','打','所有武器都能腰射，冲锋枪腰射最准。开镜更准。狙击枪每匣 10 发，每枪自动拉栓，可切换 2、4、8 倍镜。哨兵听到动静会追来。'],
    ['exit','撤','简单模式可以直接撤离。困难模式先到北侧大楼二层供电室拉闸。进入绿色撤离区停留 5 秒。']
  ]
  const keys=[['W A S D','移动'],['鼠标 / 方向键','转向'],['Q / E','按住左 / 右探头'],
    ['左键','开火'],['右键','按住开镜'],['F','搜箱、拾取、拉闸'],
    ['Shift','按住冲刺'],['空格','跳跃'],['C','按住蹲下'],
    ['R','换弹'],['H','使用医疗包'],['Tab / B','背包 / 切换子弹'],['M','战术地图'],['Esc','暂停 / 继续 / 返回'],['P','暂停 / 继续'],['滚轮 / Z','狙击镜变倍']]
  return panel('行动指南','book',`
    <div class="steps">${steps.map(([i,t,s],j)=>`<div><h3>${icon(i)} 0${j+1}　${t}</h3><p>${s}</p></div>`).join('')}</div>
    ${touch?'<p>左侧摇杆移动，推到底冲刺。轻点画面开火，长按连射，滑动转向。点「开镜」切换瞄准，使用狙击镜时点倍率切换。按住左右探头键可以侧身。靠近电闸后点「拉闸」。</p>':`
      <div class="key-list">${keys.map(([k,t])=>`<div>${keycap(k)}<span>${t}</span></div>`).join('')}</div>`}
    <p>普通哨兵开火后很快就会命中。重装哨兵会标出炮弹落点，看到警报请离开红圈。炮弹撞到障碍会提前爆炸，墙和楼板能挡住爆炸伤害。</p>
    <p>搜物资、整理背包和查看地图时，行动仍在继续，哨兵也会攻击。关箱会保留搜索进度，已发现的物品可以先拿走。</p>
    <p>在大厅「弹药补给」免费领白弹或购买其他等级的子弹。弹匣和备用弹合计最多 ${ammoLimit} 发。打开背包可切换子弹，当前等级打完后自动换上剩余等级最高的子弹。</p>
    <p>医疗包需在大厅补给商店购买，使用后回复 ${medkit.heal} 点生命。</p>
    <p>点击物品下方的「存入」，可将物资放进 2×2 安全箱。死亡、超时或放弃行动时，箱内物资会带回仓库，其他随身物品会掉落。</p>
    <p>余额不足 ${fmt(minWeaponPrice)} 行动币时，可在战备仓库免费领取一把${pistol.name}。没有子弹时附送 ${pistol.charge} 发白弹。</p>
    <p>红色物资只能收藏。在困难模式搜到后，关闭面板即可首次检视。带出后点击大厅右侧的箱子，在收藏室查看。</p>
    <p>成功撤离后，物资会存入战备仓库。搜过 3 个箱子可额外获得 800 行动币，击毁 2 个哨兵可再得 600。这两项委托均可选。</p>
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
function itemCard(id,index,action='',count=0,place=null){
  const item=items[id],[rarity,color]=tiers[item.tier]
  const hint={take:'拾取',swap:'放回',drop:'放下',sell:'出售整组',retrieve:'取回背包'}[action]||''
  const attr=action?`data-action="${action}-${index}"`:''
  const size=place||item
  const grid=place?`grid-column:${place.col+1}/span ${place.w};grid-row:${place.row+1}/span ${place.h}`:''
  const store=action==='take'?'keep':action==='swap'||action==='drop'?'store':''
  const tag=action?'button':'div'
  const title=`${hint} ${rarity}色 · ${item.name} · 占 ${size.w*size.h} 格`
  const card=`<${tag} ${attr} class="item ${place?'packed':''} ${place?.h>1?'tall':''}" style="--tier:${color};${store?'':grid}" title="${title}">
    <span class="rarity">${rarity}</span>${count?`<i>×${count}</i>`:`<i>${size.w}×${size.h}</i>`}
    ${itemArt(item.art)}<b>${item.name}</b><small>${isRelic(id)?'<strong class="rare-label">仅收藏</strong>':cash(item.price)}</small>
  </${tag}>`
  if(!store)return card
  return `<div class="storable" style="${grid}">${card}
    <button class="store-item" data-action="${store}-${index}" aria-label="将${item.name}存入安全箱" title="存入安全箱">${icon('lock')}存入</button>
  </div>`
}

function inventory(list,capacity,action='',counts=null) {
  const cells=list.map((id,i)=>itemCard(id,counts?id:i,action,counts?.[id]))
  for(let j=list.length;j<capacity;j++)cells.push('<div class="item empty"></div>')
  return '<div class="item-grid">'+cells.join('')+'</div>'
}

function gearStatus(slot,part){
  return part.level?`${part.level} 级 · ${part.hp?part.hp+' / '+armor[slot].durability[part.level]:'已损坏'}`:'未穿戴'
}

export function ammoShop(p,quantity){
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
  return panel('弹药补给','rounds',`
    <h3><span>已携带　${total} / ${ammoLimit} 发</span>${cash(p.money)}</h3>
    <div class="ammo-meter">${ammoGrades.map((g,i)=>`<i style="width:${100*ammo.counts[i]/ammoLimit}%;background:${g.color}"></i>`).join('')}</div>
    <div class="amounts"><b>购买数量</b><div class="choice">${choices}</div></div>
    ${rows}
    <p>新买的子弹优先使用，行动中可在背包里切换。点「退回」可按原价退回该等级的全部余弹。</p>
  `,`<p>${space?'弹匣内的子弹计入上限，还可带 '+space+' 发。':'已达上限，退回部分子弹后可再购买。'}</p>${btn('back','完成','gold-btn')}`,'wide ammo-shop')
}

export function armory(p){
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
  return panel('补给商店','vest',`
    ${ammoEntry(p.ammunition)}
    <div class="shop-intro">
      <div class="med-stock">${icon('med')}<div><b>医疗包　${p.meds} / ${medkit.limit}</b><small>回复 ${medkit.heal} 点生命，撤离可带回</small></div></div>
      ${btn('medkit',full?'已购满':'购买 1 个 '+cash(medkit.price),'med-buy',full||p.money<medkit.price)}
      ${cash(p.money)}
    </div>
    <div class="split armor-list">${options}</div>
  `,`<p>购买防具后自动穿戴，替换同部位防具。撤离保留耐久，失败丢失防具。</p>${btn('back','返回大厅','gold-btn')}`,'large shop')
}

export function gallery(p){
  return panel('收藏室','gem',galleryContent(p),`<p>红色物资带出后自动收藏，无法交易。未收藏时也可预览。</p>${next}`,'large gallery')
}

export function stash(p) {
  const stocked=items.map((_,id)=>id).filter(id=>p.stash[id]&&!isRelic(id)).reverse()
  const total=stocked.reduce((a,id)=>a+items[id].price*p.stash[id],0)
  return panel('战备仓库','box',`
    <div class="equipment">
      <h3>${p.equipped<0?'选择出战武器':'出战装备'} ${cash(p.money)}</h3>
      <div class="kits">${kits.map(k=>{
        const active=p.equipped===k.id,owned=p.owned[k.id]
        const available=owned||(k===pistol?canClaimPistol(p):p.money>=k.price)
        const label=active?icon('check')+'已装备':owned?'装备':k===pistol?
          (available?'免费领取并装备':'余额低于 '+fmt(minWeaponPrice)+' 币可领'):'购买并装备 '+cash(k.price)
        return `<button class="kit ${active?'equipped':''}" data-action="equip-${k.id}" style="--kit:${k.color}" ${active||!available?'disabled':''}>
          <b>${icon('bolt')}${k.name}<small>${k.tag}</small></b>
          <span>弹匣 ${k.charge} 发　射程 ${k.range} 米</span>
          <div>${label}</div>
        </button>`
      }).join('')}</div>
      <p>撤离失败会掉落出战武器、防具、子弹、医疗包和背包物资。安全箱和仓库内的物品会保留。</p>
    </div>
    <div class="split storage">
      <section>
        <h3>已撤出物资 ${cash(total)}</h3>
        ${stocked.length?inventory(stocked,Math.max(8,stocked.length),'sell',p.stash):`
          <div class="empty-state">${icon('box')}<b>仓库是空的</b><p>成功撤离后，背包里的物资会存到这里。</p></div>`}
        ${stocked.length?'<p>点击一种物资可出售整组。格子内显示单价。</p>':''}
      </section>
      <section>
        <h3>永久升级</h3>
        ${upgrades.map((u,i)=>{
          const lv=p.levels[i], price=u.prices[lv]
          return `<div class="upgrade">${icon(u.icon)}<div>
            <b>${u.name} <small>Lv.${lv+1}</small></b>
            <p>${u.stat}${u.showValues?' '+u.values[lv]+(price?' → '+u.values[lv+1]:''):''}</p>
            </div>${btn('buy-'+i,price?cash(price):'已满级','upgrade-btn',!price||price>p.money)}</div>`
        }).join('')}
        <p>点击价格升级，下一次行动生效。</p>
      </section>
    </div>
  `,`${btn('gallery','收藏室')}${next}${btn('sell-all','出售全部 '+cash(total),'gold-btn',!stocked.length)}`,'large')
}

function bagGrid(list,capacity,cols,action){
  const layout=pack(list,capacity,cols)
  const cells=Array.from({length:capacity},(_,i)=>
    `<div class="slot" style="grid-column:${i%cols+1};grid-row:${Math.floor(i/cols)+1}"></div>`)
  const packed=list.map((id,i)=>itemCard(id,i,action,0,layout[i]))
  return `<div class="pack-grid" style="--cols:${cols}">${cells.join('')}${packed.join('')}</div>`
}

function securePanel(r){
  return `<div class="secure">
    <h3><span>${icon('lock')}安全箱　${r.secureUsed} / ${secureCapacity} 格</span>${cash(worth(r.secure))}</h3>
    <div class="secure-body">${bagGrid(r.secure,secureCapacity,secureColumns,'retrieve')}
      <p><b>死亡也能带出</b>点「存入」保护物资。点箱内物品可取回背包。</p>
    </div>
  </div>`
}

function discoveries(c){
  const hidden=(c.pending||[]).map((_,i)=>i?
    '<div class="item mystery"><strong>?</strong><b>待搜索</b></div>':
    `<div class="item scanning">${icon('search')}<b>搜索中</b><time id="scan-time"></time></div>`)
  const known=c.items.map((id,i)=>itemCard(id,i,'take'))
  if(!known.length&&!hidden.length)return '<div class="empty-state">'+icon('check')+'物资已取完</div>'
  return '<div class="item-grid">'+known.concat(hidden).join('')+'</div>'
}

function ammoSelector(r){
  const ammo=r.ammunition,loading=r.action?.type==='reload'
  const buttons=ammoGrades.map(({name,color},i)=>{
    const count=ammo.counts[i],active=count>0&&ammo.grade===i
    const state=loading&&r.action.grade===i?'装填中':active?'使用中':count?'切换':'无库存'
    return `<button class="${active?'loaded':''}" style="--tier:${color}" data-action="load-${i}" ${active||!count?'disabled':''}>
      ${name}<b>${count}</b><small>${state}</small>
    </button>`
  }).join('')
  return `<section class="ammo-bag">
    <h3><span>子弹　${ammoCount(ammo)} / ${ammoLimit} 发</span><small>点击切换等级</small></h3>
    <div>${buttons}</div>
  </section>`
}

export function inventoryPanel(r,loot){
  const c=r.opened
  const gear=Object.entries(r.player.gear).map(([slot,part])=>
    `<div style="--tier:${tiers[part.level-1]?.[1]||'#96aab7'}">${gearArt(slot,part.level)}<span>${armor[slot].name}<b>${gearStatus(slot,part)}</b></span></div>`).join('')
  const content=`<section>
    <h3><span>行动背包　${r.used} / ${r.capacity} 格</span>${cash(worth(r.bag))}</h3>
    ${bagGrid(r.bag,r.capacity,columns,loot?'swap':'drop')}
    <p>${loot?'点击背包物品放回。':'点击物品放到脚下，靠近后可以重新拾取。'}背包会自动整理。</p>
    </section>`
  if(!loot)return livePanel('背包管理','pack',`<div class="split find">
      <section>${securePanel(r)}<div class="gear-status">${gear}</div></section>
      <section>${ammoSelector(r)}${content}</section>
    </div>`,
    `<span class="subnote">医疗包 × ${r.player.meds}</span>${btn('back','关闭背包 '+keycap('Esc'),'gold-btn')}`,'bag-only')
  const searching=!!r.searchDuration
  const label=searching?'拾取已发现':c.items.length?'全部拾取':'完成搜索'
  return livePanel('搜索物资','box',`
    <div class="split find">
      <section>
        <h3>${cargoNames[c.kind]}${cash(worth(c.items))}</h3>
        ${discoveries(c)}
        <p>${searching?'逐件搜索，关箱保留进度。':'点击物品拾取。'}批量拾取只放入背包。</p>
        ${securePanel(r)}
        <div class="grade-line">${tiers.map(([name,color])=>`<span style="--tier:${color}">${name}</span>`).join('')}</div>
        <p>越稀有，搜索越久。物品右上角标明占格大小。</p>
      </section>
      ${content}
    </div>
  `,`<span class="subnote">搜索时仍会受到攻击</span>${btn('back','关闭 '+keycap('Esc'))}${btn('all',label+' '+keycap('F'),'gold-btn',searching&&!c.items.length)}`,'large loot')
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
  return panel('放弃本次行动？','exit',`<p>放弃后将丢失${r.kit.name}、剩余 ${ammoCount(r.ammunition)} 发子弹、${r.player.meds} 个医疗包、已穿戴的防具和背包物资。安全箱内的 ${r.secure.length} 件物资会带回仓库。仓库物品、行动币和永久升级会保留。</p>`,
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
      ${inventory(r.secure,0)}
    </div>`:''}
    <h3>${win?'随身装备':'掉落装备'}</h3>
    <div class="carried">
      <span>${icon('bolt')}${r.kit.name}</span>
      <span>${icon('rounds')}子弹 ${ammoCount(r.ammunition)} 发</span>
      <span>${icon('med')}医疗包 ${r.player.meds} 个</span>
      ${Object.entries(r.player.gear).filter(([,part])=>part.level).map(([slot,part])=>
        `<span>${icon(slot)}${part.level} 级${armor[slot].name}${win?part.hp?' · 耐久 '+part.hp:' · 已损坏':''}</span>`).join('')}
    </div>
    <h3>${win?'背包带出':'背包掉落'}　${r.bag.length} 件 ${cash(worth(r.bag))}</h3>
    ${r.bag.length?inventory(r.bag,0):'<p>行动背包为空。</p>'}
    <p>${win?'委托奖励　+'+cash(bonus)+'　可在仓库出售战利品。':'仓库物品、行动币和永久升级均已保留。'}</p>
    ${!win&&canClaimPistol(profile)?`<p class="positive">可免费领取${pistol.name}，附送 ${pistol.charge} 发白弹。</p>`:''}
  `,btn('home','返回大厅')+btn('retry',startLabel(profile,'再次行动'),'gold-btn'),'wide result',false)
}
