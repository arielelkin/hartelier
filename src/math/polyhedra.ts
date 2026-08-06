import { cross, dot, normalize, scale, sub, type Mesh, type Vec3 } from './types'
import { meshFromArrays } from './mesh'

export type PlatonicName = 'Tetrahedron' | 'Cube' | 'Octahedron' | 'Dodecahedron' | 'Icosahedron'
export interface Polyhedron { vertices: Vec3[]; faces: number[][] }

const phi = (1 + Math.sqrt(5)) / 2

const tetrahedron: Polyhedron = {
  vertices: [[1,1,1],[-1,-1,1],[-1,1,-1],[1,-1,-1]],
  faces: [[0,2,1],[0,1,3],[0,3,2],[1,2,3]],
}
const cube: Polyhedron = {
  vertices: [[-1,-1,-1],[1,-1,-1],[1,1,-1],[-1,1,-1],[-1,-1,1],[1,-1,1],[1,1,1],[-1,1,1]],
  faces: [[0,3,2,1],[4,5,6,7],[0,1,5,4],[1,2,6,5],[2,3,7,6],[3,0,4,7]],
}
const octahedron: Polyhedron = {
  vertices: [[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]],
  faces: [[0,2,4],[2,1,4],[1,3,4],[3,0,4],[2,0,5],[1,2,5],[3,1,5],[0,3,5]],
}
const icosahedron: Polyhedron = {
  vertices: [[-1,phi,0],[1,phi,0],[-1,-phi,0],[1,-phi,0],[0,-1,phi],[0,1,phi],[0,-1,-phi],[0,1,-phi],[phi,0,-1],[phi,0,1],[-phi,0,-1],[-phi,0,1]],
  faces: [[0,11,5],[0,5,1],[0,1,7],[0,7,10],[0,10,11],[1,5,9],[5,11,4],[11,10,2],[10,7,6],[7,1,8],[3,9,4],[3,4,2],[3,2,6],[3,6,8],[3,8,9],[4,9,5],[2,4,11],[6,2,10],[8,6,7],[9,8,1]],
}

function centroid(points: readonly Vec3[]): Vec3 {
  const sum = points.reduce<Vec3>((a, b) => [a[0]+b[0],a[1]+b[1],a[2]+b[2]], [0,0,0])
  return scale(sum, 1 / points.length)
}
function dual(source: Polyhedron): Polyhedron {
  const vertices = source.faces.map(face => normalize(centroid(face.map(i => source.vertices[i]))))
  const faces = source.vertices.map((normal, vertexIndex) => {
    const adjacent = source.faces.map((face, i) => face.includes(vertexIndex) ? i : -1).filter(i => i >= 0)
    const n = normalize(normal)
    const seed: Vec3 = Math.abs(n[0]) < .9 ? [1,0,0] : [0,1,0]
    const u = normalize(cross(seed, n)), v = cross(n, u)
    adjacent.sort((a,b) => {
      const da=sub(vertices[a],n), db=sub(vertices[b],n)
      return Math.atan2(dot(da,v),dot(da,u))-Math.atan2(dot(db,v),dot(db,u))
    })
    const a=vertices[adjacent[0]], b=vertices[adjacent[1]], c=vertices[adjacent[2]]
    if (dot(cross(sub(b,a),sub(c,b)),n)<0) adjacent.reverse()
    return adjacent
  })
  return { vertices, faces }
}
const dodecahedron = dual(icosahedron)
const solids: Record<PlatonicName, Polyhedron> = { Tetrahedron: tetrahedron, Cube: cube, Octahedron: octahedron, Dodecahedron: dodecahedron, Icosahedron: icosahedron }

export function polyhedron(name: PlatonicName, radius = 1): Polyhedron {
  const source = solids[name]
  const maxRadius = Math.max(...source.vertices.map(v => Math.hypot(...v))) || 1
  return { vertices: source.vertices.map(v => scale(v, radius / maxRadius)), faces: source.faces.map(f => [...f]) }
}

export function triangulatePolyhedron(source: Polyhedron, name = 'Polyhedron'): Mesh {
  const positions = source.vertices.flatMap(v => [...v]), indices: number[] = []
  for (const face of source.faces) for (let i=1;i<face.length-1;i++) indices.push(face[0],face[i],face[i+1])
  return meshFromArrays(positions, indices, name)
}

export function platonic(name: PlatonicName, radius = 1): Mesh {
  return triangulatePolyhedron(polyhedron(name, radius), name)
}
