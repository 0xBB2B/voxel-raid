// 所有短音效均在本地合成。音频上下文在首次操作后启动。
export class Sounds {
  constructor(profile){this.profile=profile}
  enable(){
    if(!this.profile.sound||!window.AudioContext)return
    if(!this.ctx) {
      this.ctx=new AudioContext()
      this.vol=this.ctx.createGain()
      const compressor=this.ctx.createDynamicsCompressor()
      this.vol.connect(compressor)
      compressor.connect(this.ctx.destination)
      this.noise=this.ctx.createBuffer(1,this.ctx.sampleRate,this.ctx.sampleRate)
      const data=this.noise.getChannelData(0)
      for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1
      this.level()
    }
    if(this.ctx.state==='suspended')this.ctx.resume().catch(()=>{})
  }
  level(){
    if(this.ctx)this.vol.gain.setTargetAtTime(this.profile.sound?this.profile.volume*.006:0,this.ctx.currentTime,.02)
  }
  tone(start,end,time,level=.25,type='sine',delay=0){
    if(!this.ctx||!this.profile.sound||this.ctx.state==='suspended')return
    const c=this.ctx,t=c.currentTime+delay,g=c.createGain()
    g.connect(this.vol)
    g.gain.setValueAtTime(.001,t)
    g.gain.exponentialRampToValueAtTime(level,t+.005)
    g.gain.exponentialRampToValueAtTime(.001,t+time)
    let node
    if(type==='noise'){
      node=c.createBufferSource()
      node.buffer=this.noise
      const filter=c.createBiquadFilter()
      filter.type='lowpass'
      filter.frequency.setValueAtTime(start,t)
      filter.frequency.exponentialRampToValueAtTime(end,t+time)
      node.connect(filter)
      filter.connect(g)
    }else{
      node=c.createOscillator()
      node.type=type
      node.frequency.setValueAtTime(start,t)
      node.frequency.exponentialRampToValueAtTime(end,t+time)
      node.connect(g)
    }
    node.start(t);node.stop(t+time)
  }
  play(e){
    const sound=(...a)=>this.tone(...a)
    if(e.headshot){
      sound(5600,900,.064,.19,'noise',.034)
      sound(1710,1370,.14,.23,'triangle',.05)
      sound(2630,2210,.21,.16,'sine',.113)
    }
    switch(e.type){
      case 'heartbeat':
        sound(113,49,.21,.56)
        sound(95,42,.25,.39,'sine',.17)
        sound(180,60,.095,.12,'triangle')
        break
      case 'switch':sound(840,340,.11,.12,'noise');sound(2380,630,.12,.17,'noise',.16);break
      case 'swing':sound(810,3800,.19,.22,'noise',.035);break
      case 'slash':sound(2100,142,.17,.3,'noise');sound(724,189,.13,.23,'triangle');break
      case 'step':sound(890,160,.133,.32*e.volume,'noise');sound(105,42,.108,.22*e.volume);break
      case 'trigger':
      case 'fire':
        if(!e.previewed){
          if(e.kit===2){
            sound(202,26,.38,.66,'triangle')
            sound(1736,221,.27,.24)
          }else if(e.kit===1)sound(928,112,.112,.25,'triangle')
          else if(e.kit===3)sound(667,142,.19,.36,'triangle')
          else {
            sound(190,48,.16,.42,'triangle')
            sound(510,77,.14,.16)
          }
          sound(4900,275,.14,.31,'noise')
        }
        if(e.hit&&!e.headshot)sound(1283,1195,.083,.18,'triangle',.062)
        if(e.kill) {
          sound(1800,67,.53,.6,'noise',.05)
          sound(178,27,.48,.6,'triangle',.06)
          sound(969,1683,.155,.18,'sine',.12)
        }
        break
      case 'allyFire':sound(380,121,.11,.13,'triangle');sound(2700,370,.11,.09,'noise');break
      case 'hostile':sound(329,136,.28,.14,'sawtooth');sound(2400,350,.16,.17,'noise');break
      case 'impact':if(!e.hit)sound(2900,510,.095,.18,'noise');break
      case 'bossCast':
        if(e.cast.id==='rush'){
          sound(60,285,.87,.35,'sawtooth')
          sound(103,39,.66,.4,'triangle')
        }else{
          const note=e.cast.id==='salvo'?1150:490
          for(const delay of [0,.13,.26])sound(note,note*1.52,.105,.1,'square',delay)
        }
        break
      case 'warning':
        for(const delay of [0,.16,.32])sound(730,1150,.105,.12,'square',delay)
        break
      case 'cannon':sound(260,44,.34,.54,'triangle');sound(1900,220,.32,.4,'noise');break
      case 'explosion':
        sound(146,29,.58,.8)
        sound(2800,100,.76,.68,'noise')
        sound(540,60,.64,.42,'noise',.09)
        break
      case 'alert':sound(584,974,.23,.1,'square');sound(584,974,.23,.09,'square',.21);break
      case 'hurt':sound(180,32,.39,.52,'triangle');sound(2200,220,.28,.47,'noise');break
      case 'heal':sound(1600,3100,.59,.1,'noise');sound(378,694,.32,.17);break
      case 'healed':sound(440,660,.11,.15);sound(660,880,.23,.13,'sine',.1);break
      case 'bolt':
        sound(e.closing?2900:1100,e.closing?620:3400,.115,.32,'noise')
        sound(e.closing?680:395,145,.067,.24,'triangle',.032)
        break
      case 'reload':sound(3300,960,.2,.24,'noise');sound(91,376,.78,.12,'triangle',.25);break
      case 'charged':sound(894,956,.17,.14);sound(2100,350,.11,.21,'noise');break
      case 'loot':sound(589,611,.19,.16);sound(899,1106,.26,.15,'triangle',.095);break
      case 'found':{
        const note=[460,550,659,783,988,1175][e.tier]
        sound(note,note,.27,.19,'triangle')
        if(e.tier>=3)sound(note*1.5,note*1.5,.4,.11,'sine',.09)
        if(e.tier===5)sound(note*2,note*2,.6,.09,'sine',.18)
        break
      }
      case 'pull':sound(750,95,.29,.29,'noise');sound(103,271,1.12,.095,'triangle');break
      case 'powered':sound(235,76,.29,.25,'noise');[523,659,784].forEach((hz,i)=>sound(hz,hz,.47,.18,'triangle',.1+i*.11));break
      case 'pickup':sound(765,1280,.145,.21,'triangle');break
      case 'start':sound(261,330,.29,.22);sound(392,523,.35,.25,'triangle',.14);break
      case 'tick':sound(722,721,.18,.21);break
      case 'result':(e.result==='win'?[392,523,659,784,1047]:[330,294,247,147]).forEach((pitch,i)=>sound(pitch,pitch,.62,.26,'triangle',i*.128));break
      default:sound(550,320,.095,.16,'triangle');sound(1680,410,.043,.14,'noise')
    }
  }
}
