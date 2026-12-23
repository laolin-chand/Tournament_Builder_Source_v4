import assert from 'node:assert/strict';import {test} from 'node:test';import {makeTournament,generateFixtures,standings,conflicts,validateScore,createBracket,progressBracket,sampleTournament} from './dist/model.js'
test('round robin schedules all pairs without collisions or recovery violations',()=>{const t=sampleTournament();assert.equal(t.matches.length,24);assert.equal(new Set(t.matches.map(m=>[m.a,m.b].sort().join(':'))).size,24);assert.equal(conflicts(t).length,0)})
test('odd-sized pools generate every pair',()=>{let t=makeTournament('test',1,'2027-01-01');t.teams=Array.from({length:5},(_,i)=>({id:'team'+i,name:'Team '+i,pool:t.pools[0].id}));t.matches=generateFixtures(t);assert.equal(t.matches.length,10);assert.equal(conflicts(t).length,0)})
test('only full time scores count and corrections replace previous results',()=>{const t=makeTournament('test',1,'2027-01-01');const pool=t.pools[0].id;t.teams=[{id:'a',name:'A',pool},{id:'b',name:'B',pool}];t.matches=generateFixtures(t);const m=t.matches[0];m.ht=[7,0];m.status='half';assert.equal(standings(t,pool)[0].p,0);m.status='final';m.ft=[7,14];assert.equal(standings(t,pool)[0].pts,3);assert.equal(standings(t,pool)[0].id,m.b);m.ft=[14,7];assert.equal(standings(t,pool)[0].id,m.a);assert.equal(standings(t,pool)[0].p,1)})
test('score validation',()=>{assert.throws(()=>validateScore([7,5],[0,5]));assert.throws(()=>validateScore(null,[3.1,4]));assert.throws(()=>validateScore(null,[5,5],true));assert.doesNotThrow(()=>validateScore([7,5],[12,5]))})
test('knockout advances winners',()=>{let t=makeTournament('test',2,'2027-01-01');for(let p of t.pools)for(let i=0;i<2;i++)t.teams.push({id:p.id+i,name:'Team '+i,pool:p.id});t.matches=generateFixtures(t);for(let m of t.matches)Object.assign(m,{status:'final',ft:[21,0]});t.bracket=createBracket(t);assert.equal(t.bracket.length,3);for(let m of t.bracket.filter(m=>m.stage===0))Object.assign(m,{status:'final',ft:[10,0]});progressBracket(t);assert.ok(t.bracket[2].a);assert.ok(t.bracket[2].b);t.bracket[2].status='final';t.bracket[2].ft=[3,7];t.bracket[0].ft=[0,10];progressBracket(t);assert.equal(t.bracket[2].status,'upcoming');assert.equal(t.bracket[2].ft,null)})

