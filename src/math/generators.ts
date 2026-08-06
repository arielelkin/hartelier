import { convexHull } from './hull'
import { mergeMeshes, meshFromArrays, transformMesh } from './mesh'
import { platonic, polyhedron, type PlatonicName, type Polyhedron } from './polyhedra'
import { catenaryArch, cylinderRelief, twistedTorus } from './primitives'
import { angleBetween, quatApply, quatAxisAngle, quatBasis, quatDot, quatMultiply, quatSlerp, type Quaternion } from './quaternion'
import { add, cross, dot, lerp, length, normalize, scale, sub, type Mesh, type Vec3 } from './types'
import { gyroid, meshField, metaballs } from './volumes'

const mean=(points:readonly Vec3[]):Vec3=>scale(points.reduce<Vec3>((a,b)=>add(a,b),[0,0,0]),1/points.length)
const pointOf=(mesh:Mesh,index:number):Vec3=>[mesh.positions[index*3],mesh.positions[index*3+1],mesh.positions[index*3+2]]
const distance=(a:Vec3,b:Vec3)=>length(sub(a,b))

export function icosphere(subdivisions=1,radius=2):Mesh{
  let source=platonic('Icosahedron',radius)
  for(let level=0;level<subdivisions;level++){
    const positions=[...source.positions],indices:number[]=[],midpoint=new Map<string,number>()
    const mid=(a:number,b:number)=>{const key=a<b?`${a}/${b}`:`${b}/${a}`,saved=midpoint.get(key);if(saved!==undefined)return saved;const q=scale(normalize(scale(add(pointOf(source,a),pointOf(source,b)),.5)),radius),index=positions.length/3;positions.push(...q);midpoint.set(key,index);return index}
    for(let n=0;n<source.indices.length;n+=3){const a=source.indices[n],b=source.indices[n+1],c=source.indices[n+2],ab=mid(a,b),bc=mid(b,c),ca=mid(c,a);indices.push(a,ab,ca,ab,b,bc,ca,bc,c,ab,bc,ca)}
    source=meshFromArrays(positions,indices,'Icosphere')
  }
  return source
}

function uniqueEdges(source:Mesh):[number,number][]{const found=new Set<string>(),out:[number,number][]=[];for(let i=0;i<source.indices.length;i+=3)for(const [a,b] of [[source.indices[i],source.indices[i+1]],[source.indices[i+1],source.indices[i+2]],[source.indices[i+2],source.indices[i]]] as [number,number][]){const key=a<b?`${a}/${b}`:`${b}/${a}`;if(!found.has(key)){found.add(key);out.push([a,b])}}return out}
function faceCentres(source:Polyhedron):Vec3[]{return source.faces.map(face=>mean(face.map(i=>source.vertices[i])))}
function attachmentPoints(shape:PlatonicName,mode:'vertex'|'edge'|'face'):Vec3[]{const p=polyhedron(shape,shape==='Cube'?1.2:shape==='Octahedron'?1.1:1);if(mode==='vertex')return p.vertices;if(mode==='face')return faceCentres(p);const m=triangulated(p);return uniqueEdges(m).map(([a,b])=>scale(add(pointOf(m,a),pointOf(m,b)),.5))}
function triangulated(source:Polyhedron):Mesh{const indices:number[]=[];for(const f of source.faces)for(let i=1;i<f.length-1;i++)indices.push(f[0],f[i],f[i+1]);return meshFromArrays(source.vertices.flatMap(v=>[...v]),indices)}

/** Same recursive placement and vertex/edge/face attachment rules as the original. */
export function fractalPolyhedron(shape:PlatonicName='Cube',attachment:'vertex'|'edge'|'face'='vertex',generations=1,scaleFactor=.25):Mesh{
  const base=platonic(shape,shape==='Cube'?1.2:shape==='Octahedron'?1.1:1),points=attachmentPoints(shape,attachment),pieces:Mesh[]=[]
  const place=(position:Vec3,size:number,depth:number)=>{pieces.push(transformMesh(base,p=>add(position,scale(p,size)),'Fractal piece'));if(depth<generations)for(const p of points)place(add(position,scale(p,size)),size*scaleFactor,depth+1)}
  place([0,0,0],1,0);return mergeMeshes(pieces,'Fractal polyhedra')
}

