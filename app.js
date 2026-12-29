import * as T from './lib/three.module.min.js'
import {makeRenderer} from './studio.js'
import {build,actions} from './machine.js'
import {Mechanics} from './audio.js'

const $=id=>document.getElementById(id), stage=$('stage'),shadow=$('shadows'),ctx=shadow.getContext('2d')
const renderer=makeRenderer(stage),camera=new T.OrthographicCamera(-1,1,1,-1,.1,150)
const machine=build(),{scene,button}=machine,ray=new T.Raycaster(),audio=new Mechanics()
const sin=Math.sin,cos=Math.cos,PI=Math.PI,clamp=(n,lo=0,hi=1)=>Math.max(lo,Math.min(n,hi))
function ease(x){x=clamp(x);return x*x*(3-2*x)}
const homeYaw=.635,homePitch=.523,openPitch=.838
let lastShadow="",width,height,dpr,cx,cy,scale=1,dirty=true,small=false,land=false,lastWidth,lastHeight
let yaw=homeYaw,pitch=homePitch,zoom=1,targetYaw=yaw,targetPitch=pitch,targetZoom=1,inertia=0
let shufflePending=false,unfolding=false,progress=0,exploded=false,gravityOff=false,slow=false,ex=0,gravity=0,speed=1
let time=0,clock=0,pressed=12,level=3,dial=3,boost=0,visited=new Set(),surprise=0,reverse=1
let phases=[0,0,0,0],kicks=[9,9,9,9],hint=true,feedback='',feedbackUntil=0,hoverId='',hoverXY
let pointers=new Map(),drag=null,dist=0,last=0,quiet=0,wasMoving=false
const dialog=$('instructions')
const V=new T.Vector3()
function project(x,y,z,parent){
 V.set(x,y,z)
 if(parent) V.applyMatrix4(parent.matrixWorld)
 V.project(camera)
 return [(1+V.x)*width*.5,(1-V.y)*height*.5]
}
function resize(){
 width=stage.clientWidth;height=stage.clientHeight
 small=width<=795;land=height<=560&&width>height
 dpr=Math.min(devicePixelRatio||1,2,Math.sqrt(3400000/(width*height)))
 shadow.width=Math.round(width*dpr);shadow.height=Math.round(height*dpr)
 ctx.setTransform(dpr,0,0,dpr,0,0)
 dirty=true;quiet=0;lastShadow=""
}
new ResizeObserver(resize).observe(stage)
resize()
function frame(open,e,v,lift){
 const tall=small&&!land
 const head=land?54:tall?86:Math.max(80,height*.046+53)
 const foot=land?68:tall?139:Math.max(106,height*.046+93)
 cx=width/2;cy=(head+height-foot)/2
 const closedPx=Math.min((height-foot-head)*.83,height*.616,width*(tall?.84:.63))
 const openPx=Math.min((height-head-foot)*.924,height*.734,width*.838)
 const compact=closedPx/(5.03+e*2.45+v*1.13)
 const wide=openPx/(7.04+e*1.5+v*.9)
 scale=(compact+(wide-compact)*open)*zoom
 if(width<height&&open)scale=Math.min(scale,zoom*width*.93/(8.54+e*1.13))
 const d=height/scale,w=width/scale
 const target=.014-open*.494+e*(.452-.276*open)+lift*.28+v*.205
 const pivot=target+(cy-height/2)/(scale*cos(pitch))
 camera.left=-w/2;camera.right=w/2;camera.top=d/2;camera.bottom=-d/2
 camera.position.set(32*sin(yaw)*cos(pitch),pivot+32*sin(pitch),32*cos(yaw)*cos(pitch))
 camera.lookAt(0,pivot,0);camera.updateProjectionMatrix();camera.updateMatrixWorld()
}

