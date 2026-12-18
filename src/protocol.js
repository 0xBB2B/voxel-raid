// 客户端与服务器按相同的种子构建地图，碰撞布局和消息格式都需要匹配。
export const protocol=4
export const roomSize=4
export const reconnectSeconds=60
export const tickDuration=1/60
export const frameTicks=3
export const inputStep=1/30
export const enemyFields=['x','y','z','base','heading','gait','wind','flash','alert']

// 公网和局域网通道都保证按序送达。每条变化包含哨兵编号、变化字段的位图和新值，位图 0 表示击毁。
export function enemyChanges(previous,current){
  const changes=[]
  for(let i=0;i<current.length;i++){
    const a=previous[i],b=current[i]
    if(!b){
      if(a)changes.push(i,0)
      continue
    }
    let mask=0
    for(let k=0;k<b.length;k++)if(!a||a[k]!==b[k])mask|=1<<k
    if(!mask)continue
    changes.push(i,mask)
    for(let k=0;k<b.length;k++)if(mask&(1<<k))changes.push(b[k])
  }
  return changes
}
export function applyEnemyChanges(enemies,changes){
  for(let pos=0;pos<changes.length;){
    const i=changes[pos++],mask=changes[pos++]
    if(!Number.isInteger(i)||i<0||i>=enemies.length||!Number.isInteger(mask)||mask<0||mask>=1<<(enemyFields.length+1))throw Error('无效的哨兵状态')
    if(!mask){enemies[i]=null;continue}
    const row=enemies[i]??=[]
    for(let k=0;k<=enemyFields.length;k++)if(mask&(1<<k))row[k]=changes[pos++]
  }
}
export const teamColors=['#63f4d2','#84c8ff','#ffc862','#e1a1ff']

export function callSign(value){
  return typeof value==='string'?value.normalize('NFKC').replace(/[^\p{L}\p{N}_ -]/gu,'').trim().slice(0,12):''
}
export function canStart(team){
  return !team.active&&team.players.length>=2&&team.players.every(p=>p.online&&p.ready)
}

export const nonce=()=>crypto.getRandomValues(new Uint32Array(1))[0]
export const ticket=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,'0')).join('')
export function loadout(p){
  const {equipped,sidearm,blade,pockets,gear,levels,inspected}=p
  return {equipped,sidearm,blade,pockets,gear,levels,inspected}
}
