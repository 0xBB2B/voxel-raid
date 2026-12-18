import { appendFile, mkdir, readdir, unlink } from 'node:fs/promises'
import { join } from 'node:path'

const timeout=24000
const retention=30*24*60*60*1000
const round=value=>Math.round(value*100)/100

export function latencyStats(samples){
  const count=samples.length
  if(!count)return {samples:0,avgLatencyMs:null,p99LatencyMs:null}
  samples.sort((a,b)=>a-b)
  return {
    samples:count,
    avgLatencyMs:round(samples.reduce((sum,value)=>sum+value,0)/count),
    p99LatencyMs:round(samples[Math.ceil(count*0.99)-1])
  }
}

export function connectionMetrics(now=()=>performance.now()){
  const peers=new Map()
  let sequence=0,connectionsSinceStart=0,samples=[]
  function probe(socket,peer){
    const time=now()
    if(time-peer.lastPong>=timeout)return socket.terminate()
    if(socket.bufferedAmount>128*1024)return
    // 慢连接可能跨秒回包，每次探测只计入匹配回包到达的那一秒。
    for(const [key,sent] of peer.pending){
      if(time-sent<timeout)break
      peer.pending.delete(key)
    }
    const key=String(++sequence)
    peer.pending.set(key,time)
    socket.ping(key)
  }
  return {
    track(socket){
      const peer={lastPong:now(),pending:new Map()}
      peers.set(socket,peer)
      connectionsSinceStart++
      socket.once('close',()=>peers.delete(socket))
      socket.on('pong',data=>{
        const key=data.toString(),sent=peer.pending.get(key)
        if(sent===undefined)return
        peer.pending.delete(key)
        peer.lastPong=now()
        samples.push(peer.lastPong-sent)
      })
      probe(socket,peer)
    },
    collect(){
      let connections=0
      for(const [socket,peer] of peers){
        if(socket.readyState!==1)continue
        probe(socket,peer)
        if(socket.readyState===1)connections++
      }
      const record={timestamp:new Date().toISOString(),connections,connectionsSinceStart,...latencyStats(samples)}
      samples=[]
      return record
    }
  }
}

const fileName=timestamp=>'metrics-'+timestamp.slice(0,13)+'.jsonl'
async function expire(directory,timestamp){
  const cutoff=fileName(new Date(Date.parse(timestamp)-retention).toISOString())
  for(const entry of await readdir(directory,{withFileTypes:true})){
    if(entry.isFile()&&/^metrics-\d{4}-\d{2}-\d{2}T\d{2}\.jsonl$/.test(entry.name)&&entry.name<cutoff){
      await unlink(join(directory,entry.name)).catch(error=>console.error('删除过期监控日志失败',error.message))
    }
  }
}

export function monitorLog(directory){
  let active,lastError,pending=Promise.resolve()
  async function append(record){
    const name=fileName(record.timestamp)
    if(active!==name){
      await mkdir(directory,{recursive:true,mode:0o700})
      await expire(directory,record.timestamp).catch(error=>console.error('清理监控日志失败',error.message))
      active=name
    }
    await appendFile(join(directory,name),JSON.stringify(record)+'\n',{mode:0o600})
    lastError=undefined
  }
  return {
    write(record){
      pending=pending.then(()=>append(record)).catch(error=>{
        active=undefined
        if(lastError!==error.message)console.error('写入监控日志失败',error.message)
        lastError=error.message
      })
    },
    flush:()=>pending
  }
}
