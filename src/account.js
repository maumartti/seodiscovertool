'use strict';
(()=>{
 const lang=document.documentElement.lang,dict=globalThis.SEO_TRANSLATIONS||{}, tr=(en,es)=>lang==='es'?es:dict[en]??en, $=id=>document.getElementById(id);
 const escape=x=>String(x??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'","&#39;");
 const base=(lang==='en'?'':'/'+lang)+'/account/',page=$('account-card'),params=new URLSearchParams(location.search);
 const returnPath=()=>{let raw=params.get('return');if(!raw)return base;try{let u=new URL(raw,location.origin);return u.origin===location.origin&&!raw.startsWith('//')?u.pathname+u.search:base}catch{return base}};
 const wantsPro=params.get('upgrade')==='1';
 const loginReturn=()=>wantsPro?base+'?'+new URLSearchParams({upgrade:'1',return:returnPath()}):returnPath();
 const proLink=base+'?'+new URLSearchParams({upgrade:'1',return:location.pathname+location.search});
 const accountLink=base+'?'+new URLSearchParams({return:location.pathname+location.search});
 const registerLink=base+'?'+new URLSearchParams({register:'1',return:location.pathname+location.search});
 // A localized page or a saved manual selection wins. Otherwise the server
 // can infer the language from the browser's normal Accept-Language header.
 const mailPreference=()=>{
  if(lang!=='en')return lang;
  try{const saved=localStorage.getItem('seo-discover-language');if(['en','es','de','fr','it','pt'].includes(saved))return saved}catch{}
  return '';
 };
 const roleText=r=>({admin:tr('Administrator','Administrador'),free:tr('Free','Gratis'),pro:'Pro',pending:tr('Pending approval','Pendiente de aprobación'),blocked:tr('Blocked','Bloqueado')}[r]||'—');
 const messages={
  budget_busy:tr('Another report is running. Try again in a moment.','Hay otro informe en curso. Intenta nuevamente en unos segundos.'),
  budget_invalid:tr('Enter valid limits within the server ceiling.','Ingresa límites válidos dentro del máximo del servidor.'),
  google_unavailable:tr('Google sign-in has not been configured yet.','El acceso con Google aún no está configurado.'),
  google_failed:tr('Google sign-in could not be completed. Try again.','No se pudo iniciar sesión con Google. Intenta nuevamente.'),
  account_exists:tr('An account with this email already exists. Sign in with your original method.','Ya existe una cuenta con este correo. Entra con tu método original.'),
  verified:tr('Email verified. Free access is activated when a launch spot is available.','Correo verificado. El acceso gratis se activa cuando hay un lugar disponible.'),
  verify_failed:tr('This verification link is invalid or expired.','Este enlace de verificación no es válido o venció.'),
  invalid_registration:tr('Check your name, email and password (12–72 bytes).','Revisa nombre, correo y contraseña (12–72 bytes).'),
  bad_login:tr('Email or password is incorrect.','El correo o la contraseña son incorrectos.'),
  slow_down:tr('Too many attempts. Try again later.','Demasiados intentos. Intenta más tarde.'),
  unverified:tr('Email verification is required before approval.','Debes verificar el correo antes de aprobar la cuenta.'),
  cohort_full:tr('Free launch spots are currently filled.','Los lugares gratuitos de lanzamiento están ocupados por el momento.'),
  setup_incomplete:tr('Account service is not configured yet.','El servicio de cuentas aún no está configurado.'),
  other:tr('Unable to complete the request. Try again.','No se pudo completar la solicitud. Intenta otra vez.')
 };
 const status=(s,error=false,code=null)=>{
  const node=$('account-status');if(!node)return;
  node.textContent=s;node.className=error?'notice error':'subtle';
  if(['account_exists','verify_failed','bad_login'].includes(code)&&!globalThis.SEOAccount){
   const a=document.createElement('button');a.type='button';a.className='button small secondary';a.textContent=tr('Sign in','Iniciar sesión')+' →';a.addEventListener('click',()=>{$('login-tab')?.click();$('login-form')?.querySelector('input')?.focus()});node.append(' ',a);
  }
 };
 async function call(action,payload=null){
  const response=await fetch('/account.php'+(payload===null?'?action='+encodeURIComponent(action):''),payload===null?{cache:'no-store'}:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,lang,...payload,...(['register','resend'].includes(action)?{mail_lang:mailPreference()}:{})})});
  let data;try{data=await response.json()}catch{throw Error(messages.setup_incomplete)}
  if(!response.ok||!data.ok)throw Object.assign(Error(messages[data.error]||messages.other),{code:data.error});return data;
 }
 // A single same-origin auth dialog shares the account endpoint and security rules.
 let authDialog=null,googleAvailable=null;
 const authIcon=(kind)=>'<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">'+({
  name:'<circle cx="12" cy="8" r="3.5"/><path d="M5 21v-2a7 7 0 0 1 14 0v2"/>',
  email:'<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
  password:'<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v3"/>',
  eye:'<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',
  eyeoff:'<path d="m3 3 18 18M10.7 10.7a2 2 0 0 0 2.6 2.6M6.2 6.2C3.4 8.1 2 12 2 12s3.5 7 10 7c1.3 0 2.4-.3 3.5-.7M10 5.2c.7-.1 1.3-.2 2-.2 6.5 0 10 7 10 7s-1 2.1-2.9 4"/>',
  brand:'<circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 5 5M6.5 13l3-4 3 2 3-5"/>'
 }[kind]||'')+'</svg>';
 function openSEOAuth({register=true,reason=''}={}){
  // Do not interrupt authenticated users or replace the dedicated account page.
  if(page||globalThis.SEOAccount)return false;
  if(authDialog?.open)return true;
  const priorFocus=document.activeElement;
  const dialog=authDialog||document.createElement('dialog');authDialog=dialog;dialog.id='auth-dialog';dialog.className='auth-dialog';dialog.setAttribute('aria-labelledby','auth-title');
  const prefix=lang==='en'?'':'/'+lang,here=location.pathname+location.search;
  const signup=()=>base+'?'+new URLSearchParams({register:'1',return:here});
  const e=escape;
  const field=(name,label,kind,auto,extra='')=>'<label class="auth-field"><span>'+e(label)+'</span><span class="auth-control">'+authIcon(name)+'<input name="'+name+'" type="'+kind+'" autocomplete="'+auto+'" required '+extra+' placeholder="'+e(label)+'">'+(name==='password'?'<button type="button" class="auth-password-toggle" aria-pressed="false" aria-label="'+e(tr('Show password','Mostrar contraseña'))+'">'+authIcon('eye')+'</button>':'')+'</span></label>';
  let modeRegister=register,busy=false;
  const draw=()=>{
   const title=modeRegister?tr('Create your free account','Crea tu cuenta gratis'):tr('Welcome back','Bienvenido de nuevo');
   const intro=modeRegister?(reason==='guest_preview'?tr('Create a free account to unlock more searches.','Crea una cuenta gratis para desbloquear más búsquedas.'):tr('Create a free account to unlock more searches.','Crea una cuenta gratis para desbloquear más búsquedas.')):tr('Sign in to use live SEO data.','Inicia sesión para usar datos SEO en vivo.');
   dialog.innerHTML='<button class="upgrade-close" type="button" aria-label="'+e(tr('Close','Cerrar'))+'">×</button><div class="auth-heading"><span class="auth-brand">'+authIcon('brand')+'</span><div><h2 id="auth-title">'+e(title)+'</h2><p>'+e(intro)+'</p></div></div><div id="auth-feedback" role="status" aria-live="polite"></div><form class="auth-form">'+(modeRegister?field('name',tr('Full name','Nombre completo'),'text','name','maxlength="100"'):'')+field('email',tr('Email','Correo electrónico'),'email','email','maxlength="254"')+field('password',tr('Password','Contraseña'),'password',modeRegister?'new-password':'current-password','maxlength="72"'+(modeRegister?' minlength="12"':''))+(modeRegister?'<p class="auth-help">'+e(tr('At least 12 characters','Al menos 12 caracteres'))+'</p><label class="checkline auth-consent"><input name="marketing" type="checkbox">'+e(tr('Send me product news and offers (optional).','Enviarme novedades y ofertas (opcional).'))+'</label>':'')+'<button type="submit" class="button auth-submit">'+e(modeRegister?tr('Create free account','Crear cuenta gratis'):tr('Sign in','Iniciar sesión'))+' →</button></form><div class="auth-social" '+(googleAvailable===false?'hidden':'')+'><div class="account-divider"><span>'+e(tr('or continue with','o continúa con'))+'</span></div><a class="google-button" href="/account.php?'+e(new URLSearchParams({action:'google',lang,return:here,mail_lang:mailPreference()}))+'"><img class="google-g" src="/assets/google-g.svg" width="24" height="24" alt="">'+e(tr('Continue with Google','Continuar con Google'))+'</a></div><p class="auth-legal">'+e(tr('By continuing, you agree to our terms and acknowledge our privacy policy.','Al continuar, aceptas nuestros términos y reconoces nuestra política de privacidad.'))+'<br><a href="'+prefix+'/terms/">'+e(tr('Terms of Service','Términos de servicio'))+'</a> · <a href="'+prefix+'/privacy/">'+e(tr('Privacy Policy','Política de privacidad'))+'</a></p><div class="auth-switch">'+e(modeRegister?tr('Already have an account?','¿Ya tienes cuenta?'):tr('New here?','¿Eres nuevo?'))+' <button class="auth-switch-button" type="button">'+e(modeRegister?tr('Sign in','Iniciar sesión'):tr('Create account','Crear cuenta'))+'</button></div><a class="auth-full-page" href="'+e(modeRegister?signup():accountLink)+'">'+e(tr('Open account page','Abrir página de cuenta'))+' →</a>';
   const form=dialog.querySelector('form'),pw=form.elements.password,toggle=dialog.querySelector('.auth-password-toggle'),close=dialog.querySelector('.upgrade-close');
   close.addEventListener('click',()=>{if(!busy)dialog.close()});
   toggle.addEventListener('click',()=>{const visible=pw.type==='password';pw.type=visible?'text':'password';toggle.innerHTML=authIcon(visible?'eyeoff':'eye');toggle.setAttribute('aria-pressed',String(visible));toggle.setAttribute('aria-label',tr(visible?'Hide password':'Show password',visible?'Ocultar contraseña':'Mostrar contraseña'))});
   dialog.querySelector('.auth-switch-button').addEventListener('click',()=>{if(!busy){modeRegister=!modeRegister;draw();dialog.querySelector('input')?.focus()}});
   form.addEventListener('submit',async event=>{
    event.preventDefault();if(busy)return;busy=true;
    const feedback=dialog.querySelector('#auth-feedback'),submit=form.querySelector('[type=submit]'),fields=form.elements;
    seoButtonLoading(submit,true);feedback.textContent='';feedback.className='';
    try{
     const values=Object.fromEntries(new FormData(form));values.marketing=fields.marketing?.checked??false;
     const data=await call(modeRegister?'register':'login',values);
     nav(data.user);
     if(!modeRegister&&['free','pro','admin'].includes(data.user.role)){form.reset();const toolStatus=$('status');if(toolStatus?.className==='action-notice'){toolStatus.textContent='';toolStatus.className='subtle'}dialog.close();return}
     const message=modeRegister?(data.mail_sent?tr('Verification email sent.','Correo de verificación enviado.'):tr('Email delivery is unavailable. Contact the site owner.','El envío de correo no está disponible. Contacta al propietario.')):tr('Your account is awaiting verification or approval.','Tu cuenta está pendiente de verificación o aprobación.');
     form.reset();
     dialog.innerHTML='<button type="button" class="upgrade-close" aria-label="'+e(tr('Close','Cerrar'))+'">×</button><div class="auth-heading"><span class="auth-brand">'+authIcon('brand')+'</span><h2 id="auth-title">'+e(tr('My account','Mi cuenta'))+'</h2></div><p class="notice">'+e(message)+'</p><a class="button auth-submit" href="'+e(accountLink)+'">'+e(tr('My account','Mi cuenta'))+' →</a>';
     dialog.querySelector('.upgrade-close').addEventListener('click',()=>dialog.close());
    }catch(err){feedback.textContent=err.message;feedback.className='notice error';if(err.code==='account_exists'){const b=document.createElement('button');b.type='button';b.className='button small secondary';b.textContent=tr('Sign in','Iniciar sesión')+' →';b.addEventListener('click',()=>{modeRegister=false;draw()});feedback.append(' ',b)}}finally{busy=false;seoButtonLoading(submit,false)}
   });
  };
  draw();if(!dialog.isConnected)document.body.append(dialog);
  // Replace event properties so reopening the dialog cannot stack up listeners.
  dialog.oncancel=event=>{if(busy)event.preventDefault()};
  dialog.onclose=()=>{const form=dialog.querySelector('form');form?.reset();if(priorFocus?.isConnected)priorFocus.focus()};
  dialog.showModal();return true;
 }
 globalThis.openSEOAuth=openSEOAuth;
 // A sign-in click opens the form without losing the user's current research.
 $('account-nav')?.addEventListener('click',event=>{
  if(event.button!==0||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
  if(openSEOAuth({register:false}))event.preventDefault();
 });
 let logoutBusy=false;
 async function logout(button){
  if(logoutBusy)return;
  logoutBusy=true;seoButtonLoading(button,true);
  try{await call('logout',{});location.href=base}
  catch(err){if(page)status(err.message,true);else window.alert(err.message)}
  finally{logoutBusy=false;seoButtonLoading(button,false)}
 }
 $('nav-logout')?.addEventListener('click',event=>logout(event.currentTarget));
 function nav(user,guest=null){
  globalThis.SEOAccount=user;globalThis.SEOGuest=guest;
  document.querySelectorAll('.plan-inline').forEach(card=>{
   card.hidden=!!user&&user.role!=='free';
   if(card.hidden)return;
   const pro=user?.role==='free',heading=card.querySelector('.conversion-title'),detail=card.querySelector('.conversion-detail'),link=card.querySelector('a');
   if(!heading||!detail||!link)return;
   card.className='conversion-card conversion-'+(pro?'pro':'free conversion-invitation')+' field full plan-inline';
   heading.textContent=pro?tr('Go further with Pro','Llega más lejos con Pro'):tr('More searches with your free account','Más búsquedas con tu cuenta gratis');
   detail.textContent=pro?card.dataset.proDetail:tr('No credit card required','No requiere tarjeta de crédito');
   link.href=pro?proLink:registerLink;
   link.textContent=(pro?tr('View Pro plan','Ver plan Pro'):tr('Create free account','Crear cuenta gratis'))+' →';
  });
  document.querySelectorAll('[data-account-promotion]').forEach(link=>{
   link.href=!user?registerLink:user.role==='free'?proLink:base;
   link.textContent=(!user?tr('Create free account','Crear cuenta gratis'):user.role==='free'?tr('View Pro plan','Ver plan Pro'):tr('My account','Mi cuenta'))+' →';
  });
  const limit=$('limit');if(limit){const cap=['admin','pro'].includes(user?.role)?100:user?.role==='free'?20:10;if(Number(limit.value)>cap)limit.value=String(cap);}
  if($('account-nav')){$('account-nav').href=user?base:accountLink;$('account-nav').textContent=user?tr('My account','Mi cuenta'):tr('Sign in','Iniciar sesión')}
  const logoutNav=$('nav-logout');if(logoutNav)logoutNav.hidden=!user;
  const notice=$('tool-account');if(!notice)return;
  const heading=notice.querySelector('.conversion-title'),detail=notice.querySelector('.conversion-detail'),link=notice.querySelector('a');
  if(!heading||!detail||!link)return;
  const exhausted=user?.role==='free'&&(user.used_today>=user.daily_limit||user.monthly_data_remaining_pct===0);
  const variant=!user?'free':user.role==='free'?'pro':'neutral';
  notice.className='account-notice conversion-card conversion-'+variant;
  link.className='button conversion-button'+(variant==='neutral'?' secondary':'');
  if(!user){
   heading.textContent=tr('Keep researching for free','Sigue investigando gratis');
   detail.textContent=tr('Create a free account to unlock more searches.','Crea una cuenta gratis para desbloquear más búsquedas.');
   link.href=registerLink;link.textContent=tr('Create free account','Crear cuenta gratis')+' →';return;
  }
  if(user.role==='free'){
   heading.textContent=exhausted&&user.used_today>=user.daily_limit?tr('You reached your free daily limit','Llegaste al límite diario gratuito'):tr('Go further with Pro','Llega más lejos con Pro');
   detail.textContent=tr('More keyword ideas, expanded competitor research, backlinks and local SEO opportunities.','Más ideas de palabras clave, análisis ampliado de competidores, backlinks y oportunidades de SEO local.');
   link.href=proLink;link.textContent=tr('View Pro plan','Ver plan Pro')+' →';return;
  }
  heading.textContent=user.role==='admin'?tr('Administrator access · All tools','Acceso de administrador · Todas las herramientas'):roleText(user.role)+' · '+tr('My account','Mi cuenta');
  detail.textContent=!['admin','pro'].includes(user.role)?tr('Your account is awaiting verification or approval.','Tu cuenta está pendiente de verificación o aprobación.'):'';
  link.href=base;link.textContent=tr('My account','Mi cuenta')+' →';
 }
 function adminPanel(){
  const panel=$('admin-panel');if(!panel)return;
  panel.hidden=false;
  globalThis.SEOAdmin?.mount(panel,{call,roleText,tr,escape,status});
 }
 function render(user,google=true,guest=null){
  nav(user,guest);if(!page)return;
  const admin=user?.role==='admin',panel=$('admin-panel');
  document.querySelector('.account-workspace')?.classList.toggle('admin-workspace',admin);
  if(!admin&&panel){panel.hidden=true;panel.textContent='';globalThis.SEOAdmin?.unmount();}
  $('account-guest').hidden=!!user;$('account-signed').hidden=!user;
  if(!user){$('account-pro-intro').hidden=!wantsPro;const g=$('google-signin');g.href='/account.php?'+new URLSearchParams({action:'google',lang,return:loginReturn(),mail_lang:mailPreference()});g.hidden=!google;return}
  const pending=user.role==='pending',active=['admin','pro','free'].includes(user.role);
  const checkout=(lang==='en'?'':'/'+lang)+'/checkout/';
  const billingButton='<a class="button small" href="'+checkout+'">'+escape(user.billing==='sandbox'?tr('Test checkout','Probar el pago'):tr('Upgrade to Pro','Pásate a Pro'))+' →</a>';
  $('account-signed').innerHTML='<div class="report-intro"><div><h2>'+escape(user.name)+'</h2><p class="subtle">'+escape(user.email)+'</p></div><span class="pill '+(active?'green':'amber')+'">'+escape(roleText(user.role))+'</span></div>'+
   (pending?'<p class="notice">'+escape(user.verified?tr('Your email is verified. You are on the early-access waiting list.','Tu correo está verificado. Estás en la lista de espera de acceso anticipado.'):tr('Check your email to verify your address.','Revisa tu correo para verificar tu dirección.'))+'</p>':'')+
   (active?'<div class="account-summary"><div class="metric"><small>'+escape(tr('Queries today','Consultas de hoy'))+'</small><strong>'+user.used_today+(user.daily_limit===null?'':' / '+user.daily_limit)+'</strong></div><div class="metric"><small>'+escape(user.role==='admin'?tr('Internal API spend this month','Gasto interno de API este mes'):tr('Monthly new-data allowance remaining','Cupo mensual de datos nuevos restante'))+'</small><strong>'+(user.role==='admin'?'$'+Number(user.monthly_spend).toFixed(3):escape(user.monthly_data_remaining_pct)+'%')+'</strong>'+(user.role==='admin'?'':'<div class="usage-track" role="progressbar" aria-label="'+escape(tr('Monthly new-data allowance remaining','Cupo mensual de datos nuevos restante'))+'" aria-valuemin="0" aria-valuemax="100" aria-valuenow="'+Math.max(0,Math.min(100,Number(user.monthly_data_remaining_pct)||0))+'"><span style="width:'+Math.max(0,Math.min(100,Number(user.monthly_data_remaining_pct)||0))+'%"></span></div>')+'</div></div>':'')+
   (active&&user.role!=='admin'?'<p class="subtle usage-note">'+escape(tr('Daily limits are maximums. New-data reports also use a monthly allowance; larger reports use more of it. Track your remaining allowance in your account.','Los límites diarios son máximos. Los informes con datos nuevos también utilizan un cupo mensual; los informes más amplios consumen más. Consulta el cupo restante en tu cuenta.'))+'</p>':'')+
   (['free','pending'].includes(user.role)?'<div class="account-upgrade"><div><strong>SEO Discover Pro</strong><p class="subtle">US$17.99 / '+escape(tr('month','mes'))+' · '+escape(tr('Expanded daily research allowance','Cupo diario de investigación ampliado'))+'</p><p class="subtle">'+escape(tr('More keyword ideas, expanded competitor research, backlinks and local SEO opportunities.','Más ideas de palabras clave, análisis ampliado de competidores, backlinks y oportunidades de SEO local.'))+'</p><a class="plan-limit-link" href="'+escape((lang==='en'?'':'/'+lang)+'/terms/')+'">'+escape(tr('View usage limits','Ver límites de uso'))+'</a></div>'+(user.billing?billingButton:'<button type="button" class="button small" id="request-pro" '+(user.pro_requested?'disabled':'')+'>'+escape(user.pro_requested?tr('Pro requested','Solicitó Pro'):tr('Request Pro access','Solicitar acceso Pro'))+'</button><p class="subtle">'+escape(tr('Early access · No payment will be collected yet.','Acceso anticipado · Aún no se realizará ningún cobro.'))+'</p>')+'</div>':'')+
   (user.billing&&['admin','pro'].includes(user.role)?'<div class="account-upgrade">'+(user.billing==='sandbox'?billingButton:'<a class="button secondary" href="'+checkout+'">'+escape(tr('Manage subscription','Gestionar suscripción'))+' →</a>')+'</div>':'')+
   '<label class="checkline" style="margin-top:18px"><input id="marketing-setting" type="checkbox" '+(user.marketing?'checked':'')+'>'+escape(tr('Send me product news and offers (optional).','Enviarme novedades y ofertas (opcional).'))+'</label>'+
   '<div class="account-actions">'+(active?'<a class="button" href="'+escape(returnPath()===base?(lang==='en'?'/':'/'+lang+'/')+'#tools':returnPath())+'">'+escape(tr('Explore tools','Explorar herramientas'))+'</a>':'')+(!user.verified?'<button class="button secondary small" id="resend-verify">'+escape(tr('Resend verification email','Reenviar correo de verificación'))+'</button>':'')+'<button class="button secondary" id="logout">'+escape(tr('Sign out','Cerrar sesión'))+'</button></div>';
  $('request-pro')?.addEventListener('click',async e=>{const btn=e.currentTarget;seoButtonLoading(btn,true);try{await call('request_pro',{});render({...user,pro_requested:true});status(tr('Pro interest recorded. We will contact you when checkout is available.','Registramos tu interés en Pro. Te contactaremos cuando el pago esté disponible.'))}catch(err){status(err.message,true)}finally{seoButtonLoading(btn,false)}});
  $('logout').addEventListener('click',e=>logout(e.currentTarget));
  $('marketing-setting').addEventListener('change',async e=>{try{await call('marketing',{marketing:e.target.checked});status(tr('Preference saved.','Preferencia guardada.'))}catch(err){e.target.checked=!e.target.checked;status(err.message,true)}});
  $('resend-verify')?.addEventListener('click',async e=>{const btn=e.currentTarget;seoButtonLoading(btn,true);try{const data=await call('resend',{});status(data.mail_sent?tr('Verification email sent.','Correo de verificación enviado.'):tr('Email delivery is unavailable. Contact the site owner.','El envío de correo no está disponible. Contacta al propietario.'),!data.mail_sent)}catch(err){status(err.message,true)}finally{seoButtonLoading(btn,false)}});
  if(user.role==='admin')adminPanel();
 }
 async function refresh(){try{const data=await call('status');googleAvailable=data.google;globalThis.SEOBillingLive=data.billing_live===true;if(globalThis.SEOBillingLive){document.querySelectorAll('.price-card.featured .button').forEach(a=>a.textContent=tr('Upgrade to Pro','Pásate a Pro')+' →');document.querySelectorAll('.plan-note,#account-pro-intro .subtle').forEach(p=>{if(p.classList.contains('plan-note'))p.textContent=tr('Monthly subscription · Cancel anytime.','Suscripción mensual · Cancela cuando quieras.');else if(p.querySelector('a')){p.firstChild.textContent=tr('Monthly subscription · Cancel anytime.','Suscripción mensual · Cancela cuando quieras.')+' ';}});const intro=$('account-pro-intro')?.querySelector('p');if(intro)intro.textContent=tr('Create an account to start your Pro subscription.','Crea una cuenta para iniciar tu suscripción Pro.');}if(authDialog?.open){const social=authDialog.querySelector('.auth-social');if(social)social.hidden=!googleAvailable;}render(data.user,data.google,data.guest);if(page)status(messages[params.get('notice')]||'',false,params.get('notice'))}catch(err){if(page){$('account-guest').hidden=false;$('google-signin').hidden=true;status(err.message,true)}}}
 globalThis.refreshSEOAccount=refresh;
 if(page){
  const tab=register=>{$('register-form').hidden=!register;$('login-form').hidden=register;$('login-tab').classList.toggle('secondary',register);$('register-tab').classList.toggle('secondary',!register)};
  if(params.get('register')==='1'||wantsPro)tab(true);
  $('login-tab').addEventListener('click',()=>tab(false));$('register-tab').addEventListener('click',()=>tab(true));
  for(const action of ['login','register'])$(action+'-form').addEventListener('submit',async e=>{
   e.preventDefault();const form=e.target,values=Object.fromEntries(new FormData(form));values.marketing=form.elements.marketing?.checked??false;const btn=form.querySelector('button[type=submit]');if(btn.disabled)return;seoButtonLoading(btn,true);
   try{const data=await call(action,values);render(data.user);if(action==='register')status(data.mail_sent?tr('Verification email sent.','Correo de verificación enviado.'):tr('Email delivery is unavailable. Contact the site owner.','El envío de correo no está disponible. Contacta al propietario.'),!data.mail_sent);else if(['admin','free','pro'].includes(data.user.role)&&!wantsPro&&returnPath()!==base)location.href=returnPath();else status('')}
   catch(err){status(err.message,true,err.code)}finally{seoButtonLoading(btn,false)}
  });
 }
 globalThis.SEOAccountReady=refresh();
})();
