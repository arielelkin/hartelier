import type { Drawing2D } from './drawings'
import type { Mesh, Vec2 } from './types'

export interface Wireframe2D {
  points: Vec2[]
  edges: Array<readonly [number, number]>
}

export interface RequiredPart {
  key: string
  label: string
  dimension: '2D' | '3D'
  quantity: number
  note?: string
  /** Projection-only thumbnail geometry; deliberately independent of SVG/Three.js. */
  wireframe: Wireframe2D
}

const platonic: Record<string, { vertices: number; edges: number; faces: number; sides: number }> = {
  Tetrahedron: { vertices: 4, edges: 6, faces: 4, sides: 3 },
  Cube: { vertices: 8, edges: 12, faces: 6, sides: 4 },
  Octahedron: { vertices: 6, edges: 12, faces: 8, sides: 3 },
  Dodecahedron: { vertices: 20, edges: 30, faces: 12, sides: 5 },
  Icosahedron: { vertices: 12, edges: 30, faces: 20, sides: 3 },
}

const number = (values: Record<string, number | string>, key: string) => Number(values[key])

/** Makes a compact orthographic construction sketch in a stable 64 x 48 space. */
export function polygonWireframe(sides: number, options: { inner?: number; depth?: boolean } = {}): Wireframe2D {
  const count = Math.max(3, Math.round(sides))
  const rings: Vec2[][] = []
  const ring = (radius: number, offsetX = 0, offsetY = 0): Vec2[] => Array.from({ length: count }, (_, index) => {
    const angle = -Math.PI / 2 + index * Math.PI * 2 / count
    return [28 + Math.cos(angle) * radius + offsetX, 25 + Math.sin(angle) * radius * .78 + offsetY]
  })
  rings.push(ring(18))
  if (options.inner) rings.push(ring(18 * options.inner))
  if (options.depth) rings.push(ring(18, 8, -6))

  const points = rings.flat()
  const edges: Array<readonly [number, number]> = []
  rings.forEach((_, ringIndex) => {
    const offset = ringIndex * count
    for (let index = 0; index < count; index++) edges.push([offset + index, offset + (index + 1) % count])
  })
  if (options.depth) {
    const rearOffset = (rings.length - 1) * count
    for (let index = 0; index < count; index++) edges.push([index, rearOffset + index])
  }
  return { points, edges }
}

function ribbonWireframe(): Wireframe2D {
  return {
    points: [[8, 35], [17, 13], [47, 11], [55, 33], [14, 38], [22, 18], [42, 28], [50, 8]],
    edges: [[0, 1], [1, 2], [2, 3], [3, 0], [4, 5], [5, 6], [6, 7], [7, 4], [0, 4], [1, 5], [2, 6], [3, 7]],
  }
}

function fieldWireframe(): Wireframe2D {
  return {
    points: [[32, 4], [16, 10], [8, 24], [16, 38], [32, 44], [48, 38], [56, 24], [48, 10], [20, 24], [32, 17], [44, 24], [32, 31]],
    edges: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 0], [1, 8], [8, 3], [7, 10], [10, 5], [0, 9], [9, 4], [2, 11], [11, 6], [8, 9], [9, 10], [10, 11], [11, 8]],
  }
}

const flat = (sides: number) => polygonWireframe(sides)
const solid = (sides: number) => polygonWireframe(sides, { depth: true })
const ring = (sides: number) => polygonWireframe(sides, { inner: .56, depth: true })

function triangleTypes(mesh: Mesh): RequiredPart[] {
  const groups = new Map<string, number>()
  for (let i = 0; i < mesh.indices.length; i += 3) {
    const points = [mesh.indices[i], mesh.indices[i + 1], mesh.indices[i + 2]].map(index => [mesh.positions[index * 3], mesh.positions[index * 3 + 1], mesh.positions[index * 3 + 2]])
    const lengths = [0, 1, 2].map(index => Math.hypot(points[index][0] - points[(index + 1) % 3][0], points[index][1] - points[(index + 1) % 3][1], points[index][2] - points[(index + 1) % 3][2])).sort((a, b) => a - b)
    const scale = lengths[2] || 1
    const key = lengths.map(value => (value / scale).toFixed(3)).join('/')
    groups.set(key, (groups.get(key) ?? 0) + 1)
  }
  return [...groups.entries()].map(([key, quantity], index) => ({ key: `triangle-${key}`, label: `Hull triangle ${index + 1}`, dimension: '2D', quantity, note: 'Flat facet', wireframe: flat(3) }))
}

