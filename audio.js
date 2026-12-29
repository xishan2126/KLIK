// Transient noise through a resonant filter and a short decaying impact.
export class Mechanics {
  enabled=true
  unlock(){
    if(!this.enabled||!window.AudioContext)return
    if(!this.ctx){
      const a=this.ctx=new AudioContext()
      this.gain=a.createGain()
      this.gain.gain.value=.56;this.gain.connect(a.destination)
      let length=Math.floor(a.sampleRate*.28)
      this.buffer=a.createBuffer(1,length,a.sampleRate)
      let samples=this.buffer.getChannelData(0)
      for(let i=0;i<length;i++)samples[i]=Math.random()*2-1
    }
    if(this.ctx.state==='suspended')this.ctx.resume()
  }
  toggle(){
    this.enabled=!this.enabled
    this.unlock()
    if(this.gain)this.gain.gain.setTargetAtTime(this.enabled?.56:0,this.ctx.currentTime,.008)
    if(this.enabled)this.snap()
    return this.enabled
  }
  hit(f=300,vol=.3,duration=.082,delay=0){
    if(!this.ctx||!this.enabled)return
    const a=this.ctx,t=a.currentTime+delay
    const env=a.createGain(),ring=a.createOscillator(),noise=a.createBufferSource(),filter=a.createBiquadFilter()
    env.gain.setValueAtTime(.0001,t)
    env.gain.exponentialRampToValueAtTime(vol,t+.002)
    env.gain.exponentialRampToValueAtTime(.0001,t+duration)
    env.connect(this.gain)
    ring.type='triangle'
    ring.frequency.setValueAtTime(f,t)
    ring.frequency.exponentialRampToValueAtTime(.46*f,t+duration*.4)
    ring.connect(env);ring.start(t);ring.stop(t+duration)
    noise.buffer=this.buffer;filter.type='bandpass';filter.frequency.value=Math.min(11000,f*6);filter.Q.value=.71
    noise.connect(filter);filter.connect(env);noise.start(t);noise.stop(t+duration)
  }
  snap(){this.hit(1100,.15,.038);this.hit(357,.235,.093,.023)}
  switch(){this.hit(600,.235,.04);this.hit(189,.45,.15,.032);this.hit(813,.2,.05,.112)}
}
