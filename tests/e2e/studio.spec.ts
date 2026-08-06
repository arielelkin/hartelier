import { test, expect } from '@playwright/test'

const generators=['Twisted Torus','Catenary Arch','Cylinder Relief','Fractal Polyhedra','Regular Polylinks','Platonic Twist','Polar Zonohedron','Symmetrohedra','Goldberg Puzzle','Goldberg Net','Field Laboratory']

test('every translated visualiser renders and exports through the shared studio',async({page})=>{
  const errors:string[]=[];page.on('pageerror',error=>errors.push(error.message));await page.goto('/')
  await expect(page.getByText('Hartelier',{exact:true})).toBeVisible()
  await expect(page.locator('canvas')).toBeVisible()
  for(const title of generators){await page.getByRole('button',{name:title,exact:true}).click();await expect(page.getByRole('heading',{name:title,exact:true})).toBeVisible();await expect(page.getByLabel('Geometry inspection')).toContainText('Triangles');await expect(page.locator('.error')).toHaveCount(0)}
  expect(errors).toEqual([])
  const dimensions=await page.evaluate(()=>({height:document.documentElement.scrollHeight,viewport:innerHeight}))
  expect(dimensions.height).toBe(dimensions.viewport)
})

test('specialized image, volume, SVG and STL flows work',async({page})=>{
  await page.goto('/')
  await page.getByRole('button',{name:'Cylinder Relief',exact:true}).click()
  await page.locator('input[type=file]').setInputFiles({name:'pattern.png',mimeType:'image/png',buffer:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=','base64')})
  await expect(page.getByText('pattern.png')).toBeVisible()
  await page.getByRole('button',{name:'Field Laboratory',exact:true}).click();await page.getByLabel('Voxel resolution').fill('10')
  await page.getByRole('button',{name:'Polar Zonohedron',exact:true}).click();await expect(page.locator('.drawing-preview svg')).toBeVisible();const svg=page.waitForEvent('download');await page.getByRole('button',{name:'Unfolded chain SVG'}).click();expect((await svg).suggestedFilename()).toBe('zonohedron-chain.svg');await expect(page.getByRole('button',{name:'Export STL'})).toHaveCount(0)
  await page.getByRole('button',{name:'Goldberg Puzzle',exact:true}).click();await expect(page.getByRole('button',{name:'Paint colour 1'})).toBeVisible();const stl=page.waitForEvent('download');await page.getByRole('button',{name:'Part 5 STL'}).click();expect((await stl).suggestedFilename()).toBe('goldberg-part-5.stl')
})

test('OKLCH appearance, gradient paint, puzzle painting and parts catalog are live',async({page})=>{
  await page.goto('/');await page.getByLabel('Paint').selectOption('gradient');await page.getByLabel('Scheme').selectOption('Ember');await expect(page.getByLabel('Start OKLCH colour')).toHaveValue('oklch(82% 0.16 78)')
  await page.getByRole('button',{name:'Goldberg Puzzle',exact:true}).click();const canvas=page.locator('canvas'),before=await canvas.screenshot();await page.getByRole('button',{name:'Paint colour 1'}).click();await page.getByRole('button',{name:'Paint all'}).click();await expect(page.getByText('Painted all tiles with colour 1')).toBeVisible();await page.waitForTimeout(100);const after=await canvas.screenshot();expect(before.equals(after)).toBe(false)
  const parts=page.getByLabel('Required build parts');await parts.scrollIntoViewIfNeeded();await expect(parts).toContainText('Pentagonal ring');await expect(parts).toContainText('Hexagonal ring');await expect(parts.locator('.part-wireframe')).toHaveCount(2);await expect(parts.locator('.part-wireframe').first()).toBeVisible()
})
