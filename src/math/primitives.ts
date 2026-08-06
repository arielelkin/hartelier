import { meshFromArrays, mergeMeshes } from './mesh'
import { add, cross, normalize, scale, sub, type Mesh, type Vec3 } from './types'

function closedPrism(left: readonly Vec3[], right: readonly Vec3[], name: string): Mesh {
  const n=left.length, positions=[...left,...right].flatMap(v=>[...v]), indices:number[]=[]
  for(let k=0;k<n;k++){const next=(k+1)%n;indices.push(k,n+k,next,n+k,n+next,next)}
  for(let k=1;k<n-1;k++){indices.push(0,k+1,k,n,n+k,n+k+1)}
  return meshFromArrays(positions,indices,name)
}

/** Smooth torus primitive retained for CAD composition and core tests. */
export function torus(major=5,minor=1,sides=12,segments=64,twists=0):Mesh{
  const p:number[]=[],i:number[]=[]
  for(let u=0;u<segments;u++)for(let v=0;v<sides;v++){const a=u/segments*Math.PI*2,b=v/sides*Math.PI*2+twists*a;p.push((major+minor*Math.cos(b))*Math.cos(a),minor*Math.sin(b),(major+minor*Math.cos(b))*Math.sin(a))}
  for(let u=0;u<segments;u++)for(let v=0;v<sides;v++){const a=u*sides+v,b=((u+1)%segments)*sides+v,c=((u+1)%segments)*sides+(v+1)%sides,d=u*sides+(v+1)%sides;i.push(a,b,d,b,c,d)}
  return meshFromArrays(p,i,'Torus')
}

/** Faithful translation of the original triangular-wedge twisted torus. */
export function twistedTorus(sides=6,segments=100,major=5,minor=1,shrink=.9):Mesh{
  const pieces:Mesh[]=[]
  const project=(p:readonly[number,number],theta:number):Vec3=>{const rx=p[0]*Math.cos(theta)-p[1]*Math.sin(theta),ry=p[0]*Math.sin(theta)+p[1]*Math.cos(theta);return[(major+rx)*Math.cos(theta),(major+rx)*Math.sin(theta),ry]}
  for(let j=0;j<segments;j++){
    const a=j/segments*Math.PI*2,b=(j+1)/segments*Math.PI*2
    for(let k=0;k<sides;k++){
      const pa:[number,number]=[Math.cos(k/sides*Math.PI*2)*minor,Math.sin(k/sides*Math.PI*2)*minor]
      const pb:[number,number]=[Math.cos((k+1)/sides*Math.PI*2)*minor,Math.sin((k+1)/sides*Math.PI*2)*minor]
      const centre:[number,number]=[(pa[0]+pb[0])/3,(pa[1]+pb[1])/3]
      const inset=(p:readonly[number,number]):[number,number]=>[centre[0]+(p[0]-centre[0])*shrink,centre[1]+(p[1]-centre[1])*shrink]
      const triangle=[inset([0,0]),inset(pa),inset(pb)]
      pieces.push(closedPrism(triangle.map(p=>project(p,a)),triangle.map(p=>project(p,b)),'Twisted torus wedge'))
    }
  }
  return mergeMeshes(pieces,'Twisted torus')
}

/** Image/sample height field rolled into the solid impression cylinder used by the original. */
export function cylinderRelief(samples:readonly number[],radial=15,height=2*Math.PI*15,columns=64,rows=64,depth=2):Mesh{
  const p:number[]=[],i:number[]=[]
  const sample=(x:number,y:number)=>samples[Math.min(samples.length-1,Math.max(0,y)*columns+Math.min(columns-1,Math.max(0,x)))]??0
  for(let y=0;y<=rows;y++)for(let x=0;x<columns;x++){
    const u=x/columns,v=y/rows,a=u*Math.PI*2,r=radial+depth*sample(columns-1-x,Math.min(rows-1,y))
    p.push(r*Math.cos(a),(0.5-v)*height,-r*Math.sin(a))
  }
  for(let y=0;y<rows;y++)for(let x=0;x<columns;x++){const next=(x+1)%columns,a=y*columns+x,b=(y+1)*columns+x,c=y*columns+next,d=(y+1)*columns+next;i.push(a,b,c,c,b,d)}
  const top=p.length/3,bottom=top+1;p.push(0,height/2,0,0,-height/2,0)
  for(let x=0;x<columns;x++){const next=(x+1)%columns;i.push(top,x,next);const a=rows*columns+x,b=rows*columns+next;i.push(bottom,b,a)}
  return meshFromArrays(p,i,'Cylinder relief')
}

