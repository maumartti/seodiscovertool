'use strict';
(()=>{
 const lang=document.documentElement.lang,dict=globalThis.SEO_TRANSLATIONS||{}, tr=(en,es)=>lang==='es'?es:dict[en]??en, $=id=>document.getElementById(id);
 const escape=x=>String(x??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'","&#39;");
 const base=(lang==='en'?'':'/'+lang)+'/account/',page=$('account-card'),params=new URLSearchParams(location.search);
 const returnPath=()=>{let raw=params.get('return');if(!raw)return base;try{let u=new URL(raw,location.origin);return u.origin===location.origin&&!raw.startsWith('//')?u.pathname+u.search:base}catch{return base}};
 const accountLink=base+'?'+new URLSearchParams({return:location.pathname+location.search});
 const registerLink=base+'?'+new URLSearchParams({register:'1',return:location.pathname+location.search});
 const roleText=r=>({admin:tr('Administrator','Administrador'),free:tr('Free','Gratis'),pro:'Pro',pending:tr('Pending approval','Pendiente de aprobación'),blocked:tr('Blocked','Bloqueado')}[r]||'—');
 const messages={
  google_unavailable:tr('Google sign-in has not been configured yet.','El acceso con Google aún no está configurado.'),
  google_failed:tr('Google sign-in could not be completed. Try again.','No se pudo iniciar sesión con Google. Intenta nuevamente.'),
  account_exists:tr('An account with this email already exists. Sign in with your original method.','Ya existe una cuenta con este correo. Entra con tu método original.'),
  verified:tr('Email verified. Free access is activated when a launch spot is available.','Correo verificado. El acceso gratis se activa cuando hay un lugar disponible.'),
  verify_failed:tr('This verification link is invalid or expired.','Este enlace de verificación no es válido o venció.'),
  invalid_registration:tr('Check your name, email and password (12–72 bytes).','Revisa nombre, correo y contraseña (12–72 bytes).'),
  bad_login:tr('Email or password is incorrect.','El correo o la contraseña son incorrectos.'),
  slow_down:tr('Too many attempts. Try again later.','Demasiados intentos. Intenta más tarde.'),
  unverified:tr('Email verification is required before approval.','Debes verificar el correo antes de aprobar la cuenta.'),
  cohort_full:tr('The first 50 free accounts have been activated.','Ya se activaron las primeras 50 cuentas gratis.'),
  setup_incomplete:tr('Account service is not configured yet.','El servicio de cuentas aún no está configurado.'),
  other:tr('Unable to complete the request. Try again.','No se pudo completar la solicitud. Intenta otra vez.')
 };
 const status=(s,error=false)=>{if($('account-status')){$('account-status').textContent=s;$('account-status').className=error?'notice error':'subtle'}};
 async function call(action,payload=null){
  const response=await fetch('/account.php'+(payload===null?'?action='+encodeURIComponent(action):''),payload===null?{cache:'no-store'}:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,lang,...payload})});
  let data;try{data=await response.json()}catch{throw Error(messages.setup_incomplete)}
  if(!response.ok||!data.ok)throw Error(messages[data.error]||messages.other);return data;
 }
 function nav(user,guest=null){
  globalThis.SEOAccount=user;globalThis.SEOGuest=guest;
  const limit=$('limit');if(limit){for(const option of limit.options)option.textContent=option.value+((!user||user.role==='free')&&Number(option.value)>20?' · Pro':'');if((!user||user.role==='free')&&Number(limit.value)>20)limit.value='20';}
  if($('account-nav')){$('account-nav').href=user?base:accountLink;$('account-nav').textContent=user?tr('My account','Mi cuenta'):tr('Sign in','Iniciar sesión')}
  const notice=$('tool-account');if(!notice)return;
  if(!user){
   const remaining=guest?.remaining??2;
   notice.querySelector('span').textContent=remaining>0?tr('Free trial searches remaining','Consultas de prueba restantes')+': '+remaining+' / 2 · '+tr('No account needed','Sin necesidad de cuenta'):tr('Create a free account to unlock 7 daily searches.','Crea una cuenta gratis para desbloquear 7 consultas diarias.');
   notice.querySelector('a').href=registerLink;notice.querySelector('a').textContent=tr('Create free account','Crear cuenta gratis')+' →';return
  }
  const allowed=['admin','pro','free'].includes(user.role);
  notice.querySelector('span').textContent=!allowed?tr('Your account is awaiting verification or approval.','Tu cuenta está pendiente de verificación o aprobación.'):user.role==='admin'?tr('Administrator access · All tools','Acceso de administrador · Todas las herramientas'):roleText(user.role)+' · '+tr('Today','Hoy')+': '+user.used_today+' / '+user.daily_limit;
  notice.querySelector('a').href=base;notice.querySelector('a').textContent=tr('My account','Mi cuenta')+' →';
 }
 async function adminPanel(){
  const panel=$('admin-panel');if(!panel)return;
  panel.hidden=false;
  try{
   const {users}=await call('users');
   const button=(label,row,op)=>'<button type="button" class="button secondary small" data-user="'+row.id+'" data-operation="'+op+'">'+escape(label)+'</button>';
   panel.innerHTML='<div class="resulthead"><h2>'+escape(tr('Manage users','Gestionar usuarios'))+'</h2><span class="pill">'+users.length+' '+escape(tr('Accounts','Cuentas'))+'</span></div><p class="subtle">'+escape(tr('Verified users get automatic Free access while launch spots are available. Pro access is assigned manually; billing is not enabled.','Los usuarios verificados reciben acceso Free automáticamente mientras haya lugares disponibles. Pro se asigna manualmente; los cobros no están habilitados.'))+'</p><div class="tablewrap"><table><thead><tr><th>'+escape(tr('Full name','Nombre completo'))+'</th><th>Email</th><th>'+escape(tr('Status','Estado'))+'</th><th>'+escape(tr('Marketing consent','Consentimiento de marketing'))+'</th><th>'+escape(tr('Actions','Acciones'))+'</th></tr></thead><tbody>'+users.map(r=>'<tr><td>'+escape(r.name)+'</td><td>'+escape(r.email)+'</td><td>'+escape(roleText(r.role))+(r.verified?' ✓':'')+(r.pro_requested?'<br><span class="pill amber">'+escape(tr('Pro requested','Solicitó Pro'))+'</span>':'')+'</td><td>'+(r.marketing?'✓':'—')+'</td><td>'+(r.role==='admin'?'—':(r.verified&&!r.approved?button(tr('Approve','Aprobar'),r,'approve'):'')+(r.verified&&r.approved?button(r.plan==='pro'?tr('Set Free','Asignar Free'):tr('Set Pro','Asignar Pro'),r,r.plan==='pro'?'free':'pro'):'')+button(r.blocked?tr('Unblock','Desbloquear'):tr('Block','Bloquear'),r,r.blocked?'unblock':'block'))+'</td></tr>').join('')+'</tbody></table></div>';
   panel.querySelectorAll('[data-operation]').forEach(b=>b.addEventListener('click',async()=>{b.disabled=true;try{await call('manage',{id:Number(b.dataset.user),operation:b.dataset.operation});await adminPanel()}catch(e){status(e.message,true);b.disabled=false}}));
  }catch(e){panel.textContent=e.message}
 }
 function render(user,google=true,guest=null){
  nav(user,guest);if(!page)return;
  $('account-guest').hidden=!!user;$('account-signed').hidden=!user;
  if(!user){const g=$('google-signin');g.href='/account.php?'+new URLSearchParams({action:'google',lang,return:returnPath()});g.hidden=!google;return}
  const pending=user.role==='pending',active=['admin','pro','free'].includes(user.role);
  $('account-signed').innerHTML='<div class="report-intro"><div><h2>'+escape(user.name)+'</h2><p class="subtle">'+escape(user.email)+'</p></div><span class="pill '+(active?'green':'amber')+'">'+escape(roleText(user.role))+'</span></div>'+
   (pending?'<p class="notice">'+escape(user.verified?tr('Your email is verified. You are on the early-access waiting list.','Tu correo está verificado. Estás en la lista de espera de acceso anticipado.'):tr('Check your email to verify your address.','Revisa tu correo para verificar tu dirección.'))+'</p>':'')+
   (active?'<div class="account-summary"><div class="metric"><small>'+escape(tr('Queries today','Consultas de hoy'))+'</small><strong>'+user.used_today+(user.daily_limit===null?'':' / '+user.daily_limit)+'</strong></div><div class="metric"><small>'+escape(user.role==='admin'?tr('Internal API spend this month','Gasto interno de API este mes'):tr('Monthly new-data allowance remaining','Cupo mensual de datos nuevos restante'))+'</small><strong>'+(user.role==='admin'?'$'+Number(user.monthly_spend).toFixed(3):escape(user.monthly_data_remaining_pct)+'%')+'</strong>'+(user.role==='admin'?'':'<div class="usage-track" role="progressbar" aria-label="'+escape(tr('Monthly new-data allowance remaining','Cupo mensual de datos nuevos restante'))+'" aria-valuemin="0" aria-valuemax="100" aria-valuenow="'+Math.max(0,Math.min(100,Number(user.monthly_data_remaining_pct)||0))+'"><span style="width:'+Math.max(0,Math.min(100,Number(user.monthly_data_remaining_pct)||0))+'%"></span></div>')+'</div></div>':'')+
   (active&&user.role!=='admin'?'<p class="subtle usage-note">'+escape(tr('Daily limits are maximums. New-data reports also use a monthly allowance; larger reports use more of it. Track your remaining allowance in your account.','Los límites diarios son máximos. Los informes con datos nuevos también utilizan un cupo mensual; los informes más amplios consumen más. Consulta el cupo restante en tu cuenta.'))+'</p>':'')+
   (['free','pending'].includes(user.role)?'<div class="account-upgrade"><div><strong>SEO Discover Pro</strong><p class="subtle">$14 / '+escape(tr('month','mes'))+' · '+escape(tr('Up to 200 queries per day','Hasta 200 consultas al día'))+'</p><p class="subtle">'+escape(tr('More keyword ideas, expanded competitor research, backlinks and local SEO opportunities.','Más ideas de palabras clave, análisis ampliado de competidores, backlinks y oportunidades de SEO local.'))+'</p></div><button type="button" class="button small" id="request-pro" '+(user.pro_requested?'disabled':'')+'>'+escape(user.pro_requested?tr('Pro requested','Solicitó Pro'):tr('Request Pro access','Solicitar acceso Pro'))+'</button><p class="subtle">'+escape(tr('Early access · No payment will be collected yet.','Acceso anticipado · Aún no se realizará ningún cobro.'))+'</p></div>':'')+
   '<label class="checkline" style="margin-top:18px"><input id="marketing-setting" type="checkbox" '+(user.marketing?'checked':'')+'>'+escape(tr('Send me product news and offers (optional).','Enviarme novedades y ofertas (opcional).'))+'</label>'+
   '<div class="account-actions">'+(active?'<a class="button" href="'+escape(returnPath()===base?(lang==='en'?'/':'/'+lang+'/')+'#tools':returnPath())+'">'+escape(tr('Explore tools','Explorar herramientas'))+'</a>':'')+(!user.verified?'<button class="button secondary small" id="resend-verify">'+escape(tr('Resend verification email','Reenviar correo de verificación'))+'</button>':'')+'<button class="button secondary" id="logout">'+escape(tr('Sign out','Cerrar sesión'))+'</button></div>';
  $('request-pro')?.addEventListener('click',async e=>{e.target.disabled=true;try{await call('request_pro',{});render({...user,pro_requested:true});status(tr('Pro interest recorded. We will contact you when checkout is available.','Registramos tu interés en Pro. Te contactaremos cuando el pago esté disponible.'))}catch(err){status(err.message,true);e.target.disabled=false}});
  $('logout').addEventListener('click',async()=>{try{await call('logout',{});location.href=base}catch(e){status(e.message,true)}});
  $('marketing-setting').addEventListener('change',async e=>{try{await call('marketing',{marketing:e.target.checked});status(tr('Preference saved.','Preferencia guardada.'))}catch(err){e.target.checked=!e.target.checked;status(err.message,true)}});
  $('resend-verify')?.addEventListener('click',async e=>{e.target.disabled=true;try{const data=await call('resend',{});status(data.mail_sent?tr('Verification email sent.','Correo de verificación enviado.'):tr('Email delivery is unavailable. Contact the site owner.','El envío de correo no está disponible. Contacta al propietario.'),!data.mail_sent)}catch(err){status(err.message,true)}finally{e.target.disabled=false}});
  if(user.role==='admin')adminPanel();
 }
 async function refresh(){try{const data=await call('status');render(data.user,data.google,data.guest);if(page)status(messages[params.get('notice')]||'')}catch(err){if(page){$('account-guest').hidden=false;$('google-signin').hidden=true;status(err.message,true)}}}
 globalThis.refreshSEOAccount=refresh;
 if(page){
  const tab=register=>{$('register-form').hidden=!register;$('login-form').hidden=register;$('login-tab').classList.toggle('secondary',register);$('register-tab').classList.toggle('secondary',!register)};
  if(params.get('register')==='1')tab(true);
  $('login-tab').addEventListener('click',()=>tab(false));$('register-tab').addEventListener('click',()=>tab(true));
  for(const action of ['login','register'])$(action+'-form').addEventListener('submit',async e=>{
   e.preventDefault();const form=e.target,values=Object.fromEntries(new FormData(form));values.marketing=form.elements.marketing?.checked??false;const btn=form.querySelector('button[type=submit]');btn.disabled=true;
   try{const data=await call(action,values);render(data.user);if(action==='register')status(data.mail_sent?tr('Verification email sent.','Correo de verificación enviado.'):tr('Email delivery is unavailable. Contact the site owner.','El envío de correo no está disponible. Contacta al propietario.'),!data.mail_sent);else if(['admin','free','pro'].includes(data.user.role)&&returnPath()!==base)location.href=returnPath();else status('')}
   catch(err){status(err.message,true)}finally{btn.disabled=false}
  });
 }
 refresh();
})();
