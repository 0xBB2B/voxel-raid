import { random } from './util.js'

const shapes = {
  knife:'<path d="M8 13 19 2h3l-1 6-10 8M5 11l8 8M8 14l-6 6 2 2 6-6"/>',
  gem:'<path d="M2 9l5-6h10l5 6-10 12zM2 9h20M7 3l-1 6 6 12 6-12-1-6M6 9l6-6 6 6"/>',
  lock:'<rect x="4" y="10" width="16" height="12" rx="2"/><path d="M7 10V7a5 5 0 0 1 10 0v3m-5 5v2"/>',
  rounds:'<path d="M3 18V9l2-3 2 3v9zm7 0V6l2-3 2 3v12zm7 0V9l2-3 2 3v9zM3 21h18"/>',
  search:'<circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/>',
  helmet:'<path d="M3 14v-3a9 9 0 0 1 18 0v3H3ZM6 14v5l4 2h4l4-2v-5M8 10h8"/>',
  vest:'<path d="M5 3h4l1 3h4l1-3h4v6l2 3v9H3v-9l2-3zM7 13h10M7 17h10"/>',
  peekLeft:'<path d="M8 21V10h13M17 9V5l-3-3H9M3 7l-2 3 3 2M2 10l5-5"/>',
  peekRight:'<path d="M16 21V10H3M7 9V5l3-3h5M21 7l2 3-3 2M22 10l-5-5"/>',
  sound:'<path d="M3 9h4l5-4v14l-5-4H3zM16 8a5.4 5.4 0 0 1 0 8M19 5a9.5 9.5 0 0 1 0 14"/>',
  quiet:'<path d="M3 9h4l5-4v14l-5-4H3zM16 9l6 6m0-6-6 6"/>',
  settings:'<path d="m9.5 2-.7 2.4L6.6 5.6l-2.4-.5-2.4 4 1.8 1.8v2.2l-1.8 1.8 2.4 4 2.4-.5 2.2 1.2.7 2.4h5l.7-2.4 2.2-1.2 2.4.5 2.4-4-1.8-1.8v-2.2l1.8-1.8-2.4-4-2.4.5-2.2-1.2-.7-2.4z"/><circle cx="12" cy="12" r="3.3"/>',
  full:'<path d="M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5"/>',
  small:'<path d="M9 4v5H4m16 0h-5V4m0 16v-5h5M4 15h5v5"/>',
  pack:'<path d="M9 5V2h6v3M6 5h12l2 3v13H4V8zM8 21v-7h8v7M9 9h6M2 13v5m20-5v5"/>',
  box:'<path d="M2 7h20v13H2zM6 7V4h12v3M2 12h6m8 0h6M6 8v12m12-12v12M10 11h4v3h-4z"/>',
  book:'<path d="M5 3h15v15H6a2 2 0 0 0 0 4h14M4 20V4l1-1M9 3v15M13 8h4m-4 4h3M18 18v4"/>',
  map:'<path d="M2 6l7-3 6 3 7-3v15l-7 3-6-3-7 3zM9 3v15m6-12v15"/>',
  pin:'<path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.8"/>',
  time:'<circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/>',
  squad:'<circle cx="9" cy="7" r="3.4"/><path d="M2 21v-3.5l3.4-4h7.2l3.4 4V21ZM15.5 3.9a3.4 3.4 0 0 1 0 6.6M17 14h1.8L22 18v3h-3"/>',
  user:'<circle cx="12" cy="7.6" r="4"/><path d="M4.5 21v-2.5l3-4H16l3.5 4V21Z"/>',
  next:'<path d="m9 5 7 7-7 7"/>',
  close:'<path d="M5 5l14 14M5 19 19 5"/>',
  turn:'<path d="M8 6 4 9l4 3M5 9a9 4 0 1 1 4 7"/>',
  check:'<path d="m4 13 5 5L21 5"/>',
  target:'<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="2"/><path d="M12 2v4m0 12v4M2 12h4m12 0h4"/>',
  med:'<path d="M8 7V3h8v4M3 7h18v14H3z"/><path fill="currentColor" stroke="none" d="m6 16 8-7 4 4-8 7z"/><path d="m10 13 2 2" stroke="#132930"/>',
  health:'<path fill="currentColor" stroke="none" d="M2 6h2V4h6v2h4V4h6v2h2v7h-2v2h-2v2h-2v2h-2v2h-4v-2H8v-2H6v-2H4v-2H2Z"/>',
  market:'<path d="M4 12v9h16v-9M3 3h18l1 6-2 2h-3l-2-2-2 2h-2L9 9l-2 2H4L2 9zm6 0-.5 6M15 3l.5 6M9 21v-6h6v6"/>',
  rifle:'<path d="M2 9h12v5H6l-4 3zm12 2h8m-5-2v4M8 9V6h4v3M9 14l-1 5M12 14l2 4"/>',
  exit:'<path d="M10 4H3v16h7m5-14 6 6-6 6M7 12h14"/>',
  pause:'<path stroke-width="5" d="M8 6v12m8-12v12"/>',
  reload:'<path d="M3 11a9 9 0 0 1 16-4l2 3m0-6v6h-6m6 3a9 9 0 0 1-16 4l-2-3m0 6v-6h6"/>',
  jump:'<path d="M5 10l7-7 7 7m-7-7v13M4 21h16"/>',
  bolt:'<path d="M14 2 4 14h7l-1 8 10-12h-7Z"/>',
  stats:'<path d="M3 3v18h18M8 16v-5m5 5V7m5 9V4" stroke-width="2.5"/>',
  crown:'<path d="M4 16 2 5l6 4 4-6 4 6 6-4-2 11zM6 20h12"/>',
}
export const icon = (name, cls='') => `<svg aria-hidden="true" class="icon ${cls}" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.1" stroke-linecap="square" stroke-linejoin="round" fill="none">${shapes[name]}</svg>`
export const coin = `<svg class="coin" viewBox="0 0 20 20" aria-label="行动币"><path fill="#b86815" d="M5 1h10v2h2v2h2v11h-2v2h-2v2H5v-2H3v-2H1V5h2V3h2Z"/><path fill="#ffc12b" d="M5 0h10v2h2v2h2v10h-2v2h-2v2H5v-2H3v-2H1V4h2V2h2Z"/><path fill="#ffea78" d="M5 0h10v2H5v2H3v6H1V4h2V2h2Z"/><path fill="#db8116" d="M6 4h8v2h1v6h-2v2H7v-2H5V6h1Z"/><path fill="#ffda42" d="M7 6h6v6H7Z"/></svg>`
export const badge=`<svg viewBox="0 0 44 44" aria-hidden="true"><path fill="#121b22" stroke="#f7c14d" stroke-width="2" d="M3 4h38v26L22 42 3 30Z"/><path fill="#414647" d="M22 6h17v23L22 39Z"/><path d="m8 11 14 7 14-7v6l-14 7-14-7Zm0 10 14 7 14-7v6l-14 7-14-7Z" fill="#ffbf29"/><path d="m22 6 5 4-5 4-5-4Z" fill="#ffedaf"/></svg>`