import {validateCards,cardsRecorded,fairPlayStatus,upgradeTournament} from './dist/model.js'
function twoPoolCardTournament(){
 const t=makeTournament('Card test',2,'2027-01-01')
 for(const [i,p] of t.pools.entries())for(let j=0;j<2;j++)t.teams.push({id:'team-'+i+'-'+j,name:'Team '+i+'-'+j,pool:p.id})
 t.matches=generateFixtures(t)
 return t
}
test('card counts accumulate only from finalized pool results and corrections replace old counts',()=>{
 const t=twoPoolCardTournament(),m=t.matches[0]
 Object.assign(m,{ht:[7,0],status:'half',cards:{yellow:[1,2],red:[0,1]}})
 assert.equal(standings(t,m.pool).find(r=>r.id===m.a).yc,0)
 Object.assign(m,{ft:[21,7],status:'final'})
 let rows=standings(t,m.pool)
 assert.equal(rows.find(r=>r.id===m.a).yc,1)
 assert.equal(rows.find(r=>r.id===m.b).rc,1)
 m.cards={yellow:[3,0],red:[1,0]}
 rows=standings(t,m.pool)
 assert.equal(rows.find(r=>r.id===m.a).yc,3)
 assert.equal(rows.find(r=>r.id===m.a).rc,1)
 assert.equal(rows.find(r=>r.id===m.b).yc,0)
})
test('optional no-yellow-card bonus is withheld until all pools finish; ranking and correction use it',()=>{
 const t=twoPoolCardTournament(),[m,n]=t.matches
 t.settings.fairPlayEnabled=true;t.settings.fairPlayPoints=3
 Object.assign(m,{status:'final',ft:[21,7],cards:{yellow:[1,0],red:[0,0]}})
 assert.equal(fairPlayStatus(t).ready,false)
 assert.equal(standings(t,m.pool)[0].id,m.a)
 assert.equal(standings(t,m.pool).find(r=>r.id===m.b).bonus,0)
 Object.assign(n,{status:'final',ft:[14,0],cards:{yellow:[0,0],red:[0,0]}})
 assert.equal(fairPlayStatus(t).ready,true)
 assert.equal(standings(t,m.pool)[0].id,m.b)
 assert.equal(standings(t,m.pool)[0].pts,4)
 m.cards.yellow[1]=1
 assert.equal(standings(t,m.pool)[0].id,m.a)
 assert.equal(standings(t,m.pool).find(r=>r.id===m.b).bonus,0)
 t.settings.fairPlayEnabled=false
 assert.equal(standings(t,n.pool).find(r=>r.id===n.a).pts,3)
})
test('red-card exclusion is configurable',()=>{
 const t=twoPoolCardTournament(),m=t.matches[0]
 for(const n of t.matches)Object.assign(n,{status:'final',ft:[21,7],cards:{yellow:[0,0],red:[1,0]}})
 t.settings.fairPlayEnabled=true
 assert.equal(standings(t,m.pool).find(r=>r.id===m.a).bonus,1)
 t.settings.fairPlayExcludeRed=true
 assert.equal(standings(t,m.pool).find(r=>r.id===m.a).bonus,0)
 assert.equal(standings(t,m.pool).find(r=>r.id===m.b).bonus,1)
})
test('legacy results are retained but missing card totals do not qualify as zero cards',()=>{
 const t=twoPoolCardTournament()
 delete t.settings.fairPlayEnabled;delete t.settings.fairPlayPoints;delete t.settings.fairPlayExcludeRed
 for(const m of t.matches){Object.assign(m,{status:'final',ft:[21,7]});delete m.cards}
 upgradeTournament(t)
 assert.equal(t.settings.fairPlayEnabled,false)
 assert.equal(t.settings.fairPlayPoints,1)
 assert.equal(t.matches[0].cards,null)
 t.settings.fairPlayEnabled=true
 assert.equal(fairPlayStatus(t).missing,2)
 assert.equal(fairPlayStatus(t).ready,false)
 assert.equal(standings(t,t.pools[0].id)[0].pts,3)
 assert.equal(standings(t,t.pools[0].id)[0].cardsMissing,1)
 assert.throws(()=>createBracket(t),/Confirm card totals/)
 for(const m of t.matches)m.cards={yellow:[0,0],red:[0,0]}
 assert.equal(fairPlayStatus(t).ready,true)
 assert.equal(standings(t,t.pools[0].id)[0].pts,4)
 assert.equal(createBracket(t).length,3)
})
test('card validation rejects missing, negative and fractional totals',()=>{
 assert.throws(()=>validateCards(null))
 assert.throws(()=>validateCards({yellow:[0,-1],red:[0,0]}))
 assert.throws(()=>validateCards({yellow:[0,0],red:[0,1.5]}))
 assert.throws(()=>validateCards({yellow:[0],red:[0,0]}))
 assert.doesNotThrow(()=>validateCards({yellow:[0,1],red:[2,0]}))
 assert.equal(cardsRecorded({cards:null}),false)
})

