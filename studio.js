// The same light probes drive the GPU and software paths.
import * as T from './lib/three.module.min.js';
const size=384, clamp=x=>Math.min(1,Math.max(0,x)), sq=x=>x*x
const vert=`
varying vec3 N;
varying vec2 coord;
varying vec3 view;
void main() {
  N=normalMatrix*normal;
  coord=uv;
  vec4 p=modelViewMatrix*vec4(position,1.);
  view=p.xyz;
  gl_Position=projectionMatrix*p;
}`
const frag=`
varying vec3 N;
varying vec2 coord;
varying vec3 view;
uniform sampler2D tex;
uniform float isPrint;
uniform float opacity;
uniform float grain;
void main() {
  vec3 n=normalize(N);
  vec2 p=n.xy*.496+.5;
  vec4 c=texture2D(tex,isPrint>.5?coord:p);
  if(isPrint<.5){
    float noise=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5;
    c.rgb+=noise*grain+.013*view.y-.009*view.x;
  }
  gl_FragColor=vec4(c.rgb,c.a*opacity);
}`
function paint(texture,print=false,grain=.016) {
  texture.needsUpdate=true
  let m=new T.ShaderMaterial({uniforms:{tex:{value:texture},isPrint:{value:+print},opacity:{value:1},grain:{value:grain}},vertexShader:vert,fragmentShader:frag,transparent:print,depthWrite:!print})
  m.userData={texture,print,grain}
  return m
}
export function probe(hex,metal=0,gloss=.12,grain=.018){
  const rgb=[hex>>16,hex>>8&255,hex&255]
  let data=new Uint8ClampedArray(size*size*4),i=0
  for(let v=0;v<size;v++)for(let u=0;u<size;u++){
    let x=(u/(size-1)-.5)/.992,y=(v/(size-1)-.5)/.992,z=Math.sqrt(Math.max(0,1-x*x-y*y))
    let X=2*x*z,Y=2*y*z,Z=2*z*z-1
    const box=(a,b,w,h,soft=9)=>clamp((w-Math.abs(a))*soft+.5)*clamp((h-Math.abs(b))*soft+.5)
    let softkey=Math.exp(-sq((x+.45)/.42)-sq((y-.66)/.36))
    let sky=box(X+.16,Y-.82,1.2,.21,5),strip=box(X+.85,Y-.15,.128,.64,8)
    let line=box(X-.86,Y-.04,.063,.8,16),lower=box(X-.03,Y+.88,.88,.105,8)
    const key=-x*.67+y*.77+z*.29
    let light=.768+.292*key+.049*Math.max(0,-y)+.046*x*x+.032*softkey
    let fresnel=(1-z)**3
    let reflection=.55+.29*Y-.12*X+.22*sky+.08*lower+.24*strip+.16*line
         -.32*box(X,Y+.3,1.2,.136,6)-.22*box(X-.44,Y-.1,.15,.46,7)+.11*Math.cos(8*Y+X*2)
    let spec=gloss*(.32*softkey+.39*sky+.68*strip+.65*line+.34*lower+.45*fresnel)
    let value=(1-metal)*light+metal*reflection
    for(let k=0;k<3;k++)data[i++]=rgb[k]*value+255*spec+fresnel*26+((k-1)*(-2*y+2*x))
    data[i++]=255
  }
  let t=new T.DataTexture(new Uint8Array(data.buffer),size,size)
  t.minFilter=t.magFilter=T.LinearFilter
  return paint(t,false,grain)
}
export function ink(w,h,draw) {
  let a=document.createElement('canvas')
  a.width=w;a.height=h
  draw(a.getContext('2d'),w,h)
  let t=new T.CanvasTexture(a)
  t.anisotropy=4
  return paint(t,true)
}
export function makeRenderer(canvas){
  let gl=canvas.getContext('webgl2',{antialias:true,alpha:true,powerPreference:'high-performance'})
  if(gl) {
    const r=new T.WebGLRenderer({canvas,context:gl,alpha:true,antialias:true})
    r.setClearColor(0x000000,0)
    return {resize(w,h){r.setSize(w,h,false)},render(s,c){r.render(s,c)}}
  }
  return softwareRenderer(canvas)
}
// Barycentric rasterizer for orthographic cameras on devices without WebGL.
export function softwareRenderer(canvas){
 const ctx=canvas.getContext('2d'),matrix=new T.Matrix4(),normal=new T.Matrix3()
 let w,h,img,zs,rgba,seed=41,noise=new Float32Array(8192)
 for(let i=0;i<8192;i++){seed=seed*16807%2147483647;noise[i]=seed/2147483647-.5}
 function resize(width,height){
   if(w===width&&h===height)return
   canvas.width=w=width;canvas.height=h=height
   img=ctx.createImageData(w,h);rgba=img.data;zs=new Float32Array(w*h)
 }
 function draw(obj,cam){
   const g=obj.geometry,material=obj.material,m=material.userData
   const op=material.uniforms.opacity.value
   if(!op)return
   if(!m.pixels){
      let a=m.texture.image
      m.tw=a.width;m.th=a.height
      m.pixels=m.print?a.getContext('2d').getImageData(0,0,a.width,a.height).data:a.data
   }
   const texture=m.pixels,tw=m.tw,th=m.th,pr=m.print,grain=m.grain*255
   matrix.multiplyMatrices(cam.matrixWorldInverse,obj.matrixWorld)
   normal.getNormalMatrix(matrix)
   let n=normal.elements,e=matrix.elements
   const pos=g.attributes.position.array,nor=g.attributes.normal.array,uv=g.attributes.uv.array,idx=g.index?.array
   const points=g.userData.points??=new Float32Array(pos.length*2)
   const scale=w/(cam.right-cam.left)*cam.zoom
   for(let i=0,j=0;i<pos.length;i+=3){
     let x=pos[i],y=pos[i+1],z=pos[i+2]
     points[j++]=w*.5+scale*(e[0]*x+e[4]*y+e[8]*z+e[12])-.5
     points[j++]=h*.5-scale*(e[1]*x+e[5]*y+e[9]*z+e[13])-.5
     points[j++]=e[2]*x+e[6]*y+e[10]*z+e[14]
     x=nor[i];y=nor[i+1];z=nor[i+2]
     points[j++]=pr?uv[i/3*2]:(n[0]*x+n[3]*y+n[6]*z)
     points[j++]=pr?1-uv[i/3*2+1]:(n[1]*x+n[4]*y+n[7]*z)
     points[j++]=n[2]*x+n[5]*y+n[8]*z
   }
   const length=idx?idx.length:pos.length/3
   for(let i=0;i<length;i+=3){
    const a=6*(idx?idx[i]:i),b=6*(idx?idx[i+1]:i+1),c=6*(idx?idx[i+2]:i+2)
    const ax=points[a],ay=points[a+1],bx=points[b],by=points[b+1],cx=points[c],cy=points[c+1]
    const dx=bx-ax,dy=by-ay,rx=cx-ax,ry=cy-ay,det=dx*ry-dy*rx
    if(det>=-1e-7)continue
    const x0=Math.max(0,Math.ceil(Math.min(ax,bx,cx))),x1=Math.min(w-1,Math.floor(Math.max(ax,bx,cx)))
    const y0=Math.max(0,Math.ceil(Math.min(ay,by,cy))),y1=Math.min(h-1,Math.floor(Math.max(ay,by,cy)))
    if(x0>x1||y0>y1)continue
    const ds=ry/det,dt=-dy/det
    for(let y=y0;y<=y1;y++){
     let s=(x0-ax)*ds-(y-ay)*rx/det,t=(x0-ax)*dt+(y-ay)*dx/det
     for(let x=x0;x<=x1;x++,s+=ds,t+=dt){
      let r=1-s-t
      if(s<0||t<0||r<0)continue
      let k=y*w+x,z=points[a+2]*r+points[b+2]*s+points[c+2]*t
      if(z<zs[k])continue
      let u=points[a+3]*r+points[b+3]*s+points[c+3]*t,v=points[a+4]*r+points[b+4]*s+points[c+4]*t
      if(!pr){
        let q=points[a+5]*r+points[b+5]*s+points[c+5]*t
        let l=.496/Math.sqrt(u*u+v*v+q*q)
        u=.5+u*l;v=.5+v*l;zs[k]=z
      }
      let o=4*(Math.min(tw-1,u*tw|0)+Math.min(th-1,v*th|0)*tw)
      let p=k*4
      if(pr){
        let mix=op*(texture[o+3]/255)
        if(mix===0)continue
        for(let j=0;j<3;j++)rgba[p+j]=rgba[p+j]*(1-mix)+texture[o+j]*mix
        rgba[p+3]+=mix*(255-rgba[p+3])
      }else{
        let d=noise[k&8191]*grain+(3.315*(h/2-y)-2.295*(x-w/2))/scale
        rgba[p]=texture[o]+d;rgba[p+1]=texture[o+1]+d;rgba[p+2]=texture[o+2]+d;rgba[p+3]=255
      }
     }
    }
   }
 }
 function render(scene,cam){
   scene.updateMatrixWorld();cam.updateMatrixWorld()
   zs.fill(-1e6);rgba.fill(0)
   let decals=[]
   scene.traverseVisible(obj=>{
     if(obj.isMesh){if(obj.material.userData.print)decals.push(obj);else draw(obj,cam)}
   })
   decals.sort((a,b)=>a.renderOrder-b.renderOrder)
   for(let m of decals)draw(m,cam)
   ctx.putImageData(img,0,0)
 }
 return {render,resize,software:true}
}
