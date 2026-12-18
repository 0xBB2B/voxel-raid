import { ticket } from './protocol.js'

const offerPrefix='VR1-I-',answerPrefix='VR1-A-'
const prefix=type=>type==='offer'?offerPrefix:answerPrefix
const invalid=()=>new Error('请粘贴完整且匹配的邀请串或回执')

// 字符串中只有一次连接所需的会话描述和随机编号。没有存档、口令和玩家资料。
export function encodeInvite(id,{type,sdp}){
  return prefix(type)+id+'-'+btoa(sdp).replaceAll('+','-').replaceAll('/','_')
}
export function decodeInvite(value,type){
  const text=value.replace(/\s/g,'')
  if(text.length>24000||!text.startsWith(prefix(type)))throw invalid()
  const payload=text.slice(prefix(type).length)
  if(!/^[0-9a-f]{32}-[A-Za-z0-9_-]+=*$/.test(payload))throw invalid()
  let sdp
  try{sdp=atob(payload.slice(33).replaceAll('-','+').replaceAll('_','/'))}
  catch{throw invalid()}
  if(!sdp.startsWith('v=0')||!/^m=application /m.test(sdp)||/^m=(audio|video) /m.test(sdp))throw invalid()
  return {id:payload.slice(0,32),description:{type,sdp}}
}

async function description(pc,local,id){
  await pc.setLocalDescription(local)
  if(pc.iceGatheringState!=='complete')await new Promise(resolve=>{
    const finish=()=>{
      clearTimeout(timer)
      pc.onicegatheringstatechange=null
      resolve()
    }
    const timer=setTimeout(finish,4000)
    pc.onicegatheringstatechange=()=>{if(pc.iceGatheringState==='complete')finish()}
  })
  if(!pc.localDescription?.sdp.includes('a=candidate:'))throw new Error('未找到可用网络，请检查局域网连接')
  return encodeInvite(id,pc.localDescription)
}

// 直连仅使用本机网络地址，不配置外部信令、地址探测和转发服务。
export function directLink(onOpen,onFail){
  const pc=new RTCPeerConnection({iceServers:[]})
  const channel=pc.createDataChannel('voxel-raid',{negotiated:true,id:0,ordered:true})
  let id,closed=false
  const direct={
    close(){
      if(closed)return
      closed=true
      pc.close()
    },
    async invite(){
      id=ticket()
      return description(pc,await pc.createOffer(),id)
    },
    async answer(text){
      const info=decodeInvite(text,'offer')
      await pc.setRemoteDescription(info.description)
      return description(pc,await pc.createAnswer(),info.id)
    },
    async confirm(text){
      const info=decodeInvite(text,'answer')
      if(id!==info.id)throw new Error('回执与当前邀请不匹配，请核对后重试')
      await pc.setRemoteDescription(info.description)
    }
  }
  pc.onconnectionstatechange=()=>{
    if(!closed&&pc.connectionState==='failed'){
      if(channel.readyState==='open')channel.close()
      else onFail()
    }
  }
  channel.onopen=()=>onOpen(channel,()=>direct.close())
  return direct
}
