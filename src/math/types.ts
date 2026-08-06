/** Framework-free geometry values. Safe to copy into CAD or worker projects. */
export type Vec2 = readonly [number, number]
export type Vec3 = readonly [number, number, number]
export interface Mesh {
  positions: Float32Array
  indices: Uint32Array
  /** Optional per-triangle group (for puzzle pieces / colouring). */
  groups?: Uint16Array
  name?: string
}
export interface Bounds { min: Vec3; max: Vec3 }
export interface Metrics { vertices: number; triangles: number; bounds: Bounds; surfaceArea: number; volume: number }
export const v3 = (x = 0, y = 0, z = 0): Vec3 => [x, y, z]
export const add = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]]
export const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
export const scale = (a: Vec3, s: number): Vec3 => [a[0] * s, a[1] * s, a[2] * s]
export const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
export const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
export const length = (a: Vec3) => Math.hypot(a[0], a[1], a[2])
export const normalize = (a: Vec3): Vec3 => { const l = length(a) || 1; return scale(a, 1 / l) }
export const lerp = (a: Vec3, b: Vec3, t: number): Vec3 => add(a, scale(sub(b, a), t))
