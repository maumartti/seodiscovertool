'use strict';
// The administrator dashboard requests private data only after account.js confirms the owner.
(()=>{
 let current=null;
 const lang=document.documentElement.lang;
 const fmtLang={en:'en-US',es:'es-ES',de:'de-DE',fr:'fr-FR',it:'it-IT',pt:'pt-BR'}[lang]||'en-US';
 const number=new Intl.NumberFormat(fmtLang),dateFmt=new Intl.DateTimeFormat(fmtLang,{dateStyle:'medium',timeStyle:'short'});
 const relative=new Intl.RelativeTimeFormat(fmtLang,{numeric:'auto'});
 const fmt=n=>number.format(Number(n)||0);
 const money=new Intl.NumberFormat(fmtLang,{style:'currency',currency:'USD',minimumFractionDigits:2,maximumFractionDigits:4});
 const usd=n=>money.format(Number(n)||0);
 const stamp=value=>{if(value==null)return '—';const d=new Date(typeof value==='number'?value*1000:value);return Number.isNaN(+d)?'—':dateFmt.format(d)};
 function since(value,now){
  if(value==null)return '—';const seconds=Math.max(0,now-Number(value));
  if(seconds<60)return relative.format(0,'second');
  if(seconds<3600)return relative.format(-Math.floor(seconds/60),'minute');
  if(seconds<86400)return relative.format(-Math.floor(seconds/3600),'hour');
  return relative.format(-Math.floor(seconds/86400),'day');
 }
 async function get(action,params={}){
  const response=await fetch('/account.php?'+new URLSearchParams({action,...params}),{cache:'no-store',credentials:'same-origin'});
  const data=await response.json();
  if(!response.ok||!data.ok)throw Error('Dashboard unavailable');
  return data;
 }
 function unmount(){if(current?.timer)clearInterval(current.timer);current=null}
 function mount(panel,helpers){
  if(current?.panel===panel){refresh(current);return}
  unmount();
  const {tr:t,escape:e}=helpers;
  const state={panel,helpers,page:1,filter:'all',period:'day',toolPeriod:'week',dashboard:null,users:null,busy:false,managing:false};
  current=state;
  panel.innerHTML='<div class="admin-dashboard-head"><div><h2>'+e(t('Administration dashboard','Panel de administración'))+'</h2><p class="subtle">'+e(t('Customer activity · Only visitors who accept statistics · Administrator and known bots excluded','Actividad de clientes · Solo visitas que aceptan estadísticas · Administrador y bots conocidos excluidos'))+'</p></div><button type="button" class="button secondary" id="admin-refresh">'+e(t('Refresh','Actualizar'))+' ↻</button></div><div id="admin-error" role="status"></div><div id="admin-kpis" class="admin-kpis"></div><section id="admin-budget" class="admin-card admin-budget"></section><section id="admin-tool-usage" class="admin-card admin-tool-usage"></section><div class="admin-charts"><section class="admin-card"><div class="admin-card-head"><h3>'+e(t('New registrations','Nuevos registros'))+'</h3><div class="admin-periods" role="group" aria-label="'+e(t('Period','Período'))+'">'+[['day',t('Day','Día')],['week',t('Week','Semana')],['month',t('Month','Mes')]].map(([id,label])=>'<button class="button small secondary" type="button" data-period="'+id+'" aria-pressed="'+(id==='day')+'">'+e(label)+'</button>').join('')+'</div></div><div id="admin-registration-chart"></div></section><section class="admin-card"><h3>'+e(t('Daily sessions with consent','Sesiones diarias con consentimiento'))+'</h3><div id="admin-traffic-chart"></div></section></div><div class="admin-traffic-grid"><section class="admin-card"><h3>'+e(t('Countries today','Países de hoy'))+'</h3><div id="admin-countries"></div><p class="subtle admin-attribution"><a href="https://db-ip.com/" target="_blank" rel="noopener noreferrer">IP geolocation by DB-IP</a></p></section><section class="admin-card"><div class="admin-card-head"><h3>'+e(t('Recent visitors','Visitantes recientes'))+'</h3><span class="online-indicator"><i></i>'+e(t('Online in last 5 min','Online en los últimos 5 min'))+'</span></div><div id="admin-visitors"></div></section></div><section class="admin-card admin-users"><div class="admin-card-head"><h3>'+e(t('Registered users','Usuarios registrados'))+'</h3><select id="admin-role-filter" aria-label="'+e(t('Filter accounts','Filtrar cuentas'))+'">'+[['all',t('All accounts','Todas las cuentas')],['pro','Pro'],['free','Free'],['pending',t('Pending','Pendientes')],['blocked',t('Blocked','Bloqueados')]].map(([v,l])=>'<option value="'+v+'">'+e(l)+'</option>').join('')+'</select></div><p class="subtle">'+e(t('Pro access is assigned manually; billing is not enabled.','Pro se asigna manualmente; los cobros no están habilitados.'))+'</p><div id="admin-users-table"></div><div id="admin-users-pagination" class="admin-pagination"></div></section>';
  panel.querySelector('#admin-refresh').addEventListener('click',()=>refresh(state,true));
  panel.querySelectorAll('[data-period]').forEach(b=>b.addEventListener('click',()=>{state.period=b.dataset.period;panel.querySelectorAll('[data-period]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));renderRegistrations(state)}));
  panel.querySelector('#admin-role-filter').addEventListener('change',event=>{state.filter=event.target.value;state.page=1;loadUsers(state)});
  refresh(state);
  state.timer=setInterval(()=>{if(current===state&&!document.hidden&&!state.managing)refresh(state)},30000);
 }
 function node(state,id){return state.panel.querySelector('#'+id)}
 function metric(label,value,kind,note,e){return '<div class="admin-kpi admin-kpi-'+kind+'"><span>'+e(label)+'</span><strong>'+fmt(value)+'</strong>'+(note?'<small>'+e(note)+'</small>':'')+'</div>'}
 function chart(items,label,e,period='day'){
  const short=new Intl.DateTimeFormat(fmtLang,period==='month'?{month:'short',year:'2-digit',timeZone:'UTC'}:{day:'numeric',month:'short',timeZone:'UTC'});
  const data=(items||[]).map(item=>({label:short.format(new Date(item.label+'T00:00:00Z')),value:Number(item.value)||0}));
  const max=Math.max(1,...data.map(r=>r.value));
  return '<div class="admin-chart" data-chart="bar" data-series="'+e(JSON.stringify(data))+'" aria-label="'+e(label)+'"><div class="chart-fallback admin-chart-fallback">'+data.map(r=>'<div title="'+e(r.label+': '+fmt(r.value))+'"><i style="height:'+Math.round(r.value/max*100)+'%"></i><span>'+e(r.label)+'</span></div>').join('')+'</div></div>';
 }
 function renderRegistrations(state){
  if(!state.dashboard)return;
  const {tr:t,escape:e}=state.helpers;
  const area=node(state,'admin-registration-chart');
  area.innerHTML=chart(state.dashboard.registrations[state.period],t('New registrations','Nuevos registros'),e,state.period);
  globalThis.SEOCharts?.render(area);
 }
 function country(code,e,t){
  if(!/^[A-Z]{2}$/.test(code||''))return e(t('Unknown','Desconocido'));
  let name=code;try{name=new Intl.DisplayNames([fmtLang],{type:'region'}).of(code)||code}catch{}
  const iso=code.toLowerCase(),flag=(globalThis.SEO_FLAGS||[]).includes(iso)?'<img src="/assets/flags/'+iso+'.svg" alt="" width="24" height="17">':'';
  return '<span class="admin-country">'+flag+e(name)+'</span>';
 }
 function renderBudget(state){
  const {tr:t,escape:e}=state.helpers,area=node(state,'admin-budget'),b=state.dashboard.budget;
  if(!b){area.innerHTML='<h3>'+e(t('API budget and protection','Presupuesto de API y protección'))+'</h3><p class="notice error">'+e(t('Budget records need review. New paid requests fail closed.','El registro de presupuesto requiere revisión. Las nuevas consultas de pago quedan bloqueadas.'))+'</p>';return}
  // Preserve unsaved edits across the 30-second refresh.
  const previous=area.querySelector('form');
  if(previous&&state.budgetDirty)return;
  const draft=b;
  const halted=b.today>=b.daily||b.month>=b.monthly;
  const history=Array.isArray(b.history)?b.history:[],maxSpend=Math.max(.00001,...history.map(r=>Number(r.value)||0));
  const spendChart='<div class="admin-spend-history"><span>'+e(t('Daily API usage this month','Consumo diario de API este mes'))+'</span><div class="admin-spend-bars" role="img" aria-label="'+e(t('Daily spending by date','Gasto diario por fecha'))+'">'+history.map(r=>'<div title="'+e(r.label+' · '+usd(r.value))+'"><i style="height:'+Math.max(0,Math.min(100,Number(r.value)/maxSpend*100))+'%"></i></div>').join('')+'</div><div class="admin-spend-dates"><small>'+e(history[0]?.label||'')+'</small><small>'+e(history.at(-1)?.label||'')+'</small></div></div>';
  const progress=(value,cap)=>Math.max(0,Math.min(100,cap>0?Number(value)/Number(cap)*100:100));
  const meter=(label,value,cap)=>'<div class="admin-budget-meter"><span>'+e(label)+'</span><strong>'+e(usd(value))+' <small>/ '+e(usd(cap))+'</small></strong><div class="usage-track" role="progressbar" aria-label="'+e(label)+'" aria-valuemin="0" aria-valuemax="100" aria-valuenow="'+Math.round(progress(value,cap))+'"><span style="width:'+progress(value,cap)+'%;background:'+(progress(value,cap)>=90?'#d65f4e':'#426fe7')+'"></span></div></div>';
  area.innerHTML='<div class="admin-card-head"><h3>'+e(t('API budget and protection','Presupuesto de API y protección'))+'</h3><span class="pill '+(b.paused||halted?'amber':'green')+'">'+e(b.paused?t('New data paused','Datos nuevos pausados'):halted?t('Budget limit reached','Límite de presupuesto alcanzado'):t('Protection active','Protección activa'))+'</span></div><div class="admin-budget-meters">'+meter(t('Used today (UTC)','Consumido hoy (UTC)'),b.today,b.daily)+meter(t('Used this month (UTC)','Consumido este mes (UTC)'),b.month,b.monthly)+'<div class="admin-budget-meter"><span>'+e(t('Free and guest usage today','Consumo Free e invitados hoy'))+'</span><strong>'+e(usd(Number(b.guest_today)+Number(b.free_today)))+'</strong><small>'+e(t('Guests','Invitados'))+' '+e(usd(b.guest_today))+' · Free '+e(usd(b.free_today))+'</small></div></div>'+spendChart+'<form class="admin-budget-form"><label>'+e(t('Daily maximum (USD)','Máximo diario (USD)'))+'<input name="daily" type="number" min="0" max="'+Number(b.daily_ceiling)+'" step="0.0001" required value="'+e(draft.daily)+'"></label><label>'+e(t('Monthly maximum (USD)','Máximo mensual (USD)'))+'<input name="monthly" type="number" min="0" max="'+Number(b.monthly_ceiling)+'" step="0.0001" required value="'+e(draft.monthly)+'"></label><label class="checkline"><input name="paused" type="checkbox" '+(draft.paused?'checked':'')+'>'+e(t('Pause paid API requests','Pausar consultas de pago a la API'))+'</label><button type="submit" class="button">'+e(t('Save limits','Guardar límites'))+'</button></form><p class="subtle">'+e(t('Server ceilings:','Máximos del servidor:'))+' '+e(usd(b.daily_ceiling))+' / '+e(t('day','día'))+' · '+e(usd(b.monthly_ceiling))+' / '+e(t('month','mes'))+'. '+e(t('Cached results and browser tools remain available, subject to query limits. Costs include outstanding reservations.','Los resultados en caché y las herramientas del navegador siguen disponibles, sujetos a los límites de consulta. El consumo incluye reservas pendientes.'))+'</p><p class="subtle">'+e(t('Rate limits, verified accounts, guest network limits and bounded request queues are enforced on the server.','Los límites por tiempo y red, las cuentas verificadas y las colas acotadas se controlan en el servidor.'))+' <a href="https://app.dataforseo.com/api-dashboard" target="_blank" rel="noopener noreferrer">'+e(t('Set a provider-side cap','Configurar límite en DataForSEO'))+'</a></p><div class="admin-budget-feedback" role="status"></div>';
  const form=area.querySelector('form');
  form.addEventListener('input',()=>{state.budgetDirty=true});
  form.addEventListener('submit',async event=>{
   event.preventDefault();if(state.managing)return;
   state.managing=true;
   const submit=form.querySelector('button'),feedback=area.querySelector('.admin-budget-feedback');
   seoButtonLoading(submit,true);
   try{
    await state.helpers.call('budget_policy',{daily:Number(form.elements.daily.value),monthly:Number(form.elements.monthly.value),paused:form.elements.paused.checked});
    state.budgetDirty=false;
    await refresh(state,true);
    const currentFeedback=area.querySelector('.admin-budget-feedback');if(currentFeedback)currentFeedback.textContent=t('Budget settings saved.','Límites guardados.');
   }catch(error){feedback.textContent=error.message}
   finally{state.managing=false;seoButtonLoading(submit,false)}
  });
 }
 function renderToolUsage(state){
  const {tr:t,escape:e}=state.helpers,area=node(state,'admin-tool-usage'),usage=state.dashboard?.tool_usage;
  const title=t('Tool usage','Uso de herramientas');
  if(!usage){area.innerHTML='<h3>'+e(title)+'</h3><p class="subtle">'+e(t('Tool statistics are not available yet.','Las estadísticas de herramientas aún no están disponibles.'))+'</p>';return}
  const periods=[['today',t('Today','Hoy')],['week',t('Last 7 days','Últimos 7 días')],['month',t('Last 30 days','Últimos 30 días')],['all',t('All time','Todo el historial')]];
  const {rows,totals}=usage.periods[state.toolPeriod];
  const labels={ideas:t('Keyword Explorer','Explorador de palabras clave'),volume:t('Keyword Volume Checker','Comprobador de volumen'),difficulty:t('Keyword Difficulty Checker','Comprobador de dificultad SEO'),domain:t('Domain Overview','Análisis de dominio'),links:t('Backlink & Referring Domains Checker','Analizador de backlinks y dominios referentes'),leads:t('Local SEO Lead Finder','Buscador de oportunidades SEO locales'),lead_contacts:t('Website contact lookups','Búsqueda de contactos web'),serp:t('SERP Preview Tool','Vista previa de Google'),meta:t('Meta Tag Generator','Generador de meta etiquetas'),density:t('Keyword Density Checker','Comprobador de densidad'),robots:t('Robots.txt Generator','Generador de robots.txt'),sitemap:t('XML Sitemap Generator','Generador de sitemap XML')};
  const top=Math.max(1,...rows.map(r=>Number(r.requests)||0));
  const rowHTML=rows.map(r=>{
   const share=Math.round(100*(Number(r.requests)||0)/top);
   const progress='<span class="admin-tool-track"><i style="width:'+share+'%"></i></span>';
   return '<tr><td><strong>'+e(labels[r.tool]||r.tool)+'</strong>'+progress+'</td><td><strong>'+fmt(r.requests)+'</strong></td><td>'+fmt(r.guest)+'</td><td>'+fmt(r.free)+'</td><td>'+fmt(r.pro)+'</td><td><span class="admin-tool-api">'+fmt(r.provider_calls)+'</span></td><td><span class="admin-tool-cache">'+fmt(r.cache_reports)+'</span></td><td>'+fmt(r.cache_sections)+'</td><td>'+fmt(r.errors)+'</td></tr>';
  }).join('');
  area.innerHTML='<div class="admin-card-head"><h3>'+e(title)+'</h3><div class="admin-periods" role="group" aria-label="'+e(t('Tool statistics period','Período de estadísticas de herramientas'))+'">'+periods.map(([id,label])=>'<button class="button small secondary" type="button" data-tool-period="'+id+'" aria-pressed="'+(state.toolPeriod===id)+'">'+e(label)+'</button>').join('')+'</div></div><div class="admin-tool-kpis">'+[
   metric(t('Tool requests','Consultas de herramientas'),totals.requests,'blue','',e),
   metric(t('DataForSEO calls','Peticiones a DataForSEO'),totals.provider_calls,'gold','',e),
   metric(t('Fully cached requests','Consultas 100% en caché'),totals.cache_reports,'online','',e),
   metric(t('Reused data requests','Peticiones de datos ahorradas'),totals.cache_sections,'violet','',e)
  ].join('')+'</div><div class="tablewrap admin-tool-table"><table><thead><tr>'+[
   t('Tool','Herramienta'),t('Requests','Consultas'),t('Guests / no plan','Invitados / sin plan'),'Free','Pro',t('API calls','Peticiones API'),t('Fully cached','En caché'),t('Saved calls','Peticiones ahorradas'),t('With errors','Con errores')
  ].map(h=>'<th>'+e(h)+'</th>').join('')+'</tr></thead><tbody>'+rowHTML+'</tbody></table></div><p class="subtle">'+e(usage.first_day?t('Tracking since','Datos desde')+' '+usage.first_day+' · '+t('Owner tests and pageviews excluded. One report may use several API calls.','Pruebas del administrador y visitas excluidas. Un informe puede usar varias peticiones API.'):t('Statistics start when customers use the tools. Example results do not count.','Las estadísticas comienzan cuando los clientes usan las herramientas. Los ejemplos no cuentan.'))+'</p>';
  area.querySelectorAll('[data-tool-period]').forEach(button=>button.addEventListener('click',()=>{state.toolPeriod=button.dataset.toolPeriod;renderToolUsage(state)}));
 }
 function renderDashboard(state){
  const {tr:t,escape:e}=state.helpers,d=state.dashboard,s=d.summary;
  node(state,'admin-kpis').innerHTML=[
   metric(t('Online now','Online ahora'),s.online,'online',fmt(s.signed_online)+' '+t('signed-in sessions','sesiones con cuenta'),e),
   metric(t('Visitors today','Visitantes hoy'),s.visitors_today,'blue',t('Consenting, bot-filtered sessions','Sesiones con consentimiento y filtro de bots'),e),
   metric(t('Registered accounts','Cuentas registradas'),s.registered,'violet',fmt(s.signups_today)+' '+t('new today','nuevas hoy'),e),
   metric(t('Pro accounts','Cuentas Pro'),s.pro,'gold','',e),
   metric(t('Registrations this month','Registros este mes'),s.signups_month,'violet','',e),
   metric(t('Account queries today','Consultas de cuentas hoy'),s.queries_today,'blue',t('UTC day','Día UTC'),e)
  ].join('');
  renderBudget(state);
  renderToolUsage(state);
  renderRegistrations(state);
  const traffic=node(state,'admin-traffic-chart');traffic.innerHTML=chart(d.traffic,t('Daily sessions with consent','Sesiones diarias con consentimiento'),e);globalThis.SEOCharts?.render(traffic);
  const countryRows=d.countries||[],max=Math.max(1,...countryRows.map(r=>Number(r.count)));
  node(state,'admin-countries').innerHTML=(!d.geo_available?'<p class="notice">'+e(t('Country database unavailable. Consenting visitor IPs are still recorded.','Base de países no disponible. Las IP de visitantes con consentimiento siguen registrándose.'))+'</p>':'')+(countryRows.length?'<div class="admin-country-list">'+countryRows.map(r=>'<div><div>'+country(r.country,e,t)+'<strong>'+fmt(r.count)+'</strong></div><span><i style="width:'+Math.round(100*Number(r.count)/max)+'%"></i></span></div>').join('')+'</div>':'<p class="subtle">'+e(t('No visits recorded today.','Aún no hay visitas registradas hoy.'))+'</p>');
  const visitors=d.visitors||[];
  node(state,'admin-visitors').innerHTML='<div class="tablewrap admin-visitor-scroll"><table><thead><tr>'+[t('Status','Estado'),t('Country','País'),'IP',t('Last activity','Última actividad'),t('First visit','Primera visita'),t('Account','Cuenta'),t('Page','Página')].map(h=>'<th>'+e(h)+'</th>').join('')+'</tr></thead><tbody>'+visitors.map(v=>'<tr><td><span class="admin-live '+(v.online?'is-online':'')+'"><i></i>'+e(v.online?'Online':t('Offline','Desconectado'))+'</span></td><td>'+country(v.country,e,t)+'</td><td class="admin-ip">'+e(v.ip)+'</td><td title="'+e(stamp(Number(v.last_seen)))+'">'+e(since(v.last_seen,d.now))+'</td><td>'+e(stamp(Number(v.first_seen)))+'</td><td>'+e(v.email||t('Guest','Invitado'))+'</td><td>'+e(v.path)+'</td></tr>').join('')+'</tbody></table></div>'+(visitors.length?'<p class="subtle">'+e(t('Most recent 200 consenting sessions · Known bots excluded · IP records retained for 30 days.','Últimas 200 sesiones con consentimiento · Bots conocidos excluidos · IP conservadas durante 30 días.'))+'</p>':'<p class="subtle">'+e(t('Visits appear after users accept statistics and interact with the website.','Las visitas aparecen cuando los usuarios aceptan las estadísticas e interactúan con la web.'))+'</p>');
 }
 function renderUsers(state){
  const {tr:t,escape:e,roleText}=state.helpers,d=state.users;
  const button=(label,row,op)=>'<button type="button" class="button secondary small" data-user="'+Number(row.id)+'" data-operation="'+op+'">'+e(label)+'</button>';
  const now=state.dashboard?.now||Math.floor(Date.now()/1000);
  node(state,'admin-users-table').innerHTML='<div class="tablewrap"><table><thead><tr>'+[t('Name / Email','Nombre / Correo'),t('Plan / Status','Plan / Estado'),t('Registered','Registro'),t('Last activity','Última actividad'),t('Today','Hoy'),t('This month','Este mes'),t('Total queries','Consultas totales'),t('API spend this month','Gasto API este mes'),t('Marketing consent','Consentimiento de marketing'),t('Actions','Acciones')].map(h=>'<th>'+e(h)+'</th>').join('')+'</tr></thead><tbody>'+d.users.map(r=>'<tr><td><strong>'+e(r.name)+'</strong><small class="admin-user-email">'+e(r.email)+'</small></td><td><span class="pill '+(r.role==='pro'?'admin-pro-pill':r.role==='free'?'green':r.role==='pending'?'amber':'')+'">'+e(roleText(r.role))+'</span>'+(r.verified?' ✓':'')+(r.pro_requested?'<br><span class="pill amber">'+e(t('Pro requested','Solicitó Pro'))+'</span>':'')+'</td><td>'+e(stamp(r.created))+'</td><td><span class="admin-live '+(r.online?'is-online':'')+'"><i></i>'+e(since(r.last_seen,now))+'</span></td><td>'+fmt(r.queries_today)+'</td><td>'+fmt(r.queries_month)+'</td><td><strong>'+fmt(r.queries_total)+'</strong></td><td>'+e(usd(r.spend_month))+'</td><td>'+(r.marketing?'✓':'—')+'</td><td>'+(r.role==='admin'?'—':(r.verified&&!r.approved?button(t('Approve','Aprobar'),r,'approve'):'')+(r.verified&&r.approved?button(r.plan==='pro'?t('Set Free','Asignar Free'):t('Set Pro','Asignar Pro'),r,r.plan==='pro'?'free':'pro'):'')+button(r.blocked?t('Unblock','Desbloquear'):t('Block','Bloquear'),r,r.blocked?'unblock':'block'))+'</td></tr>').join('')+'</tbody></table></div>'+(d.users.length?'':'<p class="subtle">'+e(t('No matching accounts.','No hay cuentas en este filtro.'))+'</p>');
  const pagination=node(state,'admin-users-pagination');pagination.innerHTML='<span>'+fmt(d.total)+' '+e(t('Accounts','Cuentas'))+' · '+fmt(d.page)+' / '+fmt(d.pages)+'</span><div><button type="button" class="button secondary small" data-page="'+(d.page-1)+'" '+(d.page<=1?'disabled':'')+'>←</button><button type="button" class="button secondary small" data-page="'+(d.page+1)+'" '+(d.page>=d.pages?'disabled':'')+'>→</button></div>';
  pagination.querySelectorAll('[data-page]').forEach(b=>b.addEventListener('click',()=>{state.page=Number(b.dataset.page);loadUsers(state)}));
  node(state,'admin-users-table').querySelectorAll('[data-operation]').forEach(b=>b.addEventListener('click',async()=>{
   if(state.managing)return;state.managing=true;seoButtonLoading(b,true);
   try{await state.helpers.call('manage',{id:Number(b.dataset.user),operation:b.dataset.operation});await refresh(state,true)}catch(error){node(state,'admin-error').textContent=error.message}finally{state.managing=false;seoButtonLoading(b,false)}
  }));
 }
 async function loadUsers(state){
  const id=(state.userRequest||0)+1;state.userRequest=id;
  try{const data=await get('users',{page:state.page,filter:state.filter});if(current!==state||state.userRequest!==id)return;state.users=data;state.page=data.page;renderUsers(state)}
  catch(error){if(current===state)node(state,'admin-error').textContent=state.helpers.tr('Unable to load users.','No se pudieron cargar los usuarios.')}
 }
 async function refresh(state,manual=false){
  if(current!==state||state.busy)return;
  state.busy=true;const button=node(state,'admin-refresh');if(manual)seoButtonLoading(button,true);
  try{const data=await get('dashboard');if(current!==state)return;state.dashboard=data;node(state,'admin-error').textContent='';renderDashboard(state);await loadUsers(state)}
  catch(error){if(current===state)node(state,'admin-error').textContent=state.helpers.tr('Dashboard temporarily unavailable.','Panel temporalmente no disponible.')}
  finally{state.busy=false;if(manual)seoButtonLoading(button,false)}
 }
 globalThis.SEOAdmin={mount,unmount};
})();
