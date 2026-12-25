'use strict';
(()=>{
 const form=document.getElementById('contact-form');
 if(!form)return;
 const button=document.getElementById('contact-submit'),status=document.getElementById('contact-status');
 let sending=false;
 const feedback=(code,ok)=>{status.textContent=form.dataset[code]||form.dataset.mail_unavailable;status.dataset.state=ok?'success':'error';};
 form.addEventListener('submit',async event=>{
  event.preventDefault();
  if(sending||!form.reportValidity())return;
  sending=true;seoButtonLoading(button,true);status.textContent='';delete status.dataset.state;
  try{
   const body=Object.fromEntries(new FormData(form));
   body.lang=document.documentElement.lang;
   const response=await fetch('/contact.php',{method:'POST',headers:{'Content-Type':'application/json'},credentials:'same-origin',body:JSON.stringify(body)});
   const data=await response.json();
   if(response.ok&&data.ok===true&&data.code==='sent'){form.reset();feedback('sent',true);}
   else feedback(['invalid','slow_down','mail_unavailable'].includes(data.code)?data.code:'mail_unavailable',false);
  }catch{feedback('mail_unavailable',false);}
  finally{sending=false;seoButtonLoading(button,false);}
 });
})();
