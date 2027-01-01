import * as T from 'three'

// One analytical sphere cap. The curvature is art directed for the available
// strip of sky. Light and geography are evaluated in the same orbital frame.
export function earth(scene){
  const uniforms={
    size:{value:new T.Vector3()},sun:{value:new T.Vector3()},spin:{value:new T.Vector2()},
    dayMap:{value:null},nightMap:{value:null},cloudMap:{value:null},
    detail:{value:true},drift:{value:0},ready:{value:new T.Vector3()}
  }
  const mat=new T.ShaderMaterial({
    uniforms,depthWrite:false,depthTest:false,
    vertexShader:`
      uniform vec3 size;
      varying vec2 v;
      void main(){
        // Cover the same horizon and atmosphere, plus the area below them.
        v=uv*vec2(1.,(size.y*.54+size.z)/(size.y+size.z));
        gl_Position=vec4(2.*v-1.,0.,1.);
      }`,
    fragmentShader:`
      varying vec2 v;
      uniform vec3 size;
      uniform vec2 spin;
      uniform vec3 sun,ready;
      uniform sampler2D dayMap,nightMap,cloudMap;
      uniform float drift;
      uniform bool detail;
      void main(){
        float h=size.y*.308;
        float cap=h+size.z;
        float r=max(max(size.x*.89,size.x*size.x/(6.4*h)),cap*1.35);
        vec2 p=vec2((v.x-.5)*size.x,v.y*(size.y+size.z)-cap)/r+vec2(0.,1.);
        float d=(1.-length(p))*r;
        float scale=clamp(h/83.,.57,1.65);
        if(d < -36.*scale)discard;
        float z=sqrt(max(0.,1.-dot(p,p)));
        float crop=(size.z > 0. ? .86 : .586)*inversesqrt(1.-pow(1.-cap/r,2.));
        vec2 tangent=vec2(p.x,z)*crop;
        vec3 n=vec3(tangent.x,sqrt(max(0.,1.-dot(tangent,tangent))),tangent.y);
        float mu=dot(n,sun);
        float lit=smoothstep(-.055,.09,mu);
        float twilight=exp(-abs(mu)*15.);
        float blue=.16+.84*smoothstep(-.35,.24,mu);
        float depth=d/scale;
        vec3 air=vec3(.11,.49,1.)*blue+vec3(.82,.28,.08)*twilight;
        float fade=size.z > 0. ? 1. : smoothstep(.0,.071,v.y);
        vec3 line=air*exp(-abs(depth)*.38)+vec3(.55,.79,.99)*blue*exp(-abs(depth)*1.15);
        if(d<0.){
          float a=exp(depth*.12);
          gl_FragColor=vec4((line+air*.28*a)*fade,a*fade);
          return;
        }
        vec3 world=vec3(n.x,n.y*spin.x-n.z*spin.y,n.y*spin.y+n.z*spin.x);
        vec3 north=normalize(vec3(.63,.74,.23));
        vec3 east=normalize(cross(north,vec3(0.,1.,0.)));
        vec3 zero=cross(east,north);
        vec2 uv=vec2(.514+atan(dot(world,east),dot(world,zero))*.15915494,
                     .5+asin(clamp(dot(world,north),-1.,1.))*.31830989);
        vec3 land=mix(vec3(.035,.15,.3),texture2D(dayMap,uv,-.48).rgb,ready.x);
        // Preserve narrow strings of lights under foreshortening.
        float lights=texture2D(nightMap,uv,-.6).r;
        float urban=detail?texture2D(nightMap,uv,1.15).r:lights;
        float lamps=smoothstep(.083,.61,lights)+.38*smoothstep(.09,.48,urban);
        // Use spherical UVs on the extended surface so the clouds do not
        // fold over or smear as they cross the foreground.
        vec2 clouds=(size.z > 0. ? uv : .5+.403*vec2(world.x,world.y*.8+world.z*.6))+vec2(drift,0.);
        float cover=texture2D(cloudMap,clouds,-.45).r*ready.z;
        float shade=detail?texture2D(cloudMap,clouds-vec2(.003,.001)).r*ready.z:0.;
        float sunlit=sqrt(max(0.,mu));
        vec3 noon=(land*vec3(1.08,1.16,1.23)+vec3(.012,.06,.13))*(.52+.55*sunlit)*(1.-.5*shade);
        noon=mix(noon,vec3(.62,.78,.95)*(.50+.50*sunlit),min(1.,cover*1.28));
        vec3 dark=vec3(.009,.027,.068)+land*vec3(.065,.125,.22)+vec3(.03,.05,.085)*cover;
        dark+=vec3(1.,.65,.28)*ready.y*lamps*(1.-.55*cover)*(1.-smoothstep(-.13,.0,mu));
        vec3 c=mix(dark,noon,lit)+twilight*vec3(.19,.057,.02)*(.5+cover);
        c+=air*.38*exp(-depth*.085)+line;
        gl_FragColor=vec4(c*fade,fade);
      }`
  })
  const globe=new T.Mesh(new T.PlaneGeometry(2,2),mat)
  globe.frustumCulled=false
  globe.renderOrder=-100
  scene.add(globe)
  // Begin only after first paint. Each layer can fail independently.
  const loader=new T.TextureLoader()
  requestAnimationFrame(()=>requestAnimationFrame(()=>{
    for(const [i,name] of ['earth','lights','clouds'].entries()){
      loader.load('maps/'+name+'.webp',texture=>{
        texture.wrapS=T.RepeatWrapping
        uniforms[['dayMap','nightMap','cloudMap'][i]].value=texture
        uniforms.ready.value.setComponent(i,1)
      })
    }
  }))
  return (light,w,h,level,extra)=>{
    const {x,y,z,phase}=light
    uniforms.sun.value.set(x,y,z)
    uniforms.spin.value.set(Math.cos(phase),Math.sin(phase))
    uniforms.size.value.set(w,h,extra)
    uniforms.drift.value=phase*.003
    uniforms.detail.value=level<1
  }
}
