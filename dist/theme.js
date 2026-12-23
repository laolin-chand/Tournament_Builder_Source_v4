export const THEMES=[
 {id:'evergreen',name:'Evergreen',primary:'#166b4b',accent:'#a9e36e',canvas:'#f4f7f5'},
 {id:'pacific',name:'Pacific blue',primary:'#235ca5',accent:'#76c9ff',canvas:'#f2f6fb'},
 {id:'crimson',name:'Crimson',primary:'#a32b3e',accent:'#ffc369',canvas:'#faf3f4'},
 {id:'midnight',name:'Midnight slate',primary:'#303b4f',accent:'#ffcf70',canvas:'#f2f4f7'},
 {id:'lagoon',name:'Lagoon teal',primary:'#08777b',accent:'#80e7df',canvas:'#eff8f7'},
 {id:'violet',name:'Violet',primary:'#6b3e9f',accent:'#d7b4ff',canvas:'#f7f3fb'}
]
export const THEME_FIELDS=['primary','accent','canvas']
export const defaultTheme=()=>Object.fromEntries(THEME_FIELDS.map(k=>[k,THEMES[0][k]]))
export const validHex=v=>typeof v==='string'&&/^#[0-9a-f]{6}$/i.test(v)
export function validTheme(theme){return theme==null||typeof theme==='object'&&!Array.isArray(theme)&&THEME_FIELDS.every(k=>validHex(theme[k]))}
export function normalizeTheme(theme){
 const defaults=defaultTheme()
 return Object.fromEntries(THEME_FIELDS.map(k=>[k,validHex(theme?.[k])?theme[k].toLowerCase():defaults[k]]))
}
const rgb=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16))
const hex=parts=>'#'+parts.map(x=>Math.round(x).toString(16).padStart(2,'0')).join('')
export function mix(a,b,weight){const A=rgb(a),B=rgb(b);return hex(A.map((v,i)=>v*(1-weight)+B[i]*weight))}
const luminance=hex=>rgb(hex).map(x=>x/255).map(x=>x<=0.04045?x/12.92:((x+0.055)/1.055)**2.4).reduce((v,x,i)=>v+x*[0.2126,0.7152,0.0722][i],0)
export function contrast(a,b){const x=luminance(a),y=luminance(b);return (Math.max(x,y)+0.05)/(Math.min(x,y)+0.05)}
function readable(color,background,target,limit=4.5){
 for(let i=0;i<=100;i++){const v=mix(color,target,i/100);if(contrast(v,background)>=limit)return v}
 return target
}
export function themeVariables(raw){
 const t=normalizeTheme(raw),white='#ffffff',dark='#142127'
 const original=THEME_FIELDS.every(k=>t[k]===THEMES[0][k])
 const primary=readable(t.primary,white,'#000000',5)
 const sidebar=original?'#12392e':mix(primary,'#111923',.58)
 const paper=readable(t.canvas,dark,white,12)
 const accent=readable(t.accent,sidebar,white,4.5)
 const brandInk=contrast(accent,'#000000')>=contrast(accent,white)?'#000000':white
 const soft=mix(primary,white,.92),line=mix(primary,white,.82)
 return {
  '--ink':original?'#152c25':dark,
  '--muted':'#536466',
  '--forest':sidebar,
  '--green':primary,
  '--accent':accent,
  '--brand-ink':brandInk,
  '--paper':paper,
  '--line':line,
  '--soft':soft,
  '--subtle':mix(primary,white,.965),
  '--wash':mix(primary,white,.90),
  '--input-line':mix(primary,white,.73),
  '--side-surface':mix(sidebar,white,.09),
  '--side-border':mix(sidebar,white,.25),
  '--side-fg':mix(sidebar,white,.89),
  '--side-muted':mix(sidebar,white,.73),
  '--focus':readable(primary,white,'#000000',3),
  '--progress':readable(primary,white,'#000000',3),
  '--shadow': '0 3px 12px #17212a16'
 }
}
export function themeMatches(a,b){const x=normalizeTheme(a),y=normalizeTheme(b);return THEME_FIELDS.every(k=>x[k]===y[k])}