import {makeKnockoutPlan,planKey,poolSource,winnerSource,inspectPlan,autoFillPlan,materializePlan,syncPlannedBracket,validPlanShape,sourceLabel} from './dist/model.js'
function plannedTournament(count=4,teamsPerPool=4){
 const t=makeTournament('Planned cup',count,'2027-01-01')
 t.status='published'
 for(const [i,p] of t.pools.entries())for(let j=0;j<teamsPerPool;j++)t.teams.push({id:'p'+i+'-t'+j,name:'Team '+i+'-'+j,pool:p.id})
 t.matches=generateFixtures(t)
 return t
}
function finishPools(t){
 for(const m of t.matches){const a=t.teams.findIndex(z=>z.id===m.a),b=t.teams.findIndex(z=>z.id===m.b);Object.assign(m,{status:'final',ft:a<b?[30+Math.abs(a-b),0]:[0,30+Math.abs(a-b)],cards:{yellow:[0,0],red:[0,0]}})}
}
test('all standard sizes support valid pre-drawn pool positions and match counts',()=>{
 for(const size of [8,16,32]){
  const t=plannedTournament(size/2,2),p=autoFillPlan(t,size);t.knockoutPlan=p
  const info=inspectPlan(t,p);assert.equal(info.valid,true);assert.equal(info.active.length,size-1);assert.equal(info.seeds.length,size)
  assert.equal(validPlanShape(p),true)
  assert.equal(syncPlannedBracket(t),false)
  finishPools(t);assert.equal(syncPlannedBracket(t),true);assert.equal(t.bracket.length,size-1)
 }
})
test('Pool A winner faces Pool C winner in custom quarter-final 1 before team names are known',()=>{
 const t=plannedTournament(),p=autoFillPlan(t,8);t.knockoutPlan=p
 const a=poolSource(t.pools[0].id,1),c=poolSource(t.pools[2].id,1)
 // Swap the existing C1 and QF1 B so all pool seeds stay unique.
 const key=planKey(0,0),old=p.slots[key].b
 for(const [k,slots] of Object.entries(p.slots))for(const side of ['a','b'])if(slots[side]===c)slots[side]=old
 p.slots[key].a=a;p.slots[key].b=c
 assert.equal(inspectPlan(t).valid,true);assert.equal(sourceLabel(t,c,p),'1st · Pool C');assert.equal(syncPlannedBracket(t),false)
 finishPools(t);assert.equal(syncPlannedBracket(t),true)
 const q=t.bracket.find(m=>m.stage===0&&m.seed===0)
 assert.equal(q.a,standings(t,t.pools[0].id)[0].id);assert.equal(q.b,standings(t,t.pools[2].id)[0].id)
})
test('mixed direct-entry layout and byes support six pools (12 teams into a round of 16)',()=>{
 const t=plannedTournament(6,2),p=autoFillPlan(t,16);t.knockoutPlan=p
 const info=inspectPlan(t);assert.equal(info.valid,true);assert.equal(info.seeds.length,12);assert.equal(info.active.length,11);assert.equal(info.active.filter(m=>m.stage===0).length,4)
 assert.equal(info.seeds.filter(m=>m.stage===1).length,4)
 finishPools(t);assert.equal(syncPlannedBracket(t),true)
 const q=t.bracket.find(m=>m.stage===1&&m.sourceA&&m.sourceB)
 const direct=t.bracket.find(m=>m.stage===1&&!m.sourceA&&!m.sourceB)
 assert.ok(q);assert.ok(direct.a&&direct.b)
 const a=t.bracket.find(m=>m.id===q.sourceA)
 Object.assign(a,{status:'final',ft:[21,0]});progressBracket(t);assert.equal(q.a,a.a)
})
test('single direct seed in later-round match remains fixed while earlier winner advances',()=>{
 const t=plannedTournament(3,2),p=autoFillPlan(t,8);t.knockoutPlan=p;assert.equal(inspectPlan(t).valid,true)
 // Have just one feeder and one direct entrant in each semifinal.
 const s0=p.slots[planKey(1,0)],s1=p.slots[planKey(1,1)]
 const seed0=s0.a,seed1=s0.b;const feeder0=s1.a,feeder1=s1.b
 s0.a=seed0;s0.b=feeder0;s1.a=seed1;s1.b=feeder1
 assert.equal(inspectPlan(t).valid,true);finishPools(t);const b=materializePlan(t)
 t.bracket=b;const m=b.find(m=>m.stage===1&&m.seed===0),direct=m.a,feed=b.find(n=>n.id===m.sourceB)
 assert.ok(direct);assert.equal(m.b,null);Object.assign(feed,{status:'final',ft:[0,21]});progressBracket(t);assert.equal(m.a,direct);assert.equal(m.b,feed.b)
})
test('duplicate seeds and winner routes block layout activation; edits and missing pool results do not erase plan',()=>{
 const t=plannedTournament(4,2),p=autoFillPlan(t,8);t.knockoutPlan=p
 p.slots[planKey(0,1)].a=p.slots[planKey(0,0)].a
 assert.match(inspectPlan(t).issues.join(' '),/appears more than once/)
 assert.equal(syncPlannedBracket(t),false)
 t.knockoutPlan=autoFillPlan(t,8)
 t.knockoutPlan.slots[planKey(1,0)].b=winnerSource(0,0)
 assert.match(inspectPlan(t).issues.join(' '),/feeds more than one slot/)
 assert.equal(syncPlannedBracket(t),false)
 t.knockoutPlan=autoFillPlan(t,8);finishPools(t);t.matches[0].status='half'
 assert.equal(syncPlannedBracket(t),false);assert.ok(t.knockoutPlan)
 t.matches[0].status='final';assert.equal(syncPlannedBracket(t),true)
})
test('fair-play eligibility is respected when materializing a custom layout',()=>{
 const t=plannedTournament(4,2);t.knockoutPlan=autoFillPlan(t,8);finishPools(t);t.settings.fairPlayEnabled=true;t.matches[0].cards=null
 assert.throws(()=>materializePlan(t),/card totals/);t.matches[0].cards={yellow:[0,0],red:[0,0]}
 assert.equal(syncPlannedBracket(t),true)
})