function polygonFrame(face:readonly Vec3[],distanceScale:number,rotation:number,girthRel:number,thicknessRel:number):Mesh{
  const originalCentre=mean(face),normal=normalize(originalCentre),centre=scale(normal,length(originalCentre)*distanceScale),ref=normalize(sub(face[0],scale(normal,dot(face[0],normal)))),v=cross(normal,ref),radius=distance(face[0],originalCentre),outer=radius*(1+girthRel/2),inner=Math.max(.01,radius*(1-girthRel/2)),thickness=radius*thicknessRel,n=face.length,a=rotation*Math.PI/180
  const ring=(r:number,z:number)=>Array.from({length:n},(_,i)=>{const q=i/n*Math.PI*2+a;return add(centre,add(scale(ref,r*Math.cos(q)),add(scale(v,r*Math.sin(q)),scale(normal,z))))})
  const of=ring(outer,thickness/2),inf=ring(inner,thickness/2),ob=ring(outer,-thickness/2),inb=ring(inner,-thickness/2),positions=[...of,...inf,...ob,...inb].flatMap(p=>[...p]),indices:number[]=[]
  const O=0,I=n,B=2*n,J=3*n
  for(let k=0;k<n;k++){const q=(k+1)%n;indices.push(O+k,O+q,I+q,O+k,I+q,I+k,B+q,B+k,J+q,B+k,J+k,J+q,O+k,B+k,B+q,O+k,B+q,O+q,I+q,J+q,J+k,I+q,J+k,I+k)}
  return meshFromArrays(positions,indices,'Polylink frame')
}
export function polylinks(shape:PlatonicName='Cube',rotation=0,distanceScale=1,girth=.2,thickness=.1):Mesh{const p=polyhedron(shape,2);return mergeMeshes(p.faces.map(f=>polygonFrame(f.map(i=>p.vertices[i]),distanceScale,rotation,girth,thickness)),'Regular polylinks')}

function thickFace(face:readonly Vec3[],normal:Vec3,thickness:number):Mesh{
  const n=face.length,outer=face.map(p=>add(p,scale(normal,thickness/2))),inner=face.map(p=>add(p,scale(normal,-thickness/2))),positions=[...outer,...inner].flatMap(p=>[...p]),indices:number[]=[]
  for(let k=1;k<n-1;k++)indices.push(0,k,k+1,n,n+k+1,n+k)
  for(let k=0;k<n;k++){const q=(k+1)%n;indices.push(k,n+k,n+q,k,n+q,q)}return meshFromArrays(positions,indices,'Shrunk face')
}
function cubicBezier(a:Vec3,b:Vec3,c:Vec3,d:Vec3,t:number):Vec3{const u=1-t;return add(add(scale(a,u**3),scale(b,3*u*u*t)),add(scale(c,3*u*t*t),scale(d,t**3)))}
function ribbon(a1:Vec3,a2:Vec3,b1:Vec3,b2:Vec3,nA:Vec3,nB:Vec3,thickness:number,handedness:number,segments:number):Mesh{
  const uA=normalize(sub(a2,a1)),uB=normalize(sub(b2,b1)),mA=scale(add(a1,a2),.5),mB=scale(add(b1,b2),.5),zA=normalize(cross(uA,nA)),zB=normalize(cross(uB,nB)),bulge=distance(mA,mB)*.5,p1=add(mA,scale(zA,bulge)),p2=add(mB,scale(zB,bulge)),qA=quatBasis(uA,nA,zA),qB=quatBasis(scale(uB,-1),nB,scale(zB,-1)),edgeLength=distance(a1,a2),positions:number[]=[],indices:number[]=[]
  for(let s=0;s<=segments;s++){const t=s/segments,c=cubicBezier(mA,p1,p2,mB,t),base=quatSlerp(qA,qB,t),twist=quatAxisAngle([0,0,1],t*Math.PI*handedness),q=quatMultiply(base,twist);for(const local of [[edgeLength/2,thickness/2,0],[-edgeLength/2,thickness/2,0],[-edgeLength/2,-thickness/2,0],[edgeLength/2,-thickness/2,0]] as Vec3[])positions.push(...add(c,quatApply(q,local)))}
  for(let s=0;s<segments;s++)for(let k=0;k<4;k++){const q=(k+1)%4,a=s*4+k,b=s*4+q,c=(s+1)*4+q,d=(s+1)*4+k;indices.push(a,b,c,a,c,d)}indices.push(1,0,3,1,3,2,segments*4,segments*4+1,segments*4+2,segments*4,segments*4+2,segments*4+3)
  return meshFromArrays(positions,indices,'Twisted ribbon')
}
/** Thick shrunk faces connected by half-twist Bézier ribbons, directly following the original. */
export function platonicTwist(shape:PlatonicName='Icosahedron',shrink=.7,thickness=.08,handedness=1):Mesh{
  const p=polyhedron(shape,1.5),shrunk=p.faces.map(face=>{const pts=face.map(i=>p.vertices[i]),c=mean(pts);return pts.map(v=>lerp(c,v,1-shrink))}),normals=p.faces.map((face,i)=>{const pts=face.map(v=>p.vertices[v]),n=normalize(cross(sub(pts[1],pts[0]),sub(pts[2],pts[0])));return dot(n,mean(pts))<0?scale(n,-1):n}),parts:Mesh[]=shrunk.map((f,i)=>thickFace(f,normals[i],thickness)),edgeMap=new Map<string,{face:number,edge:number,a:number,b:number}[]>()
  p.faces.forEach((face,fi)=>face.forEach((a,ei)=>{const b=face[(ei+1)%face.length],key=a<b?`${a}/${b}`:`${b}/${a}`,list=edgeMap.get(key)??[];list.push({face:fi,edge:ei,a,b});edgeMap.set(key,list)}))
  for(const pair of edgeMap.values())if(pair.length===2){const A=pair[0],B=pair[1],fa=shrunk[A.face],fb=shrunk[B.face],a1=fa[A.edge],a2=fa[(A.edge+1)%fa.length],b1=fb[B.edge],b2=fb[(B.edge+1)%fb.length];parts.push(ribbon(a1,a2,b1,b2,normals[A.face],normals[B.face],thickness,handedness,Math.max(12,Math.floor(20*(shrink+.5)))))}
  return mergeMeshes(parts,'Platonic twist')
}

