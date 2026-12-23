import {readdir,readFile,writeFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {fileURLToPath} from 'node:url'
import {resolve} from 'node:path'
const root=fileURLToPath(new URL('../',import.meta.url))
const dist=resolve(root,'dist')
const assets=['index.html','style.css','app.js','results.js','dashboard.html','dashboard.js','model.js','theme.js','pwa.js','manifest.webmanifest',...(await readdir(resolve(dist,'icons'))).filter(x=>x.endsWith('.png')).sort().map(x=>'icons/'+x)]
const template=await readFile(resolve(root,'scripts/sw-template.js'),'utf8')
const hash=createHash('sha256').update(template)
for(const path of assets)hash.update(path).update(await readFile(resolve(dist,path)))
const version=hash.digest('hex').slice(0,16)
await writeFile(resolve(dist,'sw.js'),template.replace('__APP_VERSION__',version).replace('__APP_ASSETS__',JSON.stringify(assets,null,1)))
console.log('PWA release '+version+' ('+assets.length+' precached resources)')
