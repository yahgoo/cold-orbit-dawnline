// Co-rotating camera. +Y is the station radial, +Z the tangent, +X orbit normal.
// One stylised polar-inclined revolution per run. Earth rotation is omitted.
export const orbitPeriod=180, radius=6371, altitude=1550
const spin=2*Math.PI/orbitPeriod, start=64*Math.PI/180, amplitude=.64
const limb=Math.sqrt(1-(radius/(radius+altitude))**2)
const penumbra=.014
const halfShadow=Math.acos(limb/amplitude)/spin
const midnight=(Math.PI-start)/spin
export const ingress=midnight-halfShadow,egress=midnight+halfShadow
function smooth(x){const a=Math.max(0,Math.min(1,x));return a*a*(3-2*a)}
export function orbit(time){
  const phase=time*spin+start
  const x=Math.sqrt(1-amplitude*amplitude),y=amplitude*Math.cos(phase),z=-amplitude*Math.sin(phase)
  const direct=smooth(.5+(y+limb)/(2*penumbra))
  // Hemispheric day fraction as a soft proxy for blue diffuse fill.
  const bounce=smooth(.5+y*.88)
  return {x,y,z,direct,bounce,phase:phase-start}
}
