// Count intervals between rendered animation frames. The simulation's
// timestep cap must never affect this measurement.
export class FrameMeter {
  reset(){this.start=undefined;this.frames=0}
  sample(now){
    if(this.start===undefined){this.start=now;this.frames=0;return}
    this.frames++
    const elapsed=now-this.start
    if(elapsed<1000)return
    const hz=this.frames*1000/elapsed
    this.start=now
    this.frames=0
    return hz
  }
}

// Separate from the optional live display. Keep one duration per interval
// and only sort once, after play has stopped.
export class RunFrames {
  gaps=[]
  pause(){this.previous=undefined}
  sample(now){
    if(this.previous!==undefined)this.gaps.push(now-this.previous)
    this.previous=now
  }
  report(){
    const n=this.gaps.length
    if(!n)return 'No frame intervals recorded'
    const sorted=this.gaps.slice().sort((a,b)=>b-a)
    const count=Math.ceil(n/100)
    let elapsed=0,tail=0,dips=0
    for(let i=0;i<n;i++){
      const gap=sorted[i]
      elapsed+=gap
      if(i<count)tail+=gap
      if(gap>1000/30)dips++
    }
    const average=elapsed>0?(1000*n/elapsed).toFixed(1):'—'
    return average+' FPS avg · Worst 1% '+(tail/count).toFixed(1)+' ms\n'+
      dips+' below 30 FPS · Longest '+sorted[0].toFixed(1)+' ms'
  }
}