/** Polar zonohedron face rims from every generator-vector pair. */
export function polarZonohedron(ribs=10,angle=35.26,opening=.5):Mesh{
  const theta=Math.max(.1,Math.min(89.9,angle))*Math.PI/180,vectors=Array.from({length:ribs},(_,m):Vec3=>[Math.cos(theta)*Math.cos(2*Math.PI*m/ribs),Math.cos(theta)*Math.sin(2*Math.PI*m/ribs),Math.sin(theta)]),faces:Mesh[]=[]
  const rim=(face:Vec3[],normal:Vec3)=>{const c=mean(face),q=face.map(v=>lerp(c,v,opening)),p=[...face,...q].flatMap(v=>[...v]),i:number[]=[];for(let k=0;k<4;k++){const next=(k+1)%4;if(dot(cross(sub(face[next],face[k]),sub(q[next],face[k])),normal)>=0)i.push(k,next,4+next,k,4+next,4+k);else i.push(k,4+next,next,k,4+k,4+next)}return meshFromArrays(p,i,'Zonohedron face')}
  for(let a=0;a<ribs;a++)for(let b=a+1;b<ribs;b++){const vi=vectors[a],vj=vectors[b],normal=normalize(cross(vi,vj));if(length(normal)<1e-8)continue;let pos:Vec3=[0,0,0],neg:Vec3=[0,0,0];for(let k=0;k<ribs;k++)if(k!==a&&k!==b){const side=dot(normal,vectors[k]);if(side>1e-8){pos=add(pos,vectors[k]);neg=sub(neg,vectors[k])}else if(side<-1e-8){pos=sub(pos,vectors[k]);neg=add(neg,vectors[k])}}pos=scale(pos,.5);neg=scale(neg,.5);for(const [base,n] of [[pos,normal],[neg,scale(normal,-1)]] as [Vec3,Vec3][]){let face=[add(base,add(scale(vi,.5),scale(vj,-.5))),add(base,add(scale(vi,.5),scale(vj,.5))),add(base,add(scale(vi,-.5),scale(vj,.5))),add(base,add(scale(vi,-.5),scale(vj,-.5)))];if(dot(cross(sub(face[1],face[0]),sub(face[2],face[1])),n)<0)face=[face[0],face[3],face[2],face[1]];faces.push(rim(face,n))}}
  return mergeMeshes(faces,'Polar zonohedron')
}