import {THEMES,defaultTheme,normalizeTheme,themeVariables,contrast,validTheme,themeMatches} from './dist/theme.js'
test('appearance preferences migrate safely and are independent per tournament',()=>{
 const a=makeTournament('A',2,'2027-01-01'),b=makeTournament('B',2,'2027-01-01')
 assert.deepEqual(a.theme,defaultTheme())
 a.theme.primary='#123abc'
 assert.equal(b.theme.primary,defaultTheme().primary)
 const raw=JSON.parse(JSON.stringify(a))
 upgradeTournament(raw)
 assert.equal(raw.theme.primary,'#123abc')
 delete raw.theme
 upgradeTournament(raw)
 assert.deepEqual(raw.theme,defaultTheme())
 assert.deepEqual(normalizeTheme({primary:'bad',accent:'#80E7DF'}),{...defaultTheme(),accent:'#80e7df'})
 assert.equal(validTheme({primary:'bad'}),false)
 assert.equal(themeMatches(defaultTheme(),THEMES[0]),true)
})
test('all palettes and extreme custom colours preserve readable text contrast',()=>{
 for(const theme of [...THEMES,{primary:'#ffffff',accent:'#333333',canvas:'#000000'},{primary:'#ffff00',accent:'#888888',canvas:'#020202'},{primary:'#000000',accent:'#000000',canvas:'#ffffff'}]){
  const v=themeVariables(theme)
  assert.ok(contrast(v['--green'],'#ffffff')>=5)
  assert.ok(contrast(v['--accent'],v['--forest'])>=4.5)
  assert.ok(contrast(v['--accent'],v['--brand-ink'])>=4.5)
  assert.ok(contrast(v['--ink'],v['--paper'])>=4.5)
 }
})

