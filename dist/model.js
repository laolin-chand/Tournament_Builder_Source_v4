import {defaultTheme,normalizeTheme} from './theme.js'
export const uid=()=>globalThis.crypto?.randomUUID?.()??Date.now().toString(36)+Math.random().toString(36).slice(2)
export const poolName=i=>'Pool '+(i<26?String.fromCharCode(65+i):i+1)
export function makeTournament(name='New tournament',count=4,date=new Date().toISOString().slice(0,10)){
 return {id:uid(),name,date,venue:'',division:"Men's Open",status:'draft',demo:false,pools:Array.from({length:count},(_,i)=>({id:uid(),name:poolName(i)})),teams:[],matches:[],bracket:[],knockoutPlan:null,theme:defaultTheme(),settings:{win:3,draw:2,loss:1,qualify:2,fairPlayEnabled:false,fairPlayPoints:1,fairPlayExcludeRed:false,grounds:1,groundAllocation:"available",mainGround:1,mainGroundWeight:2,interval:20,duration:14,rest:40,start:'08:00',end:'18:00'},updated:new Date().toISOString()}
}
export const stamp=(date,time)=>Date.parse(date+'T'+time+':00Z')/60000
const dt=mins=>new Date(mins*60000).toISOString()
// Allocate the requested share across all pool fixtures before scheduling.
// A priority ground receives weight times the share of each secondary ground.
export function groundSettings(s){
 const grounds=Number.isInteger(s.grounds)&&s.grounds>=1&&s.grounds<=12?s.grounds:1
 return {groundAllocation:s.groundAllocation==='main'&&grounds>1?'main':'available',mainGround:Number.isInteger(s.mainGround)&&s.mainGround>=1&&s.mainGround<=grounds?s.mainGround:1,mainGroundWeight:Number.isInteger(s.mainGroundWeight)&&s.mainGroundWeight>=2&&s.mainGroundWeight<=10?s.mainGroundWeight:2}
}
export function groundTargets(settings,total){
 const {grounds}=settings,{groundAllocation,mainGround,mainGroundWeight}=groundSettings(settings)
 if(groundAllocation!=='main')return null
 const weights=Array.from({length:grounds},(_,i)=>i+1===mainGround?mainGroundWeight:1)
 const sum=weights.reduce((a,b)=>a+b,0),shares=weights.map(w=>total*w/sum),counts=shares.map(Math.floor)
 const order=counts.map((_,i)=>i).sort((a,b)=>(shares[b]-counts[b])-(shares[a]-counts[a])||Number(b+1===mainGround)-Number(a+1===mainGround)||a-b)
 for(let remaining=total-counts.reduce((a,b)=>a+b,0),i=0;remaining>0;remaining--,i++)counts[order[i]]++
 // For small schedules, prioritize at least one more fixture at the main ground.
 const main=mainGround-1
 if(total>0){
  while(counts.some((n,i)=>i!==main&&n>=counts[main])){
   const other=counts.map((n,i)=>({n,i})).filter(x=>x.i!==main&&x.n>0).sort((a,b)=>b.n-a.n||b.i-a.i)[0]
   if(!other)break
   counts[other.i]--;counts[main]++
  }
 }
 return counts
}
export function generateFixtures(t){
 const pending=[]
 for(const p of t.pools){
  let a=t.teams.filter(x=>x.pool===p.id).map(x=>x.id)
  if(a.length%2)a.push(null)
  const n=a.length
  for(let round=0;round<n-1;round++){
   for(let j=0;j<n/2;j++)if(a[j]&&a[n-1-j])pending.push({id:uid(),pool:p.id,a:a[j],b:a[n-1-j],round:round+1,status:'upcoming',ht:null,ft:null,cards:null,scoringEvents:[],autoScoreFromEvents:false,resultConfirmedAt:null})
   if(n>2)a=[a[0],a[n-1],...a.slice(1,-1)]
  }
 }
 pending.sort((a,b)=>a.round-b.round)
 let time=stamp(t.date,t.settings.start), dayEnd=stamp(t.date,t.settings.end), free={}, out=[]
 const {grounds,interval,duration,rest,start,end}=t.settings
 if(!Number.isFinite(time)||!Number.isInteger(grounds)||grounds<1||grounds>12||interval<duration||dayEnd-time<duration)throw Error('Check the scheduling settings.')
 const targets=groundTargets(t.settings,pending.length),remaining=targets?.slice(),cfg=groundSettings(t.settings)
 const groundOrder=Array.from({length:grounds},(_,i)=>i+1)
 if(targets)groundOrder.sort((a,b)=>Number(b===cfg.mainGround)-Number(a===cfg.mainGround)||a-b)
 while(pending.length){
  if(time+duration>dayEnd){const next=dt(dayEnd+1440).slice(0,10);time=stamp(next,start);dayEnd=stamp(next,end)}
  for(const g of groundOrder){
   if(remaining&&remaining[g-1]===0)continue
   const i=pending.findIndex(m=>(free[m.a]??-Infinity)<=time&&(free[m.b]??-Infinity)<=time)
   if(i<0)break
   const m=pending.splice(i,1)[0], date=dt(time).slice(0,10), clock=dt(time).slice(11,16)
   out.push({...m,date,time:clock,ground:g,number:out.length+1})
   if(remaining)remaining[g-1]--
   free[m.a]=free[m.b]=time+duration+rest
  }
  time+=interval
 }
 if(targets){out.sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time)||a.ground-b.ground);out.forEach((m,i)=>m.number=i+1)}
 return out
}

