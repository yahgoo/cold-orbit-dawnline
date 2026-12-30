import {Euler,Quaternion,Vector3} from 'three'

// The spacecraft is viewed in a Sun-tracking frame. Z points at the Sun,
// then the whole frame is tilted toward the observer for a three-quarter view.
// Steering about solar Z can bank the boom without changing its incidence.
const tilt=26*Math.PI/180
export const view=new Quaternion().setFromAxisAngle(new Vector3(1,0,0),tilt)
export const solarDirection=new Vector3(0,0,1).applyQuaternion(view)
const rotation=new Euler()
export function aim(out,angle,roll){
  rotation.set((angle-90)*Math.PI/180,0,roll,'ZYX')
  return out.setFromEuler(rotation).premultiply(view)
}
