import test from 'node:test'
import assert from 'node:assert/strict'
import {Quaternion,Vector3} from 'three'
import {Flow,transit,actuator,bank,inlet,outlet} from '../src/curtain.js'
import {flux,capacity} from '../src/physics.js'
import {motor} from '../src/sound.js'
import {radiators} from '../src/radiators.js'

const zero=new Vector3(),z=new Vector3(0,0,1)
const attitude=a=>new Quaternion().setFromAxisAngle(z,bank(a))
const arrayVec=(buffer,i)=>new Vector3().fromArray(buffer,3*i)
const at=(f,i,t)=>arrayVec(f.origin,i).addScaledVector(arrayVec(f.velocity,i),t-f.birth[i])

test('A live drop travels straight through a drag and reversal in the inertial frame',()=>{
  const f=new Flow(),i=f.birth.length-1
  f.advance(0,attitude(64),zero)
  const p=at(f,i,0),v=arrayVec(f.velocity,i),b=f.birth[i]
  for(let frame=1;frame<=90;frame++){
    const t=frame/60
    f.advance(t,attitude(t<.6?0:90),new Vector3(.15,0,0))
    assert.equal(f.birth[i],b)
    assert.deepEqual(arrayVec(f.velocity,i),v)
    assert.ok(at(f,i,t).distanceTo(p.clone().addScaledVector(v,t))<1e-6)
  }
  assert.ok(Math.abs(v.length()*transit-(outlet-inlet))<.001)
})

// Transverse displacement against the current boom direction, for all active jets.
function run(seconds,hz,hold=0){
  const flow=new Flow()
  let a=64
  for(let frame=0;frame<=Math.round((seconds+hold)*hz);frame++){
    const t=frame/hz
    a=actuator(a,Math.max(0,64*(1-t/seconds)),1/hz)
    flow.advance(t,attitude(a),zero)
  }
  const lateral=new Vector3(0,1,0).applyQuaternion(attitude(a))
  let miss=0
  for(let i=0;i<flow.birth.length;i++){
    const age=seconds+hold-flow.birth[i]
    if(age<0||age>transit)continue
    miss=Math.max(miss,Math.abs(arrayVec(flow.velocity,i).dot(lateral))*age)
  }
  return miss
}
test('Rate changes the bend, with matching behavior across frame rates',()=>{
  for(const hz of [30,60,120]){
    const fast=run(.34,hz,.25),slow=run(2.6,hz,.25),settled=run(.34,hz,3)
    assert(fast>slow*1.25)
    assert(settled<.05)
    assert(Math.abs(fast-run(.34,60,.25))<.15)
  }
})
test('Reset clears old strips, repeated time holds launches while paused',()=>{
  const f=new Flow()
  f.advance(3,attitude(0),zero)
  const old=f.origin.slice()
  f.advance(3,attitude(90),zero)
  assert.deepEqual(f.origin,old)
  f.advance(0,attitude(64),zero)
  assert.ok(f.birth.every(t=>t<=0&&t>=-transit))
  assert.notDeepEqual(f.origin,old)
})
test('Liquid and solid emission partition the unchanged thermal sink',()=>{
  for(const t of [0,10,34,55,60]){
    const f=flux(t,30,5500)
    assert.equal(f.liquid+f.solid,f.emitted)
    assert(Math.abs(f.liquid/f.emitted-.7)<1e-12)
    assert(Math.abs(f.rate-(f.compute+f.earth+f.solar-f.liquid-f.solid)/capacity)<1e-12)
  }
})
test('Frost builds gradually, recedes after warming and clears on replay',()=>{
  const r=radiators(),ice=r.surface.uniforms.ice
  r.update(0,34,12000)
  assert.equal(ice.value,0)
  r.update(.1,1,8300)
  const first=ice.value
  r.update(3,1,8300)
  assert(ice.value>first&&first>0&&ice.value>.95)
  r.update(4,25,11000)
  assert(ice.value<.3)
  r.update(0,34,12000)
  assert.equal(ice.value,0)
})
test('Machine pitch, wind filter and gain rise monotonically with core temperature',()=>{
  for(let t=0;t<60;t++)for(const key of ['hz','cutoff','volume'])assert(motor(t)[key]<motor(t+1)[key])
})
import {rateLabel} from '../src/physics.js'
test('Offer shows a reversal when compute exceeds the current cooling margin',()=>{
  const before=flux(34,18),after=flux(34,18,13000)
  assert.match(rateLabel(before.rate),/↓/)
  assert.match(rateLabel(after.rate),/↑/)
  assert.ok(flux(34,64-33*195/153).rate<0)
})
