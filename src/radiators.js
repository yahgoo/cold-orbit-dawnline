import * as T from 'three'

// False-colour thermal imaging. The real emission is infrared at these temperatures.
export function radiators(){
  const uniforms={exposure:{value:0},sun:{value:1},earth:{value:0},temp:{value:34},ice:{value:0},power:{value:1}}
  const surface=new T.ShaderMaterial({
    uniforms,
    vertexShader:`
      varying vec2 v;
      void main(){
        v=uv;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      uniform float temp,ice,power,sun,earth,exposure;
      varying vec2 v;
      float hash(vec2 p){
        vec3 q=fract(p.xyx*vec3(.1031,.103,.0973));
        q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);
      }
      float noise(vec2 p){
        vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
      }
      void main(){
        vec2 edge=min(v,1.-v);
        float d=min(edge.x,edge.y*1.45);
        float ridges=abs(v.x-.5)*2.;
        float rib=1.-smoothstep(.48,.93,ridges);
        float seam=1.-smoothstep(.02,.06,abs(fract(v.y*5.+.5)-.5));
        vec3 alloy=mix(vec3(.68,.76,.81),vec3(.94,.97,1.),rib)*(.78+.22*v.y);
        float heat=smoothstep(31.,55.,temp);
        float bands=.55+.45*cos(v.y*8.+v.x*3.);
        vec3 hot=mix(vec3(.97,.145,.028),vec3(1.,.69,.24),heat*heat*(bands*.37+.62*rib));
        // Reflected sunlight gilds the tips, while the core heat controls the glow.
        alloy*=mix(vec3(.72,.94,1.08),vec3(1.19,1.,.78),exposure);
        alloy+=mix(vec3(.04,.26,.36),vec3(.56,.19,.01),exposure)*smoothstep(.31,.46,abs(v.y-.5));
        vec3 c=mix(alloy,hot,heat*(.67+.33*rib))*(1.-.15*seam);
        c+=power*(vec3(.02,.23,.35)*(1.-heat)+vec3(1.,.33,.025)*heat)*
           (exp(-d*21.)+rib*.16);
        if(ice>.0){
          vec2 p=v*vec2(8.,13.);
          float grain=noise(p)*.55+noise(p*3.)*.28+noise(p*9.)*.17;
          float branch=abs(fract((v.x+v.y*.53+grain*.18)*12.)-.5);
          float f=ice*.78-d+grain*.32-.27;
          float frost=smoothstep(-.06,.035,f);
          vec3 crystal=mix(vec3(.22,.64,.85),vec3(.95,1.,1.),grain+exp(-branch*9.)*.62);
          c=mix(c,crystal,frost)+vec3(.35,.55,.65)*exp(-abs(f)*40.);
        }
        vec3 reflection=vec3(.42,.52,.68)+sun*vec3(.51,.42,.31)+earth*vec3(.07,.12,.19);
        gl_FragColor=vec4(c*mix(reflection,vec3(1.),heat*.8),1.);
      }`
  })
  const glow=new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneFactor,
    side:T.DoubleSide,
    vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`
      varying vec2 v;uniform float temp,ice,power;
      void main(){
        vec2 d=max(abs(v-.5)-vec2(.105,.21),vec2(0.));
        float hot=smoothstep(27.,57.,temp);
        vec3 glow=vec3(1.,.19,.025)*hot*power+vec3(.12,.56,.95)*ice;
        vec3 c=glow*.42*exp(-dot(d,d)*38.);gl_FragColor=vec4(c,max(c.r,c.b));
      }`
  })
  let last=0
  function update(t,temp,solid,{direct=1,bounce=0}={},angle=0){
    uniforms.exposure.value=direct*Math.sin(angle*Math.PI/180)
    uniforms.sun.value=direct
    uniforms.earth.value=bounce
    const dt=Math.max(0,t-last)
    if(t<=0||t<last)uniforms.ice.value=0
    const target=1-T.MathUtils.smoothstep(temp,1,17)
    uniforms.ice.value+=(target-uniforms.ice.value)*(-Math.expm1(-dt*1.6))
    uniforms.temp.value=temp
    uniforms.power.value=solid/14400
    last=t
  }
  return {surface,glow,update}
}
