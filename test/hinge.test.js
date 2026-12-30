import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Quaternion,Vector3} from 'three'
import {aim,solarDirection} from '../src/hinge.js'
import {flux} from '../src/physics.js'
test('Blade and droplet plane incidence follows the thermal projected area even during a bank',()=>{
  const q=new Quaternion()
  for(let angle=0;angle<=90;angle++)for(const roll of [-.32,0,.32]){
    aim(q,angle,roll)
    const projection=new Vector3(0,0,1).applyQuaternion(q).dot(solarDirection)
    assert(Math.abs(projection-flux(34,angle).solar/flux(34,90).solar)<1e-10)
  }
})
