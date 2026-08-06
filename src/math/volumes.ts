import { meshFromArrays } from './mesh'
import { lerp, type Mesh, type Vec3 } from './types'
export type ScalarField = (point: Vec3) => number
export const metaballs = (centres: readonly Vec3[], radius = 1): ScalarField => point => 1-centres.reduce((sum,c)=>sum+(radius*radius)/(Math.max(1e-6,(point[0]-c[0])**2+(point[1]-c[1])**2+(point[2]-c[2])**2)),0)
export const gyroid = (scale = 2): ScalarField => ([x,y,z]) => Math.sin(x*scale)*Math.cos(y*scale)+Math.sin(y*scale)*Math.cos(z*scale)+Math.sin(z*scale)*Math.cos(x*scale)
/** A dependency-free marching-tetrahedra mesher for interactive fields. */
export function meshField(field: ScalarField, resolution = 20, extent = 3, iso = 0): Mesh {
  const p: number[] = [], i: number[] = []; const step = extent * 2 / resolution
  const point = (x:number,y:number,z:number): Vec3 => [-extent+x*step,-extent+y*step,-extent+z*step]
  const tetra = [[0,5,1,6],[0,1,2,6],[0,2,3,6],[0,3,7,6],[0,7,4,6],[0,4,5,6]]
  const cubes = [[0,0,0],[1,0,0],[1,1,0],[0,1,0],[0,0,1],[1,0,1],[1,1,1],[0,1,1]]
  for(let z=0;z<resolution;z++) for(let y=0;y<resolution;y++) for(let x=0;x<resolution;x++) { const q=cubes.map(([a,b,c])=>point(x+a,y+b,z+c)), v=q.map(field); for(const ids of tetra) polygonise(ids.map(n=>q[n]),ids.map(n=>v[n]),iso,p,i) }
  return meshFromArrays(p,i,'Volumetric field')
}
function polygonise(q: Vec3[], values: number[], iso: number, out: number[], indices: number[]) {
  const inside=[0,1,2,3].filter(i=>values[i]<=iso),outside=[0,1,2,3].filter(i=>values[i]>iso)
  if(inside.length===0||inside.length===4)return
  const hit=(a:number,b:number)=>lerp(q[a],q[b],Math.max(0,Math.min(1,(iso-values[a])/(values[b]-values[a]))))
  const addTriangle=(a:Vec3,b:Vec3,c:Vec3)=>{const start=out.length/3;out.push(...a,...b,...c);indices.push(start,start+1,start+2)}
  if(inside.length===1){const a=inside[0];addTriangle(hit(a,outside[0]),hit(a,outside[1]),hit(a,outside[2]));return}
  if(inside.length===3){const a=outside[0];addTriangle(hit(a,inside[0]),hit(a,inside[2]),hit(a,inside[1]));return}
  const [a,b]=inside,[c,d]=outside,ac=hit(a,c),ad=hit(a,d),bc=hit(b,c),bd=hit(b,d)
  addTriangle(ac,bc,ad);addTriangle(ad,bc,bd)
}
