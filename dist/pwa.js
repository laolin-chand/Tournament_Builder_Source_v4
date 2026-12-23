// Optional installation and offline controls; tournament storage remains in app.js.
const installButton=document.querySelector('#install-app')
const installDialog=document.querySelector('#install-dialog')
const connection=document.querySelector('#app-connection')
const connectionLabel=document.querySelector('#connection-label')
const standalone=()=>matchMedia('(display-mode: standalone)').matches||navigator.standalone===true
let pendingPrompt=null,offlineReady=false,registrationError=false
function updateStatus(){
 const online=navigator.onLine
 connection.dataset.state=offlineReady?'ready':online?'waiting':'offline'
 connectionLabel.textContent=offlineReady?(online?'Offline ready':'Offline • ready to manage'):online?(registrationError?'Offline setup unavailable':'Preparing offline access…'):'Offline • setup not completed'
 installButton.hidden=standalone()
}
function installGuide(){
 const ua=navigator.userAgent
 const appleMobile=/iPad|iPhone|iPod/i.test(ua)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1)
 const appleDesktop=/Mac/i.test(navigator.platform)&&!appleMobile
 const android=/Android/i.test(ua)
 const steps=appleMobile?[
  'Open this page in Safari.',
  'Tap Share (or the Page menu, then Share), then Add to Home Screen.',
  'Enable Open as Web App if offered, then tap Add.'
 ]:android?[
  'Open the site in Chrome.',
  'Tap the browser menu, then Install and create shortcut or Add to Home screen.',
  'Choose Install and follow the prompts.'
 ]:appleDesktop?[
  'In Safari (macOS Sonoma or newer), choose File → Add to Dock.',
  'In Chrome or Edge, use the install icon in the address bar or the browser’s install app menu.',
  'Confirm the installation.'
 ]:[
  'Open the site in Chrome or Microsoft Edge.',
  'Use the install icon in the address bar, or choose Install page as app / Apps → Install this site as an app from the browser menu.',
  'Confirm, then open Tournament Builder from your Start menu or app launcher.'
 ]
 const list=document.createElement('ol')
 steps.forEach(step=>{const li=document.createElement('li');li.textContent=step;list.append(li)})
 document.querySelector('#install-instructions').replaceChildren(list)
 document.querySelector('#install-intro').textContent='Use your browser’s installation option to add Tournament Builder to your device.'
 if(!installDialog.open)installDialog.showModal()
}
window.addEventListener('beforeinstallprompt',event=>{
 event.preventDefault();pendingPrompt=event;updateStatus()
})
window.addEventListener('appinstalled',()=>{pendingPrompt=null;installButton.hidden=true;if(installDialog.open)installDialog.close()})
matchMedia('(display-mode: standalone)').addEventListener?.('change',updateStatus)
window.addEventListener('online',updateStatus)
window.addEventListener('offline',updateStatus)
installButton.addEventListener('click',async()=>{
 if(pendingPrompt){
  const prompt=pendingPrompt;pendingPrompt=null
  try{await prompt.prompt();const result=await prompt.userChoice;if(result.outcome==='accepted'){installButton.hidden=true;return}}catch{}
 }else installGuide()
})
document.querySelector('#install-close').addEventListener('click',()=>installDialog.close())
document.querySelector('#install-done').addEventListener('click',()=>installDialog.close())
function hideLaunch(){document.querySelector('#app-launch')?.setAttribute('hidden','')}
document.addEventListener('tournament-builder-ready',hideLaunch,{once:true})
// The app can still be used normally if a browser does not support service workers.
async function startOffline(){
 if(!('serviceWorker' in navigator)||!window.isSecureContext){registrationError=true;updateStatus();return}
 try{
  const registration=await navigator.serviceWorker.register('./sw.js',{scope:'./',updateViaCache:'none'})
  const syncControl=()=>{offlineReady=Boolean(navigator.serviceWorker.controller);updateStatus()}
  navigator.serviceWorker.addEventListener('controllerchange',syncControl)
  syncControl()
  await navigator.serviceWorker.ready
  syncControl()
  if(registration.waiting){connection.title='An app update is ready. Close all Tournament Builder windows, then reopen to use it.'}
  registration.addEventListener('updatefound',()=>{
   const worker=registration.installing
   worker?.addEventListener('statechange',()=>{
    if(worker.state==='installed'&&navigator.serviceWorker.controller){connection.title='An app update is ready. Close all Tournament Builder windows and reopen to use it.'}
    if(worker.state==='redundant'&&!navigator.serviceWorker.controller){registrationError=true;updateStatus()}
   })
  })
 }catch(error){registrationError=true;updateStatus();console.warn('Tournament Builder offline setup:',error)}
}
updateStatus();startOffline()

// An error in the tournament module must not leave the launch artwork permanently on screen.
setTimeout(()=>{
 const launch=document.querySelector('#app-launch')
 if(launch&&!launch.hidden){launch.querySelector('p').textContent='Unable to start. Reconnect and reload the page.'}
},12000)
