// Generated deployment service worker template. Run npm run build before deploying.
const VERSION='e49083d1551ffce1'
const CACHE_PREFIX='tournament-builder-shell-'
const CACHE_NAME=CACHE_PREFIX+VERSION
const ASSETS=[
 "index.html",
 "style.css",
 "app.js",
 "results.js",
 "dashboard.html",
 "dashboard.js",
 "model.js",
 "theme.js",
 "pwa.js",
 "manifest.webmanifest",
 "icons/icon-180.png",
 "icons/icon-192.png",
 "icons/icon-32.png",
 "icons/icon-512.png",
 "icons/maskable-512.png",
 "icons/splash-1024x1366@2x-land.png",
 "icons/splash-1024x1366@2x.png",
 "icons/splash-1032x1376@2x-land.png",
 "icons/splash-1032x1376@2x.png",
 "icons/splash-375x667@2x.png",
 "icons/splash-375x812@3x.png",
 "icons/splash-390x844@3x.png",
 "icons/splash-393x852@3x.png",
 "icons/splash-402x874@3x.png",
 "icons/splash-414x896@2x.png",
 "icons/splash-414x896@3x.png",
 "icons/splash-428x926@3x.png",
 "icons/splash-430x932@3x.png",
 "icons/splash-440x956@3x.png",
 "icons/splash-744x1133@2x-land.png",
 "icons/splash-744x1133@2x.png",
 "icons/splash-768x1024@2x-land.png",
 "icons/splash-768x1024@2x.png",
 "icons/splash-810x1080@2x-land.png",
 "icons/splash-810x1080@2x.png",
 "icons/splash-820x1180@2x-land.png",
 "icons/splash-820x1180@2x.png",
 "icons/splash-834x1112@2x-land.png",
 "icons/splash-834x1112@2x.png",
 "icons/splash-834x1194@2x-land.png",
 "icons/splash-834x1194@2x.png"
]
const BASE=new URL(self.registration.scope)
const urlFor=path=>new URL(path,BASE).href
const SHELL=urlFor('index.html')
const DASHBOARD=urlFor('dashboard.html')
const ASSET_URLS=new Set(ASSETS.map(urlFor))

// Commit only a completely downloaded, valid release. Never cache third-party,
// authentication, or user-data requests. Keep an active release until it is replaced.
async function installRelease(){
 const cache=await caches.open(CACHE_NAME)
 try{
  // Download concurrently but wait for all tasks (including failures) before cleanup.
  const results=await Promise.allSettled(ASSETS.map(async path=>{
   const url=urlFor(path)
   const response=await fetch(new Request(path==='index.html'?urlFor('./'):url,{cache:'reload',credentials:'same-origin',redirect:'error'}))
   if(!response.ok||response.redirected||response.type==='opaque')throw new Error('Could not cache '+path)
   const contentType=response.headers.get('Content-Type')||''
   if(path==='index.html'){
    if(!contentType.includes('text/html')||!(await response.clone().text()).includes('id="app-launch"'))throw new Error('Unexpected app shell')
   }else if(path==='dashboard.html'){
    if(!contentType.includes('text/html')||!(await response.clone().text()).includes('id="display-results"'))throw new Error('Unexpected dashboard shell')
   }else if(path.endsWith('.js')&&!/(javascript|ecmascript)/i.test(contentType))throw new Error('Unexpected script response: '+path)
   else if(path.endsWith('.css')&&!contentType.includes('text/css'))throw new Error('Unexpected stylesheet response')
   else if(path.endsWith('.png')&&!contentType.includes('image/png'))throw new Error('Unexpected image response')
   else if(path.endsWith('.webmanifest')){
    const data=await response.clone().json()
    if(data.name!=='Tournament Builder')throw new Error('Unexpected manifest')
   }
   await cache.put(url,response)
  }))
  const failed=results.find(result=>result.status==='rejected')
  if(failed)throw failed.reason
 }catch(error){await caches.delete(CACHE_NAME);throw error}
}
self.addEventListener('install',event=>event.waitUntil(installRelease()))
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 for(const name of await caches.keys())if(name.startsWith(CACHE_PREFIX)&&name!==CACHE_NAME)await caches.delete(name)
 await self.clients.claim()
})()))
self.addEventListener('fetch',event=>{
 const request=event.request
 if(request.method!=='GET')return
 const url=new URL(request.url)
 if(url.origin!==BASE.origin)return
 const isShell=request.mode==='navigate'&&(url.pathname===BASE.pathname||url.pathname===new URL(SHELL).pathname)
 const isDashboard=request.mode==='navigate'&&url.pathname===new URL(DASHBOARD).pathname
 const resource=isShell?SHELL:isDashboard?DASHBOARD:ASSET_URLS.has(url.href)?url.href:null
 if(!resource)return
 event.respondWith((async()=>{
  // Cache-first serves one consistent release, also when internet is unavailable.
  const cache=await caches.open(CACHE_NAME)
  const cached=await cache.match(resource)
  return cached||fetch(request)
 })())
})
