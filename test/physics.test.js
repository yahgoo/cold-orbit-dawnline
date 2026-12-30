import test from 'node:test'
import assert from 'node:assert/strict'
import {balance,flux,step,decide,create,duration,readout,thermalStatus} from '../src/physics.js'
function play(control,dt=1/60){
  const g=create('2026-12-30')
  while(!g.finish&&g.t<=duration){
    control(g)
    step(g,dt)
  }
  return g
}
test('Radiative balance uses Kelvin, cosine projection from normal, Earth IR and eclipse',()=>{
  const f=flux(26.85,30,10000)
  assert.ok(Math.abs(f.emitted-41337)<2)
  assert.equal(f.earth,5332.5)
  assert.equal(f.compute,29000)
  assert.ok(Math.abs(f.solar-21776)<.01)
  assert.equal(flux(10,90,0,1).solar,0)
  assert.equal(flux(10,0).solar,0)
})
test('Drag left inverts initial heat flow',()=>{
  const g=create()
  assert.ok(balance(g).rate>0)
  g.angle=0
  assert.ok(balance(g).rate<0)
})
test('Maximum cooling with no work survives the first minute',()=>{
  const g=create('2026-12-30')
  g.angle=0
  for(let i=0;i<3600;i++)step(g,1/60)
  assert.equal(g.finish,'')
  assert(g.temp>0)
  assert.equal(g.cash,0)
})
test('Unattended and permanently shaded runs reach opposite limits',()=>{
  assert.equal(play(()=>{}).finish,'Core overheated')
  assert.equal(play(g=>g.angle=0).finish,'Coolant froze')
})
test('No payment on accept, decline or expiry',()=>{
  const g=create('2026-12-30')
  for(let i=0;i<780;i++)step(g,1/60)
  assert.ok(g.offer)
  const declined=structuredClone(g),expired=structuredClone(g)
  decide(g,true);decide(declined,false)
  assert.equal(g.cash,0)
  for(const run of [g,declined,expired]){
    run.angle=0
    for(let i=0;i<850;i++)step(run,1/60)
  }
  assert.equal(g.cash,120)
  assert.equal(declined.cash+expired.cash,0)
})
test('Full cooling and accepting everything overheats',()=>{
  assert.equal(play(g=>{g.angle=0;decide(g,true)}).finish,'Core overheated')
})
test('Selective pilot survives 180s with the same payout at multiple simulation rates',()=>{
  const pilot=g=>{g.angle=g.temp>9?0:35;decide(g,g.temp<37)}
  const a=play(pilot),b=play(pilot,1/120)
  assert.equal(a.finish,'Orbit complete')
  assert.equal(a.t,180)
  assert.ok(a.cash>1500)
  assert.equal(a.cash,b.cash)
})
test('Slow drift at either limit never reads Stable or reports an early shutdown',()=>{
  assert.equal(readout(59.99),'59.9')
  assert.equal(readout(60),'60.0')
  assert.equal(readout(.01),'0.1')
  assert.equal(readout(0),'0.0')
  assert.match(thermalStatus(59.99,.03,64),/Turn left/)
  assert.match(thermalStatus(.01,-.01,0),/Turn right/)
  assert.match(thermalStatus(59.99,-.03,0),/Cooling/)
})
