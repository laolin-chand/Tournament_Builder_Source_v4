import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFile,readdir} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import vm from 'node:vm'
import {makeTournament,generateFixtures,standings,upgradeTournament,makeKnockoutPlan,autoFillPlan,inspectPlan,syncPlannedBracket} from './dist/model.js'
import {defaultTheme} from './dist/theme.js'
const base=new URL('./dist/',import.meta.url)
const file=p=>readFile(new URL(p,base))
const worker=(await file('sw.js')).toString()
const assets=JSON.parse(worker.match(/const ASSETS=(\[[\s\S]*?\])\n/)[1])
const cacheName='tournament-builder-shell-'+worker.match(/const VERSION='([a-f0-9]+)'/)[1]
const root='https://test.example/tournament/'
function harness({failed,redirected}={}){
 const listeners={},stores=new Map([['unrelated',new Map()],['tournament-builder-shell-old',new Map()]])
 let offline=false,claimed=false,networkCalls=0
 const caches={
  open:async key=>{
   if(!stores.has(key))stores.set(key,new Map())
   const store=stores.get(key)
   return {put:async(k,v)=>store.set(k,v.clone()),match:async k=>store.get(k)?.clone()}
  },
  delete:async key=>stores.delete(key),keys:async()=>[...stores.keys()]
 }
 const fetch=async request=>{
  networkCalls++
  if(offline)throw new TypeError('Offline')
  const url=typeof request==='string'?request:request.url
  const path=decodeURIComponent(new URL(url).pathname).slice('/tournament/'.length)||'index.html'
  if(path===failed)return new Response('failure',{status:503})
  if(path===redirected)return new Response('<html>Login</html>',{headers:{'Content-Type':'text/html'}})
  const type=path.endsWith('.js')?'application/javascript':path.endsWith('.css')?'text/css':path.endsWith('.html')?'text/html':path.endsWith('.png')?'image/png':'application/manifest+json'
  return new Response(await file(path),{headers:{'Content-Type':type}})
 }
 const self={registration:{scope:root},clients:{claim:async()=>{claimed=true}},addEventListener:(event,cb)=>listeners[event]=cb}
 vm.runInNewContext(worker,{self,caches,fetch,URL,Request,Response,Set,Promise,Error})
 const run=async event=>{let pending;listeners[event]({waitUntil:p=>pending=p});return pending}
 const request=(path,{method='GET',mode='cors'}={})=>{
  let result;listeners.fetch({request:{url:new URL(path,root).href,method,mode},respondWith:p=>result=p});return result
 }
 return {stores,run,request,goOffline:()=>offline=true,claimed:()=>claimed,networkCalls:()=>networkCalls}
}
test('manifest is installable, all PNGs are valid sizes, HTML references PWA resources',async()=>{
 const m=JSON.parse(await file('manifest.webmanifest'))
 assert.equal(m.name,'Tournament Builder');assert.equal(m.display,'standalone');assert.equal(m.start_url,'./');assert.equal(m.scope,'./');assert.equal(m.id,'./')
 for(const icon of m.icons){
  const png=await file(icon.src)
  assert.equal(png.subarray(1,4).toString(),'PNG')
  assert.equal(png.readUInt32BE(16)+'x'+png.readUInt32BE(20),icon.sizes)
 }
 assert.ok(m.icons.some(x=>x.purpose==='maskable'))
 const html=(await file('index.html')).toString()
 for(const pattern of ['manifest.webmanifest','apple-touch-icon','apple-touch-startup-image','id="install-app"','id="app-launch"','pwa.js','viewport-fit=cover'])assert.ok(html.includes(pattern))
})
test('release hash includes every app resource, all resources exist',async()=>{
 const template=await readFile(new URL('scripts/sw-template.js',import.meta.url))
 const hash=createHash('sha256').update(template)
 for(const path of assets)hash.update(path).update(await file(path))
 assert.equal(cacheName,'tournament-builder-shell-'+hash.digest('hex').slice(0,16))
 for(const name of await readdir(new URL('icons/',base)))assert.ok(assets.includes('icons/'+name))
})
test('service worker preloads full release, serves offline navigation and all dependencies without network',async()=>{
 const h=harness()
 await h.run('install');assert.equal(h.stores.get(cacheName).size,assets.length);assert.ok(h.stores.has('tournament-builder-shell-old'))
 await h.run('activate');assert.ok(h.claimed());assert.ok(h.stores.has('unrelated'));assert.ok(!h.stores.has('tournament-builder-shell-old'))
 const onlineRequests=h.networkCalls();h.goOffline()
 const shell=await h.request('./',{mode:'navigate'})
 assert.match(await shell.text(),/Tournament Builder/)
 for(const p of assets){const response=await h.request(p);assert.deepEqual(Buffer.from(await response.arrayBuffer()),await file(p))}
 assert.equal(h.networkCalls(),onlineRequests)
})
test('failed or incorrect asset responses do not activate broken release or delete the old one',async()=>{
 for(const opts of [{failed:'model.js'},{redirected:'app.js'}]){
  const h=harness(opts);await assert.rejects(h.run('install'));assert.equal(h.stores.has(cacheName),false);assert.ok(h.stores.has('tournament-builder-shell-old'))
 }
})
test('service worker leaves external, non-GET and non-app requests to browser',async()=>{
 const h=harness();await h.run('install')
 for(const p of ['https://external.example/app.js','./login','../private','./app.js?unrelated=1'])assert.equal(h.request(p),undefined)
 assert.equal(h.request('./app.js',{method:'POST'}),undefined)
})
test('offline serialization retains preexisting data including fixtures, card totals, rules, theme and standings',()=>{
 const t=makeTournament('Offline tournament',2,'2027-01-01')
 t.teams=t.pools.flatMap((p,i)=>[{id:'a'+i,name:'A'+i,pool:p.id},{id:'b'+i,name:'B'+i,pool:p.id}])
 t.settings.fairPlayEnabled=true;t.settings.fairPlayPoints=2
 t.theme={...defaultTheme(),primary:'#235ca5'}
 t.matches=generateFixtures(t)
 for(const m of t.matches)Object.assign(m,{status:'final',ht:[7,0],ft:[21,5],cards:{yellow:[0,1],red:[0,0]}})
 const original=JSON.stringify({version:1,active:t.id,tournaments:[t]})
 const restored=JSON.parse(original).tournaments[0];upgradeTournament(restored)
 assert.deepEqual(restored.matches,t.matches);assert.deepEqual(restored.theme,t.theme);assert.deepEqual(restored.settings,t.settings)
 for(const p of t.pools)assert.deepEqual(standings(restored,p.id),standings(t,p.id))
})

test('latest-ten display and shared results module are precached, including tournament-specific offline navigation',async()=>{
 const h=harness();await h.run('install');await h.run('activate');h.goOffline()
 for(const path of ['results.js','dashboard.js','dashboard.html'])assert.ok(assets.includes(path))
 const response=await h.request('./dashboard.html?tournament=example-id',{mode:'navigate'})
 assert.match(await response.text(),/id="display-results"/)
 assert.equal(h.request('./dashboard.html?tournament=example-id'),undefined)
})