type Group={axes:{degree:number,vec:Vec3}[];generators:Quaternion[];rotations:Quaternion[];u:Vec3[]}
const phi=(1+Math.sqrt(5))/2
function rotations(generators:Quaternion[]):Quaternion[]{const result:Quaternion[]=[[0,0,0,1]];let added=true;while(added){added=false;const n=result.length;for(let i=0;i<n;i++)for(const generator of generators){const q=quatMultiply(result[i],generator);if(!result.some(r=>Math.abs(quatDot(q,r))>.9999)){result.push(q);added=true}}}return result}
function makeGroup(axes:{degree:number,vec:Vec3}[],generatorData:[Vec3,number][]):Group{const group:Group={axes:axes.map(a=>({...a,vec:normalize(a.vec)})),generators:generatorData.map(([a,t])=>quatAxisAngle(a,t)),rotations:[],u:[]};group.rotations=rotations(group.generators);group.u=group.axes.map((axis,i)=>{const ref=i===2?0:2;let best:Vec3|undefined,bestAngle=Infinity;for(const q of group.rotations){const v=quatApply(q,group.axes[ref].vec),a=angleBetween(axis.vec,v);if(a>1e-4&&a<bestAngle){best=v;bestAngle=a}}return normalize(sub(best!,scale(axis.vec,dot(best!,axis.vec))))});return group}
const symmetryGroups:Record<string,Group>={
  T:makeGroup([{degree:3,vec:[1,1,1]},{degree:3,vec:[-1,-1,-1]},{degree:2,vec:[0,0,1]}],[[[1,0,0],Math.PI],[[1,1,1],2*Math.PI/3]]),
  O:makeGroup([{degree:4,vec:[1,0,0]},{degree:3,vec:[1,1,1]},{degree:2,vec:[1,1,0]}],[[[1,0,0],Math.PI/2],[[1,1,1],2*Math.PI/3]]),
  I:makeGroup([{degree:5,vec:[0,1,phi]},{degree:3,vec:[1,1,1]},{degree:2,vec:[1,phi-1,phi]}],[[[0,1,phi],2*Math.PI/5],[[1,1,1],2*Math.PI/3]]),
}
function nearestAngle(group:Group,a:Vec3,b:Vec3){return Math.min(...group.rotations.map(q=>angleBetween(a,quatApply(q,b))))}
function selfAngle(group:Group,index:number){return Math.min(...group.rotations.map(q=>angleBetween(group.axes[index].vec,quatApply(q,group.axes[index].vec))).filter(a=>a>1e-4))}
function solveThetas(group:Group,m:string[],ratio:string):number[]{const active=[0,1,2].filter(i=>m[i]!=='*'&&m[i]!=='0'),theta=[0,0,0];if(active.length===2){const [i,j]=active,si=Number(m[i])*group.axes[i].degree,sj=Number(m[j])*group.axes[j].degree,gamma=nearestAngle(group,group.axes[i].vec,group.axes[j].vec);if(ratio==='e'){let low=0,high=gamma;for(let k=0;k<50;k++){const ti=(low+high)/2,sinJ=Math.sin(Math.PI/si)*Math.sin(ti)/Math.sin(Math.PI/sj);if(sinJ>1){high=ti;continue}const tj=Math.asin(sinJ),ri=Math.atan(Math.cos(Math.PI/si)*Math.tan(ti)),rj=Math.atan(Math.cos(Math.PI/sj)*Math.tan(tj));if(ri+rj>gamma)high=ti;else low=ti;theta[i]=ti;theta[j]=tj}}else if(ratio.startsWith('[')){const target=Number(ratio.replace(/\D/g,''))-1;theta[target]=selfAngle(group,target)/2;theta[target===i?j:i]=gamma-theta[target]}else{const alpha=Number(ratio)||1;let low=0,high=gamma;for(let k=0;k<50;k++){const ti=(low+high)/2,tj=gamma-ti;if(Math.sin(Math.PI/si)*Math.sin(ti)>alpha*Math.sin(Math.PI/sj)*Math.sin(tj))high=ti;else low=ti;theta[i]=ti;theta[j]=tj}}}else if(active.length===1){const i=active[0],zero=m.indexOf('0');if(zero>=0){const gamma=nearestAngle(group,group.axes[i].vec,group.axes[zero].vec);theta[i]=ratio.startsWith('[')&&Number(ratio.replace(/\D/g,''))-1===i?selfAngle(group,i)/2:gamma}else{const gamma=selfAngle(group,i);theta[i]=ratio==='e'?Math.atan(Math.tan(gamma/2)/Math.cos(Math.PI/(Number(m[i])*group.axes[i].degree))):gamma/2}}return theta}

