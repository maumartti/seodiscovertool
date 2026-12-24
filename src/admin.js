'use strict';
// The administrator dashboard requests private data only after account.js confirms the owner.
(()=>{
 let current=null;
 const lang=document.documentElement.lang;
 const fmtLang={en:'en-US',es:'es-ES',de:'de-DE',fr:'fr-FR',it:'it-IT',pt:'pt-BR'}[lang]||'en-US';
 const number=new Intl.NumberFormat(fmtLang),dateFmt=new Intl.DateTimeFormat(fmtLang,{dateStyle:'medium',timeStyle:'short'});
 const relative=new Intl.RelativeTimeFormat(fmtLang,{numeric:'auto'});
 const fmt=n=>number.format(Number(n)||0);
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
  const state={panel,helpers,page:1,filter:'all',period:'day',dashboard:null,users:null,busy:false,managing:false};
  current=state;
  panel.innerHTML='<div class="admin-dashboard-head"><div><h2>'+e(t('Administration dashboard','Panel de administración'))+'</h2><p class="subtle">'+e(t('Activity, registrations and account usage · Private','Actividad, registros y consumo · Privado'))+'</p></div><button type="button" class="button secondary" id="admin-refresh">'+e(t('Refresh','Actualizar'))+' ↻</button></div><div id="admin-error" role="status"></div><div id="admin-kpis" class="admin-kpis"></div><div class="admin-charts"><section class="admin-card"><div class="admin-card-head"><h3>'+e(t('New registrations','Nuevos registros'))+'</h3><div class="admin-periods" role="group" aria-label="'+e(t('Period','Período'))+'">'+[['day',t('Day','Día')],['week',t('Week','Semana')],['month',t('Month','Mes')]].map(([id,label])=>'<button class="button small secondary" type="button" data-period="'+id+'" aria-pressed="'+(id==='day')+'">'+e(label)+'</button>').join('')+'</div></div><div id="admin-registration-chart"></div></section><section class="admin-card"><h3>'+e(t('Daily visiting sessions','Sesiones de visitantes por día'))+'</h3><div id="admin-traffic-chart"></div></section></div><div class="admin-traffic-grid"><section class="admin-card"><h3>'+e(t('Countries today','Países de hoy'))+'</h3><div id="admin-countries"></div><p class="subtle admin-attribution"><a href="https://db-ip.com/" target="_blank" rel="noopener noreferrer">IP geolocation by DB-IP</a></p></section><section class="admin-card"><div class="admin-card-head"><h3>'+e(t('Recent visitors','Visitantes recientes'))+'</h3><span class="online-indicator"><i></i>'+e(t('Online in last 5 min','Online en los últimos 5 min'))+'</span></div><div id="admin-visitors"></div></section></div><section class="admin-card admin-users"><div class="admin-card-head"><h3>'+e(t('Registered users','Usuarios registrados'))+'</h3><select id="admin-role-filter" aria-label="'+e(t('Filter accounts','Filtrar cuentas'))+'">'+[['all',t('All accounts','Todas las cuentas')],['pro','Pro'],['free','Free'],['pending',t('Pending','Pendientes')],['blocked',t('Blocked','Bloqueados')]].map(([v,l])=>'<option value="'+v+'">'+e(l)+'</option>').join('')+'</select></div><p class="subtle">'+e(t('Pro access is assigned manually; billing is not enabled.','Pro se asigna manualmente; los cobros no están habilitados.'))+'</p><div id="admin-users-table"></div><div id="admin-users-pagination" class="admin-pagination"></div></section>';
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
 function renderDashboard(state){
  const {tr:t,escape:e}=state.helpers,d=state.dashboard,s=d.summary;
  node(state,'admin-kpis').innerHTML=[
   metric(t('Online now','Online ahora'),s.online,'online',fmt(s.signed_online)+' '+t('signed-in sessions','sesiones con cuenta'),e),
   metric(t('Visitors today','Visitantes hoy'),s.visitors_today,'blue',t('Browser sessions','Sesiones del navegador'),e),
   metric(t('Registered accounts','Cuentas registradas'),s.registered,'violet',fmt(s.signups_today)+' '+t('new today','nuevas hoy'),e),
   metric(t('Pro accounts','Cuentas Pro'),s.pro,'gold','',e),
   metric(t('Registrations this month','Registros este mes'),s.signups_month,'violet','',e),
   metric(t('Account queries today','Consultas de cuentas hoy'),s.queries_today,'blue',t('UTC day','Día UTC'),e)
  ].join('');
  renderRegistrations(state);
  const traffic=node(state,'admin-traffic-chart');traffic.innerHTML=chart(d.traffic,t('Daily visiting sessions','Sesiones de visitantes por día'),e);globalThis.SEOCharts?.render(traffic);
  const countryRows=d.countries||[],max=Math.max(1,...countryRows.map(r=>Number(r.count)));
  node(state,'admin-countries').innerHTML=(!d.geo_available?'<p class="notice">'+e(t('Country database unavailable. IPs are still recorded.','Base de países no disponible. Las IP siguen registrándose.'))+'</p>':'')+(countryRows.length?'<div class="admin-country-list">'+countryRows.map(r=>'<div><div>'+country(r.country,e,t)+'<strong>'+fmt(r.count)+'</strong></div><span><i style="width:'+Math.round(100*Number(r.count)/max)+'%"></i></span></div>').join('')+'</div>':'<p class="subtle">'+e(t('No visits recorded today.','Aún no hay visitas registradas hoy.'))+'</p>');
  const visitors=d.visitors||[];
  node(state,'admin-visitors').innerHTML='<div class="tablewrap admin-visitor-scroll"><table><thead><tr>'+[t('Status','Estado'),t('Country','País'),'IP',t('Last activity','Última actividad'),t('First visit','Primera visita'),t('Account','Cuenta'),t('Page','Página')].map(h=>'<th>'+e(h)+'</th>').join('')+'</tr></thead><tbody>'+visitors.map(v=>'<tr><td><span class="admin-live '+(v.online?'is-online':'')+'"><i></i>'+e(v.online?'Online':t('Offline','Desconectado'))+'</span></td><td>'+country(v.country,e,t)+'</td><td class="admin-ip">'+e(v.ip)+'</td><td title="'+e(stamp(Number(v.last_seen)))+'">'+e(since(v.last_seen,d.now))+'</td><td>'+e(stamp(Number(v.first_seen)))+'</td><td>'+e(v.email||t('Guest','Invitado'))+'</td><td>'+e(v.path)+'</td></tr>').join('')+'</tbody></table></div>'+(visitors.length?'<p class="subtle">'+e(t('Most recent 200 sessions · IP records retained for 30 days.','Últimas 200 sesiones · IP conservadas durante 30 días.'))+'</p>':'<p class="subtle">'+e(t('Visits will appear as people use the website.','Las visitas aparecerán cuando las personas usen la web.'))+'</p>');
 }
 function renderUsers(state){
  const {tr:t,escape:e,roleText}=state.helpers,d=state.users;
  const button=(label,row,op)=>'<button type="button" class="button secondary small" data-user="'+Number(row.id)+'" data-operation="'+op+'">'+e(label)+'</button>';
  const now=state.dashboard?.now||Math.floor(Date.now()/1000);
  node(state,'admin-users-table').innerHTML='<div class="tablewrap"><table><thead><tr>'+[t('Name / Email','Nombre / Correo'),t('Plan / Status','Plan / Estado'),t('Registered','Registro'),t('Last activity','Última actividad'),t('Today','Hoy'),t('This month','Este mes'),t('Total queries','Consultas totales'),t('Marketing consent','Consentimiento de marketing'),t('Actions','Acciones')].map(h=>'<th>'+e(h)+'</th>').join('')+'</tr></thead><tbody>'+d.users.map(r=>'<tr><td><strong>'+e(r.name)+'</strong><small class="admin-user-email">'+e(r.email)+'</small></td><td><span class="pill '+(r.role==='pro'?'admin-pro-pill':r.role==='free'?'green':r.role==='pending'?'amber':'')+'">'+e(roleText(r.role))+'</span>'+(r.verified?' ✓':'')+(r.pro_requested?'<br><span class="pill amber">'+e(t('Pro requested','Solicitó Pro'))+'</span>':'')+'</td><td>'+e(stamp(r.created))+'</td><td><span class="admin-live '+(r.online?'is-online':'')+'"><i></i>'+e(since(r.last_seen,now))+'</span></td><td>'+fmt(r.queries_today)+'</td><td>'+fmt(r.queries_month)+'</td><td><strong>'+fmt(r.queries_total)+'</strong></td><td>'+(r.marketing?'✓':'—')+'</td><td>'+(r.role==='admin'?'—':(r.verified&&!r.approved?button(t('Approve','Aprobar'),r,'approve'):'')+(r.verified&&r.approved?button(r.plan==='pro'?t('Set Free','Asignar Free'):t('Set Pro','Asignar Pro'),r,r.plan==='pro'?'free':'pro'):'')+button(r.blocked?t('Unblock','Desbloquear'):t('Block','Bloquear'),r,r.blocked?'unblock':'block'))+'</td></tr>').join('')+'</tbody></table></div>'+(d.users.length?'':'<p class="subtle">'+e(t('No matching accounts.','No hay cuentas en este filtro.'))+'</p>');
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
