import test from 'node:test'
import assert from 'node:assert/strict'
import {create,advance,decide,balance,flux,step} from '../src/physics.js'
import {eventAt,schedule} from '../src/daily.js'
import {replay,board} from '../worker/board.js'
import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'

const day='2026-12-29',now=Date.parse(day+'T12:00:00Z')
test('Every date reproduces the complete 2026-12-31 schedule',()=>{
  const fixed=schedule()
  assert.deepEqual(fixed.jobs.map(j=>[j.start,j.name,j.reward,j.load,j.length]),[
    [10,'Image render',120,3000,14],[24,'Image render',120,2000,15],
    [35,'Data relay',180,2000,15],[47,'Climate model',420,17000,21],
    [61,'Map tiles',150,17500,14],[74.5,'AI training',390,35500,19],
    [88,'Video encode',260,24500,17],[100,'Final render',720,40000,18],
    [109,'Cloud search',450,29000,17],[118,'Fluid solver',720,38500,22],
    [133,'DNA storage',190,21500,15],[146,'Orbit model',360,34500,18],
    [159,'Star survey',210,22500,15]
  ])
  assert.deepEqual(fixed.events.map(e=>[e.type,e.start,e.end]),[
    ['shadow',47.09622183438574,68.90377816561428],
    ['flare',81,93],['surge',100,121],['leak',135,157]
  ])
  for(const date of [day,'2026-12-31','2027-01-01','2030-02-01']){
    assert.deepEqual(schedule(date),fixed)
    assert.deepEqual(create(date).jobs,fixed.jobs)
    assert.deepEqual(create(date).events,fixed.events)
  }
  const a=create(day),b=create(day)
  b.angle=0
  for(let i=0;i<660;i++){advance(a);advance(b)}
  assert.deepEqual(a.offer,b.offer)
  assert.equal(a.offer.start,10)
})
test('Each warning is advance notice only and events change physical terms',()=>{
  const g=create(day)
  for(const e of g.events){
    g.t=e.start-5
    assert.equal(eventAt(g,7),e)
    assert.equal(eventAt(g),undefined)
    assert.deepEqual(balance(g),flux(g.temp,g.angle,0,0,'',g.t<45?14000:19000))
    g.t=(e.start+e.end)/2
    const during=balance(g),base=flux(g.temp,g.angle)
    if(e.type==='shadow')assert.equal(during.solar,0)
    if(e.type==='flare')assert.equal(during.solar,base.solar*1.7)
    if(e.type==='surge'){
      assert.equal(during.compute,base.compute+6000)
      const burst=g.jobs.filter(j=>j.rush)
      assert.equal(burst.length,3)
      assert(burst.every(j=>j.start>=e.start&&j.start<e.end))
    }
    if(e.type==='leak'){
      assert(during.liquid<base.liquid&&during.solid===base.solid)
      assert(during.mass<base.mass)
    }
    assert.notEqual(during.rate,base.rate)
    const old=g.temp
    step(g,1/60)
    assert(Math.abs(g.temp-old-during.rate/60)<1e-10)
  }
})
function pilot(day,fail=false){
  const g=create(day),moves=[]
  while(!g.finish){
    const angle=fail?(g.t<18?35:90):g.frame<1800?12:18
    const choice=g.offer?(g.index===1||g.index===3?1:2):0
    if(g.angle!==angle||choice)moves.push([g.frame,angle*10,choice])
    if(choice)decide(g,choice===1)
    g.angle=angle
    advance(g)
  }
  return {day,moves,score:g.cash,finish:g.finish,frames:g.frame,initials:'AAA'}
}
test('Replays pay for completed work only and reject impossible claims',()=>{
  const a=pilot(day)
  assert.equal(a.finish,'Orbit complete')
  assert.equal(a.frames,10800)
  assert.equal(replay(a).cash,a.score)
  const failure=pilot(day,true)
  assert.equal(failure.finish,'Core overheated')
  assert.equal(replay(failure).cash,failure.score)
  for(const change of [{moves:[[0,0,1]]},{score:a.score+1},{score:1e9},{frames:60},{moves:[[0,901,0]]},{moves:[[0,0,0],[0,100,1]]},{finish:'Coolant froze'}]){
    assert.equal(replay({...a,...change}),undefined)
  }
})
test('All-time board uses the schema migration, rejects invalid data, persists ties and de-duplicates retries',async()=>{
  const sqlite=new DatabaseSync(':memory:')
  sqlite.exec(readFileSync('migrations/0001_scores.sql','utf8'))
  const db={prepare:sql=>({bind:(...args)=>()=>({results:sqlite.prepare(sql).all(...args)})}),batch:list=>list.map(q=>q())}
  const send=async(data,query='')=>board(new Request('https://example.org/api/board'+query,data?{method:'POST',body:JSON.stringify(data),headers:{'Content-Type':'application/json'}}:{}),db,now)
  const run=pilot(day)
  assert.equal((await send({...run,initials:'A1C'})).status,400)
  assert.equal((await send({...run,score:9999})).status,422)
  assert.equal((await (await send()).json()).top.length,0)
  for(const initials of ['AAA','AAA','BBB']){
    const r=await (await send({...run,initials})).json()
    assert(r.saved&&r.rank===1)
  }
  const data=await (await send(null,'?score=120')).json()
  assert.equal(data.rank,3)
  assert.equal(data.top.length,2)
  assert.equal((await board(new Request('https://example.org/api/board'),null)).status,503)
  sqlite.close()
})

