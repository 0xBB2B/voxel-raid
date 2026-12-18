import test from 'node:test'
import assert from 'node:assert/strict'
import { cargoGrid, planMove } from '../src/cargo.js'
import { items, newProfile, settle } from '../src/progress.js'
import { Raid } from '../src/raid.js'
import { random } from '../src/util.js'

function open(list=[],pending=[]){
  const r=new Raid(newProfile(),418)
  r.enemies=[]
  r.reveal({opened:true,kind:'case',items:list,pending,scan:0})
  return r
}
function verify(r,zone){
  const {list,pending,layout,cols,rows}=cargoGrid(r,zone)
  assert.equal(layout.length,list.length+pending.length)
  const taken=new Set()
  list.concat(pending).forEach((id,i)=>{
    const {col,row,w,h}=layout[i],item=items[id]
    assert.ok(col>=0&&row>=0&&col+w<=cols&&row+h<=rows)
    assert.ok(w===item.w&&h===item.h||w===item.h&&h===item.w)
    for(let x=col;x<col+w;x++)for(let y=row;y<row+h;y++){
      const cell=x+y*cols
      assert.ok(!taken.has(cell))
      taken.add(cell)
    }
  })
}

test('未搜索物品按真实形状占位，逐件揭晓或批量拾取时其他占位不移动',()=>{
  const r=open([0,9],[4,10,6])
  const before=cargoGrid(r,'loot').layout
  assert.equal(before.length,5)
  assert.deepEqual([before[3].w,before[3].h],[2,2])
  for(const to of ['bag','secure','ground','loot'])assert.equal(r.moveItem('loot',2,to),false)
  assert.equal(r.takeAll(),false)
  assert.deepEqual(r.bag,[9,0])
  assert.deepEqual(cargoGrid(r,'loot').layout,before.slice(2))
  const first=r.searchDuration
  r.advanceSearch(first*.5)
  r.moveItem('bag',0,'loot',{col:0,row:0})
  assert.deepEqual(cargoGrid(r,'loot').layout.slice(1),before.slice(2))
  const stable=cargoGrid(r,'loot').layout
  r.advanceSearch(first*.5)
  assert.deepEqual(r.opened.items,[9,4])
  assert.deepEqual(cargoGrid(r,'loot').layout,stable)
  verify(r,'loot')
})

test('宝箱、背包、安全箱双向转移，格内整理和丢弃后可从脚下捡回',()=>{
  const r=open([7])
  for(const [from,to] of [['loot','bag'],['bag','secure'],['secure','loot'],
    ['loot','secure'],['secure','bag'],['bag','loot']]){
    const target={col:1,row:1}
    assert.ok(r.moveItem(from,0,to,target))
    assert.deepEqual(cargoGrid(r,from).list,[])
    assert.deepEqual(cargoGrid(r,to).list,[7])
    assert.deepEqual(cargoGrid(r,to).layout,[{...target,w:1,h:1}])
  }
  assert.ok(r.moveItem('loot',0,'bag'))
  assert.ok(r.moveItem('bag',0,'bag',{col:3,row:2}))
  assert.deepEqual(cargoGrid(r,'bag').layout,[{col:3,row:2,w:1,h:1}])
  assert.ok(r.moveItem('bag',0,'ground'))
  assert.deepEqual(r.bag,[])
  assert.deepEqual(r.opened.items,[])
  r.closeLoot()
  r.reveal(r.findInteraction())
  assert.equal(r.opened.kind,'drop')
  assert.deepEqual(r.opened.items,[7])
  assert.ok(r.moveItem('loot',0,'secure'))
  assert.ok(r.moveItem('secure',0,'ground'))
  assert.deepEqual(r.opened.items,[7])
  assert.deepEqual(r.secure,[])
})

