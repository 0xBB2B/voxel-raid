import { btn, panel } from './panels.js'
import { icon, landscape, coin } from './art.js'
import { canStart, roomSize, teamColors } from './protocol.js'
import { maps } from './maps.js'
import { kits, pistol } from './progress.js'
import { fmt } from './util.js'

const escape=value=>String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')

function answerFields(link){
  if(!link.answer)return `<label>房主的邀请串<textarea id="team-code" rows="2" maxlength="24000" placeholder="粘贴以 VR1-I- 开头的邀请串" spellcheck="false"></textarea></label>
    ${btn('team-join','生成回执','',link.busy)}`
  return `<label>回执 · 发给房主后等待连接<textarea id="team-clipboard" rows="2" readonly>${escape(link.answer)}</textarea></label>
    ${btn('team-copy','复制回执','gold-btn')}${btn('team-retry','重新填写')}`
}

export function connectPanel(link){
  const {busy}=link,code=link.mode==='code'
  return panel('好友组队','squad',`
    <div class="team-intro">${landscape(false,'team-art')}<strong>合作突围</strong><span>2–4 人　·　友军免伤</span></div>
    <div class="team-form">
      <nav class="team-modes"><button data-action="team-code" aria-pressed="${code}">公网联机</button>
        <button data-action="team-direct" aria-pressed="${!code}">局域网联机</button></nav>
      ${code?`<label>服务器地址<input id="team-address" type="url" spellcheck="false" autocomplete="off" maxlength="512" placeholder="https://你的服务器域名" value="${escape(link.address)}"></label>`:''}
      <label>行动代号<input id="team-name" maxlength="12" placeholder="给自己取个名字" value="${escape(link.name)}" autocomplete="off" spellcheck="false"></label>
      ${code?`<div class="team-join"><input id="team-code" inputmode="numeric" maxlength="6" aria-label="六位房间号" placeholder="六位房间号" value="${escape(link.entryCode)}" autocomplete="off">
        ${btn('team-join','加入队伍','',busy)}</div>`:answerFields(link)}
      <p>${code?'进度会同步到填写的服务器，请只加入信任的服务器。':'无需外网。请连接同一局域网，每位队友使用一份新邀请。'}与单人共用进度，阵亡也会损失装备。</p>
    </div>`,
    btn('back','返回')+(!link.answer?btn('team-create',busy?'连接中…':'创建房间','gold-btn',busy):''),'connect-panel')
}

export function invitePanel(link){
  return panel('邀请队友','squad',`<div class="team-form">
    <label>1　将这份邀请串发给一名队友<textarea id="team-clipboard" rows="3" readonly>${escape(link.invite)}</textarea></label>
    ${btn('team-copy','复制邀请串','',!link.invite)}
    <label>2　粘贴队友发回的回执<textarea id="team-reply" rows="3" maxlength="24000" placeholder="粘贴以 VR1-A- 开头的回执" spellcheck="false"></textarea></label>
    <p>请保持窗口开启。邀请串只发给信任的队友。</p></div>`,
    btn('back','取消')+btn('team-confirm','确认连接','gold-btn',!link.invite),'connect-panel')
}
export function leavePanel(){
  return panel('关闭房间？','squad','<p>你是房主，离开后所有队员都会断开连接。已经结算的物资会保留。</p>',
    btn('back','留在队伍')+btn('team-close','关闭房间','danger-btn'),'compact')
}

function slot(team,me,i){
  const p=team.players.find(a=>a.id===i)
  const color=teamColors[i]
  if(!p)return `<div class="team-slot vacant"><b>0${i+1}</b><span>等待队员加入</span></div>`
  const status=!p.online?'断线中':p.result==='win'?'已撤离':p.result?'已结束':team.active?'行动中':p.ready?'已准备':'未准备'
  return `<div class="team-slot" style="--member:${color}">
    <b>0${i+1}</b><div><strong>${escape(p.name)}${me.id===i?' · 我':''}</strong>
    <small>${team.host===i?'房主　':''}${p.kit===null?'配装中':(kits[p.kit]||pistol).name}</small></div>
    <span class="${!p.online?'negative':p.ready?'positive':''}">${status}</span>
  </div>`
}

export function roomPanel(link,profile){
  const {team,me}=link
  const host=team.host===me.id
  const ok=canStart(team)
  const locked=me.ready||team.active||!me.online
  const buttons=btn('team-leave',link.host?'关闭房间':'离开队伍')+btn('team-ready',me.ready?'取消准备':'准备',me.ready?'':'gold-btn',team.active)+
    (host?btn('team-start','全队出发',ok?'gold-btn':'',!ok):'')
  const status=team.active?'等待队友结束行动':team.players.length<2?'邀请至少一名好友加入':ok?host?'全员已准备，可以出发':'全员已准备，等待房主出发':'全员准备后由房主出发'
  return panel('小队集结','squad',`
    <div class="team-layout">
      <section class="party">
        <div class="room-code">${link.code?`<span>房间号</span><b>${escape(link.code)}</b>${btn('team-copy','复制')}`:
          '<span>局域网联机</span>'+(host?btn('team-invite',link.busy?'正在生成…':'邀请队友','',link.busy||team.players.filter(p=>p.online).length>=roomSize):'<b>已连接</b>')}</div>
        ${Array.from({length:roomSize},(_,i)=>slot(team,me,i)).join('')}
      </section>
      <section class="team-maps"><h3>行动地点<small>${host?'换图需重新准备':'房主选图'}</small></h3>
        ${maps.map(m=>`<button data-action="team-map-${m.id}" aria-pressed="${m.id===team.map}" ${!host||team.active?'disabled':''}>
          ${landscape(m.winter,'team-map-'+m.id)}<strong>${m.name}</strong><span class="difficulty ${m.hard?'hard':''}">${m.difficulty}</span>
          ${m.id===team.map?icon('check'):''}</button>`).join('')}
        <p>${maps[team.map].hard?'一人拉闸，全队通电。':'撤离点已开放。'}物资共同搜索，每人独立撤离。</p>
      </section>
    </div>
    ${link.code?`<div class="public-invite"><label>邀请链接<input id="team-url" value="${escape(link.inviteURL)}" readonly></label>${btn('team-share','复制邀请链接','invite-btn')}</div>
      <p class="host-note">公网联机 · 服务器运行对局，房主离开后由在线队友接任。</p>`:
      '<p class="host-note">房主请保持游戏在前台。房主离开会结束本局。</p>'}
    <div class="team-stock"><b>共享进度</b><span class="cash">${coin}${fmt(profile.money)}</span>
      <button class="btn team-gallery" data-action="catalog" title="查看藏品" aria-label="查看藏品">${icon('gem')}</button>
      ${btn('stash',icon('box')+'仓库配装','',locked)}${btn('armory',icon('vest')+'补给商店','',locked)}
    </div>`,
    `<p>${status}</p>`+buttons,'team-panel',false,`<span class="positive">${team.players.length} / ${roomSize} 人</span>`)
}

export function waitingPanel(link){
  const manual=!link.code
  return panel('连接中断','squad',`<div class="team-form">
    <p>${manual?'请让房主重新生成邀请串。':'正在自动重连。'}席位保留 60 秒，行动继续。</p>
    ${manual?answerFields(link):''}</div>`,btn('team-leave','退出重连'),'compact',false)
}
