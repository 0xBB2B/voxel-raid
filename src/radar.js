import { teamColors } from './protocol.js'
import { clamp, distance, TAU } from './util.js'
import { emptyCache } from './raid.js'
import { station, stairs, upper, inStation, floorHeight } from './station.js'

function marker(g,x,y,r,c,shape='circle',text) {
  g.save()
  g.translate(x,y)
  if(shape==='gem')g.rotate(Math.PI*.25)
  g.strokeStyle='#0d1a26'
  g.lineWidth=Math.max(1.4,r*.29)
  g.fillStyle=c
  g.beginPath()
  if(shape==='circle')g.arc(0,0,r,0,TAU)
  else g.rect(-r,-r,2*r,2*r)
  g.fill();g.stroke()
  if(text) {
    g.fillStyle='#10241f'
    g.font='900 '+(r*1.28)+'px Arial'
    g.textAlign='center';g.textBaseline='middle'
    g.fillText(text,0,1)
  }
  g.restore()
}
export class Radar {
  constructor(raid) {
    this.raid=raid
    const w=raid.world
    const canvas=this.base=document.createElement('canvas')
    canvas.width=canvas.height=1024
    const g=canvas.getContext('2d')
    const dim=w.edge*2
    g.scale(1024/dim,1024/dim)
    g.translate(w.edge,w.edge)
    g.fillStyle=w.map.winter?'#465569':'#2d4843'
    g.fillRect(-w.edge,-w.edge,dim,dim)
    for(const s of w.roads) {
      g.fillStyle=w.map.winter?'#727b88':'#6d7056'
      g.fillRect(s.x-s.w/2,s.z-s.d/2,s.w,s.d)
    }
    for(const s of [...w.buildings,station]) {
      g.fillStyle='#49545a'
      g.fillRect(s.x-s.w/2,s.z-s.d/2,s.w,s.d)
    }
    for(const s of w.walls) {
      if(s.y>1||s.type==='chest')continue
      const palette={tree:'#1c3534',rock:'#253836',container:'#283139',barricade:'#c0a477'}
      g.fillStyle=palette[s.type]||'#9eaba7'
      if(s.type==='tree') {
        g.fillStyle=w.map.winter?'#263948':'#18362f'
        g.beginPath();g.arc(s.x,s.z,s.w*2.6,0,TAU);g.fill()
        g.fillStyle=w.map.winter?'#354456':'#264239'
      }
      g.fillRect(s.x-s.w/2,s.z-s.d/2,s.w,s.d)
      if(s.type==='container') {
        g.fillStyle='#525e5f'
        g.fillRect(s.x-s.w/2+.26,s.z-s.d/2+.26,s.w-.52,s.d-.52)
      }
    }
    for(let i=-w.edge;i<=w.edge;i+=w.edge/5) {
      g.fillStyle='#e1f3ff1e'
      g.fillRect(i,-w.edge,.15,dim)
      g.fillRect(-w.edge,i,dim,.15)
    }
    this.interior=w.walls.filter(s=>['partition','facade','cabinet','reception','stairSide'].includes(s.type))
  }
  route(){
    const r=this.raid,p=r.player
    const goal=r.waypoint||(r.powered?r.world.exits[0]:r.world.lever)
    const key=[Math.round(p.x),Math.round(p.z),upper(p),goal.x,goal.z,goal.y].join(',')
    if(this.key!==key){
      this.key=key
      this.path=r.route(p,goal)
    }
    return this.path
  }
  draw(canvas,big=false) {
    const n=canvas.width
    const g=canvas.getContext('2d'),r=this.raid,p=r.player,w=r.world
    const layer=big?r.mapLayer:inStation(p)?(upper(p)?2:1):0
    const span=big?(layer?48:w.edge*2):layer?34:53
    const scale=n/span
    const border=w.edge-span/2
    const X=x=>n/2+(x-(big&&layer?station.x:clamp(p.x,-border,border)))*scale
    const Z=z=>n/2+(z-(big&&layer?station.z:clamp(p.z,-border,border)))*scale
    g.fillStyle='#142026'
    g.fillRect(0,0,n,n)
    const size=scale*w.edge*2
    g.drawImage(this.base,X(-w.edge),Z(-w.edge),size,size)
    if(layer){
      const base=layer===2?floorHeight:0
      const fill=(s,color)=>{
        g.fillStyle=color
        g.fillRect(X(s.x-s.w/2),Z(s.z-s.d/2),s.w*scale,s.d*scale)
      }
      fill(station,'#324653')
      for(const wall of this.interior){
        if(wall.y<=base&&wall.y+wall.h>base)fill(wall,wall.type==='cabinet'?'#19252c':'#98b0ba')
      }
      for(const s of stairs){
        fill(s,'#80633a')
        for(let j=0;j<9;j++){
          g.fillStyle='#f9c7638a'
          g.fillRect(X(s.x-s.w*.5),Z(s.z+j-4),scale*s.w,scale*.15)
        }
      }
      if(big){
        g.textAlign='center'
        g.fillStyle='#fff'
        g.font='bold '+n*.042+'px sans-serif'
        g.fillText(r.map.stationName+'   '+layer+'F',n/2,n*.097)
        g.font='bold '+n*.032+'px sans-serif'
        g.fillText(layer===1?'南门　·　大厅两侧可上楼':'供电室　·　北廊两侧可下楼',n/2,n*.927)
      }
    }
    const path=this.route()
    g.save()
    g.lineJoin='round';g.lineCap='round'
    g.lineWidth=big?4:3.4;g.strokeStyle=r.waypoint?'#79ddff':r.powered?'#68ffc6':'#ffd465'
    g.setLineDash(big?[10,9]:[6,7])
    g.beginPath()
    for(let i=1;i<path.length;i++){
      const a=path[i-1],b=path[i]
      if(layer&&upper(a)===upper(b)&&upper(a)!==(layer===2))continue
      g.moveTo(X(a.x),Z(a.z));g.lineTo(X(b.x),Z(b.z))
    }
    g.stroke()
    g.restore()
    if(layer)for(const s of stairs){
      marker(g,X(s.x),Z(s.z),n*(big?.031:.041),'#ffcd62','rect',layer===1?'↑':'↓')
    }
    if(big&&!layer){
      g.textAlign='center'
      g.font='bold '+n*.023+'px sans-serif'
      g.fillStyle='#fff';g.strokeStyle='#0d161f';g.lineWidth=5;g.lineJoin='round'
      for(const s of w.sectors){
        const y=Z(s.z)-(s.name===r.map.stationName?n*.108:n*.037)
        g.strokeText(s.name,X(s.x),y)
        g.fillText(s.name,X(s.x),y)
      }
    }
    for(const c of r.caches) {
      if(emptyCache(c)||(layer&&upper(c)!==(layer===2)))continue
      const rare=c.kind==='safe'||c.kind==='elite'
      marker(g,X(c.x),Z(c.z),big?n*(layer?.014:.007):n*.018,c.kind==='boss'?'#ffae38':rare?'#f39eff':'#ffcf41','gem')
    }
    if(!big)for(const e of r.enemies) {
      if(e.hp>0&&e.alert>0&&(!layer||Math.abs(e.base-p.y)<2.3))marker(g,X(e.x),Z(e.z),n*(e.boss?.028:.018),e.boss?'#ffa825':'#ff6151')
    }
    for(const e of w.exits) {
      const color=r.powered?'#69ffbf':'#becad4'
      g.fillStyle=color+'42';g.strokeStyle=color;g.lineWidth=.36*scale
      g.beginPath();g.arc(X(e.x),Z(e.z),e.radius*scale,0,TAU);g.fill();g.stroke()
      marker(g,X(e.x),Z(e.z),big?n*.019:n*.042,color,'rect',e.code)
    }
    if(!r.powered&&layer!==1){
      marker(g,X(w.lever.x),Z(w.lever.z),big?n*.022:n*.05,'#ffc535','rect','闸')
    }
    if(r.waypoint&&(!layer||upper(r.waypoint)===(layer===2))){
      const x=X(r.waypoint.x),y=Z(r.waypoint.z)
      if(r.waypoint.exit){
        g.strokeStyle='#62ccff';g.lineWidth=3
        g.beginPath();g.arc(x,y,n*(big?.037:.079),0,TAU);g.stroke()
      }else marker(g,x,y,n*(big?.015:.038),'#62ccff','gem')
    }
    for(const a of r.teammates||[]){
      if(a.result||layer&&upper(a)!==(layer===2))continue
      marker(g,X(a.x),Z(a.z),n*(big?.014:.036),a.online?teamColors[a.id]:'#a3abb1','rect',String(a.id+1))
    }
    if(layer&&upper(p)!==(layer===2))return
    g.save()
    g.translate(X(p.x),Z(p.z))
    g.rotate(p.yaw)
    const s=n*(big?.02:.061)
    const gradient=g.createLinearGradient(0,0,0,-s*4.7)
    gradient.addColorStop(0,'#fffacb9c');gradient.addColorStop(1,'#fffacb00')
    g.fillStyle=gradient
    g.beginPath();g.moveTo(0,0);g.lineTo(-s*3.6,-s*4.7);g.lineTo(s*3.6,-s*4.7);g.fill()
    g.fillStyle='white';g.strokeStyle='#0c1923';g.lineWidth=.2*s
    g.beginPath();g.moveTo(0,-s);g.lineTo(s*.75,s);g.lineTo(0,.59*s);g.lineTo(-.75*s,s);g.closePath()
    g.fill();g.stroke();g.restore()
  }
  setTarget(u,v) {
    const r=this.raid,w=r.world
    const layer=r.mapLayer,half=layer?24:w.edge
    let point={x:(clamp(u,0,1)*2-1)*half,y:layer===2?floorHeight:0,z:(clamp(v,0,1)*2-1)*half+(layer?station.z:0)}
    if(layer&&!inStation(point))return
    const icons=[...w.exits,...r.caches.filter(c=>!emptyCache(c)&&(!layer||upper(c)===(layer===2)))]
    if(!r.powered&&layer!==1)icons.unshift(w.lever)
    const icon=icons.find(c=>distance(c,point)<(layer?1.4:3.6))
    if(icon)point={x:icon.x,y:icon.y||0,z:icon.z,exit:icon.code}
    r.waypoint=r.waypoint&&upper(point)===upper(r.waypoint)&&distance(point,r.waypoint)<1.5?null:point
  }
}