test('满包仍可把四格藏品从箱子直接拖到安全箱，空间不足时原地保留',()=>{
  const r=open([10,7])
  r.bag=Array(r.capacity).fill(0)
  assert.ok(!planMove(r,'loot',0,'bag'))
  assert.equal(r.moveItem('loot',0,'bag'),false)
  assert.ok(r.moveItem('loot',0,'secure'))
  assert.equal(r.moveItem('loot',0,'secure'),false)
  assert.equal(r.moveItem('secure',0,'bag'),false)
  assert.deepEqual(r.opened.items,[7])
  assert.deepEqual(r.secure,[10])
  assert.equal(r.secureUsed,4)
  assert.equal(r.used,r.capacity)
  assert.deepEqual(r.pendingInspections,[10])
  r.closeLoot()
  r.step(1/60)
  assert.equal(r.inspection.id,10)
  r.finish('down')
  assert.equal(r.moveItem('secure',0,'ground'),false)
  const p=newProfile()
  settle(p,r)
  assert.equal(p.stash[10],1)
  assert.equal(p.stash[7],0)
  assert.equal(p.stash[0],0)
})

test('背包和安全箱都已满时，一件两格换两件单格，预览不改物品，换回仍在原位',()=>{
  const r=open()
  r.bag=[3,9,1,1,2,4]
  r.secure=[0,5,7,6]
  const bag=cargoGrid(r,'bag').layout,secure=cargoGrid(r,'secure').layout
  const target={col:0,row:1}
  const plan=planMove(r,'bag',0,'secure',target)
  assert.deepEqual(plan.swap.map(s=>s.id),[7,6])
  assert.deepEqual(r.bag,[3,9,1,1,2,4])
  assert.deepEqual(r.secure,[0,5,7,6])
  assert.equal(r.store(0),false)
  assert.ok(r.moveItem('bag',0,'secure',target))
  assert.deepEqual(r.bag,[7,6,9,1,1,2,4])
  assert.deepEqual(r.secure,[0,5,3])
  assert.equal(r.used,r.capacity)
  assert.equal(r.secureUsed,4)
  assert.deepEqual(cargoGrid(r,'bag').layout.slice(2),bag.slice(1))
  assert.deepEqual(cargoGrid(r,'secure').layout[2],{...target,w:2,h:1})
  assert.ok(r.moveItem('secure',2,'bag',bag[0]))
  assert.deepEqual(cargoGrid(r,'bag').layout,bag)
  assert.deepEqual(cargoGrid(r,'secure').layout,secure)
  assert.deepEqual(r.secure,[0,5,7,6])
})

test('两格物品和单件加空格双向互换，优先按拖动方向放置，旁边物品不动',()=>{
  const r=open()
  r.bag=[4,9]
  r.secure=[0,5,7]
  const bag=cargoGrid(r,'bag').layout,secure=cargoGrid(r,'secure').layout
  const target={col:1.5,row:.5,grip:{x:.5,y:.25}}
  const plan=planMove(r,'bag',0,'secure',target)
  assert.deepEqual(plan.pos,{col:1,row:0,w:1,h:2})
  assert.deepEqual(plan.swap.map(s=>s.id),[5])
  assert.deepEqual(r.secure,[0,5,7])
  assert.ok(r.moveItem('bag',0,'secure',target))
  assert.deepEqual(r.secure,[0,4,7])
  assert.deepEqual(r.bag,[5,9])
  assert.deepEqual(cargoGrid(r,'bag').layout,[{...bag[0],h:1},bag[1]])
  assert.deepEqual(cargoGrid(r,'secure').layout,[secure[0],plan.pos,secure[2]])
  assert.equal(r.secureUsed,4)
  assert.equal(r.used,3)
  assert.ok(r.moveItem('bag',0,'secure',target))
  assert.deepEqual(r.bag,[4,9])
  assert.deepEqual(r.secure,[0,5,7])
  assert.deepEqual(cargoGrid(r,'bag').layout,bag)
  assert.deepEqual(cargoGrid(r,'secure').layout,secure)
})