// Successful scoring events. Penalty tries are team awards without a credited player.
export const SCORING_TYPES=Object.freeze({
 try:{label:'Try',points:5},conversion:{label:'Conversion',points:2},penalty:{label:'Penalty kick',points:3},'penalty-try':{label:'Penalty try',points:7}
})
export const SCORING_PERIODS=['','first','second','extra']
export function validateScoringEvents(events,match){
 if(!Array.isArray(events)||events.length>300)throw Error('Record a maximum of 300 scoring events per match.')
 for(const [i,event] of events.entries()){
  const prefix='Scoring event '+(i+1)+': '
  if(!event||!['a','b'].some(side=>match[side]&&match[side]===event.team)||!Object.hasOwn(SCORING_TYPES,event.type))throw Error(prefix+'choose a valid team and scoring type.')
  if(typeof event.playerName!=='string'||event.playerName.length>100||typeof event.jersey!=='string'||!/^\d{0,3}$/.test(event.jersey)||!SCORING_PERIODS.includes(event.period??''))throw Error(prefix+'enter a name up to 100 characters and a jersey number from 0 to 999.')
  if(event.type==='penalty-try'){
   if(event.playerName||event.jersey)throw Error(prefix+'penalty tries are credited to the team, not a player.')
  }else if(!event.playerName.trim()&&!event.jersey)throw Error(prefix+'enter the player name or jersey number.')
 }
 return events
}
export function scoringEventTotals(match,events=match.scoringEvents??[]){
 validateScoringEvents(events,match)
 return [match.a,match.b].map(team=>events.filter(event=>event.team===team).reduce((sum,event)=>sum+SCORING_TYPES[event.type].points,0))
}

// Live automatic score preview. The event list may be incomplete while being edited.
// Unknown periods count towards the cumulative total, but make half-time uncertain.
export function scoringScorePreview(match,events=match.scoringEvents??[]){
 const ht=[0,0],ft=[0,0];let missingPeriods=0
 for(const event of events){
  const side=event.team===match.a?0:event.team===match.b?1:-1
  const points=Object.hasOwn(SCORING_TYPES,event.type)?SCORING_TYPES[event.type].points:0
  if(side<0||!points)continue
  ft[side]+=points
  if(event.period==='first')ht[side]+=points
  else if(!['second','extra'].includes(event.period))missingPeriods++
 }
 return {ht:missingPeriods?null:ht,ft,missingPeriods}
}
export function calculateScoringScores(match,events=match.scoringEvents??[]){
 validateScoringEvents(events,match)
 const result=scoringScorePreview(match,events)
 if(result.missingPeriods)throw Error('Select a period for every scoring event to calculate half-time accurately.')
 validateScore(result.ht,result.ft)
 return result
}

