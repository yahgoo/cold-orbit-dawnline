// Seeded star field with a faint, turbulent band of interstellar dust.
// Cached at resize so only Earth and the spacecraft need a live render.
export function drawSky(canvas){
  const w=canvas.clientWidth,h=canvas.clientHeight,r=Math.min(2,devicePixelRatio)
  canvas.width=w*r;canvas.height=h*r
  const ctx=canvas.getContext('2d')
  ctx.scale(r,r)
  let seed=736
  const rand=()=> (seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296
  const grid=Array.from({length:65536},rand)
  function noise(x,y){
    let i=Math.floor(x),j=Math.floor(y)
    x-=i;y-=j;x*=x*(3-2*x);y*=y*(3-2*y)
    const at=(a,b)=>grid[(a+b*256)&65535]
    return (1-y)*((1-x)*at(i,j)+x*at(i+1,j))+y*((1-x)*at(i,j+1)+x*at(i+1,j+1))
  }
  const neb=document.createElement('canvas'),nw=neb.width=Math.min(960,w),nh=neb.height=Math.min(800,h)
  const c=neb.getContext('2d'),im=c.createImageData(nw,nh)
  for(let j=0,k=0;j<nh;j++)for(let i=0;i<nw;i++){
    const x=i/nw,y=j/nh,u=i/nh*4,v=y*4
    let dust=0
    for(let f=1;f<=128;f*=2)dust+=(noise(u*f+f,v*f)-.5)*Math.pow(f,-.51)
    const d=y-.42+(x-.5)*.32+.11*dust
    const light=Math.exp(-d*d*35)*Math.pow(Math.max(0,.76+dust),2)*(.7+.6*noise(u,v))
    const fade=.4+.6*Math.sin(Math.PI*y)
    im.data[k++]=3+10*light;im.data[k++]=6+20*light;im.data[k++]=10+8*fade+33*light;im.data[k++]=255
  }
  c.putImageData(im,0,0);ctx.drawImage(neb,0,0,w,h)
  function glow(x,y,size,color){
    const g=ctx.createRadialGradient(x,y,0,x,y,size)
    g.addColorStop(0,color);g.addColorStop(1,'transparent')
    ctx.fillStyle=g;ctx.fillRect(x-size,y-size,size*2,size*2)
  }
  ctx.globalCompositeOperation='lighter'
  for(let i=0;i<w*h/350;i++){
    let x=rand()*w,y=rand()*h,s=rand()**7
    const a=(rand()*.6+.27)*(.4+.6*Math.sin(y*Math.PI/h))
    ctx.fillStyle='rgba(196,221,255,'+a+')'
    ctx.beginPath();ctx.arc(x,y,.28+s*.76,0,Math.PI*2);ctx.fill()
    if(s>.9)glow(x,y,s*4,'#598edf45')
  }
  ctx.globalCompositeOperation='source-over'
}
