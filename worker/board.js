import {create,advance,decide} from '../src/physics.js'
import {utcDay,fixedSeed} from '../src/daily.js'

// An input row contains a tick, wheel angle in tenths of a degree and
// decision (0 = no action, 1 = accept, 2 = decline).
export function replay(data){
  if(!Array.isArray(data.moves)||data.moves.length>10800||
    !Number.isInteger(data.score)||data.score<=0||data.score>10000||
    !Number.isInteger(data.frames)||data.frames<1||data.frames>10800)return
  const g=create()
  let i=0
  while(!g.finish&&g.frame<data.frames){
    const row=data.moves[i]
    if(i<data.moves.length){
      if(!Array.isArray(row)||row.length!==3)return
      const [tick,a,choice]=row
      if(!Number.isInteger(tick)||tick<g.frame||tick>=data.frames)return
      if(tick===g.frame){
        if(!Number.isInteger(a)||a<0||a>900||![0,1,2].includes(choice))return
        if(choice&&!g.offer||!choice&&g.angle===a/10)return
        g.angle=a/10
        if(choice)decide(g,choice===1)
        i++
      }
    }
    advance(g)
  }
  if(!g.finish||g.frame!==data.frames||i!==data.moves.length||g.cash!==data.score||g.finish!==data.finish)return
  return g
}
const reply=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}})
const error=(message,status=400)=>reply({error:message},status)
export async function board(req,db,now=Date.now()){
  const url=new URL(req.url)
  if(!db)return error('Leaderboard offline',503)
  let data,entry
  if(req.method==='POST'){
    if(!req.headers.get('content-type')?.startsWith('application/json'))return error('JSON required',415)
    if(Number(req.headers.get('content-length'))>210000)return error('Run too large',413)
    const raw=await req.text()
    if(raw.length>210000)return error('Run too large',413)
    try{data=JSON.parse(raw)}catch{return error('Invalid run')}
    if(typeof data?.initials!=='string'||!/^[A-Z]{3}$/.test(data.initials))return error('Use three letters')
  }else if(req.method!=='GET')return error('Unsupported method',405)
  let score=Number(url.searchParams.get('score')||0)
  if(!Number.isInteger(score)||score<0||score>10000)return error('Invalid score')
  const queries=[]
  if(data){
    const run=replay(data)
    if(!run)return error('Run failed verification',422)
    score=run.cash
    // Dates are historical metadata only. Retrying across midnight is the same run.
    const day=utcDay(now)
    const bytes=new TextEncoder().encode(JSON.stringify([fixedSeed,data.initials,data.moves]))
    entry=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('')
    queries.push(db.prepare('INSERT OR IGNORE INTO scores (replay,day,initials,score,peak,created) VALUES (?,?,?,?,?,?)')
      .bind(entry,day,data.initials,score,Math.round(run.peak*10),now))
  }
  queries.push(
    db.prepare('SELECT initials,score FROM scores ORDER BY score DESC,created ASC,replay ASC LIMIT ?').bind(10),
    db.prepare('SELECT count(*)+1 AS place FROM scores WHERE score>?').bind(score))
  const result=await db.batch(queries)
  const top=result.at(-2).results
  return reply({top,rank:score?result.at(-1).results[0].place:null,saved:!!entry})
}
