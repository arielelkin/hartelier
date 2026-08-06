import { meshFromArrays } from './mesh'
import { cross, dot, normalize, sub, type Mesh, type Vec3 } from './types'

/** Dependency-free convex hull for the small symmetric point sets produced here. */
export function convexHull(points: readonly Vec3[], name='Convex hull'):Mesh{
  const planes=new Map<string,{normal:Vec3,indices:Set<number>}>(),eps=1e-6
  for(let a=0;a<points.length-2;a++)for(let b=a+1;b<points.length-1;b++)for(let c=b+1;c<points.length;c++){
    let n=cross(sub(points[b],points[a]),sub(points[c],points[a]));if(Math.hypot(...n)<eps)continue;n=normalize(n);let pos=false,neg=false
    for(let p=0;p<points.length;p++){const side=dot(n,sub(points[p],points[a]));if(side>eps)pos=true;if(side<-eps)neg=true;if(pos&&neg)break}
    if(pos&&neg)continue;if(pos)n=[-n[0],-n[1],-n[2]]
    const distance=dot(n,points[a]),key=`${Math.round(n[0]*1e5)}/${Math.round(n[1]*1e5)}/${Math.round(n[2]*1e5)}/${Math.round(distance*1e5)}`
    if(!planes.has(key))planes.set(key,{normal:n,indices:new Set()});const plane=planes.get(key)!;for(let p=0;p<points.length;p++)if(Math.abs(dot(n,points[p])-distance)<eps*5)plane.indices.add(p)
  }
  const indices:number[]=[]
  for(const {normal,indices:set} of planes.values()){
    const face=[...set];if(face.length<3)continue;const centre=face.reduce<Vec3>((s,i)=>[s[0]+points[i][0],s[1]+points[i][1],s[2]+points[i][2]],[0,0,0]).map(v=>v/face.length) as unknown as Vec3
    const seed:Vec3=Math.abs(normal[0])<.9?[1,0,0]:[0,1,0],u=normalize(cross(seed,normal)),v=cross(normal,u)
    face.sort((i,j)=>Math.atan2(dot(sub(points[i],centre),v),dot(sub(points[i],centre),u))-Math.atan2(dot(sub(points[j],centre),v),dot(sub(points[j],centre),u)))
    for(let k=1;k<face.length-1;k++)indices.push(face[0],face[k],face[k+1])
  }
  return meshFromArrays(points.flatMap(p=>[...p]),indices,name)
}
