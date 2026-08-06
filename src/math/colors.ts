export interface Oklch { l:number; c:number; h:number }

export function parseOklch(value:string):Oklch{
  const match=value.trim().match(/^oklch\(\s*([\d.]+)%?\s+([\d.]+)\s+([\d.-]+)(?:deg)?\s*\)$/i)
  if(!match)throw new Error('Use OKLCH notation such as oklch(82% 0.14 175)')
  const rawL=Number(match[1]),l=value.includes('%')?rawL/100:rawL,c=Number(match[2]),h=((Number(match[3])%360)+360)%360
  if(!Number.isFinite(l)||!Number.isFinite(c)||!Number.isFinite(h))throw new Error('Invalid OKLCH colour')
  return{l:Math.max(0,Math.min(1,l)),c:Math.max(0,c),h}
}
export function mixOklch(a:Oklch,b:Oklch,t:number):Oklch{let delta=((b.h-a.h+540)%360)-180;return{l:a.l+(b.l-a.l)*t,c:a.c+(b.c-a.c)*t,h:(a.h+delta*t+360)%360}}
const gamma=(value:number)=>value<=.0031308?12.92*value:1.055*Math.pow(value,1/2.4)-.055
export function oklchToRgb({l:lightness,c,h}:Oklch):readonly[number,number,number]{const angle=h*Math.PI/180,a=c*Math.cos(angle),b=c*Math.sin(angle),l_=lightness+.3963377774*a+.2158037573*b,m_=lightness-.1055613458*a-.0638541728*b,s_=lightness-.0894841775*a-1.291485548*b,l=l_**3,m=m_**3,s=s_**3;return[gamma(4.0767416621*l-3.3077115913*m+.2309699292*s),gamma(-1.2684380046*l+2.6097574011*m-.3413193965*s),gamma(-.0041960863*l-.7034186147*m+1.707614701*s)].map(v=>Math.max(0,Math.min(1,v))) as unknown as readonly[number,number,number]}
export function oklchToHex(colour:Oklch){return`#${oklchToRgb(colour).map(v=>Math.round(v*255).toString(16).padStart(2,'0')).join('')}`}
export function oklchPalette(start:string,end:string,count=6){const a=parseOklch(start),b=parseOklch(end);return Array.from({length:count},(_,i)=>oklchToHex(mixOklch(a,b,count===1?0:i/(count-1))))}
