import * as T from 'three'

// In the local inertial frame the pump specifies an absolute exit velocity.
// The reservoir pre-fills the steady state and replaces one row at a time.
export const transit=1.85, inlet=2.68, outlet=7.01
const dx=outlet-inlet, lanes=26, rows=60, count=lanes*rows*2, interval=transit/rows
function random(i){
  i=Math.imul(i^(i>>>16),0x45d9f3b)
  i=Math.imul(i^(i>>>16),0x45d9f3b)
  return ((i^(i>>>16))>>>0)/4294967296
}
const V=new T.Vector3(),Q=new T.Quaternion()
export const bank=angle=>(45-angle)*.0095
export function actuator(current,target,dt){
  // Damped gimbal, expressed in degrees. Only new launches follow this angle.
  return current+(target-current)*(-Math.expm1(-dt/.19))
}
export class Flow{
  origin=new Float32Array(count*3)
  velocity=new Float32Array(count*3)
  birth=new Float32Array(count)
  gleam=new Float32Array(count)
  oldRotation=new T.Quaternion()
  oldPosition=new T.Vector3()
  offset=new T.Vector3()
  last=-1
  reset(t,q,p){
    for(let row=0;row<rows;row++)this.launch(row,t-(rows-row)*interval,q,p)
    this.next=t
    this.row=0
    this.remember(t,q,p)
  }
  launch(row,t,q,p){
    for(let col=0;col<lanes*2;col++){
      const i=row*lanes*2+col,sign=col<lanes?-1:1
      const lane=col%lanes
      // Independent jet phases avoid a rigid grid. Jitter lives only at launch.
      const seed=random(i+136)
      const jitter=random(i+4821)
      this.birth[i]=t+interval*seed
      this.gleam[i]=jitter
      const y=(lane-(lanes-1)/2)*.146+(seed-.5)*.023
      V.set(sign*inlet,y,.05+(jitter-.5)*.08).applyQuaternion(q).add(p).toArray(this.origin,3*i)
      V.set(sign*dx/transit,(jitter-.5)*.018,(seed-.5)*.02).applyQuaternion(q).toArray(this.velocity,3*i)
    }
  }
  remember(t,q,p){
    this.last=t
    this.oldPosition.copy(p)
    this.oldRotation.copy(q)
  }
  advance(t,q,p){
    if(this.last<0||t<this.last||t-this.last>transit)this.reset(t,q,p)
    if(t===this.last)return false
    let changed=false
    while(this.next+interval<=t){
      const u=T.MathUtils.clamp((this.next-this.last)/(t-this.last),0,1)
      Q.slerpQuaternions(this.oldRotation,q,u)
      this.offset.lerpVectors(this.oldPosition,p,u)
      this.launch(this.row,this.next,Q,this.offset)
      this.row=(this.row+1)%rows
      this.next+=interval
      changed=true
    }
    this.remember(t,q,p)
    return changed
  }
}

export function curtain(scene){
  const flow=new Flow(),geometry=new T.BufferGeometry()
  const bind=(name,buffer,n)=>geometry.setAttribute(name,new T.BufferAttribute(buffer,n).setUsage(T.DynamicDrawUsage))
  bind('position',flow.origin,3)
  bind('velocity',flow.velocity,3)
  bind('birth',flow.birth,1)
  bind('gleam',flow.gleam,1)
  const uniforms={sun:{value:1},earth:{value:0},clock:{value:0},wattage:{value:1},pixels:{value:20},stride:{value:1}}
  const shader=new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneFactor,uniforms,
    vertexShader:`
      uniform float clock,wattage,pixels,stride;
      attribute vec3 velocity;
      attribute float birth,gleam;
      varying float light,progress,shine;
      void main(){
        float age=clock-birth;
        progress=age/${transit};
        if(age<0.||progress>1.||mod(floor(float(gl_VertexID)/${lanes*2}.),stride)>0.5){
          gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=1.;return;
        }
        // No model matrix here. Even a sudden reversal cannot move an old drop.
        gl_Position=projectionMatrix*viewMatrix*vec4(position+age*velocity,1.);
        shine=pow(gleam,5.);
        float phase=gleam*71.+clock*4.2;
        light=1.17*wattage*(.17+.48*gleam+.30*shine*(1.+sin(phase)))*(1.-.17*progress)*sqrt(stride);
        gl_PointSize=clamp(pixels*(.23+.13*gleam+.16*shine)*sqrt(stride),4.,34.);
      }`,
    fragmentShader:`
      varying float light,progress,shine;
      uniform float sun,earth;
      void main(){
        vec2 uv=gl_PointCoord*2.-1.;
        float r2=dot(uv,uv);
        vec3 tint=mix(vec3(.018,.88,1.),vec3(.12,.41,1.),progress);
        float halo=exp(-4.5*r2)*.32;
        float core=1.-smoothstep(.009,.064,r2);
        float sparkle=shine*.38*exp(-28.*abs(uv.x)-3.*abs(uv.y));
        vec3 c=tint*halo+mix(tint,vec3(.94,1.,1.),.19+shine*.8)*(core+sparkle);
        c*=vec3(.53,.65,.81)+sun*vec3(.4,.29,.17)+earth*vec3(.04,.12,.22);
        gl_FragColor=vec4(c*light,c.b*light);
      }`
  })
  const cloud=new T.Points(geometry,shader)
  cloud.frustumCulled=false
  scene.add(cloud)
  return (t,rotation,position,liquid,pixels,stride,{direct,bounce})=>{
    uniforms.sun.value=direct
    uniforms.earth.value=bounce
    const reset=flow.last<0||t<flow.last||t-flow.last>transit
    if(flow.advance(t,rotation,position)||reset){
      for(const attr of Object.values(geometry.attributes))attr.needsUpdate=true
    }
    uniforms.clock.value=t
    uniforms.pixels.value=pixels
    uniforms.wattage.value=liquid/30000
    uniforms.stride.value=stride
  }
}
