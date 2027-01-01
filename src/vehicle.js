import {aim,solarDirection} from './hinge.js'
import {earth} from './earth.js'
import {orbit} from './orbit.js'
import {curtain,actuator,bank} from './curtain.js'
import {radiators} from './radiators.js'
import {flux} from './physics.js'
import * as T from 'three'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'

// One batch per material per movable part. Model axes: X boom, Y spine, Z deck.
export function vehicle(canvas){
  const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'high-performance'})
  const scene=new T.Scene(),cam=new T.OrthographicCamera(-10,10,5,-5,.1,100)
  cam.position.z=30
  const ship=new T.Group()
  scene.add(ship)
  const key=new T.DirectionalLight(0xffecd3,3.4)
  const globe=earth(scene)
  const rim=new T.DirectionalLight(0x87cfff,3.1)
  rim.position.set(-1,-5,2)
  const kick=new T.DirectionalLight(0x94c9ff,.8)
  kick.position.set(-2,0,4)
  const fill=new T.HemisphereLight(0xc0dbff,0x354d7c,1.05)
  scene.add(key,rim,kick,fill)
  const mat=(color,specular=0x383838,shininess=28)=>new T.MeshPhongMaterial({color,specular,shininess})
  const steel=mat(0x718399),shell=mat(0xd4d9da),black=mat(0x101825,0x131722),dark=mat(0x243244),
    gold=mat(0xba6221,0xe3994c,12),copper=mat(0xf28a34),blue=new T.MeshBasicMaterial({color:0x82faff}),
    amber=new T.MeshBasicMaterial({color:0xff8832})
  const cube=new T.BoxGeometry(),orb=new T.SphereGeometry(1,12,8)
  const batches=new Map()
  function part(geom,m,x,y,z,a,b,c,rx=0,ry=0,rz=0){
    const g=geom.clone().scale(a,b,c).rotateX(rx).rotateY(ry).rotateZ(rz).translate(x,y,z)
    if(!batches.has(m)) batches.set(m,[])
    batches.get(m).push(g)
  }
  function flush(parent){
    for(const [m,geos] of batches){
      parent.add(new T.Mesh(mergeGeometries(geos),m))
      geos.forEach(g=>g.dispose())
    }
    batches.clear()
  }
  const box=(m,...args)=>part(cube,m,...args)
  const cyl=new T.CylinderGeometry(1,1,1,32)
  const tube=(m,x,y,z,r,h,rx=0,rz=0)=>part(cyl,m,x,y,z,r,h,r,rx,0,rz)
  const cross=(m,x,y,z,r,h)=>tube(m,x,y,z,r,h,0,Math.PI/2)
  // Pressure hull, multilayer insulation, avionics bays and exposed piping
  tube(black,0,0,0,.92,4.2)
  for(const [y,r,h,m] of [
    [-2.34,.42,.2,steel],[-2.18,.64,.18,dark],[-2,.76,.17,shell],
    [-1.76,.85,.27,gold],[-1.58,.9,.1,steel],[-1.04,.96,.92,shell],
    [-.54,1.01,.1,black],[-.42,.99,.14,copper],[.04,1,.69,dark],
    [.42,1.02,.1,steel],[.87,.96,.78,shell],[1.34,.93,.15,black],
    [1.56,.88,.26,gold],[1.9,.78,.37,shell],[2.17,.65,.14,steel],
    [2.32,.53,.14,black],[2.48,.44,.21,shell],[2.65,.26,.18,dark]
  ])tube(m,0,y,0,r,h)
  for(let i=0;i<24;i++){
    const a=i*Math.PI/12, x=Math.sin(a),z=Math.cos(a)
    for(const y of [-1.02,.85]){
      box(i%3?steel:black,x*.966,y,z*.966,.021,.8,.025,0,a)
      if(i%4===0)box(dark,x*.976,y,z*.976,.18,.44,.05,0,a)
    }
    box(i%2?steel:gold,x*1.01,.05,z*1.01,.12,.49,.07,0,a)
    box(i%2?dark:steel,x*.79,-1.99,z*.79,.09,.13,.055,0,a)
  }
  // Docking ring and narrow cyan running lights
  tube(black,0,-2.46,0,.34,.07)
  for(let i=0;i<12;i++)box(i%3?steel:blue,.375*Math.sin(i*.524),-2.45,.375*Math.cos(i*.524),.12,.03,.038,0,i*.524)
  for(const s of [-1,1]){
    tube(steel,s*.64,0,.77,.062,3.18)
    tube(gold,s*.74,0,.7,.036,3.42)
    box(black,s*1.08,.1,0,.56,2.61,.68)
    for(let j=0;j<6;j++){
      const y=-.93+j*.41
      box(j===3?gold:shell,s*1.129,y,.04,.47,.365,.75)
      box(dark,s*1.14,y,.42,.36,.245,.05)
      for(let l=0;l<4;l++)box(l===2&&j%2===0?blue:steel,s*1.14,y-.09+l*.06,.46,.26,.018,.025)
    }
    cross(dark,s*1.78,0,0,.29,1.24)
    for(let i=0;i<7;i++)cross([shell,steel,gold,dark,steel,gold,shell][i],s*(1.42+i*.135),0,0,.33-i*.011,.118)
    for(const k of [-1,1]){
      tube(steel,s*.48,k*2.37,-.18,.026,1.52)
      tube(shell,s*.48,k*2.99,-.18,.056,.22)
      part(orb,k===s?blue:amber,s*.48,k*3.154,-.18,.046,.046,.046)
      cross(steel,s*1.72,k*.37,0,.044,1.32)
    }
  }
  box(dark,0,-.03,1.02,.88,1.52,.29)
  box(shell,0,-.02,1.18,.74,1.35,.12)
  box(black,0,-.28,1.26,.58,.57,.08)
  for(let i=0;i<6;i++)box(i%2?steel:blue,0,-.51+.09*i,1.315,.45,.027,.04)
  tube(steel,0,.36,1.37,.22,.3,Math.PI/2)
  tube(black,0,.36,1.55,.15,.1,Math.PI/2)
  // Offset radio dish
  tube(steel,-.86,1.43,.85,.045,1.65,Math.PI/2)
  part(new T.CylinderGeometry(.52,.15,.25,32),shell,-.86,1.43,1.59,1,1,1,1.12,-.35)
  tube(black,-.94,1.54,1.86,.024,.6,1.12)
  part(orb,gold,-.94,1.68,2.12,.066,.066,.066)
  flush(ship)
  // Independent sun-tracking yoke, decoupled from the radiator drive.
  const arrays=new T.Group()
  scene.add(arrays)
  const cells=mat(0x0b285d,0x395ea8,24),grid=mat(0x8ab8fb)
  cells.emissive.set(0x07153d)
  grid.emissive.set(0x244887)
  tube(steel,0,2.24,-.9,.105,3.56)
  cross(gold,0,3.99,-.9,.085,2.5)
  for(const side of [-1,1]){
    const cx=side*2.55,cy=3.99
    box(steel,cx,cy,-.94,3.76,1.46,.095)
    box(cells,cx,cy,-.86,3.66,1.36,.06)
    for(let i=-4;i<=4;i++)box(i===0?gold:grid,cx+i*.455,cy,-.82,i===0?.096:.034,1.36,.025)
    for(let i=-1;i<=1;i++)box(grid,cx,cy+i*.34,-.815,3.66,.031,.026)
    box(gold,cx,cy-.71,-.86,3.76,.042,.08)
  }
  flush(arrays)
  const wings=new T.Group()
  scene.add(wings)
  const thermal=radiators(),drops=curtain(scene)
  const halo=new T.PlaneGeometry(4.35,8.2)
  for(const s of [1,-1]){
    // Forked nozzles and outboard collection blocks. The back truss stays clear of the flow.
    box(black,s*2.47,0,0,.33,4.36,.32)
    box(steel,s*2.31,0,0,.07,4.6,.32)
    box(gold,s*2.55,0,0,.14,4.45,.35)
    box(black,s*2.64,0,0,.09,4.24,.37)
    box(blue,s*2.68,0,.19,.051,4.14,.035)
    for(let j=0;j<26;j++){
      const y=(j-12.5)*.146
      cross(j%3?steel:shell,s*2.63,y,.04,.053,.19)
      box(blue,s*2.702,y,.082,.07,.06,.079)
    }
    for(const k of [-1,1]){
      box(steel,s*2.03,k*.84,-.06,.08,1.87,.09,0,0,-s*k*.49)
      box(dark,s*4.86,k*2.24,-.16,4.9,.11,.11)
      box(steel,s*4.86,k*2.29,-.16,4.9,.035,.12)
      box(gold,s*4.88,k*2.19,-.15,4.75,.04,.08)
      for(let i=0;i<8;i++)box(shell,s*(2.72+i*.592),k*2.24,-.16,.085,.15,.15)
      box(steel,s*7.08,k*1.14,0,.14,2.25,.16)
      box(gold,s*7.08,k*2.21,0,.23,.15,.23)
      for(const l of [-1,1])box(thermal.surface,s*2.42,k*1.14+l*.45,.178,.26,.72,.065)
      part(orb,s===1?amber:blue,s*7.08,k*2.34,0,.065,.065,.065)
    }
    // Five long separated vanes make pitch and foreshortening readable.
    // The exposed service spine is on the positive (sunward) face.
    for(let i=0;i<5;i++){
      const x=s*(7.34+.395*i),length=4.64-i*.17
      box(thermal.surface,x,0,0,.29,length,.095)
      box(steel,x,0,-.075,.14,length,.055)
      for(const k of [-1,1])box(shell,x,k*(length/2-.036),.01,.3,.074,.135)
    }
    box(dark,s*8.06,0,0,2.2,.21,.18)
    box(copper,s*8.06,0,.107,2.19,.077,.035)
    box(blue,s*6.975,0,.085,.048,4.2,.10)
    const bloom=new T.Mesh(halo,thermal.glow)
    bloom.position.set(s*8.08,0,.17)
    wings.add(bloom)
  }
  flush(wings)
  const worldRotation=new T.Quaternion(),worldPosition=new T.Vector3()
  const reduceMotion=matchMedia('(prefers-reduced-motion: reduce)')
  let impact=-1,lastEvent
  let w,h,scale=20,ratio=2,level=0,orientation=64,previous=0
  // Keep the station framed in its original slot. After Play, extend only
  // the bottom of the camera and canvas through the controls to the safe edge.
  let extra=0
  function resize(){
    const slot=canvas.parentElement,main=slot.parentElement
    const playing=main.classList.contains('in-flight')
    const bounds=slot.getBoundingClientRect()
    w=slot.clientWidth||1;h=slot.clientHeight||1
    const height=playing?main.getBoundingClientRect().bottom-bounds.top:bounds.height
    extra=Math.max(0,Math.round(height)-h)
    canvas.style.height=playing?height+'px':'100%'
    ratio=Math.min([2,1.5,1,.8][level],devicePixelRatio)
    renderer.setPixelRatio(ratio);renderer.setSize(w,h+extra,false)
    scale=Math.min(w/19.2,h/13.65,68)
    cam.left=-(cam.right=w/scale/2);cam.top=h/scale*.367;cam.bottom=cam.top-(h+extra)/scale
    cam.updateProjectionMatrix()
  }
  function render(t,angle,temp,event){
    if(t<=0||t<previous){orientation=angle;impact=-1}
    if(event==='leak'&&lastEvent!==event)impact=t
    lastEvent=event
    const jolt=reduceMotion.matches?0:Math.max(0,1-(t-impact)/.32)
    cam.position.set(.12*jolt*Math.sin(t*90),.08*jolt*Math.sin(t*77),30)
    orientation=actuator(orientation,angle,Math.max(0,t-previous))
    previous=t
    const {liquid,solid}=flux(temp,angle,0,0,event)
    const light=orbit(t),{direct,bounce}=light
    globe(light,w,h,level,extra)
    key.position.copy(solarDirection)
    key.intensity=direct*(event==='flare'?7.31:4.3)
    rim.intensity=.26+bounce*2.1
    kick.intensity=.29+direct*.63+bounce*.38
    fill.intensity=.34+direct*.58+bounce*.31
    thermal.update(t,temp,solid,light,angle)
    // Pitch is immediate. Only the roll about the Sun has mechanical lag.
    const roll=bank(orientation)*.73
    ship.rotation.set(-.58+.025*Math.sin(t*.36),.23+.035*Math.cos(t*.28),roll+.012*Math.sin(t*.48),'ZYX')
    ship.position.y=.045*Math.sin(t*.53)
    wings.position.copy(ship.position)
    aim(wings.quaternion,angle,roll)
    wings.getWorldQuaternion(worldRotation)
    wings.getWorldPosition(worldPosition)
    drops(t,worldRotation,worldPosition,liquid,ratio*scale,level>=2?2:1,light)
    renderer.render(scene,cam)
  }
  return {resize,render,reduce:()=>{if(level<3){level++;resize()}}}
}
