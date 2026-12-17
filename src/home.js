import { badge, icon, coin, landscape, logo } from './art.js'
import { fmt, clockText } from './util.js'
import { ammoCount, ammoGrades, ammoLimit } from './ammo.js'
import { canClaimPistol } from './progress.js'

export const toolButton = (id,symbol,label) => `<button class="tool" data-action="${id}" title="${label}" aria-label="${label}">${icon(symbol)}</button>`

export function ammoEntry(ammo){
  const total=ammoCount(ammo),grade=ammoGrades[ammo.grade]
  return `<button class="ammo-entry" data-action="ammoShop" style="--tier:${total?grade.color:'var(--orange)'}">
    ${icon('rounds')}弹药补给
    <b>${total?'优先 · '+grade.name:'去补充'}</b>
    <span>${total} / ${ammoLimit} 发</span>${icon('next','arrow')}
  </button>`
}

export function startLabel(profile,ready){
  if(!profile.owned[profile.equipped])return canClaimPistol(profile)?'免费领手枪':'选择武器'
  return ammoCount(profile.ammunition)?ready:'补充子弹'
}

export function homeContent(profile,map) {
  const level=1+Math.floor(profile.xp/500)
  return `<div class="vignette"></div>
    <header class="top">
      <button data-action="stats" class="profile" title="查看行动记录">
        ${badge}<div><strong>独行者</strong><b>LV.${String(level).padStart(2,'0')}</b>
        <div class="level"><i style="width:${profile.xp%500/5}%"></i></div></div>
      </button>
      <div class="utilities">
        <button class="wallet med-wallet" data-action="armory" title="前往补给商店购买医疗包" aria-label="医疗包 ${profile.meds} 个，点击购买">${icon('med')}<strong>${profile.meds}</strong></button>
        <button class="wallet" data-action="stash" title="行动币 · 前往仓库">${coin}<strong>${fmt(profile.money)}</strong></button>
        ${toolButton('sound',profile.sound?'sound':'quiet',profile.sound?'关闭声音':'开启声音')}
        ${toolButton('settings','settings','游戏设置')}
        ${document.fullscreenEnabled?toolButton('full',document.fullscreenElement?'small':'full',document.fullscreenElement?'退出全屏':'全屏') : ''}
      </div>
    </header>
    <section class="lobby-menu" aria-label="行动大厅">
      <div class="brand">${logo()}
        <div class="subtitle"><i></i><span>VOXEL RAID</span><i></i></div>
      </div>
      <div class="actions">
        <button class="map-pick" data-action="maps" aria-label="切换地图，当前为${map.name}">
          ${landscape(map.winter,'preview')}
          <div class="map-details">
            <div class="map-title">${icon('pin')} ${map.name}<span class="difficulty ${map.hard?'hard':''}">${map.difficulty}</span></div>
            <div class="map-info">${icon('user')}单人行动<em></em>${icon('time')}${clockText(map.limit)}</div>
          </div>
          ${icon('next','arrow')}
        </button>
        ${ammoEntry(profile.ammunition)}
        <button data-action="start" class="start"><span>${startLabel(profile,'开始行动')}</span><svg viewBox="0 0 36 30" aria-hidden="true"><path d="M0 0h10l11 15-11 15H0l11-15ZM15 0h10l11 15-11 15H15l11-15Z"/></svg></button>
        <div class="secondary">
          <button data-action="stash">${icon('box')}战备仓库</button>
          <button data-action="armory">${icon('vest')}补给商店</button>
          <button data-action="help">${icon('book')}行动指南</button>
        </div>
      </div>
    </section>
    <button data-action="gallery" class="case-link" aria-label="打开收藏室">
      <span class="case-prompt"><strong>${icon('gem')}收藏室</strong><small>点击打开</small></span>
    </button>
    <span class="rotate-hint">${icon('turn')} 拖动旋转角色</span>`
}
