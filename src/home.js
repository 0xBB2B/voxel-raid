import { badge, icon, coin, landscape, logo } from './art.js'
import { fmt, clockText } from './util.js'
import { ammoCount, carriedAmmo, carriedMeds } from './ammo.js'
import { canClaimPistol } from './progress.js'

export const toolButton = (id,symbol,label) => `<button class="tool" data-action="${id}" title="${label}" aria-label="${label}">${icon(symbol)}</button>`

export function startLabel(profile,ready){
  if(profile.equipped<0||!ammoCount(carriedAmmo(profile)))return canClaimPistol(profile)?'领手枪出战':'手枪出战'
  return ready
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
        <button class="wallet med-wallet" data-action="stash" title="整理口袋" aria-label="医疗包 ${carriedMeds(profile)} 个，点击配装">${icon('med')}<strong>${carriedMeds(profile)}</strong></button>
        <div class="wallet" title="行动币">${coin}<strong>${fmt(profile.money)}</strong></div>
        ${toolButton('help','book','行动指南')}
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
        <button data-action="start" class="start"><span>${startLabel(profile,'开始行动')}</span><svg viewBox="0 0 36 30" aria-hidden="true"><path d="M0 0h10l11 15-11 15H0l11-15ZM15 0h10l11 15-11 15H15l11-15Z"/></svg></button>
        <div class="lobby-doors">
          <button class="shop-link" data-action="armory">${icon('market')}补给商店</button>
          <button class="shop-link team-link" data-action="coop">${icon('squad')}好友组队</button>
        </div>
      </div>
    </section>
    <button data-action="stash" class="case-link" aria-label="打开仓库">
      <span class="case-prompt"><strong>${icon('box')}仓库</strong><small>点击打开</small></span>
    </button>
    <button data-action="loadout" class="rotate-hint">${icon('turn')} <span>拖动旋转 · </span>查看装备</button>
    <button data-action="gallery" class="room-link" aria-label="进入收藏室">${icon('next')}<span>收藏室</span></button>`
}
