'use strict';
// One session-level page view and throttled real user activity. Never poll idle tabs.
(()=>{
 if(typeof window==='undefined'||!document.addEventListener)return;
 let last=0,ready=false;
 function record(event){
  if(!ready||document.visibilityState==='hidden')return;
  const now=Date.now();
  if(event==='activity'&&now-last<60000)return;
  last=now;
  fetch('/account.php',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'activity',event,path:location.pathname}),keepalive:true,credentials:'same-origin'}).catch(()=>{});
 }
 const start=()=>{ready=true;record('pageview')};
 Promise.resolve(globalThis.SEOAccountReady).then(start,start);
 for(const event of ['pointerdown','keydown','scroll','touchstart'])document.addEventListener(event,()=>record('activity'),{passive:true});
 document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')record('activity')});
})();
