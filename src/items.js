const dark='#182430', steel='#526478', gleam='#d3ebf6',gold='#ffb72b',mint='#78f5c9',blue='#71c3ff'
const box=(x,y,w,h,c)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}"/>`
const sprite=(parts)=>parts.map(p=>box(...p)).join('')
const coil=sprite([[3,4,14,12,dark],[2,3,4,14,steel],[14,3,4,14,steel],[2,3,4,3,gleam],[14,3,4,3,gleam],
  [6,5,8,10,'#a1552b'],[6,6,8,3,'#fcaa4c'],[6,12,8,2,'#d68131'],[5,5,1,10,dark],[8,5,1,10,'#b35d21'],[11,5,1,10,'#b35d21']])
const plate=(x,y)=>sprite([[x,y,12,7,dark],[x+1,y+1,10,4,steel],[x+1,y+1,10,1,gleam],[x+2,y+2,2,2,'#859aa5'],[x+9,y+3,1,1,dark]])
const battery=(x,y)=>sprite([[x+1,y,4,2,gleam],[x,y+2,6,12,dark],[x+1,y+2,4,11,steel],[x+1,y+3,4,5,'#38b977'],[x+2,y+4,2,3,mint],[x+1,y+10,4,1,gleam]])
const material={
  tide:sprite([[8,2,4,3,blue],[6,5,8,10,'#215abe'],[5,8,10,5,blue],[8,4,3,9,'#70f7ff'],[9,5,1,5,'#fff'],[3,8,2,7,gleam],[15,8,2,7,gleam],[5,14,10,2,steel],[8,16,4,2,gold]]),
  heart:sprite([[3,3,6,2,gold],[11,3,6,2,gold],[1,5,18,6,gold],[3,5,14,6,'#ca1338'],[4,4,4,6,'#ff5367'],[12,4,4,5,'#fb315b'],[4,6,3,2,'#ffe9eb'],[3,10,14,3,'#c71d33'],[5,13,10,2,'#a50d31'],[7,15,6,2,'#860e26'],[9,7,1,11,gold]]),
  crown:sprite([[2,6,3,10,gold],[15,6,3,10,gold],[5,8,10,8,gold],[8,4,4,8,'#ffe08a'],[2,12,16,3,'#ad4128'],[8,10,4,5,'#23cf8b'],[9,10,2,2,mint],[1,4,4,3,gleam],[15,4,4,3,gleam],[8,2,4,2,gold],[2,16,16,2,'#ffda66']]),
  pulse:sprite([[4,1,10,5,steel],[2,4,14,13,gleam],[4,6,10,6,dark],[5,8,8,1,mint],[8,7,1,4,mint],[4,13,6,2,steel],[12,13,2,2,'#fb5b33'],[2,16,14,2,'#f2762f'],[16,7,2,8,steel]]),
  coil,steel:plate(6,4)+plate(4,7)+plate(2,10),
  oil:sprite([[4,1,5,2,steel],[4,3,12,3,dark],[2,6,16,12,dark],[3,6,14,11,'#b05925'],[4,4,4,7,'#dc7e2b'],
    [10,4,5,2,'#899daa'],[3,9,14,6,'#dc7e2b'],[9,8,2,2,'#ffc74b'],[8,10,4,2,gold],[7,12,6,2,gold]]),
  battery:battery(3,2)+battery(11,4),
  radio:sprite([[3,5,14,14,dark],[5,1,2,6,steel],[12,3,3,2,gleam],[4,6,12,12,steel],
    [5,7,10,5,dark],[6,8,8,3,'#289171'],[7,9,4,1,mint],[5,13,3,3,gleam],[10,13,5,1,dark],[10,15,5,1,dark]]),
  drive:sprite([[4,1,12,18,dark],[5,2,10,15,steel],[5,2,10,1,gleam],[6,4,8,7,'#9dcdea'],[7,5,4,1,dark],[7,7,6,2,'#468cbb'],[6,13,2,1,blue],[10,13,4,1,dark],[7,16,6,2,gold]]),
  lens:sprite([[5,2,10,16,dark],[2,5,16,10,dark],[4,4,12,12,steel],[6,4,8,12,'#377ddb'],[4,6,12,8,'#377ddb'],
    [6,6,8,8,'#234576'],[6,6,6,2,blue],[6,8,2,3,blue],[6,6,3,2,gleam],[13,10,1,3,'#89e6ff']]),
  chip:Array.from({length:4},(_,k)=>box(5+3*k,1,1,18,gold)+box(1,5+3*k,18,1,gold)).join('')+
    sprite([[3,3,14,14,dark],[4,4,12,12,'#7053ac'],[6,6,8,8,'#413560'],[7,7,6,6,'#b284ee'],[7,7,5,2,'#dfc3ff'],[12,11,1,2,'#882fbd']]),
  crystal:sprite([[6,6,9,11,'#7c39b5'],[8,2,5,15,'#9a51d0'],[10,1,2,16,'#c36fff'],[6,5,3,8,'#dcadff'],[4,8,2,7,'#b86bec'],[14,7,3,9,'#bf83ff'],[15,5,3,7,'#e3b6fc'],[5,15,11,2,'#8644c0'],[7,17,6,2,'#492d82'],[8,4,2,3,'#ffedff']]),
  bullion:sprite([[2,10,16,7,'#a65919'],[4,7,12,8,'#e8871a'],[6,5,9,9,gold],[4,8,10,5,'#ffe055'],[3,11,10,3,'#ffbb13'],[6,5,8,2,'#fff5b8'],[7,8,5,1,'#d68f23'],[13,10,3,4,'#dc7d12'],[5,12,2,2,'#fffcbe']]),
  core:sprite([[6,1,8,18,'#a1242f'],[3,3,14,14,'#ff5143'],[1,6,18,8,'#fd4e46'],[4,4,12,12,'#ac192e'],[6,6,8,8,'#ff670e'],[7,7,6,6,'#ffffb7'],
    [8,2,4,16,'#ff924b'],[2,8,16,4,'#ff924b'],[7,7,6,6,'#fff5b2'],[9,9,2,2,'#fff'],[4,4,2,2,'#fff0bb'],[14,14,2,2,'#fff0bb']])
}
export function itemArt(name) {
  return `<svg class="loot-art" viewBox="0 0 20 20" shape-rendering="crispEdges" aria-hidden="true">${material[name]}</svg>`
}