test('竖放会压到另一件物品时，横向换入单格物品和空格',()=>{
  const r=open([4])
  r.secure=[3,7]
  const top=cargoGrid(r,'secure').layout[0]
  assert.ok(r.moveItem('loot',0,'secure',{col:0,row:1}))
  assert.deepEqual(r.secure,[3,4])
  assert.deepEqual(cargoGrid(r,'secure').layout,[top,{col:0,row:1,w:2,h:1}])
  assert.deepEqual(r.opened.items,[7])
  assert.deepEqual(cargoGrid(r,'loot').layout,[{col:0,row:0,w:1,h:1}])
})

test('横向两格拖到空格一端也能和单件互换，保持空格相对位置，支持同容器拖动',()=>{
  const r=open([3,0])
  const first={col:.5,row:1.5,grip:{x:.25,y:.5}}
  assert.ok(r.moveItem('loot',1,'loot',{col:1,row:1}))
  const before=cargoGrid(r,'loot').layout
  assert.ok(r.moveItem('loot',0,'loot',first))
  assert.deepEqual(cargoGrid(r,'loot').layout,[{col:0,row:1,w:2,h:1},{col:1,row:0,w:1,h:1}])
  assert.ok(r.moveItem('loot',1,'loot',{col:1,row:1}))
  assert.deepEqual(cargoGrid(r,'loot').layout,before)
  verify(r,'loot')
})

test('两格物品换出宝箱里的单格藏品，空格不计入容量，待搜索位置保持不变',()=>{
  const r=open([11],[6])
  r.secure=[4]
  const pending=cargoGrid(r,'loot').layout[1]
  assert.ok(r.moveItem('secure',0,'loot',{col:0,row:0}))
  assert.deepEqual(r.secure,[11])
  assert.equal(r.secureUsed,1)
  assert.deepEqual(r.pendingInspections,[11])
  assert.deepEqual(r.opened.items,[4])
  assert.deepEqual(cargoGrid(r,'loot').layout[1],pending)
  r.advanceSearch(r.searchDuration)
  assert.deepEqual(r.opened.items,[4,6])
  for(const zone of ['loot','secure'])verify(r,zone)
})

test('单格原位没有相邻空格时不能换回两格物品，未搜索物品不能参与互换',()=>{
  const r=open([0,6,7,5],[4])
  r.secure=[2,0,7]
  r.bag=[0,6,7,5,0]
  assert.equal(r.moveItem('bag',0,'secure',{col:0,row:0}),false)
  assert.equal(planMove(r,'loot',0,'secure',{col:0,row:1}),undefined)
  assert.equal(planMove(r,'bag',2,'loot',{col:0,row:1}).swap,undefined)
  assert.deepEqual(r.secure,[2,0,7])
  assert.deepEqual(r.opened.pending,[4])
  for(const zone of ['loot','bag','secure'])verify(r,zone)
})

test('容器内换位优先于另找空格，横竖两格互换时保留其他位置',()=>{
  const r=open([3,2,0,5,7,6])
  const grid=()=>cargoGrid(r,'loot').layout
  const before=grid()
  assert.ok(r.moveItem('loot',0,'loot',{col:2,row:1}))
  assert.deepEqual(grid(),[before[1],before[0],...before.slice(2)])
  assert.ok(r.moveItem('loot',0,'loot',{col:3,row:0}))
  assert.deepEqual(grid()[0],{col:3,row:0,w:1,h:2})
  assert.deepEqual(grid()[2],{col:2,row:0,w:1,h:1})
  assert.deepEqual(grid()[5],{col:2,row:1,w:1,h:1})
  assert.deepEqual(grid().slice(3,5),before.slice(3,5))
  verify(r,'loot')
})

test('四格物品换回大小混合的三件，不移动待搜索的格子，换回的藏品按次序检视',()=>{
  const r=open([3,6,7,11,12],[1,0])
  r.secure=[10]
  const before=cargoGrid(r,'loot').layout.slice(5)
  assert.ok(r.moveItem('secure',0,'loot',{col:0,row:0}))
  assert.deepEqual(r.secure,[3,11,12])
  assert.deepEqual(r.opened.items,[10,6,7])
  assert.deepEqual(r.opened.pending,[1,0])
  assert.deepEqual(r.pendingInspections,[11,12])
  assert.deepEqual(cargoGrid(r,'loot').layout.slice(3),before)
  r.advanceSearch(r.searchDuration)
  assert.deepEqual(cargoGrid(r,'loot').layout.slice(3),before)
  for(const zone of ['secure','loot'])verify(r,zone)
  r.closeLoot()
  r.step(1/60)
  assert.equal(r.inspection.id,11)
  r.finish('down')
  const p=newProfile()
  settle(p,r)
  assert.deepEqual(p.stash.slice(10,13),[0,1,1])
})