test('Opening heat budget survives full Sun and early or late accepts, including on the Worker',()=>{
  // Cases include accepting the first two offers late to stack them near noon.
  const days=['2026-12-29','2026-12-30','2027-01-01','2027-03-04','2027-09-19']
  for(const d of days)for(const delays of [[0,0,0,0],[7.95,7.95,0,0],[7.95,7.95,7.95,7.95],[3,6,1,3]]){
    const g=create(d),moves=[]
    assert.deepEqual(g.jobs.slice(0,4).map(j=>j.start),[10,24,35,47])
    assert.deepEqual(g.jobs.slice(0,3).map(j=>j.load),[3000,2000,2000])
    assert.equal(balance(g).compute,14000)
    while(!g.finish){
      const take=g.offer&&g.t>=g.offer.start+(delays[g.index-1]??0)
      if(!g.frame||take)moves.push([g.frame,900,take?1:0])
      g.angle=90
      if(take)decide(g,true)
      advance(g)
      if(g.frame===3600){
        assert.equal(moves.length,5)
        assert(g.peak<59.5)
        assert(g.temp>0&&g.temp<60)
      }
    }
    assert(g.t>60)
    assert.equal(g.finish,'Core overheated')
    const checked=replay({day:d,moves,score:g.cash,finish:g.finish,frames:g.frame})
    assert.equal(checked.peak,g.peak)
    assert.equal(checked.temp,g.temp)
  }
})
test('The low initial electrical load ends at 45s, independent of inputs',()=>{
  const g=create(day)
  while(g.frame<3600){
    assert(!g.finish)
    assert.equal(balance(g).compute,g.t<45?14000:19000)
    advance(g)
  }
  assert(g.peak<51)
  assert(g.temp>0)
})

test('All-time ranks include legacy dates, share ties, cap the list and retain every run',async()=>{
  const sqlite=new DatabaseSync(':memory:')
  sqlite.exec(readFileSync('migrations/0001_scores.sql','utf8'))
  const db={prepare:sql=>({bind:(...args)=>()=>({results:sqlite.prepare(sql).all(...args)})}),batch:list=>list.map(q=>q())}
  const insert=sqlite.prepare('INSERT INTO scores VALUES (?,?,?,?,?,?)')
  const run=pilot(day)
  const scores=[2200,2200,2100,2000,1600,900,800,700,600,500,400,10]
  scores.forEach((score,i)=>insert.run('old'+i,i%2?'2026-12-29':'2026-12-30','OLD',score,365,now+i))
  const url='https://example.org/api/board?day=2028-01-01&score='
  const read=async score=>(await board(new Request(url+score),db,now)).json()
  assert.equal((await read(2200)).rank,1)
  assert.equal((await read(2100)).rank,3)
  const before=await read(run.score)
  assert.deepEqual(before.top.map(r=>r.score),scores.slice(0,10))
  assert.equal(before.rank,1+scores.filter(s=>s>run.score).length)
  for(const time of [now,now+86400000]){
    const req=new Request(url+run.score,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({...run,day:undefined})})
    const posted=await (await board(req,db,time)).json()
    assert.equal(posted.saved,true)
    assert.equal(posted.rank,before.rank)
  }
  assert.equal((await read(1)).rank,scores.length+2)
  assert.equal(sqlite.prepare('SELECT count(*) n FROM scores').get().n,scores.length+1)
  assert.deepEqual(sqlite.prepare("SELECT score FROM scores WHERE initials='OLD' ORDER BY created").all().map(r=>r.score),scores)
  sqlite.close()
})
