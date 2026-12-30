import {schedule,utcDay,eventAt} from './daily.js'
import {orbit} from './orbit.js'
// SI units. Single lumped node. Effective radiator area includes all emitting surfaces.
export const area=100, epsilon=.90, sigma=5.670374419e-8, capacity=27000
export const duration=180
// Fixed electrical load schedule, identical on every run and in score replay.
export const baseLoad=t=>t<45?14000:19000
export function flux(celsius,angle,watts=0,shadow=0,event='',base=19000){
  const full=epsilon*sigma*area*(celsius+273.15)**4
  // A puncture takes one third of the liquid circuit offline until isolation.
  const leaking=event==='leak',solid=full*.3,liquid=full*.7*(leaking?2/3:1)
  const emitted=liquid+solid
  const effectiveArea=area*(leaking?1-.7/3:1)
  const solar=.32*1361*effectiveArea*Math.sin(angle*Math.PI/180)*(1-shadow)*(event==='flare'?1.7:1)
  const earth=epsilon*237*effectiveArea*.25
  const compute=base+watts+(event==='surge'?6000:0)
  const mass=capacity*(leaking?.85:1)
  return {solar,earth,compute,emitted,liquid,solid,mass,rate:(compute+solar+earth-emitted)/mass}
}
export const clamp=a=>Math.max(0,Math.min(90,a))
export function create(day=utcDay()){
  return {day,...schedule(day),t:0,temp:34,peak:34,angle:64,cash:0,active:[],offer:null,index:0,finish:'',frame:0}
}
export function balance(g,extra=0){
  return flux(g.temp,g.angle,power(g)+extra,1-orbit(g.t).direct,eventAt(g)?.type,baseLoad(g.t))
}
export const power=g=>g.active.reduce((s,j)=>s+j.load,0)
export function decide(g,yes){
  if(!g.offer||g.finish)return
  if(yes)g.active.push({...g.offer,until:g.t+g.offer.length})
  g.offer=null
}
export function step(g,dt){
  if(g.finish)return
  dt=Math.min(dt,duration-g.t)
  const {rate}=balance(g)
  g.temp+=dt*rate
  g.t+=dt
  g.peak=Math.max(g.peak,g.temp)
  if(g.temp>=60||g.temp<=0){
    g.finish=g.temp>=60?'Core overheated':'Coolant froze'
    return
  }
  g.active=g.active.filter(j=>{
    if(g.t<j.until)return true
    g.cash+=j.reward
    return false
  })
  if(g.t>=duration){g.finish='Orbit complete';return}
  if(g.offer&&g.t>=g.offer.expires)decide(g,false)
  const job=g.jobs[g.index]
  if(job&&g.t>=job.start){
    g.index++
    const expires=Math.min(job.start+8,duration-job.length-.1)
    if(expires>g.t)g.offer={...job,expires}
  }
}

// Resolve input at a fixed simulation tick so a Worker can reproduce a run.
export function advance(g){
  step(g,1/60)
  g.frame++
}
// At the boundaries, reserve 0.0 and 60.0 for an actual threshold crossing.
export function readout(temp){
  if(temp<=0)return '0.0'
  if(temp>=60)return '60.0'
  return Math.min(59.9,Math.max(.1,temp)).toFixed(1)
}
export function thermalStatus(temp,rate,angle){
  if(temp>=60)return 'Core overheated'
  if(temp<=0)return 'Coolant froze'
  if(temp>=55&&rate>=0)return angle>0?'Too hot · Turn left':'Too hot · At max cooling'
  if(temp<=5&&rate<=0)return 'Too cold · Turn right'
  if(Math.abs(rate)<.005)return 'Stable'
  const speed=Math.abs(rate)<.05?'<0.1':Math.abs(rate).toFixed(1)
  return (rate>0?'↑ Heating':'↓ Cooling')+' · '+speed+'°C/s'
}
export function rateLabel(rate){
  if(Math.abs(rate)<.005)return 'steady'
  const speed=Math.abs(rate)<.05?'<0.1':Math.abs(rate).toFixed(1)
  return (rate>0?'↑ ':'↓ ')+speed+'°/s'
}
