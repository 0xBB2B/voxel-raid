// 每半秒按浏览器绘制帧之间的实际时间计算，保留低帧率下的完整间隔。
export function createFpsMeter(el){
  let start=null,frames=0
  function show(visible){
    if(visible===!el.hidden)return
    el.hidden=!visible
    start=null
    frames=0
    if(visible)el.textContent='— FPS'
  }
  function frame(now){
    if(el.hidden)return
    if(start===null){
      start=now
      return
    }
    frames++
    const elapsed=now-start
    if(elapsed<500)return
    const text=Math.round(1000*frames/elapsed)+' FPS'
    if(el.textContent!==text)el.textContent=text
    start=now
    frames=0
  }
  return {show,frame}
}