/** Full symbolic group-orbit construction, followed by a pure convex hull. */
export function symmetrohedron(notation='O(2, 3, *, e)'):Mesh{
  const match=notation.match(/([TOI])\(\s*([\d*]+)\s*,\s*([\d*]+)\s*,\s*([\d*]+)\s*,\s*([^)]+)\s*\)/i);if(!match)throw new Error('Notation must be G(l, m, n, a)')
  const group=symmetryGroups[match[1].toUpperCase()],m=[match[2],match[3],match[4]],ratio=match[5].trim().toLowerCase(),active=[0,1,2].filter(i=>m[i]!=='*'&&m[i]!=='0'),dynamic=[...group.u]
  if(active.length===2)for(const [from,to] of [[active[0],active[1]],[active[1],active[0]]]){let best:Vec3|undefined,a=Infinity;for(const q of group.rotations){const v=quatApply(q,group.axes[to].vec),x=angleBetween(group.axes[from].vec,v);if(x<a){a=x;best=v}}dynamic[from]=normalize(sub(best!,scale(group.axes[from].vec,dot(best!,group.axes[from].vec))))}
  else if(active.length===1&&m.includes('0')){const from=active[0],to=m.indexOf('0');let best:Vec3|undefined,a=Infinity;for(const q of group.rotations){const v=quatApply(q,group.axes[to].vec),x=angleBetween(group.axes[from].vec,v);if(x<a){a=x;best=v}}dynamic[from]=normalize(sub(best!,scale(group.axes[from].vec,dot(best!,group.axes[from].vec))))}
  const theta=solveThetas(group,m,ratio),points:Vec3[]=[]
  for(let index=0;index<3;index++){if(m[index]==='*')continue;let seed:Vec3[]=[];if(m[index]==='0')seed=[group.axes[index].vec];else{const sides=Number(m[index])*group.axes[index].degree,axis=group.axes[index].vec,u=dynamic[index],v=normalize(cross(axis,u)),phase=ratio==='e'?Math.PI/sides:0;for(let k=0;k<sides;k++){const a=phase+k*2*Math.PI/sides;seed.push(add(scale(axis,Math.cos(theta[index])),add(scale(u,Math.sin(theta[index])*Math.cos(a)),scale(v,Math.sin(theta[index])*Math.sin(a)))))}}for(const q of group.rotations)for(const p of seed){const candidate=quatApply(q,p);if(!points.some(x=>distance(x,candidate)<1e-4))points.push(candidate)}}
  if(points.length<4)throw new Error('Notation produces fewer than four vertices');return convexHull(points,'Symmetrohedron')
}

export interface GeodesicTopology{vertices:Vec3[];triangles:[number,number,number][]}
export function geodesicTopology(frequency=1):GeodesicTopology{frequency=Math.max(1,Math.round(frequency));const base=polyhedron('Icosahedron',1),vertices:Vec3[]=[],triangles:[number,number,number][]=[],map=new Map<string,number>(),get=(p:Vec3)=>{const q=normalize(p),key=q.map(v=>v.toFixed(6)).join('/'),saved=map.get(key);if(saved!==undefined)return saved;const i=vertices.length;vertices.push(q);map.set(key,i);return i};for(const face of base.faces){const [v0,v1,v2]=face.map(i=>base.vertices[i]);const p=(i:number,j:number,k:number)=>add(add(scale(v0,i/frequency),scale(v1,j/frequency)),scale(v2,k/frequency));for(let i=0;i<frequency;i++)for(let j=0;j<frequency-i;j++){const k=frequency-i-j,a=p(i,j,k),b=p(i+1,j,k-1),c=p(i,j+1,k-1);triangles.push([get(a),get(b),get(c)]);if(j>0){const d=p(i+1,j-1,k);triangles.push([get(a),get(d),get(b)])}}}return{vertices,triangles}}
function goldbergFaces(frequency:number){const topology=geodesicTopology(frequency),dual=topology.triangles.map(t=>normalize(mean(t.map(i=>topology.vertices[i])))),adjacent=topology.vertices.map(()=>[] as number[]);topology.triangles.forEach((t,i)=>t.forEach(v=>adjacent[v].push(i)));return topology.vertices.map((normal,v)=>{const ids=adjacent[v],u=normalize(cross(Math.abs(normal[0])>.9?[0,1,0]:[1,0,0],normal)),w=cross(normal,u);ids.sort((a,b)=>Math.atan2(dot(sub(dual[a],normal),w),dot(sub(dual[a],normal),u))-Math.atan2(dot(sub(dual[b],normal),w),dot(sub(dual[b],normal),u)));const pts=ids.map(i=>dual[i]);if(dot(cross(sub(pts[1],pts[0]),sub(pts[2],pts[1])),normal)<0)pts.reverse();return{centre:normal,corners:pts}})}
export function goldbergPuzzle(frequency=3,thickness=.05,opening=.5):Mesh{const parts=goldbergFaces(frequency).map((face,group)=>{const n=face.corners.length,c=face.centre,outer=face.corners.map(p=>scale(p,1+thickness)),inner=face.corners,holeOuter=face.corners.map(p=>scale(normalize(lerp(c,p,opening)),1+thickness)),holeInner=face.corners.map(p=>normalize(lerp(c,p,opening))),positions=[...outer,...inner,...holeOuter,...holeInner].flatMap(p=>[...p]),indices:number[]=[],O=0,I=n,H=2*n,J=3*n;for(let k=0;k<n;k++){const q=(k+1)%n;indices.push(O+k,O+q,H+q,O+k,H+q,H+k,I+q,I+k,J+k,I+q,J+k,J+q,H+k,H+q,J+q,H+k,J+q,J+k)}return meshFromArrays(positions,indices,'Goldberg face',Array(n*6).fill(group))});return mergeMeshes(parts,'Goldberg puzzle')}

