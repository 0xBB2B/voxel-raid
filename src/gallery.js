import * as T from 'three'
import { icon } from './art.js'
import { disposeTree } from './blocks.js'
import { itemArt } from './items.js'
import { itemTip } from './item-tip.js'
import { collected, items, relicIds } from './progress.js'
import { exhibitLights, relicModel } from './relics.js'
import { clamp } from './util.js'

export function roomContent(p){
  const count=relicIds.filter(id=>collected(p,id)).length
  return `<section class="collection-room" aria-label="收藏室">
    <header class="scene-heading">
      <button class="btn leave-room" data-action="back">${icon('next')}返回大厅</button>
      <h2>收藏室</h2>
      <span>${icon('gem')} 已收藏 <b>${count} / ${relicIds.length}</b></span>
    </header>
    ${relicIds.map((id,i)=>{
      const item=items[id],owned=collected(p,id)
      return `<button data-action="catalog-${id}" class="table-link ${owned?'owned':''}" style="--accent:${item.accent}" ${itemTip(item.name,item.price)} aria-label="${item.name}">
        <span><small>${String(i+1).padStart(2,'0')}</small> ${item.category}</span>
        <em>${owned?'已收藏 · 库存 '+p.stash[id]:icon('lock')+' 未收藏'}</em>
      </button>`
    }).join('')}
    <footer><p>将红色物资带出战局，点展桌查看详情</p>
      <button class="btn" data-action="catalog">${icon('search')}藏品图鉴</button></footer>
  </section>`
}

export function galleryContent(p){
  const count=relicIds.filter(i=>collected(p,i)).length
  return `<div class="gallery-layout">
    <section class="catalog">
      <h3>红色藏品 <span>已收集 ${count} / ${relicIds.length}</span></h3>
      <label class="relic-search">${icon('search')}<input type="search" aria-label="检索藏品" placeholder="搜索名称或类别" autocomplete="off"></label>
      <div class="catalog-list">
        ${relicIds.map(id=>`<button data-relic="${id}" style="--accent:${items[id].accent}" ${itemTip(items[id].name,items[id].price)} aria-label="${items[id].name}">
          ${itemArt(items[id].art)}<span>${items[id].category}</span>
          <em>${collected(p,id)?'× '+p.stash[id]:icon('lock')}</em>
        </button>`).join('')}
      </div>
      <p class="nothing" hidden>没有匹配的藏品</p>
    </section>
    <section class="exhibit">
      <div class="display-case">
        <div class="plinth"></div><b class="serial"></b><span class="ownership"></span>
        <small>${icon('turn')} 拖动旋转</small>
        <button class="reset-view" aria-label="重置视角" title="重置视角">${icon('reload')}</button>
      </div>
      <h3 class="relic-category"></h3>
      <p class="story"></p>
    </section>
  </div>`
}

export function createGallery(){
  const renderer=new T.WebGLRenderer({antialias:true,alpha:true})
  const canvas=renderer.domElement
  renderer.setPixelRatio(Math.min(2,devicePixelRatio))
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(32,1,.1,30)
  exhibitLights(scene)
  canvas.setAttribute('role','img')
  let model,selected,drag,t=0,yaw=0,pitch=0,spin=0
  function reset(){
    pitch=items[selected].art==='crown'?.39:.16
    yaw=-.29
    spin=1
    drag=null
  }
  canvas.addEventListener('pointerdown',e=>{
    canvas.setPointerCapture(e.pointerId)
    drag={x:e.clientX,y:e.clientY,yaw,pitch,id:e.pointerId}
    spin=0
  })
  canvas.addEventListener('pointermove',e=>{
    if(!drag||drag.id!==e.pointerId)return
    yaw=drag.yaw+(e.clientX-drag.x)*.014
    pitch=clamp(drag.pitch+(e.clientY-drag.y)*.012,-1.45,1.45)
  })
  canvas.addEventListener('lostpointercapture',()=>drag=null)
  function show(panel,p,initial){
    const find=s=>panel.querySelector(s)
    const buttons=[...panel.querySelectorAll('[data-relic]')]
    const box=find('.display-case'),stage=find('.exhibit')
    box.append(canvas)
    function select(id){
      if(selected!==id){
        if(model){
          model.root.removeFromParent()
          disposeTree(model.root)
        }
        model=relicModel(scene,id)
        selected=id
      }
      reset()
      const item=items[id]
      stage.style.setProperty('--accent',item.accent)
      canvas.setAttribute('aria-label',item.name+'三维模型')
      for(const btn of buttons)btn.setAttribute('aria-pressed',String(+btn.dataset.relic===id))
      find('.serial').textContent='NO. '+String(relicIds.indexOf(id)+1).padStart(2,'0')
      find('.ownership').textContent=collected(p,id)?'已收藏 · 库存 '+p.stash[id]:'未收藏 · 预览'
      canvas.dataset.itemName=item.name
      canvas.dataset.itemValue=item.price
      find('.relic-category').textContent=item.category
      find('.story').textContent=item.story
    }
    buttons.forEach(btn=>btn.addEventListener('click',()=>select(+btn.dataset.relic)))
    find('.reset-view').addEventListener('click',reset)
    find('input').addEventListener('input',e=>{
      const query=e.target.value.trim().toLowerCase()
      for(const btn of buttons){
        const item=items[btn.dataset.relic]
        btn.hidden=!(item.name+' '+item.category).toLowerCase().includes(query)
      }
      const first=buttons.find(btn=>!btn.hidden)
      find('.nothing').hidden=!!first
      stage.hidden=!first
      if(first&&!buttons.some(btn=>!btn.hidden&&+btn.dataset.relic===selected))select(+first.dataset.relic)
    })
    select(initial??relicIds.find(id=>collected(p,id))??relicIds[0])
  }
  function draw(dt){
    const w=canvas.clientWidth,h=canvas.clientHeight
    if(!w||!h)return
    if(canvas.width!==Math.floor(w*renderer.getPixelRatio())||canvas.height!==Math.floor(h*renderer.getPixelRatio())){
      renderer.setSize(w,h,false)
      camera.aspect=w/h
      camera.position.set(0,.07,5.06/Math.min(1,camera.aspect))
      camera.updateProjectionMatrix()
    }
    t+=dt
    model.root.rotation.set(pitch+spin*.035*Math.sin(t),yaw+spin*.36*Math.sin(t*.72),0,'XYZ')
    model.root.position.y=.05+Math.sin(t*1.68)*.042
    model.animate?.(t)
    renderer.render(scene,camera)
  }
  return {show,draw}
}