import {groundTargets,groundSettings} from './dist/model.js'
test('main ground receives weighted match allocations across three grounds without clashes',()=>{
 const t=sampleTournament()
 Object.assign(t.settings,{grounds:3,groundAllocation:'main',mainGround:2,mainGroundWeight:2})
 const matches=generateFixtures(t);t.matches=matches
 assert.equal(matches.length,24)
 assert.deepEqual(groundTargets(t.settings,24),[6,12,6])
 assert.deepEqual([1,2,3].map(g=>matches.filter(m=>m.ground===g).length),[6,12,6])
 assert.equal(conflicts(t).length,0)
 assert.equal(new Set(matches.map(m=>[m.a,m.b].sort().join(':'))).size,24)
})
test('weighted grounds support short schedules, alternate main grounds and multiple days',()=>{
 const t=sampleTournament()
 Object.assign(t.settings,{grounds:3,groundAllocation:'main',mainGround:3,mainGroundWeight:3,start:'08:00',end:'09:00'})
 t.matches=generateFixtures(t)
 const counts=[1,2,3].map(g=>t.matches.filter(m=>m.ground===g).length)
 assert.deepEqual(counts,groundTargets(t.settings,t.matches.length))
 assert.ok(counts[2]>counts[0]&&counts[2]>counts[1])
 assert.ok(new Set(t.matches.map(m=>m.date)).size>1)
 assert.equal(conflicts(t).length,0)
 assert.deepEqual(groundTargets({grounds:3,groundAllocation:'main',mainGround:1,mainGroundWeight:2},3),[2,1,0])
})
test('legacy settings default to existing available-ground scheduling; one ground is valid',()=>{
 const t=sampleTournament()
 const original=structuredClone(t.matches)
 delete t.settings.mainGround;delete t.settings.groundAllocation;delete t.settings.mainGroundWeight
 upgradeTournament(t)
 assert.deepEqual(t.matches,original)
 assert.deepEqual(groundSettings(t.settings),{groundAllocation:'available',mainGround:1,mainGroundWeight:2})
 Object.assign(t.settings,{grounds:1,groundAllocation:'main',mainGround:2})
 upgradeTournament(t)
 assert.equal(t.settings.groundAllocation,'available')
 t.matches=generateFixtures(t)
 assert.ok(t.matches.every(m=>m.ground===1));assert.equal(conflicts(t).length,0)
})
test('all supported ground counts and weights have valid allocation totals',()=>{
 for(let grounds=2;grounds<=12;grounds++)for(let mainGround=1;mainGround<=grounds;mainGround++)for(const weight of [2,4,10])for(const count of [0,1,2,3,4,9,24,100,32640]){
  const targets=groundTargets({grounds,groundAllocation:'main',mainGround,mainGroundWeight:weight},count)
  assert.equal(targets.length,grounds)
  assert.equal(targets.reduce((a,b)=>a+b,0),count)
  assert.ok(targets.every(v=>Number.isInteger(v)&&v>=0))
  if(count)assert.ok(targets.every((v,i)=>i===mainGround-1||targets[mainGround-1]>v))
 }
})

import {SCORING_TYPES,validateScoringEvents,scoringEventTotals} from './dist/model.js'
test('scoring event recordings retain individual scorers, penalty tries, and points',()=>{
 const t=sampleTournament(),m=t.matches[0]
 const events=[
  {team:m.a,type:'try',playerName:'Test player',jersey:'07',period:'first'},
  {team:m.a,type:'conversion',playerName:'Kicker',jersey:'10',period:'first'},
  {team:m.b,type:'penalty',playerName:'',jersey:'8',period:'second'},
  {team:m.b,type:'penalty-try',playerName:'',jersey:'',period:'second'}
 ]
 assert.equal(validateScoringEvents(events,m),events)
 assert.deepEqual(scoringEventTotals(m,events),[7,10])
 const official=m.ft.slice(),rank=standings(t,m.pool)
 m.scoringEvents=events
 const stored=JSON.parse(JSON.stringify(t));upgradeTournament(stored)
 assert.deepEqual(stored.matches[0].scoringEvents,events)
 assert.deepEqual(stored.matches[0].ft,official)
 assert.deepEqual(standings(stored,m.pool),rank)
})
test('scorer validation rejects incorrect teams, types, jersey numbers and credited penalty tries',()=>{
 const t=sampleTournament(),m=t.matches[0],valid={team:m.a,type:'try',playerName:'Player',jersey:'5',period:''}
 assert.doesNotThrow(()=>validateScoringEvents([valid],m))
 for(const invalid of [{...valid,team:'unknown'},{...valid,type:'toString'},{...valid,type:'invalid'},{...valid,jersey:'-1'},{...valid,jersey:'1.5'},{...valid,period:'third'},{...valid,playerName:'',jersey:''},{...valid,type:'penalty-try'}])assert.throws(()=>validateScoringEvents([invalid],m))
 assert.doesNotThrow(()=>validateScoringEvents([],m))
})
test('legacy result has no scorer records and existing scores remain unchanged',()=>{
 const t=sampleTournament(),m=t.matches[0],old=structuredClone(m)
 delete m.scoringEvents;upgradeTournament(t)
 assert.deepEqual(m.scoringEvents,[])
 assert.deepEqual(m,old)
})
test('knockout scorer records clear only when the match participants change',()=>{
 const t=makeTournament('Test',2,'2027-01-01')
 for(const [i,p] of t.pools.entries())for(let j=0;j<2;j++)t.teams.push({id:'new-'+i+'-'+j,name:'Team '+i+'-'+j,pool:p.id})
 t.matches=generateFixtures(t);for(let m of t.matches)Object.assign(m,{status:'final',ft:[21,0]})
 t.bracket=createBracket(t)
 for(let m of t.bracket.filter(m=>m.stage===0))Object.assign(m,{status:'final',ft:[10,0]})
 progressBracket(t)
 const final=t.bracket.find(m=>m.stage===1)
 final.scoringEvents=[{team:final.a,type:'try',playerName:'Player',jersey:'1',period:'first'}]
 progressBracket(t);assert.equal(final.scoringEvents.length,1)
 t.bracket[0].ft=[0,10];progressBracket(t)
 assert.deepEqual(final.scoringEvents,[]);assert.equal(final.ft,null)
})

