'use strict';
(()=>{
 const root=document.getElementById('paddle-checkout');if(!root)return;
 const $=id=>document.getElementById(id), start=$('paddle-start'), portal=$('paddle-portal'), status=$('paddle-status');
 const setStatus=(key)=>{status.textContent=root.dataset[key];};
 let config, sdk, busy=false, polling=false;
 const request=async(action,post=false)=>{
  const res=await fetch('/paddle.php?action='+encodeURIComponent(action),{method:post?'POST':'GET',credentials:'same-origin',cache:'no-store',...(post?{headers:{'Content-Type':'application/json'},body:'{}'}:{})});
  const d=await res.json();if(!res.ok||!d.ok)throw Error('billing_unavailable');return d;
 };
 function render(d){
  portal.hidden=!d.can_manage;
  if(d.state==='completed'||d.state==='cancelled'&&d.paid_until>Date.now()/1000){
   start.hidden=true;
   if(d.paid_until>Date.now()/1000){setStatus(config.environment==='sandbox'?'testDone':'done');return;}
   setStatus('verifying');return;
  }
  if(['creating','unknown'].includes(d.state)){start.hidden=true;setStatus('verifying');return;}
  start.hidden=false;status.textContent='';
 }
 async function poll(){
  if(polling)return;polling=true;start.hidden=true;setStatus('pending');
  for(let i=0;i<6;i++){
   await new Promise(r=>setTimeout(r,3000));
   try{const d=await request(i===1||i===4?'confirm':'status',i===1||i===4);if(d.state==='completed'&&d.paid_until>Date.now()/1000){render(d);polling=false;return;}}catch{}
  }
  setStatus('verifying');polling=false;
 }
 function loadSDK(){
  if(sdk)return sdk;
  sdk=new Promise((resolve,reject)=>{
   const script=document.createElement('script');script.src='https://cdn.paddle.com/paddle/v2/paddle.js';script.async=true;
   script.onerror=()=>reject(Error('sdk'));
   script.onload=()=>{
    try{
     if(config.environment==='sandbox')Paddle.Environment.set('sandbox');
     Paddle.Initialize({token:config.client_token,eventCallback:event=>{
      if(event.name==='checkout.completed')poll();
      if(event.name==='checkout.loaded')status.textContent='';
      if(event.name==='checkout.error')setStatus('unavailable');
     }});
     resolve();
    }catch(e){reject(e);}
   };
   document.head.append(script);
  });return sdk;
 }
 start.addEventListener('click',async()=>{
  if(busy)return;busy=true;seoButtonLoading(start,true);
  try{
   await loadSDK();
   const d=await request('start',true);
   if(d.state!=='open'||!d.transaction_id){render(d);return;}
   start.hidden=true;setStatus('pending');
   Paddle.Checkout.open({transactionId:d.transaction_id,customer:{email:config.email},settings:{
    displayMode:'inline',frameTarget:'paddle-payment-frame',frameInitialHeight:'480',
    frameStyle:'width:100%;min-width:312px;background-color:transparent;border:none;',
    locale:document.documentElement.lang,showAddDiscounts:false,showAddTaxId:true
   }});
  }catch{setStatus('unavailable');start.hidden=false;}
  finally{busy=false;seoButtonLoading(start,false);}
 });
 portal.addEventListener('click',async()=>{
  seoButtonLoading(portal,true);
  try{const d=await request('portal',true);const u=new URL(d.url);if(u.protocol!=='https:'||!/(^|\.)paddle\.(com|net)$/.test(u.hostname))throw Error();location.assign(u.href);}
  catch{setStatus('unavailable');}finally{seoButtonLoading(portal,false);}
 });
 (async()=>{try{config=await request('status');$('paddle-test').hidden=config.environment!=='sandbox';render(config);if(config.state==='open'){try{render(await request('confirm',true));}catch{}}}catch{setStatus('unavailable');}})();
})();
