import type { Mesh } from './types'

/** Binary STL exporter deliberately has no rendering or browser dependency. */
export function toBinaryStl(mesh: Mesh, label = mesh.name ?? 'geometry'): ArrayBuffer {
  const buffer = new ArrayBuffer(84 + (mesh.indices.length / 3) * 50); const view = new DataView(buffer); const header = new TextEncoder().encode(label.slice(0, 80))
  header.forEach((v, i) => view.setUint8(i, v)); view.setUint32(80, mesh.indices.length / 3, true)
  let offset = 84
  for (let t = 0; t < mesh.indices.length; t += 3) {
    const a = mesh.indices[t] * 3, b = mesh.indices[t + 1] * 3, c = mesh.indices[t + 2] * 3
    const ux = mesh.positions[b] - mesh.positions[a], uy = mesh.positions[b + 1] - mesh.positions[a + 1], uz = mesh.positions[b + 2] - mesh.positions[a + 2]
    const vx = mesh.positions[c] - mesh.positions[a], vy = mesh.positions[c + 1] - mesh.positions[a + 1], vz = mesh.positions[c + 2] - mesh.positions[a + 2]
    const d = Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) || 1
    for (const n of [(uy * vz - uz * vy) / d, (uz * vx - ux * vz) / d, (ux * vy - uy * vx) / d, ...[a, b, c].flatMap(j => [mesh.positions[j], mesh.positions[j + 1], mesh.positions[j + 2]])]) { view.setFloat32(offset, n, true); offset += 4 }
    view.setUint16(offset, 0, true); offset += 2
  }
  return buffer
}
