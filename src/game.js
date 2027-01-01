import {eventAt} from './daily.js'
import {results,openingBoard} from './results.js'
import {FrameMeter,RunFrames} from './fps.js'
import {sound} from './sound.js'
import {vehicle} from './vehicle.js'
import {drawSky} from './sky.js'
import {create,advance,decide,clamp,power,balance,duration,readout,thermalStatus,rateLabel} from './physics.js'

const $=id=>document.getElementById(id)
const wheel=$('wheel'),modal=$('modal')
let ticks=0,choice=0,previousAngle=640,first=true
try{first=!localStorage.getItem('orbit-parts-v4')}catch{}
function newRun(){
  ticks=choice=0
  previousAngle=640
  return {...create(),moves:[]}
}
let g=newRun(),paused=true,drag=null,turned=false
const craft=vehicle($('station')),audio=sound($('audio'))
function resize(){drawSky($('sky'));craft.resize();craft.render(g.t,g.angle,g.temp,eventAt(g)?.type)}
resize()
window.addEventListener('resize',resize)
const dollars=x=>'$'+x.toLocaleString('en-US')
function write(id,v){if($(id).textContent!==v)$(id).textContent=v}
let math=false
$('math-toggle').onclick=()=>{
  math=!math
  $('math-toggle').setAttribute('aria-pressed',String(math))
  write('math-toggle',math?'Hide the math':'Show the math')
  $('desk').classList.toggle('math',math)
  $('gains').hidden=$('losses').hidden=$('explain').hidden=!math
  write('explain','Radiation = εσAT⁴ · T in kelvin. Core change = (Sun + Earth IR + compute − radiation) ÷ heat capacity. Live power in kW beside the wheel.')
  draw()
}
$('fans').onclick=()=>{
  $('explain').hidden=false
  write('explain','No air in space. Fans cannot carry heat into a vacuum. The radiators still emit infrared light.')
}
function draw(){
  const notice=eventAt(g,7),active=eventAt(g),eclipsed=active?.type==='shadow'
  const remaining=notice?Math.ceil((active?notice.end:notice.start)-g.t):0
  const soon=notice?.type==='shadow'&&!active
  const name=notice?.type==='leak'&&!active?'Micrometeoroid':notice?.name
  const phase=notice?name+(active?' · ':' in ')+remaining+'s':'Core temp'
  const cue=notice?({shadow:active?'Eclipse':'Save heat',flare:'Turn left',surge:'1.5× pay',leak:active?'−23% area':'Shed load'})[notice.type]:''
  write('phase',phase)
  $('phase').classList.toggle('alert',!!notice)
  write('dial-label',cue||(g.angle<=12?'Space':g.angle>=78?'Sun':'Radiator'))
  $('wheel').classList.toggle('notified',!!notice)
  write('sun-label',eclipsed?'In '+remaining+'s':'Sun')
  $('desk').classList.toggle('eclipse',eclipsed)
  const hideParts=!first||g.t>=6.5
  if($('legend-parts').hidden!==hideParts){
    $('legend-parts').hidden=hideParts
    craft.resize()
  }
  if(first&&g.t>=6.5){
    first=false
    try{localStorage.setItem('orbit-parts-v4','1')}catch{}
  }
  const left=Math.ceil(duration-g.t),f=balance(g),a=Math.round(g.angle)
  if(math){
    const kw=w=>(w/1000).toFixed(1)
    write('losses','εσAT⁴\n−'+kw(f.emitted)+' kW\nMass × c\n'+kw(f.mass)+' kJ/K')
    write('gains','+'+kw(f.solar)+' kW\nEarth IR\n+'+kw(f.earth)+' kW\nCompute\n+'+kw(f.compute)+' kW')
  }
  write('time',Math.floor(left/60)+':'+String(left%60).padStart(2,'0'))
  write('cash',dollars(g.cash))
  audio.update(g.temp)
  write('angle',a+'°')
  wheel.setAttribute('aria-valuenow',a)
  wheel.style.setProperty('--rot',(g.angle/90*240-120)+'deg')
  write('temp',readout(g.temp))
  $('bar').style.setProperty('--pos',g.temp/60*100+'%')
  const warning=g.temp>=55&&f.rate>=0||g.temp<=5&&f.rate<=0
  $('trend').style.color=warning?'#ff9677':f.rate>=.005?'var(--orange)':f.rate<=-.005?'var(--blue)':'white'
  write('trend',eclipsed&&warning?(g.temp<=5?'Too cold · Take a job':'Too hot · Decline jobs'):thermalStatus(g.temp,f.rate,g.angle))
  const j=g.offer
  $('preview').hidden=!j||warning
  if(j&&!warning){
    const projected=balance(g,j.load)
    write('trend','Now '+rateLabel(f.rate))
    write('preview','If accepted '+rateLabel(projected.rate))
    $('preview').style.color=projected.rate>0?'var(--orange)':'var(--blue)'
  }
  $('coolant-label').hidden=g.index>0
  $('job').hidden=!j
  $('job').classList.toggle('teaching',g.t<30)
  $('tasks').hidden=!!j||(!turned&&!g.active.length&&!notice)
  $('hint').hidden=!!j||turned||!!g.active.length||!!notice
  wheel.classList.toggle('pulse',!turned&&!eclipsed)
  if(j){
    write('name',j.name)
    write('pay','+'+dollars(j.reward))
    write('cost','+'+j.load/1000+' kW · '+j.length+'s')
    $('yes').style.setProperty('--life',(j.expires-g.t)*12.5+'%')
  }else if(turned||g.active.length||notice){
    const task=g.active.reduce((next,j)=>!next||j.until<next.until?j:next,null)
    const next=g.jobs[g.index]
    const nextText=next?'Next job in '+Math.ceil(next.start-g.t)+'s':'Queue closed'
    const advice=notice?(notice.type==='leak'?(active?'Coolant lost · Less cooling':'Leak risk · Leave room to cool'):soon?'Save heat for eclipse':notice.hint):''
    write('running',task?task.name+' · '+dollars(task.reward)+' in '+Math.ceil(task.until-g.t)+'s':advice||(g.t<30?'Keep the core between 0° and 60°C':nextText))
    write('stats',task?(advice||(!turned?'Drag left to cool':g.active.length+' running · +'+power(g)/1000+' kW')):g.t<30||advice?nextText:'Stay above 0° and below 60°C')
  }
}
$('tasks').innerHTML='<span id="running"></span><small id="stats"></small>'
function turn(v){
  if(paused||g.finish)return
  g.angle=clamp(v)
  if(balance(g).rate<-.05)turned=true
  draw()
}
wheel.onpointerdown=e=>{
  if(!e.isPrimary)return
  wheel.setPointerCapture(e.pointerId)
  const b=wheel.getBoundingClientRect(),x=b.left+b.width/2,y=b.top+b.height/2
  const a=Math.atan2(e.clientX-x,y-e.clientY)
  drag={x,y,a,px:e.clientX,py:e.clientY,start:g.angle,w:b.width,linear:Math.hypot(e.clientX-x,e.clientY-y)<b.width*.3}
}
wheel.onpointermove=e=>{
  if(!drag||!e.isPrimary)return
  const d=drag
  const dx=e.clientX-d.px,dy=e.clientY-d.py
  if(!d.mode){
    if(Math.hypot(dx,dy)<3)return
    d.mode=d.linear||Math.abs(dx)>Math.abs(dy)*1.8?'swipe':'rotate'
  }
  if(d.mode==='swipe')return turn(d.start+dx*195/d.w)
  const a=Math.atan2(e.clientX-d.x,d.y-e.clientY),delta=a-d.a
  turn(g.angle+Math.atan2(Math.sin(delta),Math.cos(delta))*67.5/Math.PI)
  d.a=a
}
wheel.onpointerup=wheel.onpointercancel=e=>{
  if(!e.isPrimary)return
  if(wheel.hasPointerCapture(e.pointerId))wheel.releasePointerCapture(e.pointerId)
  drag=null
}
wheel.onlostpointercapture=()=>drag=null
wheel.onwheel=e=>{e.preventDefault();turn(g.angle+Math.sign(e.deltaY||e.deltaX)*-3)}
document.onkeydown=e=>{
  if(paused||g.finish)return
  const k=e.key
  if(k==='Escape'||k==='p')return pause()
  const shift={ArrowLeft:-3,ArrowRight:3,ArrowUp:3,ArrowDown:-3,Home:-90,End:90}[k]
  if(shift){e.preventDefault();turn(g.angle+shift)}
}
// Don't depend on Safari synthesizing a click just after a captured drag.
// Confirm the same live offer, inside the button, on a primary touch release.
for(const [button,accept] of [[$('yes'),true],[$('no'),false]]){
  let pressed
  const choose=()=>{if(!paused&&g.offer){choice=accept?1:2;decide(g,accept);draw()}}
  button.onpointerdown=e=>{
    if(e.isPrimary&&e.pointerType==='touch')pressed={id:e.pointerId,offer:g.offer}
  }
  button.onpointercancel=()=>{pressed=null}
  button.onpointerup=e=>{
    if(pressed?.id!==e.pointerId)return
    const {offer}=pressed
    pressed=null
    const b=button.getBoundingClientRect()
    if(offer===g.offer&&e.clientX>=b.left&&e.clientX<=b.right&&e.clientY>=b.top&&e.clientY<=b.bottom)choose()
  }
  button.onclick=e=>{if(e.pointerType!=='touch'||e.detail===0)choose()}
}
let runFrames=new RunFrames()
$('copy-stats').onclick=async()=>{
  const current=runFrames
  const text='Cold Orbit — '+g.finish+'\nPerformance\n'+$('metrics').textContent+'\nUser agent: '+navigator.userAgent
  try{
    await navigator.clipboard.writeText(text)
    if(current===runFrames)write('copy-stats','Copied!')
  }catch{
    if(current!==runFrames)return
    const field=$('stats-text')
    field.value=text
    field.hidden=false
    field.focus()
    field.select()
    write('copy-stats','Select and copy below')
  }
}
function show(){
  audio.run(false)
  const over=!!g.finish
  results(g)
  $('tools').hidden=over
  $('explain').hidden=true
  write('title',g.finish||'Orbit paused')
  write('summary','Finish compute jobs to earn money.\nStay above 0°C and below 60°C.\nTurn left to cool or right to heat.\nIn eclipse, jobs can keep you warm.')
  $('performance').hidden=!over
  $('copy-stats').hidden=!over
  $('stats-text').hidden=true
  if(over){
    write('metrics',runFrames.report())
    write('copy-stats','Copy stats')
  }
  write('again',over?'Play again':'Resume')
  drag=null
  modal.showModal()
  $('title').focus({preventScroll:true})
  modal.scrollTop=0
}
function pause(){if(!g.finish&&!paused){paused=true;runFrames.pause();show()}}
const meter=new FrameMeter(),fps=$('fps')
let measuring=false
function clearMeter(){
  meter.reset()
  write('fps',measuring?'… FPS':'FPS')
}
fps.onclick=()=>{
  measuring=!measuring
  fps.setAttribute('aria-label',measuring?'Hide FPS':'Show FPS')
  fps.setAttribute('aria-pressed',String(measuring))
  clearMeter()
}
function restart(){runFrames=new RunFrames();clearMeter();g=newRun();turned=false;paused=false;modal.close();audio.run(true);last=performance.now();draw()}
$('reset').onclick=restart
$('pause').onclick=pause
$('again').onclick=()=>{if(g.finish)return restart();modal.close();clearMeter();audio.run(true);paused=false;last=performance.now()}
modal.oncancel=e=>{e.preventDefault();if(!g.finish&&!modal.classList.contains('opening'))$('again').click()}
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()})
let last=performance.now(),slow=0,nextPaint=0
audio.run(false)
draw()
openingBoard(()=>{
  document.querySelector('main').classList.add('in-flight')
  craft.resize()
  // Job text and event labels can wrap on small phones.
  new ResizeObserver(()=>craft.resize()).observe($('space'))
  last=performance.now()
  audio.run(true)
  paused=false
})
function tick(now){
  requestAnimationFrame(tick)
  const elapsed=(now-last)/1000
  last=now
  if(paused||g.finish)return
  runFrames.sample(now)
  ticks+=Math.min(.25,Math.max(0,elapsed))*60
  while(ticks>=1&&!g.finish){
    const angle=Math.round(g.angle*10)
    if(previousAngle!==angle||choice)g.moves.push([g.frame,angle,choice])
    g.angle=angle/10
    previousAngle=angle
    choice=0
    advance(g)
    ticks--
  }
  if(now>=nextPaint||g.finish){draw();nextPaint=now+50}
  craft.render(g.t,g.angle,g.temp,eventAt(g)?.type)
  if(measuring){
    const rate=meter.sample(now)
    if(rate!==undefined)write('fps',rate.toFixed(1)+' FPS')
  }
  slow=elapsed>.024?slow+(elapsed>.032?3:1):Math.max(0,slow-1)
  if(slow>17){craft.reduce();slow=0}
  if(g.finish)show()
}
requestAnimationFrame(tick)
