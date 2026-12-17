import test from 'node:test'
import assert from 'node:assert/strict'
import { createFpsMeter } from '../src/fps.js'
import { newProfile, readProfile } from '../src/progress.js'

test('新档和旧档默认关闭帧数显示，开关单独保存',()=>{
  assert.equal(newProfile().showFps,false)
  assert.equal(readProfile('{"showFps":"false"}').showFps,false)
  const saved=readProfile('{"quality":"high","sensitivity":30}')
  assert.equal(saved.showFps,false)
  for(const enabled of [true,false]){
    saved.showFps=enabled
    assert.deepEqual(readProfile(JSON.stringify(saved)),saved)
  }
})

test('帧数表按绘制间隔统计，每半秒更新，支持高刷新率和卡顿',()=>{
  const el={hidden:true}
  const fps=createFpsMeter(el)
  fps.show(true)
  for(let i=0;i<72;i++)fps.frame(500*i/72)
  assert.equal(el.textContent,'— FPS')
  fps.frame(500)
  assert.equal(el.textContent,'144 FPS')
  for(let i=1;i<=30;i++)fps.frame(500+500*i/30)
  assert.equal(el.textContent,'60 FPS')
  fps.frame(1010)
  fps.frame(1050)
  fps.frame(1750)
  assert.equal(el.textContent,'4 FPS')
})

test('关闭后停止刷新，恢复时排除暂停和后台时间',()=>{
  const el={hidden:true}
  const fps=createFpsMeter(el)
  fps.frame(10)
  assert.equal(el.textContent,undefined)
  fps.show(true)
  fps.frame(100)
  fps.frame(150)
  fps.show(true)
  fps.frame(600)
  assert.equal(el.textContent,'4 FPS')
  fps.show(false)
  assert.ok(el.hidden)
  fps.frame(30000)
  assert.equal(el.textContent,'4 FPS')
  fps.show(true)
  assert.equal(el.hidden,false)
  fps.frame(50000)
  assert.equal(el.textContent,'— FPS')
  for(let i=1;i<=15;i++)fps.frame(50000+500*i/15)
  assert.equal(el.textContent,'30 FPS')
})
