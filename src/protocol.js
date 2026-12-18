// 修改不兼容的消息格式时同步更新版本，旧网页会收到刷新提示。
export const protocol=1
export const roomSize=4
export const reconnectSeconds=60
export const tickDuration=1/60
export const inputStep=1/30
export const enemyFields=['x','y','z','base','heading','gait','wind','flash','alert']
export const teamColors=['#63f4d2','#84c8ff','#ffc862','#e1a1ff']

export function callSign(value){
  return typeof value==='string'?value.normalize('NFKC').replace(/[^\p{L}\p{N}_ -]/gu,'').trim().slice(0,12):''
}
export function canStart(team){
  return !team.active&&team.players.length>=2&&team.players.every(p=>p.online&&p.ready)
}

export const nonce=()=>crypto.getRandomValues(new Uint32Array(1))[0]
export const ticket=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,'0')).join('')
export const teamProfileKey='voxel-raid:cooperative:1'
export function loadout(p){
  const {equipped,sidearm,blade,pockets,gear,levels,inspected}=p
  return {equipped,sidearm,blade,pockets,gear,levels,inspected}
}