import {scoringScorePreview,calculateScoringScores} from './dist/model.js'
test('auto score preview calculates live half-time and cumulative full-time totals from scoring events',()=>{
 const t=sampleTournament(),m=t.matches[0]
 const events=[
  {team:m.a,type:'try',playerName:'Player A',jersey:'7',period:'first'},
  {team:m.a,type:'conversion',playerName:'Player B',jersey:'10',period:'first'},
  {team:m.b,type:'penalty',playerName:'Player C',jersey:'9',period:'first'},
  {team:m.b,type:'penalty-try',playerName:'',jersey:'',period:'second'},
  {team:m.a,type:'try',playerName:'Player A',jersey:'7',period:'extra'}
 ]
 assert.deepEqual(calculateScoringScores(m,events),{ht:[7,3],ft:[12,10],missingPeriods:0})
 assert.deepEqual(calculateScoringScores(m,events.slice(0,3)).ft,[7,3])
 assert.deepEqual(calculateScoringScores(m,[]),{ht:[0,0],ft:[0,0],missingPeriods:0})
 const edited=events.map((e,i)=>i===0?{...e,team:m.b,type:'penalty'}:e)
 assert.deepEqual(calculateScoringScores(m,edited),{ht:[2,6],ft:[7,13],missingPeriods:0})
})
test('auto calculation requires known event periods and valid individual scorers',()=>{
 const m=sampleTournament().matches[0],event={team:m.a,type:'try',playerName:'',jersey:'',period:''}
 assert.deepEqual(scoringScorePreview(m,[event]),{ht:null,ft:[5,0],missingPeriods:1})
 assert.throws(()=>calculateScoringScores(m,[event]),/player name or jersey/)
 const named={...event,playerName:'Player'}
 assert.throws(()=>calculateScoringScores(m,[named]),/Select a period/)
 assert.deepEqual(calculateScoringScores(m,[{...named,period:'first'}]),{ht:[5,0],ft:[5,0],missingPeriods:0})
})
test('auto score preference persists locally and old matches remain manual without changing results',()=>{
 const t=sampleTournament(),m=t.matches[0],original=m.ft.slice()
 delete m.autoScoreFromEvents
 upgradeTournament(t);assert.equal(m.autoScoreFromEvents,false);assert.deepEqual(m.ft,original)
 m.autoScoreFromEvents=true
 m.scoringEvents=[{team:m.a,type:'try',playerName:'Test',jersey:'4',period:'first'}]
 const restored=JSON.parse(JSON.stringify(t));upgradeTournament(restored)
 assert.equal(restored.matches[0].autoScoreFromEvents,true)
 assert.deepEqual(restored.matches[0].ft,original)
})