export const ammoArt=`<svg class="gear-art" viewBox="0 0 20 20" shape-rendering="crispEdges" aria-hidden="true">
  ${[2,8,14].map(x=>sprite([[x,4,4,13,dark],[x+1,2,2,3,'currentColor'],[x,4,4,7,'currentColor'],
    [x,5,1,5,'white'],[x,12,4,4,steel],[x,12,1,4,gleam],[x,17,4,1,'currentColor']])).join('')}
  <path fill="#000" opacity=".24" d="M5 4h1v7H5zm6 0h1v7h-1zm6 0h1v7h-1z"/>
</svg>`

export function gearArt(slot,level){
  const paint='currentColor'
  const helmet=sprite([[3,5,14,12,dark],[1,8,18,7,dark],[6,2,8,7,steel],[4,3,12,7,steel],
    [2,6,16,4,steel],[4,4,9,2,'#8194a3'],[3,6,4,2,gleam],[2,8,16,2,paint],[5,11,10,4,'#502f1f'],
    [5,11,10,3,gold],[6,11,4,1,'#fff5bc'],[2,11,2,5,steel],[16,11,2,5,steel],[6,16,8,2,dark],[8,15,4,2,steel]])
  const vest=sprite([[3,2,4,15,steel],[13,2,4,15,steel],[2,7,16,10,dark],[4,4,2,4,paint],[14,4,2,4,paint],
    [5,6,10,7,steel],[6,7,8,2,'#879cab'],[7,8,6,1,gleam],[4,11,12,2,paint],[4,14,3,4,steel],
    [8,14,4,4,steel],[13,14,3,4,steel],[4,14,3,1,'#95a7b6'],[8,14,4,1,'#95a7b6'],[13,14,3,1,'#95a7b6']])
  const detail=level>=3?box(8,slot==='helmet'?4:6,4,3,dark)+box(9,slot==='helmet'?5:7,2,1,paint):''
  const sides=level>=5?box(1,10,2,5,paint)+box(17,10,2,5,paint):''
  return `<svg class="gear-art" viewBox="0 0 20 20" shape-rendering="crispEdges" aria-hidden="true">${slot==='helmet'?helmet:vest}${detail}${sides}</svg>`
}