const glyphs = [
  'M8 0h4.5v1H14v2H21V6.5H10V9H20V19H19V21H11V17H15.5V12.5H9V15.5H8V17H6.5V19H4V20H2V21H0V16.5H2V15H3.5V13H5V10.5H5.5V6.5H0V3H9V1.8H8Z',
  'M2 1H5.7V5.5H7.5V9H5.7V15L7.6 14V17.6L1.5 21H0V16.4L2 15.6V9H0V5.5H2ZM11.8 0H15.5V3H20.5V10H22V13.6H17.5V15H19V16.5H21.5V21H18.5V20H16.5V18.5H15V16.5H13.6V18.5H12V20H10.5V21H7V17.5H9V16H10.5V13.6H8V10H11.8V6.6H9V3H11.8ZM15.5 6.6V10H17V6.6Z',
  'M8 0H13V2H21V7H17V5H4V7H0V2H8ZM5.5 5.5H9V8H7V9.5H2V7.5H5.5ZM12 5.5H15.5V7.5H19V9.5H14V8H12ZM8.5 8.5H12.5V11H21V14H14.5V15.4H16.5V16.5H19V17.4H21V21H17V20H14.5V18.7H12.5V17.2H11V16H10V17.2H8.5V18.7H6.5V20H4V21H0V17.4H2V16.5H4.5V15.4H6.5V14H0V11H8.5Z',
  'M0 0H21V21H0ZM3.5 3.3V17.7H17.5V3.3ZM8.4 4H12V5H16V7.4H12V8.6H16.2V11H12V12H16.2V16.4H13.4V14.2H12V17H8.4V14.2H4.9V12H8.4V11H4.9V8.6H8.4V7.4H5V5H8.4Z'
]

