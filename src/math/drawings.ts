import { goldbergPolygons3D } from './generators'
import { cross, dot, normalize, sub, type Vec2, type Vec3 } from './types'

export type PathRole='cut'|'fold'|'opening'
export interface DrawingPath{points:Vec2[];closed:boolean;role:PathRole}
export interface Drawing2D{paths:DrawingPath[];name:string}
const centroid=(p:readonly Vec2[]):Vec2=>[p.reduce((s,v)=>s+v[0],0)/p.length,p.reduce((s,v)=>s+v[1],0)/p.length]
const inset=(p:readonly Vec2[],factor:number)=>{const c=centroid(p);return p.map(v=>[c[0]+factor*(v[0]-c[0]),c[1]+factor*(v[1]-c[1])] as Vec2)}

/** Chain and distinct face templates from the source polar-zonohedron construction. */
export function polarZonohedronDrawings(ribs=10,angle=35.26,opening=.5):{chain:Drawing2D;templates:Drawing2D}{
  const theta=angle*Math.PI/180,L=50,alphas=Array.from({length:ribs-1},(_,i)=>{const phi=2*Math.PI*(i+1)/ribs,value=Math.cos(theta)**2*Math.cos(phi)+Math.sin(theta)**2;return Math.acos(Math.max(-1,Math.min(1,value)))}),x=[0],y=[0]
  for(const a of alphas){x.push(x.at(-1)!+L*Math.cos(a));y.push(y.at(-1)!+L*Math.sin(a))}
  const chainPaths:DrawingPath[]=[]
  for(let k=1;k<ribs;k++){const face:Vec2[]=[[x[k-1],y[k-1]],[x[k-1]+L,y[k-1]],[x[k]+L,y[k]],[x[k],y[k]]];chainPaths.push({points:face,closed:true,role:'cut'},{points:inset(face,opening),closed:true,role:'opening'});if(k>1)chainPaths.push({points:[face[0],face[1]],closed:false,role:'fold'})}
  const templatePaths:DrawingPath[]=[];let offset=0
  for(let k=0;k<Math.floor(ribs/2);k++){const a=alphas[k],face:Vec2[]=[[offset,0],[offset+L,0],[offset+L+L*Math.cos(a),L*Math.sin(a)],[offset+L*Math.cos(a),L*Math.sin(a)]];templatePaths.push({points:face,closed:true,role:'cut'},{points:inset(face,opening),closed:true,role:'opening'});offset=Math.max(...face.map(p=>p[0]))+L*.35}
  return{chain:{paths:chainPaths,name:'Zonohedron chain'},templates:{paths:templatePaths,name:'Zonohedron face templates'}}
}

function local2D(points:Vec3[]):Vec2[]{const origin=points[0],x=normalize(sub(points[1],origin));let y:Vec3=[0,1,0];for(let i=2;i<points.length;i++){const n=cross(x,sub(points[i],origin));if(dot(n,n)>1e-4){y=normalize(cross(normalize(n),x));break}}return points.map(p=>{const d=sub(p,origin);return[dot(d,x),dot(d,y)]})}
const close=(a:Vec3,b:Vec3)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2])<1e-3

/** Source unfolding transform, returned as CAD-friendly paths rather than SVG DOM. */
export function goldbergNetDrawing(order=1,x=1,y=1,z=1,clip=-2):Drawing2D{
  const faces=goldbergPolygons3D(order,x,y,z,clip),adjacency=Array.from({length:faces.length},()=>[] as {neighbor:number;a1:number;a2:number;b1:number;b2:number}[])
  for(let i=0;i<faces.length;i++)for(let j=i+1;j<faces.length;j++)for(let a=0;a<faces[i].length;a++)for(let b=0;b<faces[j].length;b++){const an=(a+1)%faces[i].length,bn=(b+1)%faces[j].length;if(close(faces[i][a],faces[j][bn])&&close(faces[i][an],faces[j][b])){adjacency[i].push({neighbor:j,a1:a,a2:an,b1:bn,b2:b});adjacency[j].push({neighbor:i,a1:b,a2:bn,b1:an,b2:a})}}
  const placed=new Map<number,Vec2[]>(),visited=new Set<number>(),components:number[][]=[],sorted=faces.map((_,i)=>i).sort((a,b)=>faces[b].reduce((s,p)=>s+p[2],0)/faces[b].length-faces[a].reduce((s,p)=>s+p[2],0)/faces[a].length)
  for(const root of sorted){if(visited.has(root))continue;placed.set(root,local2D(faces[root]));visited.add(root);const component=[root],queue=adjacency[root].map(a=>({from:root,...a}));while(queue.length){const current=queue.shift()!;if(visited.has(current.neighbor))continue;const parent=placed.get(current.from)!,ga=parent[current.a1],gb=parent[current.a2],local=local2D(faces[current.neighbor]),la=local[current.b1],lb=local[current.b2],ug:Vec2=[ga[0]-gb[0],ga[1]-gb[1]],vg:Vec2=[-ug[1],ug[0]],ul:Vec2=[la[0]-lb[0],la[1]-lb[1]],vl:Vec2=[-ul[1],ul[0]],den=Math.max(1e-6,ul[0]**2+ul[1]**2),next=local.map(p=>{const d:Vec2=[p[0]-lb[0],p[1]-lb[1]],a=(d[0]*ul[0]+d[1]*ul[1])/den,b=(d[0]*vl[0]+d[1]*vl[1])/den;return[gb[0]+a*ug[0]+b*vg[0],gb[1]+a*ug[1]+b*vg[1]] as Vec2});placed.set(current.neighbor,next);visited.add(current.neighbor);component.push(current.neighbor);adjacency[current.neighbor].forEach(a=>{if(!visited.has(a.neighbor))queue.push({from:current.neighbor,...a})})}components.push(component)}
  let offset=0;for(const component of components){const points=component.flatMap(i=>placed.get(i)!),min=Math.min(...points.map(p=>p[0])),max=Math.max(...points.map(p=>p[0]));for(const i of component)placed.set(i,placed.get(i)!.map(p=>[p[0]+offset-min,p[1]]));offset+=max-min+.5}
  return{paths:[...placed.values()].map(points=>({points,closed:true,role:'cut'})),name:'Goldberg net'}
}

export function drawingBounds(drawing:Drawing2D){const points=drawing.paths.flatMap(p=>p.points);return{min:[Math.min(...points.map(p=>p[0])),Math.min(...points.map(p=>p[1]))] as Vec2,max:[Math.max(...points.map(p=>p[0])),Math.max(...points.map(p=>p[1]))] as Vec2}}
export function toSvg(drawing:Drawing2D):string{const b=drawingBounds(drawing),width=Math.max(.001,b.max[0]-b.min[0]),height=Math.max(.001,b.max[1]-b.min[1]),pad=Math.max(width,height)*.03,paths=drawing.paths.map(path=>`<path data-role="${path.role}" d="M ${path.points.map(p=>`${p[0]} ${-p[1]}`).join(' L ')}${path.closed?' Z':''}" />`).join('');return`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${b.min[0]-pad} ${-b.max[1]-pad} ${width+2*pad} ${height+2*pad}" fill="none" stroke="black" stroke-width="0.5" vector-effect="non-scaling-stroke">${paths}</svg>`}
