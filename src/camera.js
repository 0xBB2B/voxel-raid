import { ease, mix } from './util.js'

// 在相邻的两次行动更新之间补出镜头位置。水平转向直接使用本帧的瞄准角度。
export function cameraMotion(raid){
  const p=raid.player
  let lastEye,lastLean,lastWalk,lastSpeed,lastAim,lastTime,lastHit
  let boost=0
  function capture(){
    lastEye=raid.eye
    lastLean=p.lean
    lastWalk=p.walk
    lastSpeed=p.speed
    lastAim=p.aim
    lastTime=raid.elapsed
    lastHit=raid.underFire
  }
  capture()
  function sample(alpha,dt,steady,baseFov){
    const eye=raid.eye
    const lean=mix(lastLean,p.lean,alpha)
    const walk=mix(lastWalk,p.walk,alpha)
    const speed=mix(lastSpeed,p.speed,alpha)
    const aim=mix(lastAim,p.aim,alpha)
    const t=mix(lastTime,raid.elapsed,alpha)
    const bob=steady?0:Math.min(speed*.2,1)*(1-aim*.81)
    const hit=steady?0:mix(lastHit,raid.underFire,alpha)
    boost=steady?0:ease(boost,p.sprint?Math.min(4,speed*.55):0,10,dt)
    return {
      walk,speed,aim,
      x:mix(lastEye.x,eye.x,alpha),
      y:mix(lastEye.y,eye.y,alpha)+Math.sin(walk*2)*bob*.03,
      z:mix(lastEye.z,eye.z,alpha),
      yaw:p.yaw,
      pitch:p.pitch+Math.sin(t*36)*hit*.018,
      roll:-lean*(steady?.065:.153)+Math.sin(walk)*.006*bob+Math.sin(t*47)*hit*.022,
      fov:raid.fieldOfView(baseFov,aim)+boost*(1-aim)
    }
  }
  return {capture,sample}
}