function ground(open,e,v){
 const key=[width,height,scale,cy,open,e,v,yaw,pitch,camera.position.y].join()
 if(key===lastShadow)return
 lastShadow=key
 ctx.clearRect(0,0,width,height)
 const y=-1.764-e*.47, r=1.487
 // Contact and penumbra drawn from projected chassis and wing footprints.
 const poly=(verts,blur,opacity,sx=0,sy=0)=>{
   ctx.beginPath()
   verts.forEach(([x,y,z],i)=>{
     let [u,w]=project(x,y,z)
     ctx[i?'lineTo':'moveTo'](u+sx*scale,w+sy*scale)
   })
   ctx.closePath()
   ctx.fillStyle='rgba(43,33,18,'+opacity+')'
   ctx.filter='blur('+Math.max(.7,scale*blur*dpr)+'px)'
   ctx.fill()
 }
 const feet=[[-r,y,r],[r,y,r],[r,y,-r],[-r,y,-r]]
 const fade=1-.91*v
 poly(feet,.47,.206,.76,.145)
 poly(feet,.236,.206*fade,.357,.044)
 poly(feet,.107,.30*fade,.062,0)
 if(!open)poly(feet,.047,.15*fade)
 if(open>.15){
   const h=1.56+e*.52,k=h+2.168*open
   const shadeY=-1.717+e*.205
   for(let i=0;i<4;i++){
     let a=i*PI*.5
     const footprint=[[-r,h],[r,h],[r,k],[-r,k]].map(([x,z])=>[x*cos(a)+z*sin(a),shadeY,z*cos(a)-x*sin(a)])
     poly(footprint,.168,.32*fade*open,.13,.035)
     poly(footprint,.062,.18*open*open*fade)
   }
 }
 ctx.filter='none'
}
function callout(){
 const show=hint&&!progress&&!exploded&&!gravityOff&&ex<.005&&gravity<.005&&Math.abs(yaw-homeYaw)<.05&&Math.abs(pitch-homePitch)<.05&&Math.abs(zoom-1)<.02
 $('hint').hidden=!show
 if(!show)return
 let [x,y]=project(.465,.106,.402,button)
 const el=$('start'),w=el.offsetWidth
 let margin=land?74:small?95:106
 let x2=x+clamp(scale*.795,41,105),y2=Math.max(margin,y-(x2-x)*.958)
 let end=x2+clamp(scale*.59,28,79)
 if(end+w+35>width){
    end=Math.min(width-w-30,x+60)
    x2=end-22
    y2=Math.max(margin,y-Math.min(92,.15*height))
    if(x2<x+12){x2=x;end=x+12}
 }
 if(y2>y-12){y2=y;end=Math.max(end,x+57)}
 el.style.left=(end+10)+'px';el.style.top=y2+'px'
 const svg=$('hint').firstElementChild
 svg.querySelector('path').setAttribute('d','M'+x+' '+y+'L'+x2+' '+y2+'H'+end)
 svg.querySelectorAll('circle').forEach(c=>{c.setAttribute('cx',x);c.setAttribute('cy',y)})
}
function indicate(txt='',dur=1.6){
 feedback=txt;feedbackUntil=clock+dur;status()
}
function status(){
 let state=clock<feedbackUntil?feedback:surprise>0?'Overdrive':boost>0?'Boost':unfolding&&progress<1?'Opening':!unfolding&&progress?'Closing':gravityOff?'Zero gravity':exploded?'Exploded':slow?'Slow motion':unfolding?'Running':'Standby'
 if($('state').textContent!==state)$('state').textContent=state
}
function updateButtons(){
 for(let [id,on] of [['explode',exploded],['slow',slow],['gravity',gravityOff]]){
   $(id).setAttribute('aria-pressed',on)
 }
 $('dial').hidden=unfolding;$('actions').hidden=!unfolding
 $('gravity').querySelector('span').textContent=gravityOff?'Zero G':'Gravity'
}
function clearHover(){
 hoverId='';hoverXY=null;$('hover').hidden=true;stage.style.cursor='grab'
}
function reset(){
 audio.unlock();audio.switch()
 if(unfolding)shufflePending=true
 gravityOff=slow=exploded=unfolding=false
 targetYaw=homeYaw;targetPitch=homePitch;targetZoom=1;inertia=0
 yaw=homeYaw+Math.atan2(sin(yaw-homeYaw),cos(yaw-homeYaw))
 visited.clear();surprise=boost=0;level=3;reverse=1;pressed=10
 hint=true;clearHover();updateButtons();indicate('Resetting',.7)
 $('reset').classList.remove('spin')
 void $('reset').offsetWidth
 $('reset').classList.add('spin')
 dirty=true
}
function activate(id){
 if(!id)return
 audio.unlock();dirty=true
 if(id==='power'){
   pressed=0;audio.switch();hint=false
   if(!unfolding){
     targetPitch=openPitch;targetZoom=1
     targetYaw=yaw+Math.atan2(sin(homeYaw-yaw),cos(homeYaw-yaw));inertia=0
     unfolding=true;indicate('Opening',.4);clearHover();updateButtons()
   }else if(progress>=.86){
     boost=4;indicate('Boost',1.4);audio.hit(103,.5,.24,.16)
   }
 }else if(id==='dial'&&!unfolding){
   level=level%5+1;audio.snap();indicate('Speed '+level+' / 5')
 }else if(actions.includes(id)&&progress>.72){
   const i=actions.indexOf(id)
   visited.add(id)
   kicks[i]=0
   if(i===0)reverse*=-1
   if(i===1)for(let k=0;k<3;k++)audio.hit(273+117*k,.28,.14,k*.09)
   if(i===2)for(let k=0;k<9;k++)audio.hit(710+k*31,.119,.04,k*.044)
   if(i===3)for(let k=0;k<3;k++)audio.hit(540-k*95,.29,.066,k*.108)
   if(!i)audio.snap()
   indicate(['Reversed','Bounce','Gyro spin','Switched'][i])
   if(visited.size===4){
     surprise=6;visited.clear();indicate('Overdrive',2)
     audio.hit(98,.39,.26,.2);audio.hit(267,.32,.189,.32)
   }
 }
}
function toggle(id){
 audio.unlock();audio.snap();dirty=true
 if(id==='explode')exploded=!exploded
 if(id==='slow')slow=!slow
 if(id==='gravity')gravityOff=!gravityOff
 updateButtons()
 indicate(id==='explode'?(exploded?'Exploded':'Assembled'):id==='slow'?(slow?'Slow motion':'Real time'):gravityOff?'Zero gravity':'Gravity on',1.35)
}
for(let id of ['explode','slow','gravity'])$(id).onclick=()=>toggle(id)
for(let id of ['start','activate','dial',...actions])$(id).onclick=()=>activate(id==='start'||id==='activate'?'power':id)
$('reset').onclick=reset
$('sound').onclick=()=>{
 const on=audio.toggle()
 $('sound').setAttribute('aria-pressed',on)
 $('sound').querySelector('span').textContent=on?'Sound on':'Sound off'
}
$('help').onclick=()=>{clearHover();dialog.showModal()}
$('close').onclick=$('done').onclick=()=>dialog.close()
dialog.addEventListener('click',e=>{if(e.target===dialog&&!e.target.closest('button')){
 const r=dialog.getBoundingClientRect()
 if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close()
}})
if(!document.fullscreenEnabled)$('full').hidden=true
$('full').onclick=async()=>{
 try{
   if(document.fullscreenElement)await document.exitFullscreen()
   else await document.documentElement.requestFullscreen()
 }catch{indicate('Unavailable')}
}
document.addEventListener('fullscreenchange',()=>{
 $('full').setAttribute('aria-label',document.fullscreenElement?'Exit fullscreen':'Enter fullscreen')
 $('full').querySelector('path').setAttribute('d',document.fullscreenElement?'M4 9h5V4m6 0v5h5M4 15h5v5m6 0v-5h5':'M4 9V4h5m6 0h5v5M4 15v5h5m6 0h5v-5')
 resize()
})
window.addEventListener('keydown',ev=>{
 if(dialog.open||ev.metaKey||ev.ctrlKey||ev.altKey)return
 const key=ev.key.toLowerCase()
 if(key===' '||key==='enter'){
   if(ev.target.tagName==='BUTTON')return
   ev.preventDefault();activate('power')
 }else if(key.startsWith('arrow')){
   ev.preventDefault();targetYaw+=key==='arrowleft'?.14:key==='arrowright'?-.14:0
   targetPitch=clamp(targetPitch+(key==='arrowup'?.12:key==='arrowdown'?-.12:0),.12,1.395)
   inertia=0;hint=false
 }else if(key==='+'||key==='-'){targetZoom=clamp(targetZoom*(key==='+'?1.11:.9),.57,2.1)}
 else if(!ev.repeat){
   const id=({e:'explode',s:'slow',g:'gravity',r:'reset',m:'sound',f:'full','?':'help',d:'dial'})[key]
   if(id)$(id).click()
   if(Number(key)>0&&Number(key)<5)activate(actions[Number(key)-1])
 }
})
function pick(x,y){
 ray.setFromCamera({x:2*x/width-1,y:1-2*y/height},camera)
 const hits=ray.intersectObject(machine.root,true)
 for(let {object:o} of hits){
    if(o.material.userData.print)continue
    let action=''
    while(o&&o.visible){
      if(o.userData.action)action=o.userData.action
      o=o.parent
    }
    if(o)continue
    if(action==='dial'&&unfolding)return ''
    if(actions.includes(action)&&progress<.72)return ''
    return action
 }
 return ''
}
const tips={dial:'Turn dial',gears:'Reverse gears',gyro:'Spin faster',pistons:'Bounce',keys:'Flip switches',power:'Boost'}
function hover(x,y){
 let id=pick(x,y)
 hoverId=id
 stage.style.cursor=id?'pointer':'grab'
 let el=$('hover')
 el.hidden=!id||(id==='power'&&(!unfolding||progress<.95))
 if(!el.hidden){
  el.textContent=tips[id]
  el.style.left=Math.min(width-el.offsetWidth-10,x+16)+'px';el.style.top=(y-46)+'px'
 }
}
function distance(){
 const [a,b]=pointers.values()
 return Math.hypot(a.x-b.x,a.y-b.y)
}
stage.addEventListener('pointerdown',ev=>{
 if(ev.button!==0)return
 audio.unlock();inertia=0
 const {clientX:x,clientY:y,pointerId:id}=ev
 stage.setPointerCapture(id)
 pointers.set(id,{x,y});clearHover()
 if(pointers.size===1){
   drag={x,y,prevX:x,prevY:y,t:performance.now(),action:pick(x,y),moved:false,initial:level}
   stage.style.cursor='grabbing'
 }else{
   dist=distance();if(drag)drag.moved=true
 }
})
stage.addEventListener('pointermove',ev=>{
 const {clientX:x,clientY:y,pointerId:id}=ev
 if(!pointers.has(id)){
   if(ev.pointerType==='mouse'&&!pointers.size)hoverXY=[x,y]
   return
 }
 pointers.set(id,{x,y})
 if(pointers.size>1){
   let d=distance()
   if(dist>0)targetZoom=clamp(targetZoom*d/dist,.57,2.1)
   dist=d;drag=null;hint=false;return
 }
 if(!drag)return
 let now=performance.now(),dx=x-drag.prevX,dy=y-drag.prevY
 if(Math.hypot(x-drag.x,y-drag.y)>5)drag.moved=true
 if(drag.moved){
   if(drag.action==='dial'){
      const next=clamp(drag.initial+Math.round((x-drag.x-y+drag.y)/23),1,5)
      if(level!==next){audio.snap();level=next;indicate('Speed '+level+' / 5')}
   }else{
      hint=false
      targetYaw-=dx*.009
      targetPitch=clamp(targetPitch+dy*.007,.12,1.395)
      inertia=clamp(-dx*9/Math.max(12,now-drag.t),-3,3)
   }
 }
 drag.prevX=x;drag.prevY=y;drag.t=now
})
function endDrag(ev){
 if(!pointers.delete(ev.pointerId))return
 if(drag){
    if(!drag.moved&&ev.type==='pointerup')activate(drag.action)
    if(performance.now()-drag.t>76)inertia=0
 }
 drag=null;clearHover()
}
stage.addEventListener('pointerup',endDrag)
stage.addEventListener('pointercancel',endDrag)
stage.addEventListener('lostpointercapture',endDrag)
stage.addEventListener('pointerleave',()=>{if(!pointers.size)clearHover()})
stage.addEventListener('wheel',e=>{
 e.preventDefault()
 targetZoom=clamp(targetZoom*Math.exp(-.001*e.deltaY*(e.deltaMode===1?19:1)),.57,2.1)
},{passive:false})

