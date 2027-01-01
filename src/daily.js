import {ingress,egress} from './orbit.js'

export const utcDay=(now=Date.now())=>new Date(now).toISOString().slice(0,10)
// The original 2026-12-31 UTC schedule is now shared by every run and replay.
export const fixedSeed=20261231
export function schedule(){
  let seed=fixedSeed
  function roll(n){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0
    return Math.floor(seed/4294967296*n)
  }
  const flare=78+roll(6), surge=100+roll(3), leak=133+roll(7)
  const events=[
    {type:'shadow',name:'Eclipse',start:ingress,end:egress,hint:'Jobs add heat'},
    {type:'flare',name:'Solar flare',start:flare,end:flare+12,hint:'Turn left'},
    {type:'surge',name:'Traffic surge',start:surge,end:surge+21,hint:'+6 kW · 1.5× pay'},
    {type:'leak',name:'Coolant leak',start:leak,end:leak+22,hint:'Less cooling'}
  ]
  // Keep the first job predictable. Shuffle heavier jobs and the light tail.
  const pool=[
    ['AI training',360,33500,19],['Climate model',420,37000,21],
    ['Fluid solver',480,38500,22],['Video encode',260,24500,17],
    ['AI training',390,35500,19],['Orbit model',360,34500,18],
    ['DNA storage',190,21500,15],['Final render',480,40000,18],
    ['Image render',120,13000,14],['Cloud search',300,29000,17]
  ]
  const light=[['Data relay',180,21000,15],['Map tiles',150,17500,14],['Star survey',210,22500,15]]
  const pick=rows=>rows.splice(roll(rows.length),1)[0]
  const times=[10,24,35,47,61,74.5,88,surge,surge+9,surge+18,133,146,159]
  const jobs=times.map((start,i)=>{
    const [name,pay,load,length]=i===0?['Image render',120,3000,14]:[2,4,12].includes(i)?pick(light):pick(pool)
    // Keep the seeded order, payouts and number of draws. The opening
    // tasks use small batches, with the first larger load due in eclipse.
    const watts=i===1||i===2?2000:i===3?Math.min(load,17000):load
    const rush=start>=surge&&start<surge+21
    return {start,name,reward:rush?pay*1.5:pay,load:watts,length:i===1?15:length,rush}
  })
  return {jobs,events}
}
export const eventAt=(g,lead=0)=>g.events.find(e=>g.t>=e.start-lead&&g.t<e.end)