import {completedResults,latestResultsFeed,resultCardHTML,finalizeMatch,validConfirmationTime} from './dist/results.js'
const resultTime=n=>new Date(Date.UTC(2026,11,23,0,n)).toISOString()
test('full-time summary only contains valid confirmed matches, including 0–0 and optional half time',()=>{
 const t=sampleTournament()
 assert.equal(completedResults(t).length,6)
 const match=t.matches[6];match.ft=[0,0] // unsaved/unconfirmed score is not a result
 assert.equal(completedResults(t).length,6)
 finalizeMatch(match,{ft:[0,0],ht:null},resultTime(1))
 const row=completedResults(t)[0]
 assert.equal(row.id,match.id);assert.deepEqual(row.fullTime,[0,0]);assert.equal(row.halfTime,null)
 assert.match(resultCardHTML(row),/HT not recorded/)
 assert.match(resultCardHTML(row),/FULL TIME/)
 match.status='upcoming';match.ft=null;match.resultConfirmedAt=null
 assert.equal(completedResults(t).length,6)
})
test('latest feed caps at ten and follows actual confirmation order, not fixture number; corrections do not move results',()=>{
 const t=sampleTournament()
 for(let i=0;i<12;i++)finalizeMatch(t.matches[18-i],{ft:[21,i],ht:[7,0]},resultTime(i+1))
 const all=completedResults(t),feed=latestResultsFeed(t)
 assert.equal(all.length,18);assert.equal(feed.results.length,10)
 assert.deepEqual(feed.results.map(r=>r.id),t.matches.slice(7,17).map(m=>m.id))
 assert.equal(feed.schemaVersion,1);assert.equal(feed.tournament.id,t.id)
 assert.equal('order' in feed.results[0],false)
 const corrected=t.matches[9],time=corrected.resultConfirmedAt
 finalizeMatch(corrected,{ft:[24,2]},resultTime(30))
 assert.equal(corrected.resultConfirmedAt,time)
 assert.deepEqual(latestResultsFeed(t).results.find(r=>r.id===corrected.id).fullTime,[24,2])
 assert.equal(latestResultsFeed(t).results[0].id,t.matches[7].id)
})
test('legacy results use reverse fixture order; match numbers, names and score data are retained safely',()=>{
 const t=sampleTournament();const legacy=t.matches[5];delete legacy.resultConfirmedAt
 upgradeTournament(t);assert.equal(legacy.resultConfirmedAt,null);assert.equal(completedResults(t)[0].id,legacy.id)
 t.teams.find(x=>x.id===legacy.a).name='<script>alert(1)</script>'
 const row=completedResults(t)[0],html=resultCardHTML(row)
 assert.equal(row.match,'Match 6');assert.ok(html.includes('&lt;script&gt;'));assert.ok(!html.includes('<script>'))
 assert.match(html,/\bHT\b/);assert.equal(validConfirmationTime(resultTime(1)),true);assert.equal(validConfirmationTime('invalid'),false)
 assert.equal(latestResultsFeed(null).results.length,0)
})
test('knockout results appear with stage labels, and invalidated downstream matches disappear',()=>{
 const t=twoPoolCardTournament()
 t.matches.forEach((m,i)=>finalizeMatch(m,{ft:[21,0],ht:null},resultTime(i+1)))
 t.bracket=createBracket(t)
 t.bracket.filter(m=>m.stage===0).forEach((m,i)=>finalizeMatch(m,{ft:[14,0]},resultTime(i+3)))
 progressBracket(t);const final=t.bracket.find(m=>m.stage===1)
 finalizeMatch(final,{ft:[10,3]},resultTime(5))
 assert.equal(completedResults(t)[0].match,'Final')
 assert.equal(completedResults(t)[0].kind,'knockout')
 assert.equal(completedResults(t).length,5)
 t.bracket[0].ft=[0,14];progressBracket(t)
 assert.equal(final.resultConfirmedAt,null);assert.equal(completedResults(t).length,4)
 assert.ok(!latestResultsFeed(t).results.some(r=>r.id===final.id))
})
