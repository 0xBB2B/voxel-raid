export function pipe(channel,close,onData,onClose,host,limit=host?4096:64000){
  let ended=false,at=performance.now(),count=0
  function end(){
    if(ended)return
    ended=true
    close()
    onClose()
  }
  channel.addEventListener('close',end)
  channel.addEventListener('error',end)
  channel.addEventListener('message',e=>{
    if(ended)return
    if(performance.now()-at>1000){at=performance.now();count=0}
    if(++count>140||typeof e.data!=='string'||e.data.length>limit)return end()
    try{
      const packet=JSON.parse(e.data,(k,v)=>{
        if(k==='__proto__'||k==='constructor'||k==='prototype'||typeof v==='string'&&/[<>"'`]/.test(v))throw new Error('无效消息')
        return v
      })
      if(Array.isArray(packet)&&typeof packet[0]==='string')onData(packet[0],packet[1])
    }catch{end()}
  })
  return {
    get blocked(){return channel.bufferedAmount>128*1024},
    send(type,data){
      if(!ended&&(channel.readyState==='open'||channel.readyState===1)){
        try{channel.send(JSON.stringify([type,data]))}catch{end()}
      }
    },
    close:end
  }
}