function dualPolygons(detail:number):Vec3[][]{const sphere=icosphere(Math.max(0,detail),1),dual:Vec3[]=[],adjacent=Array.from({length:sphere.positions.length/3},()=>[] as number[]);for(let t=0;t<sphere.indices.length;t+=3){const ids=[sphere.indices[t],sphere.indices[t+1],sphere.indices[t+2]],a=pointOf(sphere,ids[0]),b=pointOf(sphere,ids[1]),c=pointOf(sphere,ids[2]),det=dot(a,cross(b,c)),q=Math.abs(det)<1e-8?[0,0,0] as Vec3:scale(add(add(cross(b,c),cross(c,a)),cross(a,b)),1/det),index=dual.length;dual.push(q);ids.forEach(v=>adjacent[v].push(index))}return adjacent.map((ids,index)=>{const normal=pointOf(sphere,index),u=normalize(cross(Math.abs(normal[0])>.9?[0,1,0]:[1,0,0],normal)),w=cross(normal,u);ids.sort((a,b)=>Math.atan2(dot(sub(dual[a],normal),w),dot(sub(dual[a],normal),u))-Math.atan2(dot(sub(dual[b],normal),w),dot(sub(dual[b],normal),u)));const face=ids.map(i=>dual[i]);if(dot(cross(sub(face[1],face[0]),sub(face[2],face[1])),normal)<0)face.reverse();return face})}
function clipZ(face:Vec3[],z:number):Vec3[]{const out:Vec3[]=[];for(let i=0;i<face.length;i++){const a=face[i],b=face[(i+1)%face.length],insideA=a[2]>=z,insideB=b[2]>=z,hit=():Vec3=>{const t=(z-a[2])/(b[2]-a[2]);return[a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1]),z]};if(insideA&&insideB)out.push(b);else if(insideA&&!insideB)out.push(hit());else if(!insideA&&insideB)out.push(hit(),b)}return out.filter((p,i)=>distance(p,out[(i+1)%out.length])>1e-4)}
export function goldbergPolygons3D(order=1,x=1,y=1,z=1,clip=-Infinity):Vec3[][]{return dualPolygons(order).map(face=>face.map(p=>[p[0]*x,p[1]*y,p[2]*z] as Vec3)).map(face=>clipZ(face,clip)).filter(f=>f.length>=3)}
export function goldbergNet(order=1,x=1,y=1,z=1,clip=-Infinity):Mesh{const faces=goldbergPolygons3D(order,x,y,z,clip),positions:number[]=[],indices:number[]=[];for(const face of faces){const start=positions.length/3;positions.push(...face.flat());for(let i=1;i<face.length-1;i++)indices.push(start,start+i,start+i+1)}return meshFromArrays(positions,indices,'Stretched Goldberg net')}

export function volumetric(kind:'metaballs'|'gyroid'='metaballs',resolution=18,iso=0):Mesh{return meshField(kind==='gyroid'?gyroid(1.5):metaballs([[-1,0,0],[1,0,0],[0,1,0]],1.25),resolution,3,iso)}
export const originalGenerators={twistedTorus,catenaryArch,cylinderRelief,fractalPolyhedron,polylinks,platonicTwist,polarZonohedron,symmetrohedron,goldbergPuzzle,goldbergNet,volumetric}
