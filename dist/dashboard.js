import {latestResultsFeed,resultCardHTML,RESULTS_STORAGE_KEY} from './results.js'
import {themeVariables} from './theme.js'
const id=new URLSearchParams(location.search).get('tournament')
const $=s=>document.querySelector(s)
let previous=''
function render(){
 let tournament=null
 try{
  const db=JSON.parse(localStorage.getItem(RESULTS_STORAGE_KEY))
  tournament=db?.tournaments?.find(t=>t.id===(id||db.active))??null
 }catch{}
 const feed=latestResultsFeed(tournament)
 const key=JSON.stringify([feed,tournament?.theme])
 if(key===previous)return
 previous=key
 for(const [name,value] of Object.entries(themeVariables(tournament?.theme)))document.documentElement.style.setProperty(name,value)
 $('#display-tournament').textContent=tournament?.name??'Tournament Builder'
 $('#display-count').textContent=feed.results.length+' confirmed result'+(feed.results.length===1?'':'s')+' · Updates automatically on this device'
 $('#display-results').innerHTML=feed.results.map(resultCardHTML).join('')
 const empty=$('#display-empty')
 empty.hidden=feed.results.length>0
 empty.textContent=tournament?'No full-time results confirmed yet.':'Tournament data is not available on this browser. Open Tournament Builder on the same device to load your tournament.'
}
window.addEventListener('storage',e=>{if(e.key===RESULTS_STORAGE_KEY||e.key===null)render()})
window.addEventListener('pageshow',render)
document.addEventListener('visibilitychange',()=>{if(!document.hidden)render()})
render()
