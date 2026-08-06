<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import { defaults, generatorById, generators, type Generator } from './app/generators'
import { metrics, isLikelyWatertight, oklchPalette, requiredParts, selectMeshGroups, toBinaryStl, toSvg, type Mesh } from './math'
import { useViewport } from './app/useViewport'

const activeId = ref('twisted-torus'), active = computed(() => generatorById(activeId.value))
const values = ref<Record<string,number|string>>(defaults(active.value)), product = ref<Mesh | null>(null), viewport = ref<HTMLElement | null>(null), wireframe = ref(false), error = ref('')
const uploadedImage = ref<HTMLImageElement | null>(null), uploadName = ref('Example pattern')
const schemes={Lagoon:['oklch(84% 0.12 174)','oklch(58% 0.18 245)'],Ember:['oklch(82% 0.16 78)','oklch(52% 0.24 24)'],Ultraviolet:['oklch(82% 0.12 305)','oklch(48% 0.24 275)'],Forest:['oklch(86% 0.13 135)','oklch(44% 0.13 165)'],Monochrome:['oklch(92% 0.01 250)','oklch(35% 0.02 250)']} as const
const scheme=ref<keyof typeof schemes>('Lagoon'),paintMode=ref<'flat'|'gradient'>('flat'),colourStart=ref<string>(schemes.Lagoon[0]),colourEnd=ref<string>(schemes.Lagoon[1]),activeColour=ref(0),pieceColours=ref<number[]>([]),paintMessage=ref('Choose a swatch, then click a tile')
const palette=computed(()=>{try{return oklchPalette(colourStart.value,colourEnd.value,6)}catch{return oklchPalette(schemes.Lagoon[0],schemes.Lagoon[1],6)}})
const appearance=computed(()=>({mode:paintMode.value,colors:palette.value}))
const appearanceError=computed(()=>{try{oklchPalette(colourStart.value,colourEnd.value,2);return''}catch(cause){return cause instanceof Error?cause.message:'Invalid OKLCH colours'}})
const grouped = computed(() => Object.entries(generators.reduce<Record<string,Generator[]>>((all,g)=>((all[g.family]??=[]).push(g),all),{})))
const info = computed(() => product.value ? metrics(product.value) : null)
const drawings = computed(() => active.value.drawings?.(values.value) ?? [])
const drawingPreview = computed(() => drawings.value[0] ? toSvg(drawings.value[0].drawing) : '')
const parts = computed(() => product.value ? requiredParts(active.value.id,values.value,product.value,drawings.value[0]?.drawing) : [])
const nice = (number:number) => Number.isFinite(number) ? number.toFixed(number < 10 ? 2 : 0) : '—'
function imageSamples() { const image=uploadedImage.value,resolution=Number(values.value.resolution);if(!image||active.value.id!=='cylinder-relief'||!Number.isFinite(resolution)||resolution<1)return undefined;const canvas=document.createElement('canvas');canvas.width=resolution;canvas.height=resolution;const context=canvas.getContext('2d',{willReadFrequently:true});if(!context)return undefined;context.fillStyle='white';context.fillRect(0,0,resolution,resolution);context.drawImage(image,0,0,resolution,resolution);const pixels=context.getImageData(0,0,resolution,resolution).data;return Array.from({length:resolution*resolution},(_,i)=>1-(.299*pixels[i*4]+.587*pixels[i*4+1]+.114*pixels[i*4+2])/255) }
function rebuild() { try { error.value='';const assets=active.value.id==='cylinder-relief'?{imageSamples:imageSamples()}:undefined,next=active.value.generate(values.value,assets);product.value=next;if(active.value.id==='goldberg-puzzle'&&next.groups){const count=Math.max(...next.groups)+1;if(pieceColours.value.length!==count)pieceColours.value=Array(count).fill(4)}} catch (cause) { error.value=cause instanceof Error ? cause.message : 'Unable to generate this geometry' } }
watch(active, generator => { values.value=defaults(generator);pieceColours.value=[];rebuild() })
watch(values,rebuild,{deep:true})
function download() { if(!product.value)return;const blob=new Blob([toBinaryStl(product.value)],{type:'model/stl'});const link=document.createElement('a');link.href=URL.createObjectURL(blob);link.download=`${active.value.id}.stl`;link.click();URL.revokeObjectURL(link.href) }
function downloadDrawing(output:(typeof drawings.value)[number]){const blob=new Blob([toSvg(output.drawing)],{type:'image/svg+xml'}),link=document.createElement('a');link.href=URL.createObjectURL(blob);link.download=output.filename;link.click();URL.revokeObjectURL(link.href)}
function paintPiece(group:number){if(active.value.id!=='goldberg-puzzle')return;const next=[...pieceColours.value];next[group]=activeColour.value;pieceColours.value=next;paintMessage.value=`Painted tile ${group+1} with colour ${activeColour.value+1}`}
function paintAll(){pieceColours.value=pieceColours.value.map(()=>activeColour.value);paintMessage.value=`Painted all tiles with colour ${activeColour.value+1}`}
function downloadPuzzlePart(colour:number){if(!product.value?.groups)return;const selected=new Set<number>();pieceColours.value.forEach((value,group)=>{if(value===colour)selected.add(group)});const mesh=selectMeshGroups(product.value,selected,`Goldberg part ${colour+1}`),blob=new Blob([toBinaryStl(mesh)],{type:'model/stl'}),link=document.createElement('a');link.href=URL.createObjectURL(blob);link.download=`goldberg-part-${colour+1}.stl`;link.click();URL.revokeObjectURL(link.href)}
function reset() { values.value=defaults(active.value) }
function randomise() { const result:Record<string,number|string>={};for(const p of active.value.parameters)result[p.key]=p.options?p.options[Math.floor(Math.random()*p.options.length)]:p.min===undefined?p.default:Number((Number(p.min)+(Number(p.max)-Number(p.min))*Math.random()).toFixed(Math.max(0,String(p.step??1).split('.')[1]?.length??0)));values.value=result }
function upload(event:Event){const file=(event.target as HTMLInputElement).files?.[0];if(!file)return;const url=URL.createObjectURL(file),image=new Image();image.onload=()=>{uploadedImage.value=image;uploadName.value=file.name;URL.revokeObjectURL(url);rebuild()};image.src=url}
function applyScheme(){const selected=schemes[scheme.value];colourStart.value=selected[0];colourEnd.value=selected[1]}
const { start }=useViewport(viewport,product,wireframe,pieceColours,appearance,paintPiece)
onMounted(async()=>{rebuild();await nextTick();start()})
</script>