function drawingTypes(drawing?: Drawing2D): RequiredPart[] {
  if (!drawing) return []
  const groups = new Map<string, { quantity: number; sides: number }>()
  for (const path of drawing.paths.filter(path => path.closed && path.role === 'cut')) {
    const lengths = path.points.map((point, index) => Math.hypot(point[0] - path.points[(index + 1) % path.points.length][0], point[1] - path.points[(index + 1) % path.points.length][1])).sort((a, b) => a - b)
    const scale = lengths.at(-1) || 1
    const key = `${path.points.length}:${lengths.map(value => (value / scale).toFixed(3)).join('/')}`
    const saved = groups.get(key)
    groups.set(key, { quantity: (saved?.quantity ?? 0) + 1, sides: path.points.length })
  }
  return [...groups.entries()].map(([key, value], index) => ({ key, label: `Net panel ${index + 1} · ${value.sides} sides`, dimension: '2D', quantity: value.quantity, wireframe: flat(value.sides) }))
}

export function requiredParts(id: string, values: Record<string, number | string>, mesh: Mesh, drawing?: Drawing2D): RequiredPart[] {
  if (id === 'twisted-torus') return Array.from({ length: number(values, 'sides') }, (_, index) => ({ key: `wedge-${index}`, label: `Triangular wedge ${index + 1}`, dimension: '3D', quantity: number(values, 'segments'), wireframe: solid(3) }))
  if (id === 'catenary') {
    const count = number(values, 'segments')
    return Array.from({ length: Math.ceil(count / 2) }, (_, index) => ({ key: `voussoir-${index}`, label: index === Math.floor(count / 2) ? 'Apex voussoir' : `Voussoir profile ${index + 1}`, dimension: '3D', quantity: count % 2 === 1 && index === Math.floor(count / 2) ? 1 : 2, wireframe: solid(4) }))
  }
  if (id === 'cylinder-relief') return [{ key: 'relief-cylinder', label: 'Relief cylinder', dimension: '3D', quantity: 1, wireframe: solid(12) }]
  if (id === 'fractal') {
    const solidName = String(values.solid), data = platonic[solidName], attachment = String(values.attachment)
    const branch = attachment === 'vertex' ? data.vertices : attachment === 'edge' ? data.edges : data.faces, generations = number(values, 'generations'), ratio = number(values, 'scale')
    return Array.from({ length: generations + 1 }, (_, generation) => ({ key: `generation-${generation}`, label: `${solidName} - scale ${Math.pow(ratio, generation).toFixed(3)}`, dimension: '3D', quantity: Math.pow(branch, generation), wireframe: solid(data.sides) }))
  }
  if (id === 'polylinks') { const data = platonic[String(values.solid)]; return [{ key: 'frame', label: `${data.sides}-sided polygon frame`, dimension: '3D', quantity: data.faces, wireframe: ring(data.sides) }] }
  if (id === 'platonic-twist') { const data = platonic[String(values.solid)]; return [{ key: 'face-plate', label: `${data.sides}-sided face plate`, dimension: '3D', quantity: data.faces, wireframe: solid(data.sides) }, { key: 'twisted-ribbon', label: 'Half-twist edge ribbon', dimension: '3D', quantity: data.edges, wireframe: ribbonWireframe() }] }
  if (id === 'polar-zonohedron') { const ribs = number(values, 'ribs'), types = Math.floor(ribs / 2); return Array.from({ length: types }, (_, index) => ({ key: `rhombus-${index}`, label: `Rhombus template ${index + 1}`, dimension: '2D', quantity: ribs % 2 === 0 && index === types - 1 ? ribs : 2 * ribs, wireframe: flat(4) })) }
  if (id === 'symmetrohedra') return triangleTypes(mesh)
  if (id === 'goldberg-puzzle') {
    const n = number(values, 'frequency')
    const parts: RequiredPart[] = [{ key: 'pentagon', label: 'Pentagonal ring', dimension: '3D', quantity: 12, wireframe: ring(5) }, { key: 'hexagon', label: 'Hexagonal ring', dimension: '3D', quantity: Math.max(0, 10 * n * n - 10), wireframe: ring(6) }]
    return parts.filter(part => part.quantity > 0)
  }
  if (id === 'goldberg-net') return drawingTypes(drawing)
  return [{ key: 'field-shell', label: String(values.kind) === 'gyroid' ? 'Gyroid field shell' : 'Metaball field shell', dimension: '3D', quantity: 1, wireframe: fieldWireframe() }]
}
