import test from 'node:test'
import assert from 'node:assert/strict'
import {FrameMeter} from '../src/fps.js'
import {orbit,ingress,egress,orbitPeriod,altitude,radius} from '../src/orbit.js'
import {create,flux,step,duration} from '../src/physics.js'

test('Light direction moves with longitude, keeping a fixed terminator in the Earth frame',()=>{
  assert.equal(orbitPeriod,duration)
  const noon=orbit(0)
  let crossings=0,lit=true
  for(let t=0;t<=duration;t+=.5){
    const {x,y,z,phase}=orbit(t)
    const c=Math.cos(phase),s=Math.sin(phase)
    assert(Math.abs(Math.hypot(x,y,z)-1)<1e-10)
    assert(Math.abs(y*c-z*s-noon.y)<1e-10)
    assert(Math.abs(y*s+z*c-noon.z)<1e-10)
    if(lit!==(y>0)){crossings++;lit=y>0}
  }
  assert.equal(crossings,2)
  assert(orbit(6).y>0&&orbit(21).y<0&&orbit(130).y>0)
})
test('The shadow midpoint on each edge is a grazing ray, with a smooth transition',()=>{
  for(const t of [ingress,egress]){
    const {y,direct}=orbit(t)
    assert(y<0)
    assert(Math.abs((radius+altitude)*Math.sqrt(1-y*y)-radius)<1e-8)
    assert(Math.abs(direct-.5)<1e-8)
  }
  assert.equal(orbit(44).direct,1)
  assert.equal(orbit(58).direct,0)
  assert(orbit(58).bounce<orbit(0).bounce)
  assert.equal(orbit(72).direct,1)
})
test('Totality removes angle dependence, while IR and heat rejection continue',()=>{
  for(const t of [0,ingress,58,egress,73]){
    const g=create()
    g.angle=90;g.t=t
    const f=flux(g.temp,90,0,1-orbit(t).direct,'',t<45?14000:19000)
    const old=g.temp
    step(g,1/60)
    assert(Math.abs(g.temp-old-f.rate/60)<1e-10)
    if(t===58){
      assert.deepEqual(f,flux(old,0))
      assert(f.earth>0&&f.emitted>0&&f.rate<0)
    }else assert(f.solar>0&&f.rate>0)
  }
})
test('Frame rate uses real elapsed intervals including stalls and high-refresh displays',()=>{
  const m=new FrameMeter()
  assert.equal(m.sample(12),undefined)
  for(let t=22;t<=512;t+=10)assert.equal(m.sample(t),undefined)
  assert.equal(m.sample(1012),51)
  m.reset()
  assert.equal(m.sample(20000),undefined)
  for(let i=1;i<120;i++)assert.equal(m.sample(20000+i*1000/120),undefined)
  assert.equal(m.sample(21000),120)
})

import {RunFrames} from '../src/fps.js'
test('Run report includes full stalls and averages the slowest one percent in ms',()=>{
  const run=new RunFrames()
  let now=0
  run.sample(now)
  for(const gap of [...Array(198).fill(10),40,480])run.sample(now+=gap)
  assert.equal(run.report(),'80.0 FPS avg · Worst 1% 260.0 ms\n2 below 30 FPS · Longest 480.0 ms')
})
test('A pause breaks the interval, preserving earlier samples. Exactly 30 FPS is not below 30.',()=>{
  const run=new RunFrames()
  run.sample(0)
  run.sample(1000/30)
  run.pause()
  run.sample(60000)
  run.sample(60050)
  assert.equal(run.report(),'24.0 FPS avg · Worst 1% 50.0 ms\n1 below 30 FPS · Longest 50.0 ms')
  assert.equal(new RunFrames().report(),'No frame intervals recorded')
})
