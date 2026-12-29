import * as T from './lib/three.module.min.js'
import {RoundedBoxGeometry} from './lib/RoundedBoxGeometry.js'
import {ink,probe} from './studio.js'

const PI=Math.PI,TAU=PI*2,half=PI/2,sin=Math.sin,cos=Math.cos
const white=probe(0xf2f1e9,.02,.14,.026), porcelain=probe(0xfffdf5,.005,.13,.024),
      ash=probe(0xb4b5b2,.23,.14),alloy=probe(0xe1e1df,.66,.42,.03),
      steel=probe(0x929395,.65,.38), dark=probe(0x323232,.2,.11),onyx=probe(0x191919,.04,.058),
      black=probe(0x090908,.02,.016),rubber=probe(0x222324,.16,.043),
      orange=probe(0xff4b03,0,.174,.025),red=probe(0xcb3201,0,.11),light=probe(0xffaa36,0,.19),
      grain=probe(0x454644,.22,.07)
const geos=new Map()
function cache(key,fn){if(!geos.has(key))geos.set(key,fn());return geos.get(key)}
function place(parent,o,x=0,y=0,z=0){parent.add(o);o.position.set(x,y,z);return o}
function group(p,...xyz){return place(p,new T.Group(),...xyz)}
function mesh(p,g,m,...xyz){return place(p,new T.Mesh(g,m),...xyz)}
function box(p,m,w,h,d,r,...xyz){
 const n=r>.07?4:r>.025?2:1
 return mesh(p,cache(['b',w,h,d,r].join(),()=>r?new RoundedBoxGeometry(w,h,d,n,r):new T.BoxGeometry(w,h,d)),m,...xyz)
}
function disc(p,m,r,d,x,y,z,n=48){
 const g=cache(['c',r,d,n].join(),()=>new T.CylinderGeometry(r,r,d,n).rotateX(half))
 return mesh(p,g,m,x,y,z)
}
function bead(p,m,r,x,y,z){
 return mesh(p,cache('s'+r,()=>new T.SphereGeometry(r,32,20)),m,x,y,z)
}
function tor(p,m,r,t,x,y,z,n=72){
 return mesh(p,cache(['t',r,t,n].join(),()=>new T.TorusGeometry(r,t,12,n)),m,x,y,z)
}
function label(p,m,w,h,x,y,z,order=2){
 const o=mesh(p,cache('p',()=>new T.PlaneGeometry(1,1)),m,x,y,z)
 o.renderOrder=order;o.scale.set(w,h,1);return o
}
function top(p,x=0,y=0,z=0){const g=group(p,x,y,z);g.rotation.x=-half;return g}
function shadowInk(alpha){
 return ink(256,256,c=>{
   const g=c.createRadialGradient(128,128,2,128,128,128)
   for(let [r,a] of [[0,1],[.52,.96],[.66,.7],[.8,.29],[.92,.062],[1,0]])
      g.addColorStop(r,'rgba(18,11,4,'+a*alpha+')')
   c.fillStyle=g;c.fillRect(0,0,256,256)
 })
}
const ao=shadowInk(.72),soft=shadowInk(.39)
function shade(p,x,y,z,r,m=ao){return label(p,m,r*2,r*2,x,y,z,1)}
function screw(p,x,y,z,r=.073){
 let g=group(p,x,y,z)
 shade(g,0,0,.002,r*1.7)
 disc(g,black,r*1.17,.008,0,0,.005,24)
 tor(g,alloy,r*1.05,r*.105,0,0,.011,28)
 disc(g,steel,r*.887,.012,0,0,.012,24)
 tor(g,ash,r*.76,r*.106,0,0,.018,24)
 disc(g,black,r*.51,.006,0,0,.019,6).rotation.z=x*5+y
 return g
}
// Revolved profile with a continuous machined edge
function cap(p,m,r,h,b,z=0){
 const g=cache(['cap',r,h,b].join(),()=>{
   let a=[new T.Vector2(.00001,0),new T.Vector2(r-b,0)]
   for(let j=0;j<=7;j++)a.push(new T.Vector2(r-b+b*sin(half*j/7),b-b*cos(half*j/7)))
   for(let j=0;j<=10;j++)a.push(new T.Vector2(r-b+b*cos(half*j/10),h-b+b*sin(half*j/10)))
   a.push(new T.Vector2(r-b-.02,h),new T.Vector2(0,h))
   return new T.LatheGeometry(a,96).rotateX(half)
 })
 return mesh(p,g,m,0,0,z)
}
function radial(p,mat,count,r,w,h,d,z){
 let geom=cache(['knurl',count,r,w,h,d].join(),()=>{
   let pts=[],normals=[],uv=[]
   for(let i=0;i<count;i++){
      let g=new T.BoxGeometry(w,h,d).toNonIndexed().translate(0,r,0).rotateZ(i*TAU/count)
      pts.push(...g.attributes.position.array);normals.push(...g.attributes.normal.array);uv.push(...g.attributes.uv.array)
   }
   let g=new T.BufferGeometry()
   for(let [name,data,s] of [['position',pts,3],['normal',normals,3],['uv',uv,2]])g.setAttribute(name,new T.Float32BufferAttribute(data,s))
   return g
 })
 return mesh(p,geom,mat,0,0,z)
}
function ticks(count,range,major,color){
 return ink(900,900,(c)=>{
   c.translate(450,450);c.rotate(-range/2);c.fillStyle=color
   for(let i=0;i<=count;i++){
     let v=i%major===0
     c.fillRect(v?-5:-2.5,-441,v?10:5,v?53:26)
     c.rotate(range/count)
   }
 })
}
const brand=ink(720,232,c=>{
 c.scale(1.02,1)
 c.fillStyle='#232320'
 c.beginPath()
 const glyph=[[10,13],[73,13],[73,96],[146,13],[224,13],[137,107],[227,217],[145,217],[95,153],[73,177],[73,217],[10,217]]
 for(const offset of [0,427]){
   glyph.forEach(([x,y],i)=>i?c.lineTo(x+offset,y):c.moveTo(x+offset,y));c.closePath()
 }
 c.fill();c.fillRect(238,13,62,204);c.fillRect(238,162,111,55)
 c.fillRect(359,13,58,204)
 c.fillStyle='#ff5605';c.fillRect(655,166,50,51)
})
const vents=ink(1260,380,c=>{
 for(let i=0;i<11;i++){
   const x=30+110*i
   const draw=(x,y,w,h,r,fill)=>{c.beginPath();c.roundRect(x,y,w,h,r);c.fillStyle=fill;c.fill()}
   draw(x-3,17,76,360,38,'#fffef6')
   draw(x-4,8,78,360,39,'#85837a')
   let g=c.createLinearGradient(x,0,x+68,0)
   g.addColorStop(0,'#151514');g.addColorStop(.67,'#171715');g.addColorStop(.68,'#393935');g.addColorStop(1,'#4d4b46')
   draw(x,13,70,351,35,g)
   draw(x+1,14,48,335,24,'#11110f')
 }
})
function lettering(str){
 return ink(960,120,c=>{c.fillStyle='#302f2d';c.textAlign='center';c.font='bold 100px monospace';c.fillText(str,480,96)})
}
const stripe=ink(440,89,(c)=>{
 c.fillStyle='#2c2b28';c.transform(1,0,-.5,1,0,0)
 for(let i=0;i<7;i++)c.fillRect(51+i*57,0,30,89)
})
const sheen=ink(480,480,c=>{
 c.beginPath();c.arc(240,240,240,0,TAU)
 const g=c.createLinearGradient(116,0,300,472)
 g.addColorStop(0,'rgba(255,199,120,.235)')
 g.addColorStop(.68,'rgba(255,137,59,0)')
 g.addColorStop(1,'rgba(239,32,0,.095)')
 c.fillStyle=g;c.fill()
})
const power=ink(400,400,c=>{
 c.lineWidth=37;c.lineCap='round';c.strokeStyle='#fff9ee'
 c.beginPath();c.arc(200,214,144,-PI*.296,PI*1.296);c.stroke()
 c.beginPath();c.moveTo(200,40);c.lineTo(200,184);c.stroke()
})
const etch=ink(1024,1024,(c)=>{
 c.translate(512,512)
 for(let i=0;i<96;i++){
   c.fillStyle=i%8?'#68665c':'#1b1917'
   c.fillRect(i%8?-1.35:-3,-508,i%8?2.7:6,i%8?15:29)
   c.rotate(TAU/96)
 }
})
function lidAssembly(root){
 const lid=group(root),plate=top(lid,0,.22,0)
 box(lid,black,3.255,.119,3.255,.056,0,-.216,0)
 box(lid,porcelain,3.4,.44,3.4,.155,0,0,0)
 for(let a of [-1,1])for(let b of [-1,1])screw(plate,a*1.335,b*1.335,0,.084)
 label(plate,stripe,.58,.115,0,-1.398,.004)
 shade(plate,.04,-.055,.002,1.59)
 label(plate,etch,2.53,2.53,0,0,.006)
 const mount=group(plate)
 cap(mount,alloy,1.128,.064,.028)
 cap(mount,black,1.084,.095,.042,.022)
 tor(mount,dark,1.006,.066,0,0,.081,112)
 tor(mount,steel,1.047,.009,0,0,.134,112)
 tor(mount,black,.909,.052,0,0,.109,112)
 const button=group(mount);button.userData.action='power'
 disc(button,red,.868,.148,0,0,.135,96)
 cap(button,orange,.868,.254,.083,.134)
 label(button,sheen,1.58,1.58,0,0,.389,2)
 label(button,power,.584,.584,0,0,.392,3)
 return {lid,button,mount}
}
function dialPanel(side){
 const frame=group(side,0,0,.002)
 label(frame,ticks(50,PI*1.54,5,'#1b1b19'),1.944,1.944,0,.042,.005)
 label(frame,lettering('–         +'),.967,.124,0,-.749,.006)
 const knob=group(frame,0,.042,0)
 knob.userData.action='dial'
 shade(knob,.058,-.058,.002,1.013)
 cap(knob,steel,.76,.052,.016)
 cap(knob,black,.727,.083,.033,.028)
 tor(knob,alloy,.646,.026,0,0,.099)
 const spin=group(knob)
 cap(spin,rubber,.575,.327,.043,.094)
 radial(spin,dark,68,.575,.029,.022,.218,.254)
 cap(spin,dark,.531,.058,.018,.399)
 cap(spin,rubber,.496,.008,.004,.456)
 box(spin,orange,.068,.242,.017,.008,0,.394,.47)
 return spin
}
function outside(o,n){
 for(let x of [-1,1])for(let y of [-1,1])screw(o,x*1.285,y*.853,0)
 if(n===1)return dialPanel(o)
 if(n===0){
   label(o,brand,1.085,.35,-.474,.47,.005)
   label(o,vents,2.043,.59,0,-.397,.006)
   const panel=group(o,.71,.468,0)
   box(panel,ash,.659,.195,.033,.016,0,0,.003)
   box(panel,onyx,.625,.16,.039,.017,0,0,.01)
   const lights=[]
   for(let i=0;i<5;i++)lights.push(box(panel,i<3?orange:grain,.076,.086,.023,.011,(i-2)*.111,0,.03))
   return lights
 }
 if(n===2){
    label(o,vents,1.96,.48,0,.362,.005)
    label(o,lettering('KLIK  /  MK.01'),1.075,.14,0,-.58,.005)
    box(o,rubber,.903,.253,.04,.02,0,-.25,.022)
    for(let x of [-.25,0,.25]){
       disc(o,alloy,.094,.074,x,-.25,.069);disc(o,black,.061,.018,x,-.25,.112)
    }
 }else{
    for(let y of [-.511,0,.511])label(o,vents,1.93,.452,0,y,.005)
 }
}
function feet(root){
 const base=group(root,0,-1.4,0)
 box(base,porcelain,3.4,.4,3.4,.144,0,0,0)
 box(base,black,3.255,.115,3.255,.056,0,.204,0)
 box(base,dark,3.128,.086,3.128,.036,0,.27,0)
 box(base,rubber,3.11,.084,3.11,.04,0,-.198,0)
 for(let x of [-1,1])for(let z of [-1,1]){
   const f=top(base,x*1.23,-.234,z*1.23)
   cap(f,steel,.249,.085,.032,-.05)
   cap(f,onyx,.236,.124,.035,-.141)
 }
 for(let i=0;i<4;i++){
   let g=group(base);g.rotation.y=i*half
   for(let x of [-1,1]){
     let hinge=group(g,x*1.085,.219,1.603)
     box(hinge,dark,.492,.157,.146,.061,0,0,0)
     for(let t of [-1,1])disc(hinge,steel,.074,.096,t*.176,0,.026,24).rotation.y=half
   }
 }
 return base
}
function cog(p,x,y,teeth,m){
 let wheel=group(p,x,y,.11)
 let R=teeth*.0428,bore=R*.279
 let s=new T.Shape()
 for(let i=0;i<teeth;i++){
   for(let [a,d] of [[-.5,-.054],[-.3,-.054],[-.175,.053],[.175,.053],[.30,-.054]]){
     let t=(i+a)*TAU/teeth
     s[i===0&&a===-.5?'moveTo':'lineTo']((R+d)*cos(t),(R+d)*sin(t))
   }
 }
 s.closePath()
 for(let i=0;i<6;i++){
   let t=i*TAU/6
   let path=new T.Path()
   path.absarc(R*.585*cos(t),R*.585*sin(t),R*.157,0,TAU,true)
   s.holes.push(path)
 }
 shade(p,x,y,.004,R*1.34)
 mesh(wheel,new T.ExtrudeGeometry(s,{depth:.133,bevelThickness:.013,bevelSize:.012,bevelSegments:2,curveSegments:9}),m,0,0,0)
 tor(wheel,m===orange?red:steel,R*.813,.012,0,0,.147)
 disc(wheel,onyx,bore*1.19,.229,0,0,.087)
 disc(wheel,alloy,bore,.07,0,0,.192)
 disc(wheel,black,bore*.679,.034,0,0,.229)
 disc(wheel,m===orange?alloy:orange,bore*.486,.044,0,0,.247,6)
 return wheel
}
function gears(p){
 let g1=cog(p,-.505,.089,18,alloy),g2=cog(p,.734,-.24,12,orange)
 return (t,e,grav)=>{
   g1.rotation.z=t;g2.rotation.z=-t*1.5+.132
   g1.position.z=.11+e*.41+grav*(.23+.21*sin(t))
   g2.position.z=.11+e*.84+grav*(.27-.19*sin(t))
 }
}
function springs(p){
 let pistons=[]
 class Helix extends T.Curve{
   getPoint(t,v=new T.Vector3()){return v.set(.21*cos(12*PI*t),.21*sin(12*PI*t),t)}
 }
 const coil=new T.TubeGeometry(new Helix(),144,.031,7,false)
 for(let i=0;i<3;i++){
   let g=group(p,(i-1)*.821,0,0)
   shade(g,0,0,.004,.644)
   cap(g,steel,.398,.14,.037);cap(g,black,.329,.164,.042)
   disc(g,alloy,.127,.387,0,0,.191)
   let start=mesh(g,coil,alloy)
   start.position.z=.12
   const b=group(g)
   disc(b,steel,.086,.91,0,0,-.42)
   cap(b,onyx,.32,.108,.044)
   cap(b,i===1?orange:porcelain,.361,.192,.052,.07)
   tor(b,i===1?red:ash,.251,.009,0,0,.261)
   pistons.push({b,start})
 }
 return (t,e,v,k)=>{
    pistons.forEach(({b,start},i)=>{
     let a=.39+(.5+.5*sin(2.7*t+i*TAU/3))*.56
     start.scale.z=a-.12+e*.28
     b.position.z=a+e*.72+v*.32+Math.abs(sin(k*8))*Math.exp(-k*1.6)*.85
    })
 }
}
function gyro(p){
 shade(p,0,0,.007,.942)
 cap(p,steel,.531,.174,.04)
 cap(p,rubber,.405,.21,.03)
 let rack=group(p)
 for(let a of [-1,1]){
   box(rack,alloy,.165,.31,1.129,.078,a*1.067,0,.547)
   disc(rack,onyx,.186,.221,a*1.067,0,1.061).rotation.y=half
   disc(rack,orange,.098,.24,a*1.067,0,1.061).rotation.y=half
 }
 const a=group(p,0,0,1.061),b=group(a),c=group(b)
 tor(a,alloy,.946,.064,0,0,0)
 tor(b,orange,.749,.071,0,0,0)
 tor(c,steel,.54,.06,0,0,0)
 for(let dir of [-1,1]){
    disc(a,dark,.058,.241,0,dir*.85,0).rotation.x=half
    disc(b,onyx,.061,.259,dir*.65,0,0).rotation.y=half
 }
 bead(c,orange,.327,0,0,0)
 return (t,e,v)=>{
    a.rotation.x=t*1.2;b.rotation.y=t*1.83;c.rotation.x=-t*1.51
    a.position.z=1.061+e*.5+v*(.25+.25*sin(t));rack.position.z=e*.5
    b.position.y=e*.266;c.position.x=e*.217
 }
}
function sequencer(p){
 let buttons=[]
 for(let i=0;i<3;i++){
    let b=group(p,(i-1)*.807,0,0)
    box(b,black,.797,1.607,.18,.081,0,0,.099)
    let key=group(b)
    box(key,[orange,porcelain,grain][i],.686,1.448,.42,.117,0,0,.229)
    box(key,i===2?orange:onyx,.368,.069,.025,.011,0,.46,.446)
    buttons.push(key)
 }
 return (t,e,v,k)=>{
   buttons.forEach((b,i)=>{
     b.position.z=.083+.093*sin(t*3+i*2)+e*(.33+.23*i)+v*.29
     b.rotation.x=.157*sin(t*3+i*2)+Math.exp(-k*1.8)*.42*sin(k*14-i*2)
   })
 }
}
function hub(root){
 const center=top(root,0,-1.08,0)
 shade(center,0,0,.009,1.51)
 cap(center,steel,1.314,.141,.046)
 cap(center,rubber,1.242,.209,.048)
 radial(center,alloy,56,1.229,.061,.131,.089,.139)
 const rotor=group(center)
 cap(rotor,orange,1.134,.094,.029,.217)
 cap(rotor,onyx,1.054,.19,.042,.30)
 radial(rotor,steel,42,.991,.064,.142,.157,.396)
 for(let a=0;a<4;a++){
   const fp=group(center);fp.rotation.z=a*half
   box(fp,steel,.52,.36,.124,.056,0,1.38,.074)
   box(fp,onyx,.381,.203,.054,.026,0,1.381,.147)
   for(let j=-1;j<=1;j++)box(fp,orange,.057,.131,.04,.019,j*.095,1.38,.163)
   screw(fp,1.305,1.303,.004,.089)
 }
 const parts=[]
 for(let i=0;i<5;i++){
   let g=group(center)
   cap(g,i%2?orange:alloy,.897-i*.023,.091,.031)
   cap(g,rubber,.788-i*.021,.229,.048,-.041)
   parts.push(g)
 }
 return (t,e,h)=>{
   center.position.y=-1.08-e*.47
   rotor.rotation.z=t
   parts.forEach((m,i)=>{m.position.z=.52+i*(.197+e*.257);m.scale.set(1,1,1+h*.69)})
 }
}
export const actions=['gears','pistons','gyro','keys']
export function build(){
 const scene=new T.Scene(),root=group(scene)
 const base=feet(root)
 const {lid,button,mount}=lidAssembly(root)
 const core=box(root,onyx,3.147,2.304,3.147,.15,0,-.03,0)
 const drive=hub(root),indexes=[],panels=[]
 for(let i=0;i<4;i++){
    let side=group(root);side.rotation.y=i*half
    let hinge=group(side,0,-1.153,1.569)
    let face=group(hinge,0,1.135,0)
    box(face,white,3.134,2.27,.261,.125,0,0,0)
    indexes.push(outside(group(face,0,0,.131),i))
    let inside=group(face,0,0,-.133);inside.rotation.y=PI
    inside.userData.action=actions[i]
    box(inside,ash,3.001,2.123,.074,.036,0,0,.025)
    box(inside,rubber,2.933,2.056,.094,.047,0,0,.042)
    box(inside,dark,2.784,1.874,.057,.026,0,0,.075)
    for(let x of [-1,1])for(let y of [-1,1])screw(inside,1.356*x,.88*y,.09,.063)
    let instrument=group(inside,0,0,.107)
    let run=[gears,springs,gyro,sequencer][i](instrument)
    panels.push({hinge,face,inside,instrument,run})
 }
 let [lights,spin]=indexes
 const bearings=[]
 for(let i=0;i<14;i++){
    bearings.push(bead(root,[alloy,orange,steel,porcelain][i%4],.079+(i%4)*.025,0,0,0))
 }
 // Change the layout only while the cube is sealed.
 function shuffle(){
   const order=panels.map(({instrument})=>instrument.parent)
   for(let j=order.length-1;j>0;j--){
     const k=Math.floor(Math.random()*j)
     const swap=order[k];order[k]=order[j];order[j]=swap
   }
   panels.forEach(({instrument},i)=>{
     order[i].add(instrument)
     order[i].userData.action=actions[i]
   })
 }
 function update({time=0,lift=0,open=0,explosion=0,gravity=0,press=0,level=3,charge=0,kicks=[99,99,99,99],phases=[0,0,0,0]}={}){
   const e=explosion,v=gravity,f=open
   root.position.y=v*(.21+.115*sin(time*2))
   root.rotation.z=v*.09*sin(time*1.6);root.rotation.x=v*.073*cos(time*1.8)
   let conceal=Math.max(e,f)
   core.visible=conceal<.995
   core.scale.set(1-conceal*.28,1-conceal*.945,1-conceal*.28)
   core.position.y=-.03-conceal*.993
   base.position.y=-1.4-e*.47
   lid.position.y=1.386+lift*1.12-f*.762+e*(.76+.16*f)+v*.24+charge*.05*sin(time*13)
   lid.scale.setScalar(1-f*.43)
   mount.position.z=e*.385
   button.position.z=-.143*press+e*.511+v*(.126+.064*sin(time*3))
   spin.rotation.z=(3-level)*1.151+f*time
   lights.forEach((l,i)=>l.material=i<Math.round(level)?orange:grain)
   drive(time,e,lift)
   panels.forEach(({hinge,inside,instrument,run},i)=>{
     let u=f
     hinge.rotation.x=u*half
     hinge.position.z=1.569+e*(.997-.536*f)+v*.051
     hinge.position.y=-1.153+e*f*.221+v*f*.16*sin(time*2+i)
     inside.visible=u>.001||e>.001
     instrument.visible=u>.035||e>.001
     instrument.scale.z=Math.min(1,Math.max(.001,u*1.51+e*.604))
     run(phases[i],e,v,kicks[i])
   })
   bearings.forEach((b,i)=>{
     let a=i*2.41+time*.47*(i%2?1:-1),r=(2.51+f*.75)+.452*sin(i*4+time)
     b.visible=v>.01
     b.scale.setScalar(Math.max(.001,v))
     b.position.set(cos(a)*r,.27+1.87*sin(time*1.32+i*23),sin(a)*r)
   })
 }
 update()
 return {scene,root,lid,button,panels,update,shuffle}
}
