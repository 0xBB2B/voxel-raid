import { callSign, nonce, protocol, reconnectSeconds, ticket } from './protocol.js'
import { directLink, pipe, rendezvous } from './team-rtc.js'
import { TeamHost } from './team-host.js'

const nameKey='voxel-raid:call-sign'
const tabKey='voxel-raid:team-tab'
const errors={
  'peer-unavailable':'找不到房间，请检查六位房间号',
  'unavailable-id':'房间号已占用，请重新创建',
  'network':'房间号服务连接失败，可尝试邀请串直连',
  'webrtc':'无法直接连到对方，请检查双方网络',
  'browser-incompatible':'此浏览器不支持直连，请换用新版浏览器'
}
export class TeamLink {
  constructor(receive){
    this.receive=receive
    this.name=''
    this.mode='code'
    this.attempt=0
    this.links=new Set()
    this.code=''
    this.entryCode=''
    this.invite=''
    this.answer=''
    this.busy=false
    this.dropped=false
    this.host=this.team=this.peer=this.guest=null
    try{
      this.name=callSign(localStorage.getItem(nameKey))
      const session=JSON.parse(sessionStorage.getItem(tabKey))
      if(session&&Date.now()-session.at<reconnectSeconds*1000){
        this.token=session.token
        this.entryCode=session.code
      }
    }catch{/* 存储受限时使用当前页面的临时身份。 */}
    this.token??=ticket()
  }
  get me(){return this.team?.players.find(p=>p.id===this.id)}
  send(type,data){
    if(this.host){
      const me=this.host.members.get(0)
      this.host.receive(me,me.link,type,data)
    }else if(!this.dropped)this.guest?.send(type,data)
  }
  accept(type,data){
    if(type==='joined'){
      clearTimeout(this.timeout)
      clearTimeout(this.dropTimer)
      this.busy=false
      this.dropped=false
      this.id=data.id
      this.room=data.room
      this.invite=this.answer=''
      this.direct=null
      if(this.id){
        const remember=()=>{
          if(this.dropped)return
          this.send('ping',performance.now())
          try{sessionStorage.setItem(tabKey,JSON.stringify({token:this.token,code:this.code,at:Date.now()}))}catch{}
        }
        clearInterval(this.timer)
        this.timer=setInterval(remember,3000)
        remember()
      }
      return
    }
    if(type==='pong'){
      if(Number.isFinite(data))this.ping=Math.max(0,Math.round(performance.now()-data))
      return
    }
    if(type==='reject'||type==='closed')return this.fail(String(data))
    if(!this.room)return
    if(type==='team'){
      if(!Array.isArray(data?.players)||data.players.length>4||!data.players.some(m=>m.id===this.id))return
      this.team=data
    }else if(!['frame','begin'].includes(type))return
    this.receive(type,data)
  }
  connect(name,mode,code,map){
    if(this.busy||this.room&&!this.dropped)return
    if(typeof RTCPeerConnection!=='function')return this.receive('notice',errors['browser-incompatible'])
    this.name=callSign(name)
    if(!this.name)return this.receive('notice','请输入行动代号，可用中文、字母或数字')
    try{localStorage.setItem(nameKey,this.name)}catch{}
    if(this.mode==='direct'){
      this.code=''
      if(mode==='create')return this.openHost(map)
      return this.handshake('answer',code)
    }
    if(mode==='join'&&!/^\d{6}$/.test(code))return this.receive('notice','请输入六位房间号')
    this.entryCode=code
    this.code=mode==='create'?String(100000+nonce()%900000):code
    this.busy=true
    this.receive('connecting')
    this.signal(mode==='create',map)
  }
  async signal(host,map){
    const attempt=++this.attempt
    const current=()=>this.attempt===attempt
    const error=type=>{
      if(!current())return
      if(this.room&&!this.dropped){
        if(host&&!this.peer?.open)this.receive('notice','房间号暂时离线，已加入的队友可以继续行动')
        return
      }
      if(this.dropped&&Date.now()<this.retryUntil)return this.retry()
      this.fail(errors[type]||'房间号服务暂不可用，可以改用邀请串直连')
    }
    clearTimeout(this.timeout)
    this.timeout=setTimeout(()=>error('network'),this.dropped?7500:15000)
    try{
      const peer=await rendezvous(this.code,host,{
        connected:()=>!!this.guest,
        ready:()=>{
          if(!current())return
          clearTimeout(this.timeout)
          if(!this.host)this.openHost(map)
        },
        open:(channel,close)=>{
          if(!current())return close()
          this.attach(channel,close,host)
        },
        disconnected:p=>{
          if(!current()||!this.room||this.dropped)return
          clearTimeout(this.signalRetry)
          this.signalRetry=setTimeout(()=>{
            if(current()&&p.disconnected&&!p.destroyed)p.reconnect()
          },2300)
        },
        error
      })
      if(current())this.peer=peer
      else peer.destroy()
    }catch{error('network')}
  }
  openHost(map){
    const local={send:(type,data)=>this.accept(type,structuredClone(data))}
    this.host=new TeamHost(local,this.name,map)
    let previous=performance.now()
    this.timer=setInterval(()=>{
      const now=performance.now()
      this.host?.update((now-previous)/1000)
      previous=now
    },1000/60)
  }
  async handshake(action,text){
    if(this.busy)return
    if(action==='confirm'&&!this.direct)return this.receive('notice','请重新生成邀请')
    this.busy=true
    const hosting=!!this.host
    if(action!=='confirm'){
      this.cancelDirect()
      const direct=this.direct=directLink((channel,close)=>{
        if(this.direct!==direct)return close()
        this.attach(channel,close,hosting)
      },()=>{
        if(this.direct!==direct)return
        this.cancelDirect()
        this.receive('directError','连接失败，请确认双方在同一局域网，再生成新邀请')
      })
    }
    const direct=this.direct
    this.receive('connecting')
    try{
      if(action==='confirm'){
        await direct.confirm(text)
        if(this.direct===direct)this.receive('notice','正在等待队友连接')
      }else{
        const value=await direct[action](text)
        if(this.direct!==direct)return
        this[action]=value
        this.receive('exchange')
      }
    }catch(e){
      if(this.direct!==direct)return
      if(action!=='confirm')this.cancelDirect()
      this.receive('directError',e.message?.startsWith('请')||e.message?.startsWith('回执')?e.message:'无法建立直连，请核对邀请串和网络')
    }finally{
      this.busy=false
      this.receive('idle')
    }
  }
  cancelDirect(){
    this.direct?.close()
    this.direct=null
    this.invite=this.answer=''
  }
  attach(channel,close,hosting){
    if(!hosting&&this.guest)return close()
    let member
    const timeout=setTimeout(()=>{if(hosting&&!member)link.close()},5000)
    const link=pipe(channel,close,(type,data)=>{
      if(!hosting)return this.accept(type,data)
      if(!member){
        if(type!=='hello')return link.close()
        member=this.host?.join(link,data)
        if(!member)return setTimeout(()=>link.close(),200)
        if(!this.code){
          this.direct=null
          this.invite=''
          this.receive('connected')
        }
      }else this.host?.receive(member,link,type,data)
    },()=>{
      clearTimeout(timeout)
      this.links.delete(link)
      if(hosting){
        if(member)this.host?.leave(member,link)
      }else if(this.guest===link){
        this.guest=null
        if(this.room)this.drop()
        else this.fail('房主未响应，请重新加入')
      }
    },hosting)
    this.links.add(link)
    if(!hosting){
      this.guest=link
      link.send('hello',{name:this.name,protocol,token:this.token})
    }
  }
  drop(){
    if(!this.dropped){
      this.dropped=true
      this.retryUntil=Date.now()+reconnectSeconds*1000
      this.receive('drop')
      this.dropTimer=setTimeout(()=>{if(this.dropped)this.fail('重连超时，已离开小队')},reconnectSeconds*1000)
    }
    if(this.code)this.retry()
  }
  retry(){
    this.attempt++
    clearTimeout(this.timeout)
    const guest=this.guest
    this.guest=null
    guest?.close()
    this.peer?.destroy()
    this.peer=null
    this.timeout=setTimeout(()=>this.signal(false),1500)
  }
  fail(message){
    const connected=!!this.room
    this.leave()
    this.receive(connected?'lost':'failed',message)
  }
  leave(){
    this.attempt++
    clearTimeout(this.timeout)
    clearTimeout(this.dropTimer)
    clearTimeout(this.signalRetry)
    clearInterval(this.timer)
    this.host?.close()
    this.guest?.send('leave',{})
    this.guest=this.host=this.team=this.room=null
    for(const link of this.links)link.close()
    this.peer?.destroy()
    this.peer=null
    this.cancelDirect()
    this.busy=this.dropped=false
    this.code=''
    this.ping=null
    try{sessionStorage.removeItem(tabKey)}catch{}
  }
}