export function validateCards(cards){
 if(!cards||!['yellow','red'].every(k=>Array.isArray(cards[k])&&cards[k].length===2&&cards[k].every(x=>Number.isSafeInteger(x)&&x>=0&&x<=99)))
  throw Error('Enter yellow and red card totals from 0 to 99 for both teams (0 for none).')
}
export const cardsRecorded=m=>{try{validateCards(m.cards);return true}catch{return false}}
export function fairPlayStatus(t){
 const enabled=t.settings.fairPlayEnabled===true
 const final=t.matches.filter(m=>m.status==='final'&&m.ft)
 const complete=t.matches.length>0&&final.length===t.matches.length
 const missing=final.filter(m=>!cardsRecorded(m)).length
 return {enabled,complete,missing,ready:enabled&&complete&&missing===0}
}
export function upgradeTournament(t){
 t.theme=normalizeTheme(t.theme)
 t.knockoutPlan??=null
 Object.assign(t.settings,groundSettings(t.settings))
 t.settings.fairPlayEnabled??=false
 t.settings.fairPlayPoints??=1
 t.settings.fairPlayExcludeRed??=false
 for(const m of [...t.matches,...t.bracket]){m.cards??=null;m.scoringEvents??=[];m.autoScoreFromEvents??=false;m.resultConfirmedAt??=null}
 return t
}
export function standings(t,pool){
 const rows=t.teams.filter(x=>x.pool===pool).map(x=>({...x,p:0,w:0,d:0,l:0,pf:0,pa:0,pd:0,yc:0,rc:0,cardsMissing:0,bonus:0,pts:0}))
 const lookup=new Map(rows.map(r=>[r.id,r]))
 for(const m of t.matches){
  if(m.pool!==pool||m.status!=='final'||!m.ft)continue
  const a=lookup.get(m.a),b=lookup.get(m.b);if(!a||!b)continue
  const [x,y]=m.ft
  if(cardsRecorded(m)){a.yc+=m.cards.yellow[0];b.yc+=m.cards.yellow[1];a.rc+=m.cards.red[0];b.rc+=m.cards.red[1]}else{a.cardsMissing++;b.cardsMissing++}
  a.p++;b.p++;a.pf+=x;a.pa+=y;b.pf+=y;b.pa+=x
  if(x>y){a.w++;b.l++}else if(x<y){b.w++;a.l++}else{a.d++;b.d++}
 }
 const fp=fairPlayStatus(t)
 for(const r of rows){
  r.pd=r.pf-r.pa
  r.bonus=fp.ready&&r.p>0&&r.yc===0&&(!t.settings.fairPlayExcludeRed||r.rc===0)?t.settings.fairPlayPoints:0
  r.pts=r.w*t.settings.win+r.d*t.settings.draw+r.l*t.settings.loss+r.bonus
 }
 return rows.sort((a,b)=>b.pts-a.pts||b.pd-a.pd||b.pf-a.pf||a.name.localeCompare(b.name))
}
export const exactTie=(a,b)=>a&&b&&a.pts===b.pts&&a.pd===b.pd&&a.pf===b.pf
export function conflicts(t, candidate=null){const all=candidate?t.matches.map(m=>m.id===candidate.id?candidate:m):t.matches;let result=[];for(let i=0;i<all.length;i++)for(let j=i+1;j<all.length;j++){const a=all[i],b=all[j],gap=Math.abs(stamp(a.date,a.time)-stamp(b.date,b.time));if(gap<t.settings.duration&&a.ground===b.ground)result.push({a:a.number,b:b.number,reason:'Ground overlap'});if([a.a,a.b].some(x=>x===b.a||x===b.b)&&gap<t.settings.duration+t.settings.rest)result.push({a:a.number,b:b.number,reason:'Insufficient team recovery'})}return result}
export function validateScore(ht,ft,knockout=false){
 for(const score of [ht,ft])if(score&&(!Array.isArray(score)||score.length!==2||!score.every(x=>Number.isSafeInteger(x)&&x>=0&&x<=999)))throw Error('Enter whole-number scores from 0 to 999 for both teams.')
 if(ht&&ft&&(ft[0]<ht[0]||ft[1]<ht[1]))throw Error('Full-time scores cannot be lower than half-time scores.')
 if(knockout&&ft&&ft[0]===ft[1])throw Error('A knockout match must have a winner. Enter the score after any extra time.')
}
export function createBracket(t){
 if(!t.matches.length||t.matches.some(m=>m.status!=='final'))throw Error('Confirm all pool match results before generating the knockout draw.')
 if(t.settings.fairPlayEnabled&&!fairPlayStatus(t).ready)throw Error('Confirm card totals for every completed pool match before generating the Cup draw.')
 const q=t.settings.qualify,p=t.pools.length,total=q*p
 if(q!==2||![2,4,8,16,32].includes(total))throw Error('Automatic Cup brackets support the top two teams from 1, 2, 4, 8 or 16 pools.')
 const rows=t.pools.map(p=>standings(t,p.id))
 if(rows.some(r=>r.length<q))throw Error('Each pool needs at least two teams.')
 if(rows.some(r=>exactTie(r[0],r[1])||exactTie(r[1],r[2])))throw Error('A qualification or seeding tie remains. Resolve the tie under your tournament rules before generating the draw.')
 let matches=[], current=[]
 for(let i=0;i<p;i++){const a=rows[i][0].id,b=rows[p-1-i][1].id,m={id:uid(),stage:0,seed:i,a,b,status:'upcoming',ht:null,ft:null,cards:null,scoringEvents:[],autoScoreFromEvents:false,resultConfirmedAt:null};matches.push(m);current.push(m)}
 let stage=1
 while(current.length>1){let next=[];for(let j=0;j<current.length;j+=2){const m={id:uid(),stage,seed:j/2,a:null,b:null,sourceA:current[j].id,sourceB:current[j+1].id,status:'upcoming',ht:null,ft:null,cards:null,scoringEvents:[],autoScoreFromEvents:false,resultConfirmedAt:null};matches.push(m);next.push(m)}current=next;stage++}
 return matches
}
export function progressBracket(t){
 const win=m=>m?.status==='final'&&m.ft&&m.ft[0]!==m.ft[1]?(m.ft[0]>m.ft[1]?m.a:m.b):null
 const lookup=new Map(t.bracket.map(m=>[m.id,m]))
 for(const m of t.bracket){if(!m.sourceA&&!m.sourceB)continue;const a=m.sourceA?win(lookup.get(m.sourceA)):m.a,b=m.sourceB?win(lookup.get(m.sourceB)):m.b;if(a!==m.a||b!==m.b){Object.assign(m,{a,b,status:'upcoming',ht:null,ft:null,cards:null,scoringEvents:[],autoScoreFromEvents:false,resultConfirmedAt:null})}}
}
// Draft layouts are independent of scores. A slot accepts a pool rank or a
// winner from the immediately preceding round; unused feeder branches are bypassed.
export const ROUND_SIZES=[32,16,8,4,2]
export const roundName=size=>({32:'Round of 32',16:'Round of 16',8:'Quarter-finals',4:'Semi-finals',2:'Final'})[size]
export const matchLabel=(size,seed)=>size===2?'Final':({32:'R32',16:'R16',8:'QF',4:'SF'}[size])+' '+(seed+1)
export const planKey=(stage,seed)=>stage+':'+seed
export const poolSource=(pool,rank)=>'p:'+pool+':'+rank
export const winnerSource=(stage,seed)=>'w:'+planKey(stage,seed)
export const planStages=plan=>Math.log2(plan.size)
export function makeKnockoutPlan(size){
 if(!ROUND_SIZES.includes(size))throw Error('Select a supported opening round.')
 const slots={}
 for(let stage=0;stage<Math.log2(size);stage++){
  const count=size/2**(stage+1)
  for(let seed=0;seed<count;seed++)slots[planKey(stage,seed)]={a:stage?winnerSource(stage-1,seed*2):'',b:stage?winnerSource(stage-1,seed*2+1):''}
 }
 return {size,slots}
}
export function sourceLabel(t,source,plan=t.knockoutPlan){
 if(!source)return 'Unassigned'
 const [kind,x,y]=source.split(':')
 if(kind==='p'){const p=t.pools.find(z=>z.id===x);return (Number(y)===1?'1st':Number(y)===2?'2nd':Number(y)===3?'3rd':y+'th')+' · '+(p?.name??'Removed pool')}
 return 'Winner '+matchLabel(plan.size/2**Number(x),Number(y))
}
export function inspectPlan(t,plan=t.knockoutPlan){
 if(!plan||!ROUND_SIZES.includes(plan.size))return {active:[],issues:['Choose an opening round.'],seeds:[],valid:false}
 const active=[],issues=[],seeds=[],visited=new Set(),usedRanks=new Set()
 const max=planStages(plan)-1
 const walk=(stage,seed)=>{
  const key=planKey(stage,seed)
  if(visited.has(key)){issues.push(matchLabel(plan.size/2**stage,seed)+' feeds more than one slot.');return}
  visited.add(key);active.push({key,stage,seed,size:plan.size/2**stage})
  const slots=plan.slots?.[key],label=matchLabel(plan.size/2**stage,seed)
  for(const side of ['a','b']){
   const source=slots?.[side]
   if(!source){issues.push(label+' · Team '+side.toUpperCase()+' is unassigned.');continue}
   const [kind,x,y,...rest]=String(source).split(':'),rank=Number(y)
   if(rest.length||!Number.isInteger(rank)){issues.push(label+' contains an invalid source.');continue}
   if(kind==='p'){
    const p=t.pools.find(p=>p.id===x)
    if(!p||rank<1||rank>256){issues.push(label+' has an invalid pool position.');continue}
    const rankKey=poolSource(x,rank)
    if(usedRanks.has(rankKey))issues.push(sourceLabel(t,source,plan)+' appears more than once.')
    usedRanks.add(rankKey);seeds.push({source,pool:x,rank,stage,seed,side})
   }else if(kind==='w'&&stage>0&&Number(x)===stage-1&&rank>=0&&rank<plan.size/2**stage){
    walk(stage-1,rank)
   }else issues.push(label+' has an invalid winner source.')
  }
 }
 walk(max,0)
 active.sort((a,b)=>a.stage-b.stage||a.seed-b.seed)
 return {active,issues,seeds,valid:issues.length===0}
}
export function seedOptions(t){
 return t.pools.flatMap(p=>Array.from({length:Math.min(256,Math.max(t.settings.qualify, t.teams.filter(z=>z.pool===p.id).length,1))},(_,i)=>poolSource(p.id,i+1)))
}
export function autoFillPlan(t,size){
 const plan=makeKnockoutPlan(size),seeds=[]
 // Pool leaders are seeded before lower-ranked teams. Smaller draws take
 // only the selected number of entrants; the organizer can change any slot.
 for(let rank=1;rank<=Math.max(1,t.settings.qualify);rank++)
  for(const p of t.pools)if(seeds.length<size)seeds.push(poolSource(p.id,rank))
 if(seeds.length<2)return plan
 const base=ROUND_SIZES.slice().reverse().find(z=>z>=seeds.length)??size
 const first=Math.log2(size/base),byes=base-seeds.length
 // When the field is smaller than the selected opening round, seed the
 // appropriate later round, and use direct entries for partial-round byes.
 for(let i=0;i<base/2;i++)plan.slots[planKey(first,i)]={a:'',b:''}
 if(byes>0){
  for(let i=0;i<byes;i++){
   const next=plan.slots[planKey(first+1,Math.floor(i/2))]
   next[i%2?'b':'a']=seeds[i]
  }
 }
 const remaining=seeds.slice(byes)
 const activeFirst=Array.from({length:base/2},(_,i)=>i).slice(byes)
 activeFirst.forEach((seed,i)=>plan.slots[planKey(first,seed)]={a:remaining[i]??'',b:remaining[remaining.length-1-i]??''})
 return plan
}
export function materializePlan(t,plan=t.knockoutPlan){
 const info=inspectPlan(t,plan)
 if(!info.valid)throw Error('Complete the knockout layout: '+info.issues[0])
 if(!t.matches.length||t.matches.some(m=>m.status!=='final'||!m.ft))throw Error('Waiting for all confirmed pool results.')
 if(t.settings.fairPlayEnabled&&!fairPlayStatus(t).ready)throw Error('Confirm all pool card totals before resolving the knockout layout.')
 const ranks=new Map(t.pools.map(p=>[p.id,standings(t,p.id)]))
 const resolved=new Map()
 for(const seed of info.seeds){
  const rows=ranks.get(seed.pool),r=rows?.[seed.rank-1],label=sourceLabel(t,seed.source,plan)
  if(!r)throw Error(label+' does not exist in the pool standings.')
  if(exactTie(r,rows[seed.rank-2])||exactTie(r,rows[seed.rank]))throw Error('Unresolved tie at '+label+'. Check the tournament ranking rules before activating the draw.')
  resolved.set(seed.source,r.id)
 }
 const ids=new Map(info.active.map(m=>[m.key,uid()]))
 return info.active.map(({stage,seed,key})=>{
  const slots=plan.slots[key]
  const get=s=>s.startsWith('p:')?{id:resolved.get(s),source:null}:{id:null,source:ids.get(s.slice(2))}
  const a=get(slots.a),b=get(slots.b)
  return {id:ids.get(key),stage,seed,a:a.id,b:b.id,sourceA:a.source,sourceB:b.source,entryA:slots.a,entryB:slots.b,status:'upcoming',ht:null,ft:null,cards:null,scoringEvents:[],autoScoreFromEvents:false,resultConfirmedAt:null}
 })
}
export function syncPlannedBracket(t){
 if(!t.knockoutPlan||t.bracket.length)return false
 try{t.bracket=materializePlan(t);return true}catch{return false}
}
export function validPlanShape(plan){
 if(plan==null)return true
 if(!ROUND_SIZES.includes(plan.size)||!plan.slots||typeof plan.slots!=='object')return false
 const template=makeKnockoutPlan(plan.size)
 const keys=Object.keys(template.slots)
 return Object.keys(plan.slots).length===keys.length&&keys.every(k=>{
  const v=plan.slots[k]
  return v&&['a','b'].every(s=>typeof v[s]==='string'&&v[s].length<=120&&(!v[s]||/^p:[a-zA-Z0-9-]{1,100}:\d{1,3}$/.test(v[s])||/^w:[0-4]:\d{1,2}$/.test(v[s])))
 })
}
export function sampleTournament(){
 const t=makeTournament('Marist 7s — Demo',4,'2027-03-19')
 t.venue='Suva';t.status='published';t.demo=true;t.settings.grounds=2
 const names=[['Marist','Police','Army','Nadroga'],['Wardens','Tabadamu','Navy','Tailevu'],['Suva','Naitasiri','Rewa','Ba'],['Yamacia','Ratu Filise','Fire','Kavala']]
 for(let i=0;i<4;i++)for(const name of names[i])t.teams.push({id:uid(),name,pool:t.pools[i].id})
 t.matches=generateFixtures(t)
 const scores=[[21,14],[12,7],[19,14],[7,26],[28,0],[17,12]]
 scores.forEach((s,i)=>Object.assign(t.matches[i],{status:'final',ft:s,ht:[Math.min(s[0],7),Math.min(s[1],7)],cards:{yellow:[i%3===0?1:0,i===2?1:0],red:[0,i===4?1:0]}}))
 Object.assign(t.matches[6],{status:'half',ht:[7,5],cards:{yellow:[0,1],red:[0,0]}})
 return t
}
