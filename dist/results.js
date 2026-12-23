// One projection powers the summary, read-only display and future dashboard exports.
import {matchLabel,roundName} from './model.js'
export const RESULTS_STORAGE_KEY='sevens.manager.v1'
export const LATEST_RESULTS_LIMIT=10
export const validConfirmationTime=value=>typeof value==='string'&&/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(value)&&Number.isFinite(Date.parse(value))
const validPair=score=>Array.isArray(score)&&score.length===2&&score.every(n=>Number.isInteger(n)&&n>=0&&n<=999)
const cleanTime=m=>validConfirmationTime(m.resultConfirmedAt)?m.resultConfirmedAt:null

// Keep the original completion time on corrections. Old saved scores lack
// timestamps; display them in reverse fixture order behind newly confirmed scores.
export function finalizeMatch(m,values,now=new Date().toISOString()){
 const resultConfirmedAt=m.status==='final'?cleanTime(m):now
 Object.assign(m,values,{status:'final',resultConfirmedAt})
}
export function completedResults(t){
 if(!t)return []
 const names=new Map(t.teams.map(team=>[team.id,team.name])),pools=new Map(t.pools.map(pool=>[pool.id,pool.name]))
 const maxStage=Math.max(0,...t.bracket.map(m=>m.stage))
 const rows=[...t.matches.map(m=>({m,knockout:false})),...t.bracket.map(m=>({m,knockout:true}))]
  .filter(({m})=>m.status==='final'&&validPair(m.ft)&&m.a!==m.b&&names.has(m.a)&&names.has(m.b))
  .map(({m,knockout})=>{
   const size=knockout?2**(maxStage-m.stage+1):null
   return {id:m.id,match:knockout?matchLabel(size,m.seed):'Match '+m.number,stage:knockout?roundName(size):pools.get(m.pool)??'Pool',
    kind:knockout?'knockout':'pool',teamA:{id:m.a,name:names.get(m.a)},teamB:{id:m.b,name:names.get(m.b)},
    fullTime:[...m.ft],halfTime:validPair(m.ht)?[...m.ht]:null,confirmedAt:cleanTime(m),
    scheduledDate:m.date??null,scheduledTime:m.time??null,ground:m.ground??null,
    order:knockout?m.stage*100+m.seed:m.number}
  })
 return rows.sort((a,b)=>(b.confirmedAt??'').localeCompare(a.confirmedAt??'')||
  Number(b.kind==='knockout')-Number(a.kind==='knockout')||
  (b.scheduledDate??'').localeCompare(a.scheduledDate??'')||
  (b.scheduledTime??'').localeCompare(a.scheduledTime??'')||b.order-a.order||a.id.localeCompare(b.id))
}
export function latestResultsFeed(t){
 return {schemaVersion:1,tournament:t?{id:t.id,name:t.name,division:t.division}:null,results:completedResults(t).slice(0,LATEST_RESULTS_LIMIT).map(({order,...result})=>result)}
}
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const ht=n=>String(n).padStart(2,'0')
export function resultCardHTML(r){
 const label=r.match+' · Full time: '+r.teamA.name+' '+r.fullTime[0]+' – '+r.fullTime[1]+' '+r.teamB.name+(r.halfTime?' · Half time '+r.halfTime.join(' – '):' · Half time not recorded')
 return '<article class="result-card" aria-label="'+esc(label)+'"><div class="result-match-label">'+esc(r.match)+'</div><div class="result-ft-label">FULL TIME</div><div class="result-score-grid"><div class="result-team"><strong class="result-score">'+r.fullTime[0]+'</strong><span class="result-team-name">'+esc(r.teamA.name)+'</span></div><span class="result-separator" aria-hidden="true">–</span><div class="result-team"><strong class="result-score">'+r.fullTime[1]+'</strong><span class="result-team-name">'+esc(r.teamB.name)+'</span></div></div><div class="result-ht" aria-label="Half time">'+(r.halfTime?'<span>'+ht(r.halfTime[0])+'</span><span>HT</span><span>'+ht(r.halfTime[1])+'</span>':'<span>HT not recorded</span>')+'</div></article>'
}