test('格数不足、部分覆盖和待搜索都不会互换，搜索完成后可换，批量拾取保持原规则',()=>{
  const r=open([5],[6])
  r.bag=[3]
  r.secure=[10]
  const start={col:0,row:0}
  assert.equal(planMove(r,'bag',0,'loot',start).swap,undefined)
  assert.equal(r.moveItem('bag',0,'secure',start),false)
  assert.equal(r.moveItem('loot',0,'secure',start),false)
  assert.deepEqual(r.secure,[10])
  r.advanceSearch(r.searchDuration)
  assert.ok(r.moveItem('bag',0,'loot',start))
  assert.deepEqual(r.bag,[5,6])
  assert.deepEqual(r.opened.items,[3])
  r.bag=Array(r.capacity).fill(0)
  assert.equal(r.takeAll(),false)
  assert.deepEqual(r.opened.items,[3])
  assert.equal(r.moveItem('bag',0,'bag',{col:0,row:0}),true)
  assert.equal(r.moveItem('loot',0,'bag',start),true)
  assert.deepEqual(r.opened.items,[0,0])
  verify(r,'bag')
})

test('抓着两格物品的不同部位，交换框对准指针下的格子，横竖转换时换回的两件随之排列',()=>{
  const r=open([3])
  r.bag=[0,5,6,7]
  for(const [x,col] of [[.85,1],[.15,2]]){
    const target={col:2.5,row:.5,grip:{x,y:.5}}
    const plan=planMove(r,'loot',0,'bag',target)
    assert.deepEqual(plan.pos,{col,row:0,w:2,h:1})
    assert.deepEqual(plan.swap.map(s=>s.id),r.bag.slice(col,col+2))
  }
  // 右列整件占满，横放会切到它的一半，只能竖放换回左列两件。
  r.secure=[2,0,5]
  assert.ok(r.moveItem('secure',0,'secure',{col:1,row:0}))
  assert.ok(r.moveItem('loot',0,'secure',{col:0,row:0}))
  assert.deepEqual(cargoGrid(r,'secure').layout,[{col:1,row:0,w:1,h:2},{col:0,row:0,w:1,h:2}])
  assert.deepEqual(cargoGrid(r,'loot').layout,[{col:0,row:0,w:1,h:1},{col:1,row:0,w:1,h:1}])
  assert.deepEqual(r.opened.items,[0,5])
})

test('随机拖动与逐件搜索交错，格子不重叠、不越界，重复物品总数和种类保持一致',()=>{
  const rng=random(193)
  const initial=[0,0,1,1,4,5,6,7,8,9,10,10,11,13,14]
  const r=open(initial.slice(0,5),initial.slice(5))
  const zones=['loot','bag','secure']
  const pick=arr=>arr[Math.floor(rng()*arr.length)]
  for(let i=0;i<500;i++){
    r.advanceSearch(.07)
    const from=pick(zones.filter(zone=>cargoGrid(r,zone).list.length))
    const target=i%2?{col:rng()*4,row:rng()*5,grip:{x:rng(),y:rng()}}:
      {col:Math.floor(rng()*4),row:Math.floor(rng()*5)}
    const index=Math.floor(rng()*cargoGrid(r,from).list.length)
    r.moveItem(from,index,pick(zones),target)
    for(const zone of zones)verify(r,zone)
    const all=[...r.bag,...r.secure,...r.opened.items,...r.opened.pending]
    assert.deepEqual(all.sort((a,b)=>a-b),initial)
  }
})
