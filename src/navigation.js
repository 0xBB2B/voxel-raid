import { floorHeight, stairs, station, upper } from './station.js'

// 两层各按一米划格，楼梯连接上下层。路线给出能实际步行通过的拐点。
export function navigation(world){
  const edge=world.edge,span=2*edge+1,area=span*span,total=area*2
  const open=new Uint8Array(total),links=new Int32Array(total)
  const prev=new Int32Array(total),queue=new Int32Array(total)
  const index=(x,z,up=false)=>(up?area:0)+(z+edge)*span+x+edge
  const coords=i=>({x:i%span-edge,z:Math.floor(i%area/span)-edge,y:i>=area?floorHeight:0})
  function fill(x,z,w,d,up,value,pad=0){
    const x1=Math.max(1-edge,Math.ceil(x-w*.5-pad)),x2=Math.min(edge-1,Math.floor(x+w*.5+pad))
    const z1=Math.max(1-edge,Math.ceil(z-d*.5-pad)),z2=Math.min(edge-1,Math.floor(z+d*.5+pad))
    for(let j=z1;j<=z2;j++)for(let i=x1;i<=x2;i++)open[index(i,j,up)]=value
  }
  fill(0,0,edge*2,edge*2,false,1)
  fill(station.x,station.z,station.w,station.d,true,1)
  for(const wall of world.walls){
    const {x,y,z,w,d,h}=wall
    for(const up of [false,true]){
      const ground=up?floorHeight:0
      if(y+h>ground+.001&&y<ground+2.82)fill(x,z,w,d,up,0,.78)
    }
  }
  const landings=stairs.map(s=>{
    fill(s.x,s.z,s.w,s.d,true,0)
    const bottom=index(s.x,s.z+s.d/2+1),top=index(s.x,s.z-s.d/2-1,true)
    links[bottom]=top
    links[top]=bottom
    return {...s,top,bottom}
  })
  const stairAt=p=>landings.find(s=>Math.abs(p.x-s.x)<s.w/2&&Math.abs(p.z-s.z)<s.d/2+1)
  const dirs=[-span,1,span,-1]
  function flood(a,b){
    prev.fill(-1)
    let size=1
    queue[0]=a
    prev[a]=a
    for(let pos=0;pos<size&&prev[b]===-1;pos++){
      const i=queue[pos]
      for(let d=0;d<5;d++){
        const j=d===4?links[i]:i+dirs[d]
        if(open[j]&&prev[j]===-1){
          prev[j]=i
          queue[size++]=j
        }
      }
    }
  }
  // 物资或墙边可能有封闭空格，选取最近的可达站位。
  flood(index(world.spawn.x,world.spawn.z),0)
  for(let i=0;i<total;i++)if(prev[i]===-1)open[i]=0
  function nearest(point){
    const up=upper(point)
    let result=-1,best=Infinity
    for(let n=0;n<=6;n++){
      for(let dx=-n;dx<=n;dx++)for(let dz=-n;dz<=n;dz++){
        if(Math.max(Math.abs(dx),Math.abs(dz))!==n)continue
        const x=Math.round(point.x)+dx,z=Math.round(point.z)+dz
        if(Math.abs(x)>=edge||Math.abs(z)>=edge)continue
        const i=index(x,z,up),d=(x-point.x)**2+(z-point.z)**2
        if(open[i]&&d<best){best=d;result=i}
      }
      if(result>=0)break
    }
    return result
  }
  return (start,goal)=>{
    // 楼梯上的点只能通过上、下平台接入走廊，避免选到侧墙另一边的空格。
    const from=stairAt(start),to=stairAt(goal)
    const position=({x,y,z})=>({x,y,z})
    if(from&&from===to)return [position(start),position(goal)]
    const a=from?(upper(goal)?from.top:from.bottom):nearest(start)
    const b=to?(upper(start)?to.top:to.bottom):nearest(goal)
    if(a<0||b<0||a===b&&!from&&!to)return []
    flood(a,b)
    if(prev[b]===-1)return []
    const path=to?[position(goal)]:[]
    let lastDir=0
    for(let i=b;i!==a;i=prev[i]){
      const dir=i-prev[i]
      if(dir!==lastDir)path.push(coords(i))
      lastDir=dir
    }
    path.push(coords(a))
    if(from)path.push(position(start))
    return path.reverse()
  }
}