<template>
  <main class="studio">
    <aside class="library" aria-label="Generator library">
      <div class="brand"><span>Hartelier</span><small>geometry studio</small></div>
      <nav v-for="[family, items] in grouped" :key="family"><h2>{{ family }}</h2><button v-for="generator in items" :key="generator.id" class="nav-item" :class="{ selected: activeId === generator.id }" @click="activeId = generator.id">{{ generator.title }}</button></nav>
      <footer>10 original visualisers<br>+ field laboratory</footer>
    </aside>
    <section class="workspace">
      <header><div><p class="eyebrow">{{ active.family }}</p><h1>{{ active.title }}</h1><p class="description">{{ active.description }}</p></div><div class="actions"><button class="quiet" @click="wireframe=!wireframe">{{ wireframe ? 'Solid view' : 'Wireframe' }}</button><button class="quiet" @click="randomise">Randomise</button><button v-if="active.stl !== false" class="export" @click="download">Export STL</button></div></header>
      <div ref="viewport" class="viewport" aria-label="3D geometry viewport"><p v-if="error" class="error">{{ error }}</p></div>
      <section class="metrics" v-if="info" aria-label="Geometry inspection">
        <div><small>Vertices</small><strong>{{ info.vertices }}</strong></div><div><small>Triangles</small><strong>{{ info.triangles }}</strong></div><div><small>Surface</small><strong>{{ nice(info.surfaceArea) }}</strong></div><div><small>Volume</small><strong>{{ nice(info.volume) }}</strong></div><div><small>Topology</small><strong :class="isLikelyWatertight(product!) ? 'good' : 'warn'">{{ isLikelyWatertight(product!) ? 'closed' : 'open' }}</strong></div>
      </section>
    </section>
    <aside class="inspector"><div class="inspector-scroll"><div class="panel-title"><div><p class="eyebrow">Parameters</p><h2>Shape controls</h2></div><button class="reset" @click="reset">Reset</button></div>
      <section class="appearance"><p class="section-label">Appearance</p><div class="compact-controls"><label>Scheme<select v-model="scheme" @change="applyScheme"><option v-for="(_,name) in schemes" :key="name">{{ name }}</option></select></label><label>Paint<select v-model="paintMode"><option value="flat">Flat</option><option value="gradient">Gradient</option></select></label></div><label class="colour-field">Start <input v-model="colourStart" aria-label="Start OKLCH colour" spellcheck="false"></label><label class="colour-field">End <input v-model="colourEnd" aria-label="End OKLCH colour" spellcheck="false"></label><p v-if="appearanceError" class="appearance-error">{{ appearanceError }}</p><div class="scheme-strip"><i v-for="colour in palette" :key="colour" :style="{background:colour}"></i></div></section>
      <label v-if="active.id === 'cylinder-relief'" class="control upload"><span>Pattern image <strong class="value">{{ uploadName }}</strong></span><input type="file" accept="image/png,image/jpeg,image/webp" @change="upload"></label>
      <label v-for="parameter in active.parameters" :key="parameter.key" class="control"><span>{{ parameter.label }} <strong class="value">{{ values[parameter.key] }}</strong></span><select v-if="parameter.options" v-model="values[parameter.key]"><option v-for="option in parameter.options" :key="option">{{ option }}</option></select><input v-else-if="parameter.min === undefined" v-model="values[parameter.key]" type="text"><input v-else v-model.number="values[parameter.key]" :min="parameter.min" :max="parameter.max" :step="parameter.step" type="range"></label>
      <div v-if="active.id === 'goldberg-puzzle'" class="puzzle-tools"><p>Paint colour</p><div class="palette"><button v-for="(colour,index) in palette" :key="colour" :aria-label="`Paint colour ${index+1}`" :class="{selected:activeColour===index}" :style="{background:colour}" @click="activeColour=index"></button></div><p class="paint-help" aria-live="polite">{{ paintMessage }}</p><button class="paint-all" @click="paintAll">Paint all</button><div class="part-downloads"><button v-for="(_,index) in palette" :key="index" @click="downloadPuzzlePart(index)">Part {{ index+1 }} STL</button></div></div>
      <div v-if="drawings.length" class="drawing-panel"><div class="drawing-preview" v-html="drawingPreview"></div><div class="drawing-actions"><button v-for="drawing in drawings" :key="drawing.filename" class="export-drawing" @click="downloadDrawing(drawing)">{{ drawing.label }}</button></div></div>
      <div class="cad-note"><strong>CAD-ready core</strong><p>All construction math and 2D path generation lives in <code>src/math</code>, with typed arrays and no browser, Vue, or Three.js imports.</p></div></div>
      <section class="parts-panel" aria-label="Required build parts"><div class="parts-heading"><div><p class="eyebrow">Build list</p><h2>Unique required shapes</h2></div><strong>{{ parts.reduce((sum,part)=>sum+part.quantity,0) }} total</strong></div><ul><li v-for="part in parts" :key="part.key"><svg class="part-wireframe" viewBox="0 0 64 48" aria-hidden="true"><line v-for="(edge,index) in part.wireframe.edges" :key="index" :x1="part.wireframe.points[edge[0]][0]" :y1="part.wireframe.points[edge[0]][1]" :x2="part.wireframe.points[edge[1]][0]" :y2="part.wireframe.points[edge[1]][1]" /></svg><span class="part-copy"><b>{{ part.label }}</b><small>{{ part.dimension }}{{ part.note ? ` · ${part.note}` : '' }}</small></span><strong>×{{ part.quantity }}</strong></li></ul></section>
    </aside>
  </main>
</template>
