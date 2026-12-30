// Procedural machine sound. No recorded assets or music.
export function motor(temp){
  const heat=Math.min(1,Math.max(0,temp/60))
  return {hz:76+213*heat**2,cutoff:220+1430*heat**3,volume:.038+.05*heat}
}
export function sound(button){
  let ac,master,turbine,wind,filter,muted=false,active=true
  try{muted=localStorage.getItem('orbit-muted')==='yes'}catch{}
  function label(){
    button.setAttribute('aria-label',muted?'Unmute sound':'Mute sound')
    button.title=button.getAttribute('aria-label')
    button.classList.toggle('muted',muted)
  }
  function unlock(){
    if(muted)return
    if(!ac){
      const Audio=window.AudioContext||window.webkitAudioContext
      if(!Audio)return
      ac=new Audio()
      master=ac.createGain()
      master.gain.value=0
      master.connect(ac.destination)
      turbine=ac.createOscillator()
      turbine.type='triangle'
      turbine.connect(master)
      turbine.start()
      const buffer=ac.createBuffer(1,ac.sampleRate*2,ac.sampleRate)
      const a=buffer.getChannelData(0)
      for(let i=0;i<a.length;i++)a[i]=Math.random()*2-1
      wind=ac.createBufferSource()
      wind.buffer=buffer
      wind.loop=true
      filter=ac.createBiquadFilter()
      filter.type='bandpass'
      filter.Q.value=2
      wind.connect(filter).connect(master)
      wind.start()
    }
    if(ac.state!=='running')ac.resume().catch(()=>{})
  }
  let last=34
  function update(temp){
    last=temp
    if(!ac)return
    const {hz,cutoff,volume}=motor(temp)
    const t=ac.currentTime
    turbine.frequency.setTargetAtTime(hz,t,.08)
    filter.frequency.setTargetAtTime(cutoff,t,.11)
    master.gain.setTargetAtTime(muted||!active?0:volume,t,(muted||!active) ? .012 : .08)
  }
  button.onclick=()=>{
    muted=!muted
    try{localStorage.setItem('orbit-muted',muted?'yes':'no')}catch{}
    unlock();label();update(last)
  }
  function gesture(e){
    if(!button.contains(e.target)&&ac?.state!=='running'){unlock();update(last)}
  }
  for(const event of ['pointerdown','touchend','click','keydown'])document.addEventListener(event,gesture,{passive:true})
  label()
  return {update,run(on){active=on;update(last)}}
}