function solveCatenaryU(width:number,height:number){const k=2*height/width;let u=Math.max(1e-4,4*height/width);for(let i=0;i<24;i++){const c=Math.cosh(u),s=Math.sinh(u),f=(c-1)/u-k,df=(u*s-c+1)/(u*u),du=f/df;u-=du;if(Math.abs(du)<1e-8)break}return Math.abs(u)}
function groundIntersection(keep:Vec3,cut:Vec3):Vec3{const dy=cut[1]-keep[1];if(Math.abs(dy)<1e-8)return[cut[0],0,cut[2]];const t=-keep[1]/dy;return[keep[0]+t*(cut[0]-keep[0]),0,keep[2]+t*(cut[2]-keep[2])]}

/** Voussoir-by-voussoir catenary arch, including taper, gaps and apex concentration. */
export function catenaryArch(width=15,height=12,segments=13,sides=3,baseRadius=2,topRadius=.8,gap=.1,apex=1.2):Mesh{
  const u=solveCatenaryU(width,height),a=width/(2*u),halfLength=a*Math.sinh(width/(2*a)),blocks:Mesh[]=[]
  const frame=(s:number)=>{const x=a*Math.asinh(s/a),y=height-a*(Math.cosh(x/a)-1),den=Math.sqrt(1+(s/a)**2),t:Vec3=[1/den,-(s/a)/den,0],n:Vec3=[-t[1],t[0],0],b:Vec3=[0,0,-1];return{p:[x,y,0]as Vec3,t,n,b}}
  for(let index=0;index<segments;index++){
    const tl=index/segments*2-1,tr=(index+1)/segments*2-1,sl=Math.sign(tl)*Math.abs(tl)**apex*halfLength,sr=Math.sign(tr)*Math.abs(tr)**apex*halfLength,ds=sr-sl,safeGap=Math.min(gap,ds*.9),fl=frame(sl),fr=frame(sr)
    const cl=add(fl.p,scale(fl.t,index===0?0:safeGap/2)),cr=add(fr.p,scale(fr.t,index===segments-1?0:-safeGap/2)),rl=topRadius+(baseRadius-topRadius)*Math.abs(sl)/halfLength,rr=topRadius+(baseRadius-topRadius)*Math.abs(sr)/halfLength
    let left:Vec3[]=[],right:Vec3[]=[]
    for(let k=0;k<sides;k++){const angle=k/sides*Math.PI*2+Math.PI;left.push(add(cl,add(scale(fl.n,rl*Math.cos(angle)),scale(fl.b,rl*Math.sin(angle)))));right.push(add(cr,add(scale(fr.n,rr*Math.cos(angle)),scale(fr.b,rr*Math.sin(angle)))))}
    if(index===0)left=left.map((v,k)=>groundIntersection(right[k],v));if(index===segments-1)right=right.map((v,k)=>groundIntersection(left[k],v))
    blocks.push(closedPrism(left,right,'Catenary voussoir'))
  }
  return mergeMeshes(blocks,'Catenary arch')
}

export function sweep(path:readonly Vec3[],radius:number,sides=8,name='Sweep',capped=true):Mesh{
  const p:number[]=[],i:number[]=[]
  path.forEach((point,n)=>{const tangent=normalize(sub(path[Math.min(path.length-1,n+1)],path[Math.max(0,n-1)]));let side=normalize(cross(tangent,[0,0,1]));if(Math.hypot(...side)<1e-5)side=[1,0,0];const up=normalize(cross(side,tangent));for(let s=0;s<sides;s++){const q=s/sides*Math.PI*2;p.push(...add(point,add(scale(side,Math.cos(q)*radius),scale(up,Math.sin(q)*radius))))}})
  for(let n=0;n<path.length-1;n++)for(let s=0;s<sides;s++){const a=n*sides+s,b=(n+1)*sides+s,c=(n+1)*sides+(s+1)%sides,d=n*sides+(s+1)%sides;i.push(a,b,d,b,c,d)}
  if(capped)for(let s=1;s<sides-1;s++)i.push(0,s+1,s,(path.length-1)*sides,(path.length-1)*sides+s,(path.length-1)*sides+s+1)
  return meshFromArrays(p,i,name)
}