function damp(value,target,k,dt){
 return Math.abs(value-target)<.0004?target:target+(value-target)*Math.exp(-dt*k)
}
function animate(now){
 requestAnimationFrame(animate)
 if(document.hidden||dialog.open){last=now;return}
 const dt=Math.min(.12,(now-last)/1000);last=now;clock+=dt
 status()
 if(hoverXY){hover(...hoverXY);hoverXY=null}
 if(!drag&&Math.abs(inertia)>.002){
   targetYaw+=inertia*dt;inertia*=Math.exp(-dt*6)
 }
 const running=unfolding||progress>0||gravityOff||gravity>0||ex!==Number(exploded)||dial!==level||Math.abs(inertia)>.002||targetZoom!==zoom||targetYaw!==yaw||targetPitch!==pitch||pressed<.4
 if(!dirty&&!running&&!wasMoving&&quiet>.195)return
 quiet=running?0:quiet+dt
 wasMoving=running;dirty=false
 speed=damp(speed,slow?.226:1,9,dt)
 pressed+=dt
 const scaled=dt*speed
 const velocity=scaled*(.34+level*.22)
 boost=Math.max(0,boost-dt);surprise=Math.max(0,surprise-dt)
 const charge=ease(Math.max(boost,surprise)*1.6)
 time+=velocity*(1+charge*2)
 const before=progress
 if(unfolding&&pressed>.13)progress=clamp(progress+dt*(slow?.34:1)*.575)
 if(!unfolding)progress=clamp(progress-dt*.832)
 for(let checkpoint of [.13,.31,.66,.87,.996]){
   if((before<checkpoint&&progress>=checkpoint)||(before>checkpoint&&progress<=checkpoint)){
     audio.hit(checkpoint>.8?152:380,.26,.116);audio.hit(890,.085,.05,.037)
   }
 }
 const open=ease((progress-.188)/.656)
 const lift=ease(progress/.361)*(1-ease((progress-.512)/.488))
 const press=ease(pressed/.079)*(1-ease((pressed-.087)/.152))
 const special=ease(surprise)*ease((6-surprise)*1.3)
 if(special&&!drag)targetYaw+=special*dt*.975
 yaw=damp(yaw,targetYaw,drag?20:8,dt)
 pitch=damp(pitch,targetPitch,drag?20:6,dt)
 zoom=damp(zoom,targetZoom,10,dt)
 dial=damp(dial,level,13,dt)
 ex=damp(ex,+exploded,6.9,dt*(slow?.42:1))
 gravity=damp(gravity,+gravityOff,5.5,dt*(slow?.42:1))
 for(let i=0;i<4;i++){
    kicks[i]+=scaled
    phases[i]+=velocity*(i===0?reverse:1)*(1+charge*2.21+(i===2?8:3)*Math.exp(-kicks[i]*1.14))
 }
 let v=Math.max(gravity,special)
 if(shufflePending&&!progress&&!ex){machine.shuffle();shufflePending=false}
 machine.update({time,lift,open,explosion:ex,gravity:v,press,level:dial,charge,kicks,phases})
 frame(open,ex,v,lift)
 const ratio=renderer.software?Math.min(dpr,Math.sqrt((running?490000:2150000)/(width*height))):dpr
 let w=Math.round(width*ratio),h=Math.round(height*ratio)
 if(w!==lastWidth||h!==lastHeight){
   renderer.resize(w,h);lastWidth=w;lastHeight=h
 }
 ground(open,ex,v)
 renderer.render(scene,camera)
 callout()
}
requestAnimationFrame(animate)
