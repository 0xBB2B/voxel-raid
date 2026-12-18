import test from 'node:test'
import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'
import { mkdir, mkdtemp, readFile, readdir, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { connectionMetrics, latencyStats, monitorLog } from '../server/monitor.js'

test('往返延迟按每秒样本计算均值和第 99 百分位，空窗口没有延迟值',()=>{
  assert.deepEqual(latencyStats([]),{samples:0,avgLatencyMs:null,p99LatencyMs:null})
  assert.deepEqual(latencyStats([3.125]),{samples:1,avgLatencyMs:3.13,p99LatencyMs:3.13})
  const values=Array.from({length:100},(_,i)=>100-i)
  assert.deepEqual(latencyStats(values),{samples:100,avgLatencyMs:50.5,p99LatencyMs:99})
})

function client(){
  const socket=new EventEmitter()
  socket.readyState=1
  socket.bufferedAmount=0
  socket.sent=[]
  socket.ping=key=>socket.sent.push(key)
  socket.terminate=()=>{
    socket.readyState=3
    socket.emit('close')
  }
  return socket
}

test('跨秒回包按实际往返时间计入一次，断开后仅保留累计连接数',()=>{
  let time=0
  const metrics=connectionMetrics(()=>time)
  const a=client(),b=client()
  metrics.track(a)
  metrics.track(b)
  time=12
  a.emit('pong',a.sent[0])
  a.emit('pong',a.sent[0])
  a.emit('pong',b.sent[0])
  time=1000
  const first=metrics.collect()
  assert.equal(first.connections,2)
  assert.equal(first.samples,1)
  assert.equal(first.avgLatencyMs,12)
  time=1010
  a.emit('pong',a.sent[1])
  time=1200
  b.emit('pong',b.sent[0])
  b.terminate()
  time=2000
  const second=metrics.collect()
  assert.equal(second.connections,1)
  assert.equal(second.connectionsSinceStart,2)
  assert.equal(second.samples,2)
  assert.equal(second.avgLatencyMs,605)
  assert.equal(second.p99LatencyMs,1200)
  time=3000
  assert.equal(metrics.collect().avgLatencyMs,null)
  time=25010
  assert.equal(metrics.collect().connections,0)
  assert.equal(a.readyState,3)
})

test('日志按 UTC 小时追加，启动和跨小时只清理已满 30 天的监控文件',async t=>{
  const dir=await mkdtemp(join(tmpdir(),'voxel-monitor-'))
  t.after(()=>rm(dir,{recursive:true,force:true}))
  const target=join(dir,'voxel-raid.sqlite')
  await writeFile(target,'保留')
  await symlink(target,join(dir,'metrics-2024-01-01T00.jsonl'))
  await mkdir(join(dir,'metrics-2024-01-01T01.jsonl'))
  await writeFile(join(dir,'metrics-2025-12-31T22.jsonl'),'旧')
  await writeFile(join(dir,'metrics-2025-12-31T23.jsonl'),'未满 30 天')
  const log=monitorLog(dir)
  log.write({timestamp:'2026-01-30T23:59:58.000Z'})
  log.write({timestamp:'2026-01-30T23:59:59.000Z'})
  await log.flush()
  assert.deepEqual((await readdir(dir)).sort(),[
    'metrics-2024-01-01T00.jsonl','metrics-2024-01-01T01.jsonl','metrics-2025-12-31T23.jsonl',
    'metrics-2026-01-30T23.jsonl','voxel-raid.sqlite'
  ])
  const lines=await readFile(join(dir,'metrics-2026-01-30T23.jsonl'),'utf8')
  assert.deepEqual(lines.trim().split('\n').map(line=>JSON.parse(line).timestamp),[
    '2026-01-30T23:59:58.000Z','2026-01-30T23:59:59.000Z'
  ])
  log.write({timestamp:'2026-01-31T00:00:00.000Z'})
  await log.flush()
  assert.equal((await readdir(dir)).includes('metrics-2025-12-31T23.jsonl'),false)
  assert.equal(await readFile(target,'utf8'),'保留')
  assert.equal(JSON.parse(await readFile(join(dir,'metrics-2026-01-31T00.jsonl'))).timestamp,'2026-01-31T00:00:00.000Z')
})

test('日志目录暂不可用时服务继续运行，目录恢复后下一秒自动写入',async t=>{
  const dir=await mkdtemp(join(tmpdir(),'voxel-metrics-recovery-'))
  t.after(()=>rm(dir,{recursive:true,force:true}))
  const path=join(dir,'log')
  await writeFile(path,'占用')
  const report=t.mock.method(console,'error',()=>{})
  const log=monitorLog(path)
  log.write({timestamp:'2026-01-15T04:00:00.000Z'})
  log.write({timestamp:'2026-01-15T04:00:01.000Z'})
  await log.flush()
  assert.equal(report.mock.callCount(),1)
  assert.equal(await readFile(path,'utf8'),'占用')
  await rm(path)
  const recovered={timestamp:'2026-01-15T04:00:02.000Z'}
  log.write(recovered)
  await log.flush()
  assert.deepEqual(JSON.parse(await readFile(join(path,'metrics-2026-01-15T04.jsonl'))),recovered)
})
