import { add, cross, dot, scale, sub, type Mesh, type Metrics, type Vec3 } from './types'

export function meshFromArrays(positions: number[], indices: number[], name?: string, groups?: number[]): Mesh {
  return { positions: new Float32Array(positions), indices: new Uint32Array(indices), name, groups: groups ? new Uint16Array(groups) : undefined }
}
export function mergeMeshes(meshes: readonly Mesh[], name = 'combined'): Mesh {
  const p: number[] = [], i: number[] = [], groups: number[] = []; let offset = 0
  meshes.forEach((mesh, group) => {
    p.push(...mesh.positions); for (const index of mesh.indices) i.push(index + offset)
    for(let triangle=0;triangle<mesh.indices.length/3;triangle++) groups.push(group)
    offset += mesh.positions.length / 3
  })
  return meshFromArrays(p, i, name, groups)
}
/** Merge coincident vertices without changing the surface; useful at CAD/export boundaries. */
export function weldMesh(mesh: Mesh, tolerance = 1e-5): Mesh {
  const positions:number[]=[],mapped:number[]=[],indices:number[]=[],groups:number[]=[],lookup=new Map<string,number>()
  for(const source of mesh.indices){const j=source*3,key=`${Math.round(mesh.positions[j]/tolerance)}/${Math.round(mesh.positions[j+1]/tolerance)}/${Math.round(mesh.positions[j+2]/tolerance)}`;let target=lookup.get(key);if(target===undefined){target=positions.length/3;positions.push(mesh.positions[j],mesh.positions[j+1],mesh.positions[j+2]);lookup.set(key,target)}mapped.push(target)}
  for(let triangle=0;triangle<mapped.length/3;triangle++){const a=mapped[triangle*3],b=mapped[triangle*3+1],c=mapped[triangle*3+2];if(a===b||b===c||c===a)continue;indices.push(a,b,c);if(mesh.groups)groups.push(mesh.groups[triangle])}
  return meshFromArrays(positions,indices,mesh.name,mesh.groups?groups:undefined)
}
export function transformMesh(mesh: Mesh, transform: (point: Vec3) => Vec3, name = mesh.name): Mesh {
  const p: number[] = []
  for (let n = 0; n < mesh.positions.length; n += 3) p.push(...transform([mesh.positions[n], mesh.positions[n + 1], mesh.positions[n + 2]]))
  return { ...mesh, positions: new Float32Array(p), name }
}
export function selectMeshGroups(mesh:Mesh,groups:ReadonlySet<number>,name=mesh.name):Mesh{
  if(!mesh.groups)return mesh
  const indices:number[]=[],selectedGroups:number[]=[]
  for(let triangle=0;triangle<mesh.indices.length/3;triangle++)if(groups.has(mesh.groups[triangle])){indices.push(mesh.indices[triangle*3],mesh.indices[triangle*3+1],mesh.indices[triangle*3+2]);selectedGroups.push(mesh.groups[triangle])}
  return{positions:mesh.positions.slice(),indices:new Uint32Array(indices),groups:new Uint16Array(selectedGroups),name}
}
export function metrics(mesh: Mesh): Metrics {
  if(mesh.positions.length===0)return{vertices:0,triangles:0,bounds:{min:[0,0,0],max:[0,0,0]},surfaceArea:0,volume:0}
  const min: number[] = [Infinity, Infinity, Infinity], max: number[] = [-Infinity, -Infinity, -Infinity]
  for (let n = 0; n < mesh.positions.length; n += 3) for (let a = 0; a < 3; a++) { min[a] = Math.min(min[a], mesh.positions[n + a]); max[a] = Math.max(max[a], mesh.positions[n + a]) }
  let surfaceArea = 0, signedVolume = 0
  for (let n = 0; n < mesh.indices.length; n += 3) {
    const point = (index: number): Vec3 => { const j = mesh.indices[index] * 3; return [mesh.positions[j], mesh.positions[j + 1], mesh.positions[j + 2]] }
    const a = point(n), b = point(n + 1), c = point(n + 2)
    surfaceArea += scaleLength(cross(sub(b, a), sub(c, a))) / 2
    signedVolume += dot(a, cross(b, c)) / 6
  }
  return { vertices: mesh.positions.length / 3, triangles: mesh.indices.length / 3, bounds: { min: [min[0], min[1], min[2]], max: [max[0], max[1], max[2]] }, surfaceArea, volume: Math.abs(signedVolume) }
}
const scaleLength = (p: Vec3) => Math.hypot(...p)
export function isLikelyWatertight(mesh: Mesh): boolean {
  mesh=weldMesh(mesh)
  const edges = new Map<string, number>()
  for (let i = 0; i < mesh.indices.length; i += 3) for (const [a, b] of [[mesh.indices[i], mesh.indices[i + 1]], [mesh.indices[i + 1], mesh.indices[i + 2]], [mesh.indices[i + 2], mesh.indices[i]]] as const) {
    const key = a < b ? `${a}/${b}` : `${b}/${a}`; edges.set(key, (edges.get(key) ?? 0) + 1)
  }
  // Coincident closed components can contribute duplicate internal caps (the source
  // twisted-torus wedges do this). They are still boundary-free when incidence is even.
  return [...edges.values()].every(count => count >= 2 && count % 2 === 0)
}
