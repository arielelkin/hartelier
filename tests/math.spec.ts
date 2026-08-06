import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { defaults, generators } from '../src/app/generators'
import { catenaryArch, goldbergNetDrawing, icosphere, isLikelyWatertight, meshField, metrics, oklchPalette, parseOklch, platonic, polarZonohedron, polarZonohedronDrawings, requiredParts, symmetrohedron, toBinaryStl, torus } from '../src/math'

describe('framework-independent geometry core', () => {
  it('creates a closed indexed torus with useful metrics', () => {
    const mesh=torus(4,1,8,24,1)
    expect(mesh.positions).toBeInstanceOf(Float32Array)
    expect(mesh.indices).toBeInstanceOf(Uint32Array)
    expect(isLikelyWatertight(mesh)).toBe(true)
    expect(metrics(mesh).volume).toBeGreaterThan(1)
  })

  it('contains a real dodecahedron rather than an icosahedron alias', () => {
    const dodeca=platonic('Dodecahedron'),icosa=platonic('Icosahedron')
    expect(dodeca.positions.length/3).toBe(20)
    expect(dodeca.indices.length/3).toBe(36)
    expect(icosa.positions.length/3).toBe(12)
  })

  it('exports exact-size binary STL without browser APIs', () => {
    const mesh=icosphere(1),stl=toBinaryStl(mesh,'test')
    expect(stl.byteLength).toBe(84+(mesh.indices.length/3)*50)
    expect(new DataView(stl).getUint32(80,true)).toBe(mesh.indices.length/3)
  })

  it('meshes a closed implicit sphere without boundary edges', () => {
    const mesh=meshField(([x,y,z])=>x*x+y*y+z*z-1,12,2)
    expect(mesh.indices.length).toBeGreaterThan(100)
    expect(isLikelyWatertight(mesh)).toBe(true)
  })

  it('keeps the source catenary voussoir construction finite and closed', () => {
    const mesh=catenaryArch(15,12,13,3,2,.8,.1,1.2),result=metrics(mesh)
    expect(result.vertices).toBe(13*3*2)
    expect(Number.isFinite(result.surfaceArea)).toBe(true)
    expect(isLikelyWatertight(mesh)).toBe(true)
  })

  it('builds the original polar-zonohedron face family', () => {
    const mesh=polarZonohedron(10,35.26,.5)
    expect(mesh.indices.length/3).toBe(10*9*8)
  })

  it('exposes reusable 2D CAD paths for both fabrication visualisers',()=>{
    const zono=polarZonohedronDrawings(10,35.26,.5),goldberg=goldbergNetDrawing(1,1,1,1,-2)
    expect(zono.chain.paths.filter(p=>p.role==='opening')).toHaveLength(9)
    expect(zono.templates.paths.length).toBe(10)
    expect(goldberg.paths.length).toBeGreaterThan(0)
  })

  it('creates perceptual OKLCH palettes and validates input',()=>{
    const colours=oklchPalette('oklch(84% 0.12 174)','oklch(58% 0.18 245)',6)
    expect(colours).toHaveLength(6)
    expect(new Set(colours).size).toBe(6)
    expect(parseOklch('oklch(50% 0.1 30)')).toEqual({l:.5,c:.1,h:30})
    expect(()=>parseOklch('#ffffff')).toThrow(/OKLCH/)
  })

  it('catalogues unique fabrication parts with quantities',()=>{
    const mesh=catenaryArch(),catenary=requiredParts('catenary',{segments:13},mesh),zono=requiredParts('polar-zonohedron',{ribs:10},polarZonohedron())
    expect(catenary).toHaveLength(7)
    expect(catenary.reduce((sum,p)=>sum+p.quantity,0)).toBe(13)
    expect(zono.reduce((sum,p)=>sum+p.quantity,0)).toBe(90)
    expect([...catenary,...zono].every(part=>part.wireframe.points.length>=3&&part.wireframe.edges.length>=3)).toBe(true)
  })

  it('parses symbolic symmetrohedra into different convex hulls', () => {
    const a=symmetrohedron('T(1, *, *, e)'),b=symmetrohedron('O(2, 3, *, e)')
    expect(a.indices.length).toBeGreaterThan(0)
    expect(b.positions.length).not.toBe(a.positions.length)
  })

  it('generates every registered visualiser with finite non-empty geometry', () => {
    for(const generator of generators){const mesh=generator.generate(defaults(generator)),result=metrics(mesh);expect(mesh.indices.length,generator.id).toBeGreaterThan(0);expect(Number.isFinite(result.surfaceArea),generator.id).toBe(true)}
  },20_000)

  it('keeps the public math barrel free of UI and rendering dependencies', () => {
    for(const file of ['types','mesh','primitives','polyhedra','quaternion','hull','generators','drawings','colors','parts','volumes','export','index']){const source=readFileSync(new URL(`../src/math/${file}.ts`,import.meta.url),'utf8');expect(source).not.toMatch(/from ['"](?:vue|three)|\bdocument\b|\bwindow\b/)}
  })
})
