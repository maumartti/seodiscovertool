'use strict';
// No optional measurement before an explicit, persisted choice.
// Read the cookie on every event, including after another tab changes it.
(()=>{
 const COOKIE='SDT_PRIVACY', VERSION='v1', TTL=180*86400;
 let busy=false, failClosed=false;
 function choice(){
  try{
   const raw=document.cookie.split(';').map(s=>s.trim()).find(s=>s.startsWith(COOKIE+'='))?.slice(COOKIE.length+1)||'';
   const parts=raw.split('.');
   if(parts.length!==4||parts[0]!==VERSION||!['accept','reject'].includes(parts[1])||!/^\d{1,12}$/.test(parts[2])||!/^([a-f0-9]{64})$/.test(parts[3]))return null;
   const now=Math.floor(Date.now()/1000),at=Number(parts[2]);
   if(at<=0||at>now+300||at+TTL<=now)return null;
   return parts[1];
  }catch{return null}
 }
 function analyticsAllowed(){return !busy&&!failClosed&&choice()==='accept'}
 globalThis.SEOPrivacy={analyticsAllowed};
 const panel=document.getElementById('privacy-banner');
 if(!panel)return;
 const error=document.getElementById('privacy-error'),title=document.getElementById('privacy-title');
 const buttons=Array.from(panel.querySelectorAll('[data-cookie-choice]'));
 let originalFocus=null;
 // Keep the bottom of every page reachable above the fixed strip, including
 // while translated text wraps or the cookie details are expanded.
 function reserveSpace(){
  const height=panel.hidden?0:Math.ceil(panel.getBoundingClientRect?.().height||0);
  document.documentElement?.style?.setProperty('--privacy-banner-height',height+'px');
 }
 if(typeof ResizeObserver==='function')new ResizeObserver(reserveSpace).observe(panel);
 globalThis.addEventListener?.('resize',reserveSpace);
 function show(focus=false){
  panel.hidden=false;reserveSpace();
  const current=choice();
  for(const button of buttons)button.setAttribute('aria-pressed',String(current===button.dataset.cookieChoice));
  if(focus){originalFocus=document.activeElement;title?.focus()}
 }
 function hide(){
  panel.hidden=true;error.hidden=true;reserveSpace();
  if(originalFocus){originalFocus.focus?.();originalFocus=null}
 }
 function clearChoice(){
  // Revoke the old acceptance synchronously before waiting for the server.
  try{document.cookie=COOKIE+'=; Max-Age=0; Path=/; Secure; SameSite=Lax'}catch{}
 }
 async function save(decision){
  if(busy||!['accept','reject'].includes(decision))return;
  busy=true;failClosed=true;error.hidden=true;
  clearChoice();
  buttons.forEach(b=>{b.disabled=true;b.setAttribute('aria-busy','true')});
  try{
   const res=await fetch('/privacy-preferences.php',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({choice:decision}),credentials:'same-origin',cache:'no-store'});
   const data=await res.json();
   if(!res.ok||data.ok!==true||data.choice!==decision||data.version!==VERSION||choice()!==decision)throw Error('Preference was not saved');
   failClosed=false;
   hide();
  }catch{
   clearChoice();error.hidden=false;show();
  }finally{
   busy=false;
   buttons.forEach(b=>{b.disabled=false;b.removeAttribute('aria-busy')});
  }
 }
 for(const b of buttons)b.addEventListener('click',()=>save(b.dataset.cookieChoice));
 for(const b of document.querySelectorAll('[data-cookie-settings]'))b.addEventListener('click',()=>show(true));
 if(choice()===null)show();
})();
