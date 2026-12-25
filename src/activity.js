'use strict';
// Count only visible pages with genuine browser input. A load, focus change or
// programmatic scroll alone is not evidence of a person.
(()=>{
 if(typeof window==='undefined'||!document.addEventListener||globalThis.navigator?.webdriver===true)return;
 let last=0,ready=false,recorded=false,pending=null;
 function record(input){
  if(document.visibilityState!=='visible'||globalThis.SEOPrivacy?.analyticsAllowed()!==true)return;
  if(!ready){pending=input;return}
  const now=Date.now();
  if(recorded&&now-last<60000)return;
  const event=recorded?'human_activity':'human_pageview';
  recorded=true;last=now;
  fetch('/account.php',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'activity',event,input,path:location.pathname}),keepalive:true,credentials:'same-origin'}).catch(()=>{});
 }
 const start=()=>{ready=true;if(pending){record(pending);pending=null}};
 Promise.resolve(globalThis.SEOAccountReady).then(start,start);
 for(const type of ['pointerdown','keydown','wheel','touchstart']){
  document.addEventListener(type,event=>{if(event.isTrusted===true&&!event.target?.closest?.('#privacy-banner,[data-cookie-settings]'))record(type)},{passive:true});
 }
})();