export function logo() {
  const rr = random(9386)
  const defs = glyphs.map((d,i)=>`<path id="word${i}" fill-rule="evenodd" d="${d}"/>`).join('')
  const words = glyphs.map((_,i)=>`<use href="#word${i}" x="${i*23}" fill="url(#${i<2?'ice':'gold'})"/>`).join('')
  const shading = glyphs.map((_,i)=>`<use href="#word${i}" x="${i*23}" fill="${i<2?'#627582':'#8f3f05'}"/>`).join('')
  let weather=''
  for(let i=0;i<103;i++) {
    const x=Math.floor(rr()*91),y=Math.floor(rr()*21)
    weather+=`<rect x="${x}" y="${y}" width="${rr()>.55?1:2}" height="${rr()>.74?1.4:.8}" fill="${i%2?'#fff':'#744327'}" opacity="${i%2?.18:.105}"/>`
  }
  return `<svg class="wordmark" viewBox="-3 -2 98 29" role="img" aria-label="方块突围">
    <defs>${defs}
    <linearGradient id="ice" x2="0" y2="1"><stop stop-color="#ffffff"/><stop offset=".49" stop-color="#fffef5"/><stop offset="1" stop-color="#d8e2e7"/></linearGradient>
    <linearGradient id="gold" x2="0" y2="1"><stop stop-color="#ffe06b"/><stop offset=".48" stop-color="#ffc532"/><stop offset="1" stop-color="#ff9716"/></linearGradient>
    <clipPath id="title-clip">${glyphs.map((_,i)=>`<use href="#word${i}" clip-rule="evenodd" x="${i*23}"/>`).join('')}</clipPath></defs>
    <g transform="translate(2 0) skewX(-6)">
      <g stroke="#111a20" stroke-width="2.35" stroke-linejoin="miter">
        <g transform="translate(0 3.3)">${shading}</g><g transform="translate(0 1.6)">${shading}</g>${shading}
      </g>
      <g transform="translate(0 2.1)">${shading}</g><g transform="translate(0 1)">${shading}</g>
      ${words}
      <g clip-path="url(#title-clip)">${weather}
        <path stroke="#fff" opacity=".6" stroke-width=".7" d="M0 .4h92M0 3.4h21M23 5.4h8m15-3h21"/>
      </g>
    </g>
  </svg>`
}

export function landscape(winter, id) {
  const rand=random(winter?92:87)
  const colors=winter?['#faab78','#ffda9b','#9b7c8f','#705c7a','#494760','#323b51','#1c293c']:
    ['#469abe','#b4e6e5','#7fb0ba','#5d8e97','#356c68','#24504c','#152f31']
  const p=colors
  let art=''
  for(let i=0;i<5;i++){
    const x=Math.floor(rand()*460),y=rand()*26+2
    art+=`<path fill="#fff" opacity=".64" d="M${x} ${y}h39v3h22v4h-79v-4h18z"/>`
  }
  for(let j=0;j<3;j++){
    let d='M0 120'
    for(let i=0;i<62;i++) {
      const y=24+j*16+Math.round((Math.sin(i*.34+j*.9)*9+Math.cos(i*.62)*5+9*rand())/3)*3
      d+=' V'+y+'h8'
    }
    art+=`<path fill="${p[2+j]}" d="${d}V120Z"/>`
  }
  for(let j=0;j<2;j++){
    for(let i=0;i<33;i++){
      const x=rand()*486,y=65+j*19+Math.sin(x*.03)*6,s=rand()*.75+.37
      art+=`<path transform="translate(${x} ${y}) scale(${s})" d="M-3 -36h6v6h3v5H4v3h5v6H6v2h7v8H2V2h-4v-8h-11v-8h7v-2h-3v-6h5v-3H-6v-5h3Z" fill="${p[5+j]}"/>`
    }
    art+=`<path fill="${p[5+j]}" d="M0 ${62+j*18}h488v45H0Z"/>`
  }
  const building=winter?
    `<path fill="#273244" d="M280 67V38h22V19h6v22h30V31h10v13h12v22Z"/><path fill="#e8e9ed" d="M291 33h23v4h-23zM318 39h32v5h-32z"/><path fill="#ffac27" d="M291 49h8v5h-8zm14 0h8v5h-8Zm14 0h8v5h-8Z"/>` :
    `<g transform="translate(309 13)"><path fill="none" stroke="#243841" stroke-width="3" d="M4 56V23l20 29V24L4 49"/><path fill="#273a3c" d="M1 9h27v18H1zM-4 24h36v4H-4ZM6 10V0h1v10m12 0V-4h1v14Z"/><path fill="#cf491d" d="M-2 8h32v4H-2zm22-12h10v6H20z"/><path fill="#fff1a8" d="M4 14h5v4H4zm8 0h5v4h-5zm8 0h5v4h-5z"/></g>`
  return `<svg class="landscape" viewBox="0 0 452 95" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs><linearGradient id="${id}" x2="0" y2="1"><stop stop-color="${p[0]}"/><stop offset=".65" stop-color="${p[1]}"/></linearGradient></defs><path fill="url(#${id})" d="M0 0h452v95H0z"/>${art}${building}</svg>`
}
