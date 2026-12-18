import { callSign, protocol, reconnectSeconds, ticket } from './protocol.js'
import { directLink } from './team-rtc.js'
import { pipe } from './team-wire.js'
import { invitationURL, readInvitation, serverAddress, socketAddress } from './team-address.js'
import { TeamHost } from './team-host.js'

const nameKey='voxel-raid:call-sign'
const tabKey='voxel-raid:team-tab'
const addressKey='voxel-raid:server'
const accountKey=address=>'voxel-raid:account:'+address
function identity(address){
  try{
    const a=JSON.parse(localStorage.getItem(accountKey(address)))
    if(typeof a?.secret==='string'&&/^[0-9a-f]{64}$/.test(a.secret)&&Number.isSafeInteger(a.revision))return a
  }catch{}
  return {secret:ticket()+ticket(),revision:0}
}
export class TeamLink {
  constructor(receive,profile){
    this.receive=receive
    this.profile=profile
    this.name=''
    this.mode='code'
    this.links=new Set()
    this.code=''
    this.entryCode=''
    this.invite=''
    this.answer=''
    this.busy=false
    this.dropped=false
    this.host=this.team=this.guest=null
    this.address=document.querySelector('meta[name="voxel-server"]')?location.origin:''
    try{
      this.name=callSign(localStorage.getItem(nameKey))
      this.address||=localStorage.getItem(addressKey)||''
      const session=JSON.parse(sessionStorage.getItem(tabKey))
      if(session&&Date.now()-session.at<reconnectSeconds*1000){
        this.session=session
        this.entryCode=session.code
        if(session.code)this.address=session.address
      }
    }catch{/* 存储受限时使用当前页面的临时身份。 */}
    if(!this.address&&location.hostname==='0xbb.me')this.address='https://voxel-raid-api.0xbb.me'
    this.token=this.session?.token||ticket()
  }
  useInvitation(){
    const invite=readInvitation(location.href)
    if(!invite||this.room||this.busy)return false
    this.cancelDirect()
    this.mode='code'
    this.address=invite.address
    this.entryCode=invite.code
    return true
  }
  get inviteURL(){return invitationURL(location.href,this.address,this.code)}
  get me(){return this.team?.players.find(p=>p.id===this.id)}
  record(){
    if(this.account&&this.room&&this.me&&!this.team.active&&!this.me.ready)this.send('progress',this.profile)
  }
  saved(data){
    if(!this.account||!Number.isSafeInteger(data?.revision))return
    if(data.progress){
      this.receive('progress',data.progress)
      if(data.report)this.settlement={round:data.round,report:data.report}
    }
    this.account.revision=data.revision
    try{localStorage.setItem(accountKey(this.address),JSON.stringify(this.account))}catch{}
  }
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
      if(data.code&&this.account){
        this.code=data.code
        this.saved(data)
        try{localStorage.setItem(addressKey,this.address)}catch{}
      }
      this.invite=this.answer=''
      this.direct=null
      if(!this.host&&this.guest){
        const remember=()=>{
          if(this.dropped)return
          this.send('ping',performance.now())
          try{sessionStorage.setItem(tabKey,JSON.stringify({token:this.token,code:this.code,address:this.address,at:Date.now()}))}catch{}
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
    if(type==='saved')return this.saved(data)
    if(type==='team'){
      if(!Array.isArray(data?.players)||data.players.length>4||!data.players.some(m=>m.id===this.id))return
      this.team=data
    }else if(!['frame','begin'].includes(type))return
    this.receive(type,data)
  }
  connect(name,mode,code,map,address){
    if(this.busy||this.room&&!this.dropped)return
    this.name=callSign(name)
    if(!this.name)return this.receive('notice','请输入行动代号，可用中文、字母或数字')
    try{localStorage.setItem(nameKey,this.name)}catch{}
    if(this.mode==='direct'){
      if(typeof RTCPeerConnection!=='function')return this.receive('notice','此浏览器不支持局域网直连')
      this.code=''
      if(mode==='create')return this.openHost(map)
      return this.handshake('answer',code)
    }
    const secure=location.protocol==='https:'
    const url=serverAddress(address,secure)
    if(!url)return this.receive('notice',secure?'请填写有效的 HTTPS 公网服务器地址':'请填写正确的服务器地址')
    const create=mode==='create'
    if(!create&&!/^\d{6}$/.test(code))return this.receive('notice','请输入六位房间号')
    this.address=url
    this.account=identity(url)
    this.entryCode=code
    this.code=create?'':code
    if(create||this.session?.address!==url||this.session?.code!==code)this.token=ticket()
    this.busy=true
    this.receive('connecting')
    this.connectServer(create,map)
  }
  connectServer(create=false,map=0){
    let socket
    try{socket=new WebSocket(socketAddress(this.address))}
    catch{return this.fail('无法打开连接，请检查服务器地址')}
    const link=pipe(socket,()=>socket.close(),(type,data)=>{
      if(this.guest===link)this.accept(type,data)
    },()=>{
      if(this.guest!==link)return
      this.guest=null
      clearTimeout(this.timeout)
      if(this.room)this.drop()
      else this.fail('无法连接，请检查地址、服务是否启动以及网络')
    },false)
    this.guest=link
    socket.addEventListener('open',()=>{
      if(this.guest===link)link.send('hello',{
        create,map,protocol,name:this.name,code:this.code,token:this.token,resume:this.dropped,
        secret:this.account.secret,revision:this.account.revision,progress:this.profile
      })
    })
    this.timeout=setTimeout(()=>link.close(),this.dropped?6500:12000)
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
        this.direct=null
        this.invite=''
        this.receive('connected')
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
      this.receive('drop')
      this.dropTimer=setTimeout(()=>{if(this.dropped)this.fail('重连超时，已离开小队')},reconnectSeconds*1000)
    }
    if(this.code)this.timeout=setTimeout(()=>this.connectServer(),1500)
  }
  fail(message){
    const connected=!!this.room
    this.leave()
    this.receive(connected?'lost':'failed',message)
  }
  leave(){
    clearTimeout(this.timeout)
    clearTimeout(this.dropTimer)
    clearInterval(this.timer)
    this.host?.close()
    const guest=this.guest
    this.guest=this.host=this.team=this.room=null
    this.account=this.settlement=null
    guest?.send('leave',{})
    guest?.close()
    for(const link of this.links)link.close()
    this.cancelDirect()
    this.busy=this.dropped=false
    this.code=''
    this.ping=null
    try{sessionStorage.removeItem(tabKey)}catch{}
  }
}
