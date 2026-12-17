import test from 'node:test'
import assert from 'node:assert/strict'
import { cameraMotion } from '../src/camera.js'
import { newProfile, readProfile } from '../src/progress.js'
import { Raid } from '../src/raid.js'

const dt=1/60
function setup(equipped=0){
  const r=new Raid({...newProfile(),equipped},827)
  r.enemies=[]
  const motion=cameraMotion(r)
  const advance=input=>{
    motion.capture()
    r.step(dt,input)
  }
  return {r,motion,advance}
}

test('不同刷新率下匀速移动每帧都前进相同距离，行动时间和移速相同',()=>{
  for(const hz of [30,60,90,120,144,165,240]){
    const {r,motion,advance}=setup()
    let elapsed=0,last=r.eye.z
    advance({forward:1})
    for(let i=0;i<hz;i++){
      elapsed+=1/hz
      while(elapsed>=dt){
        advance({forward:1})
        elapsed-=dt
      }
      const pose=motion.sample(elapsed/dt,1/hz,true,72)
      assert.ok(Math.abs(last-pose.z-4.68/hz)<1e-8,hz+' Hz')
      last=pose.z
    }
  }
})

test('稳定视角下冲刺、停止和受击都不改变视野、镜头高度或瞄准方向',()=>{
  const {r,motion,advance}=setup()
  const start=r.eye
  for(let i=0;i<48;i++){
    r.underFire=.4
    advance({forward:i<36?1:0,sprint:i<30})
    const pose=motion.sample(.5,dt,true,72)
    assert.equal(pose.fov,72)
    assert.equal(pose.y,start.y)
    assert.equal(Math.abs(pose.roll),0)
    assert.equal(pose.pitch,r.player.pitch)
    assert.equal(pose.yaw,r.player.yaw)
  }
  assert.ok(r.eye.z<start.z-3)
})

test('转向跨过角度边界，镜头仍跟随准星，蹲下、探头和狙击镜可用',()=>{
  const {r,motion,advance}=setup(2)
  r.player.yaw=Math.PI-.02
  motion.capture()
  r.look(.05,-.03)
  const facing=motion.sample(.1,dt,true,72)
  assert.equal(facing.yaw,r.player.yaw)
  assert.equal(facing.pitch,r.player.pitch)
  assert.ok(facing.yaw<-3)
  for(let i=0;i<60;i++)advance({aim:true,lean:1,crouch:true})
  r.changeZoom(1)
  const pose=motion.sample(.5,dt,true,72)
  assert.ok(pose.y<1&&pose.roll<0)
  assert.ok(Math.abs(pose.x-r.eye.x)<1e-6)
  assert.ok(Math.abs(pose.fov-r.fieldOfView(72))<1e-6)
  assert.equal(r.magnification,4)
})

test('关闭稳定视角时保留走路起伏，松开冲刺平缓收回视野',()=>{
  const {motion,advance}=setup()
  let pose
  for(let i=0;i<25;i++){
    advance({forward:1,sprint:true})
    pose=motion.sample(.5,dt,false,72)
  }
  assert.notEqual(pose.roll,0)
  assert.ok(pose.fov>75)
  advance({forward:1})
  const next=motion.sample(.5,dt,false,72)
  assert.ok(next.fov<pose.fov&&pose.fov-next.fov<1)
  assert.equal(motion.sample(.5,dt,true,72).fov,72)
})

test('已有存档保留灵敏度，两个视角开关默认开启且分别保存',()=>{
  const saved=readProfile(JSON.stringify({sensitivity:27,shake:true}))
  assert.equal(saved.sensitivity,27)
  assert.ok(saved.steadyCamera&&saved.smoothMouse)
  saved.steadyCamera=false
  assert.deepEqual(readProfile(JSON.stringify(saved)),saved)
  saved.smoothMouse=false
  assert.deepEqual(readProfile(JSON.stringify(saved)),saved)
})
