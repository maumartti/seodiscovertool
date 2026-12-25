'use strict';
const locale=document.documentElement.lang, es=locale==='es', dictionary=globalThis.SEO_TRANSLATIONS||{}, t=(en,sp)=>es?sp:(dictionary[en]??en), $=id=>document.getElementById(id);
const fmtLocale={en:'en-US',es:'es-ES',de:'de-DE',fr:'fr-FR',it:'it-IT',pt:'pt-BR'}[locale]||'en-US';
const adsLabels={LOW:t('LOW','BAJA'),MEDIUM:t('MEDIUM','MEDIA'),HIGH:t('HIGH','ALTA')};
function apiError(data){
 if(es)return data.error_es||data.error||t('Something went wrong.','Ocurrió un error.');
 const msg=data.error||'Something went wrong.';
 if(locale==='en')return msg;
 if(msg.startsWith('DataForSEO returned an error.'))return t('DataForSEO returned an error. Check the API dashboard.','DataForSEO devolvió un error. Revisa el panel.')+(msg.match(/\(status \d+\)/)?.[0]?' '+msg.match(/\(status \d+\)/)[0].replace(/[^0-9() ]/g,'').trim():'');
 return dictionary[msg]||t('Something went wrong.','Ocurrió un error.');
}
const menu=document.querySelector('.mobilemenu');menu?.addEventListener('click',()=>{const open=$('navlinks').classList.toggle('open');menu.setAttribute('aria-expanded',String(open))});
const form=$('tool-form'), mode=document.querySelector('[data-tool]')?.dataset.tool;
// Country selects its primary Labs language automatically; other languages can use Google Ads.
const countrySelect=$('country'), languageSelect=$('language');
const adsWarning=()=>t('Google Ads data: volume, CPC and ad competition; organic KD and intent are unavailable.','Datos de Google Ads: volumen, CPC y competencia publicitaria; KD orgánico e intención no disponibles.');
const domainUnavailable=()=>t('Domain analysis requires a supported Labs country and language.','El análisis de dominios requiere un país e idioma compatibles con Labs.');
const allSiteSearchLanguages={en:'English',es:'Spanish',de:'German',fr:'French',it:'Italian',pt:'Portuguese'};
const languageUnavailable=()=>t('The provider does not have this country and language combination. No query will be charged.','El proveedor no tiene datos para esta combinación de país e idioma. No se cobrará ninguna consulta.');
const difficultyUnavailable=()=>t('Organic difficulty is unavailable for this country and language. Use Keyword Volume Checker instead.','La dificultad orgánica no está disponible para este país e idioma. Usa el comprobador de volumen.');
function selectedLanguageSource(){
 const option=countrySelect?.selectedOptions[0];
 if(!option||!languageSelect)return '';
 try{
  const labs=JSON.parse(option.dataset.languages||'{}'),ads=JSON.parse(option.dataset.adsLanguages||'{}');
  return Object.hasOwn(labs,languageSelect.value)?'labs':Object.hasOwn(ads,languageSelect.value)?'google_ads':'';
 }catch{return ''}
}
if(countrySelect&&languageSelect){
 const display=(kind,code,fallback)=>{try{return new Intl.DisplayNames([fmtLocale],{type:kind}).of(code.replaceAll('_','-'))||fallback}catch{return fallback}};
 const selected=countrySelect.value;
 const countryOptions=Array.from(countrySelect.options);
 countryOptions.forEach(option=>{option.textContent=display('region',option.dataset.iso,option.textContent)});
 countryOptions.sort((a,b)=>a.textContent.localeCompare(b.textContent,fmtLocale));
 countrySelect.replaceChildren(...countryOptions);countrySelect.value=selected;
 function updateLanguageNotice(){
  const source=selectedLanguageSource(), ads=source==='google_ads', unavailable=source==='', note=$('language-note'), kd=$('maxkd');
  if(note){note.hidden=!ads&&!unavailable;note.textContent=unavailable?languageUnavailable():ads?(['domain','leads'].includes(mode)?domainUnavailable():mode==='difficulty'?difficultyUnavailable():adsWarning()):'';if(ads&&mode==='difficulty'){const a=document.createElement('a');a.className='button small secondary';a.href=volumeHref();a.textContent=t('Open Keyword Volume Checker','Abrir comprobador de volumen')+' →';note.append(' ',a)}}
  if(kd){if(ads)kd.value='100';kd.disabled=ads;}
  const submit=$('submit-tool');if(submit)submit.disabled=submit.hasAttribute('data-loading')||unavailable||(ads&&['difficulty','domain','leads'].includes(mode));
 }
 function updateSearchLanguages(){
  let labs={},ads={};try{labs=JSON.parse(countrySelect.selectedOptions[0]?.dataset.languages||'{}');ads=JSON.parse(countrySelect.selectedOptions[0]?.dataset.adsLanguages||'{}')}catch{}
  const options=Object.entries({...allSiteSearchLanguages,...ads,...labs}).map(([code,name])=>{const option=document.createElement('option');option.value=code;option.textContent=display('language',code,name);return option});
  options.sort((a,b)=>a.textContent.localeCompare(b.textContent,fmtLocale));languageSelect.replaceChildren(...options);
  // Choose the first provider-supported local language, not the previous country's language.
  const primary=countrySelect.selectedOptions[0]?.dataset.primaryLanguage;languageSelect.value=Object.hasOwn(labs,primary)?primary:(Object.keys(labs)[0]||options[0]?.value||'');
  updateLanguageNotice();
 }
 countrySelect.addEventListener('change',updateSearchLanguages);
 languageSelect.addEventListener('change',updateLanguageNotice);
 updateSearchLanguages();
}

const metricDefinitions={
 keyword:['The search term being analyzed.','El término de búsqueda analizado.'],
 volume:['Estimated average monthly Google searches for the selected country and language.','Promedio estimado de búsquedas mensuales en Google para el país e idioma seleccionados.'],
 kd:["Organic keyword difficulty from 0 to 100. Lower values generally indicate easier competition for Google's first page. This is a DataForSEO estimate, not a ranking guarantee.",'Dificultad orgánica de 0 a 100. Los valores bajos suelen indicar menor competencia para aparecer en la primera página de Google. Es una estimación de DataForSEO, no una garantía de posicionamiento.'],
 cpc:['Estimated cost per click in Google Ads, in USD. It is not the price of this SEO query.','Costo estimado por clic en Google Ads, en USD. No es el costo de esta consulta SEO.'],
 ads:['Competition among advertisers bidding on the keyword in Google Ads. It is not organic SEO difficulty.','Competencia entre los anunciantes que pujan por la palabra clave en Google Ads. No es la dificultad SEO orgánica.'],
 intent:['Likely goal behind the search: informational, commercial, transactional or navigational.','Objetivo probable de la búsqueda: informativo, comercial, transaccional o navegacional.'],
 trend:['Monthly search volume history, when available. Taller bars represent more searches.','Historial mensual de volumen de búsqueda, cuando está disponible. Las barras más altas representan más búsquedas.'],
 latest:['Search volume recorded for the most recent available month.','Volumen de búsqueda registrado en el último mes disponible.'],
 average:['Average search volume across months with available data.','Promedio del volumen de búsqueda de los meses con datos disponibles.'],
 peak_month:['The month with the highest recorded search volume.','Mes con el mayor volumen de búsqueda registrado.'],
 peak_volume:['The highest monthly search volume in the available history.','Mayor volumen mensual de búsqueda del historial disponible.'],
 difficulty:['Visual representation of keyword difficulty (KD). A shorter bar indicates lower difficulty.','Representación visual de la dificultad (KD). Una barra más corta indica menor dificultad.'],
 position:['The estimated Google organic ranking position. Position 1 is the highest.','Posición orgánica estimada en Google. La posición 1 es la más alta.'],
 keyword_traffic:['Estimated monthly organic visits attributable to this keyword and ranking.','Visitas orgánicas mensuales estimadas atribuibles a esta palabra clave y posición.'],
 organic_traffic:['Estimated monthly organic search visits for this domain in the selected market, not actual analytics.','Visitas orgánicas mensuales estimadas del dominio en el mercado seleccionado, no mediciones reales de Analytics.'],
 ranking_url:['The page of the analyzed domain that ranks for this keyword.','Página del dominio analizado que se posiciona para esta palabra clave.'],
 source_url:['The external page that contains the backlink.','Página externa que contiene el backlink.'],
 target_url:['The page on the analyzed website that receives the backlink.','Página del sitio analizado que recibe el backlink.'],
 anchor:['The visible text used in the backlink.','Texto visible utilizado en el backlink.'],
 authority:['DataForSEO link-based domain rank on a 0–100 scale. It is not Moz DA or Ahrefs DR.','Rank del dominio basado en enlaces de DataForSEO, de 0 a 100. No equivale a DA de Moz ni DR de Ahrefs.'],
 follow:['Whether the link has a follow or nofollow attribute. Nofollow is a hint to search engines.','Indica si el enlace es follow o nofollow. Nofollow es una indicación para los buscadores.'],
 spam:['Estimated spam risk of the backlink from 0 to 100. Higher scores indicate more potential risk, not a guaranteed penalty.','Riesgo estimado de spam del backlink de 0 a 100. Mayor puntuación indica más riesgo potencial, no una penalización garantizada.'],
 first_seen:['The date the provider first detected this link or referring domain.','Fecha en que el proveedor detectó por primera vez el enlace o dominio referente.'],
 backlinks:['Number of incoming links detected by the provider.','Cantidad de enlaces entrantes detectados por el proveedor.'],
 contribution:['DataForSEO link contribution on a 0–100 scale for this referring domain.','Autoridad aportada por este dominio referente según DataForSEO, de 0 a 100.'],
 shared:['Number of organic keywords shared with the analyzed domain.','Cantidad de palabras clave orgánicas en común con el dominio analizado.'],
 organic:['Number of keywords for which this domain ranks organically in the selected market.','Cantidad de palabras clave por las que el dominio se posiciona orgánicamente en el mercado seleccionado.'],
 density:['Percentage of analyzed words represented by this term.','Porcentaje de las palabras analizadas que corresponde a este término.'],
 title_tag:['The HTML title element that search engines may use as the page title.','Elemento title del HTML que los buscadores pueden utilizar como título de la página.'],
 canonical:['Preferred URL of the page, used to indicate the main version among similar URLs.','URL preferida de la página que indica la versión principal entre URLs similares.'],
 user_agent:['Crawler identifier to which the robots.txt rules apply. An asterisk means all crawlers.','Identificador del rastreador al que se aplican las reglas de robots.txt. Un asterisco significa todos los rastreadores.'],
 directive:['A robots.txt instruction such as Allow or Disallow that specifies crawling permissions.','Instrucción de robots.txt, como Allow o Disallow, que indica permisos de rastreo.'],
 xml:['XML markup used to list a page URL in a sitemap.','Etiqueta XML utilizada para listar la URL de una página en un sitemap.']
};
const metricHelp=Object.fromEntries(Object.entries(metricDefinitions).map(([key,[en,sp]])=>[key,t(en,sp)]));
function metricHeader(label,key='',content=esc(label),attrs=''){
 if(!key||!metricHelp[key])return '<th'+attrs+'>'+content+'</th>';
 return '<th data-metric="'+key+'"'+attrs+'><span class="metric-heading">'+content+'<button type="button" class="metric-info" aria-label="'+esc(t('About this metric','Acerca de esta métrica')+': '+label)+'" aria-describedby="metric-tooltip" aria-expanded="false">i</button></span></th>';
}
let metricTooltip=null,tooltipAnchor=null;
function hideMetricTooltip(){
 if(metricTooltip)metricTooltip.hidden=true;
 if(tooltipAnchor)tooltipAnchor.setAttribute('aria-expanded','false');
 tooltipAnchor=null;
}
function showMetricTooltip(anchor,key){
 hideMetricTooltip();
 if(!metricTooltip){metricTooltip=document.createElement('div');metricTooltip.id='metric-tooltip';metricTooltip.className='metric-tooltip';metricTooltip.setAttribute('role','tooltip');document.body.append(metricTooltip)}
 const demo=!!anchor.closest('#example-results');metricTooltip.lang=demo?'en':locale;metricTooltip.textContent=demo?(metricDefinitions[key]?.[0]||''):(metricHelp[key]||'');metricTooltip.hidden=false;tooltipAnchor=anchor;anchor.setAttribute('aria-expanded','true');
 const rect=anchor.closest('th').getBoundingClientRect(),tip=metricTooltip.getBoundingClientRect(),margin=10;
 const left=Math.max(margin,Math.min(rect.left+rect.width/2-tip.width/2,window.innerWidth-tip.width-margin));
 let top=rect.top-tip.height-8;if(top<margin)top=rect.bottom+8;
 metricTooltip.style.left=left+'px';metricTooltip.style.top=Math.max(margin,Math.min(top,window.innerHeight-tip.height-margin))+'px';
}
function bindMetricTooltips(root=$('result-content')){
 const ths=root?.querySelectorAll('[data-metric]')||[];
 ths.forEach(th=>{
  const key=th.dataset.metric,info=th.querySelector('.metric-info');
  if(!info||!metricHelp[key]||th.dataset.metricBound==='1')return;
  th.dataset.metricBound='1';
  th.addEventListener('pointerenter',e=>{if(e.pointerType!=='touch')showMetricTooltip(info,key)});
  th.addEventListener('pointerleave',()=>{if(document.activeElement!==info)hideMetricTooltip()});
  info.addEventListener('focus',()=>showMetricTooltip(info,key));
  info.addEventListener('blur',hideMetricTooltip);
  info.addEventListener('click',e=>{e.stopPropagation();showMetricTooltip(info,key)});
  info.addEventListener('keydown',e=>{if(e.key==='Escape'){hideMetricTooltip();e.stopPropagation()}});
 });
}
if(typeof window!=='undefined'){window.addEventListener('scroll',hideMetricTooltip,true);window.addEventListener('resize',hideMetricTooltip);document.addEventListener('pointerdown',e=>{if(!e.target.closest('.metric-info')&&!e.target.closest('[data-metric]'))hideMetricTooltip()});}

let output='',filename='',rows=[],sort={key:'volume',dir:-1};
const val=id=>$(id)?.value.trim()??'';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=n=>n==null?'—':Number(n).toLocaleString(fmtLocale);
const money=n=>n==null?'—':'$'+Number(n).toFixed(2);
function absoluteUrl(s){let u;try{u=new URL(s)}catch{throw Error(t('Enter a valid absolute URL.','Ingresa una URL absoluta válida.'))}if(!['https:','http:'].includes(u.protocol)||u.username||u.password)throw Error(t('Use an HTTP or HTTPS URL without credentials.','Usa una URL HTTP o HTTPS sin credenciales.'));return u.href}
// Match the magnifier and rising trend mark used by the website header.
const seoBrandIcon='<svg aria-hidden="true" viewBox="0 0 24 24" width="34" height="34" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 5 5M6.5 13l3-4 3 2 3-5"/></svg>';
const isFreePlan=data=>['free','guest'].includes(data?.plan);
const keywordIdeaLimit=plan=>plan==='guest'?10:plan==='free'?20:100;
function keywordLimitGate(role,requested){
 const cap=['admin','pro'].includes(role)?100:role==='free'?20:10;
 return {cap,reason:requested<=cap?null:(!role||role==='guest')?'guest_preview':'pro_preview'};
}
const siteHref=slug=>(locale==='en'?'':'/'+locale)+'/'+slug+'/';
const accountHref=()=>siteHref('account')+'?'+new URLSearchParams({return:location.pathname+location.search});
const registerHref=()=>siteHref('account')+'?'+new URLSearchParams({register:'1',return:location.pathname+location.search});
const proHref=()=>siteHref('account')+'?'+new URLSearchParams({upgrade:'1',...(!globalThis.SEOAccount?{register:'1'}:{}),return:location.pathname+location.search});
function volumeHref(){return (locale==='en'?'':'/'+locale)+'/keyword-volume-checker/'}
function researchCta(reason,plan){
 const guest=reason?.startsWith('guest_')||(plan==='guest'&&['pro_preview','daily_limit','api_allowance'].includes(reason));
 if(guest)return {variant:'free',heading:reason==='guest_limit'?t('Your trial is complete','Tu prueba gratuita terminó'):t('Keep researching for free','Sigue investigando gratis'),detail:t('Create a free account to unlock more searches.','Crea una cuenta gratis para desbloquear más búsquedas.'),href:registerHref(),label:t('Create free account','Crear cuenta gratis')};
 if(reason==='pro_preview'||(['daily_limit','api_allowance'].includes(reason)&&plan==='free'))return {variant:'pro',heading:reason==='daily_limit'?t('You reached your free daily limit','Llegaste al límite diario gratuito'):t('Go further with Pro','Llega más lejos con Pro'),detail:t('More keyword ideas, expanded competitor research, backlinks and local SEO opportunities.','Más ideas de palabras clave, análisis ampliado de competidores, backlinks y oportunidades de SEO local.'),href:proHref(),label:t('View Pro plan','Ver plan Pro')};
 if(['daily_limit','api_allowance'].includes(reason)&&plan==='pro')return {href:accountHref(),label:t('View account usage','Ver uso de mi cuenta')};
 if(reason==='account_pending')return {href:accountHref(),label:t('My account','Mi cuenta')};
 if(reason==='sign_in')return {href:accountHref(),label:t('Sign in','Iniciar sesión')};
 if(reason==='keyword_volume')return {href:volumeHref(),label:t('Open Keyword Volume Checker','Abrir comprobador de volumen')};
 return null;
}
// Premium rows are visual placeholders, not obscured provider records. Restricted
// data never reaches the browser, DOM, sorting, clipboard, or CSV export.
function previewUpsell(shown,total=null,columns=5,kind='',plan='free'){
 const known=total!=null&&Number.isFinite(Number(total)),additional=known?Math.max(0,Number(total)-shown):null;
 if(shown<=0||(known&&additional<=0))return '';
 const count=known?Math.min(2,Math.ceil(additional)):2;
 const guest=plan==='guest';
 const heading=guest?t('Keep researching for free','Sigue investigando gratis'):t('More results with Pro','Más resultados con Pro');
 const cta=guest?t('Create free account','Crear cuenta gratis'):t('View more with Pro','Ver más con Pro');
 const detail=guest?t('Create a free account to unlock more searches.','Crea una cuenta gratis para desbloquear más búsquedas.'):known?fmt(additional)+' '+t('additional matches found. Explore more with Pro.','coincidencias adicionales encontradas. Explora más con Pro.'):t('Explore larger reports and advanced results with Pro.','Explora informes más amplios y resultados avanzados con Pro.');
 const skeletons=Array.from({length:count},(_,i)=>'<div class="locked-preview-row">'+Array.from({length:columns},(_,j)=>'<span class="locked-preview-cell"><i style="--skeleton-width:'+(j===0?82:36+(i*17+j*19)%50)+'%"></i>'+(j===0&&kind==='leads'?'<i style="--skeleton-width:68%"></i>':'')+'</span>').join('')+'</div>').join('');
 return '<div class="locked-results '+(kind==='leads'?'locked-leads':'')+'" style="--locked-rest:'+Math.max(1,columns-1)+'"><div class="locked-preview-rows" aria-hidden="true">'+skeletons+'</div><div class="locked-results-overlay"><div class="locked-results-promo'+(guest?' locked-results-free':'')+'"><div class="locked-results-message"><span class="locked-mini-icon" aria-hidden="true">'+seoBrandIcon+'</span><div><strong>'+esc(heading)+'</strong><p>'+esc(detail)+'</p></div></div><button type="button" class="button small" data-upgrade="'+(guest?'guest_preview':'pro_preview')+'">'+esc(cta)+' →</button></div></div></div>';
}
function openGuestSignup(reason='guest_limit'){
 if(globalThis.openSEOAuth?.({register:true,reason}))return;
 const existing=$('upgrade-dialog');if(existing?.open)return;
 const dialog=existing||document.createElement('dialog');dialog.id='upgrade-dialog';dialog.className='upgrade-dialog guest-dialog';dialog.setAttribute('aria-labelledby','upgrade-title');
 const heading=reason==='guest_limit'?t('Ready to discover more?','¿Listo para descubrir más?'):reason==='guest_preview'?t('Keep researching for free','Sigue investigando gratis'):t('Keep researching for free','Sigue investigando gratis');
 const detail=reason==='guest_allowance'?t('Guest research is temporarily limited. Create an account to access the Free plan.','Las consultas de invitado están temporalmente limitadas. Crea una cuenta para acceder al plan Free.'):t('Create your free account to continue exploring keywords, competitors and backlinks.','Crea tu cuenta gratis para seguir explorando palabras clave, competidores y backlinks.');
 dialog.innerHTML='<button class="upgrade-close" type="button" aria-label="'+esc(t('Close','Cerrar'))+'">×</button><div class="upgrade-modal-mark" aria-hidden="true">'+seoBrandIcon+'</div><span class="pill green">'+esc(t('Free access','Acceso gratuito'))+'</span><h2 id="upgrade-title">'+esc(heading)+'</h2><p>'+esc(detail)+'</p><div class="trial-stat"><strong aria-hidden="true">'+seoBrandIcon+'</strong><span>'+esc(t('More searches with your free account','Más búsquedas con tu cuenta gratis'))+'</span></div><ul><li>✓ '+esc(t('Search volume and SEO difficulty','Volumen de búsqueda y dificultad SEO'))+'</li><li>✓ '+esc(t('More keyword ideas per search','Más ideas de palabras clave por búsqueda'))+'</li><li>✓ '+esc(t('Keyword ideas and backlink previews','Ideas de palabras clave y vistas previas de backlinks'))+'</li><li>✓ '+esc(t('No credit card required','No requiere tarjeta de crédito'))+'</li></ul><a class="button upgrade-primary" href="'+esc(registerHref())+'">'+esc(t('Create free account','Crear cuenta gratis'))+' →</a><p class="subtle">'+esc(t('Verify your email or continue with Google. Usage limits apply.','Verifica tu correo o continúa con Google. Se aplican límites de uso.'))+'</p><a class="plan-limit-link" href="'+esc(siteHref('terms'))+'">'+esc(t('View usage limits','Ver límites de uso'))+'</a><button type="button" class="upgrade-later">'+esc(t('Maybe later','Quizás más tarde'))+'</button>';
 if(!existing)document.body.append(dialog);
 dialog.querySelector('.upgrade-close').addEventListener('click',()=>dialog.close());dialog.querySelector('.upgrade-later').addEventListener('click',()=>dialog.close());dialog.showModal();
}
function openUpgrade(reason='pro_preview'){
 if(reason.startsWith('guest_')){openGuestSignup(reason);return;}
 const existing=$('upgrade-dialog');if(existing?.open)return;
 const dialog=existing||document.createElement('dialog');dialog.id='upgrade-dialog';dialog.className='upgrade-dialog pro-dialog';dialog.setAttribute('aria-labelledby','upgrade-title');
 const daily=reason==='daily_limit',allowance=reason==='api_allowance';
 const heading=daily?t('You reached your free daily limit','Llegaste al límite diario gratuito'):allowance?t('Your free live-data allowance is reached','Agotaste el cupo gratuito de datos en vivo'):t('Go further with Pro','Llega más lejos con Pro');
 const detail=daily?t('Your daily allowance resets at midnight UTC. Upgrade to Pro to keep researching.','Tu cupo diario se renueva a medianoche UTC. Pasa a Pro para seguir investigando.'):allowance?t('Your existing results may still be available within your daily limit. Explore more with Pro.','Tus resultados guardados pueden seguir disponibles dentro del límite diario. Explora más con Pro.'):t('Discover more keywords, analyze competitors and uncover new link opportunities in one place.','Descubre más palabras clave, analiza competidores y encuentra nuevas oportunidades de enlaces en un solo lugar.');
 const href=proHref();
 dialog.innerHTML='<button class="upgrade-close" type="button" aria-label="'+esc(t('Close','Cerrar'))+'">×</button><div class="upgrade-modal-mark" aria-hidden="true">'+seoBrandIcon+'</div><span class="pill">SEO Discover Pro</span><h2 id="upgrade-title">'+esc(heading)+'</h2><p>'+esc(detail)+'</p><div class="upgrade-price">US$17.99 <small>/ '+esc(t('month','mes'))+'</small></div><ul><li>✓ '+esc(t('Expanded daily research allowance','Cupo diario de investigación ampliado'))+'</li><li>✓ '+esc(t('Expanded keyword research results','Resultados ampliados de palabras clave'))+'</li><li>✓ '+esc(t('Expanded domain and competitor insights','Análisis ampliado de dominios y competidores'))+'</li><li>✓ '+esc(t('Expanded backlink and referring domain reports','Informes ampliados de backlinks y dominios referentes'))+'</li><li>✓ '+esc(t('Expanded local business discovery','Búsqueda ampliada de negocios locales'))+'</li></ul><a class="button upgrade-primary" href="'+esc(href)+'">'+esc(globalThis.SEOBillingLive?t('Upgrade to Pro','Pásate a Pro'):t('Request Pro access','Solicitar acceso Pro'))+' →</a><p class="subtle plan-modal-terms">'+esc(t('Daily limits are maximums. New-data reports also use a monthly allowance; larger reports use more of it. Track your remaining allowance in your account.','Los límites diarios son máximos. Los informes con datos nuevos también utilizan un cupo mensual; los informes más amplios consumen más. Consulta el cupo restante en tu cuenta.'))+'</p><p class="subtle">'+esc(globalThis.SEOBillingLive?t('Monthly subscription · Cancel anytime.','Suscripción mensual · Cancela cuando quieras.'):t('Early access · No payment will be collected yet.','Acceso anticipado · Aún no se realizará ningún cobro.'))+'</p><a class="plan-limit-link" href="'+esc(siteHref('terms'))+'">'+esc(t('View usage limits','Ver límites de uso'))+'</a><button type="button" class="upgrade-later">'+esc(t('Continue with Free','Continuar con Free'))+'</button>';
 if(!existing)document.body.append(dialog);
 dialog.querySelector('.upgrade-close').addEventListener('click',()=>dialog.close());
 dialog.querySelector('.upgrade-later').addEventListener('click',()=>dialog.close());
 if(!dialog.open)dialog.showModal();
}
function checkResearchResponse(response,data){
 globalThis.refreshSEOAccount?.();
 if(!response.ok||!data.ok){
  if(data.plan==='guest'&&['guest_limit','guest_allowance','guest_preview','pro_preview'].includes(data.error_code))openUpgrade(data.error_code==='pro_preview'?'guest_preview':data.error_code);
  else if(data.plan==='free'&&['daily_limit','api_allowance','pro_preview'].includes(data.error_code))openUpgrade(data.error_code);
  throw Object.assign(Error(apiError(data)),{cta:researchCta(data.error_code,data.plan)});
 }
}
function show(html,text='',file='result.txt'){hideMetricTooltip();const demo=$('example-results');if(demo)demo.hidden=true;$('results').hidden=false;$('result-content').innerHTML=html;globalThis.SEOCharts?.render($('result-content'));bindBubbleCharts($('result-content'));bindMetricTooltips();bindGeneratedCopy($('result-content'));$('result-content').querySelectorAll('[data-upgrade]').forEach(b=>b.addEventListener('click',()=>openUpgrade(b.dataset.upgrade)));output=text;filename=file;$('copy').hidden=!text;$('download').hidden=!text}
function generatedCard(label,value,codeBlock=false){
 return '<div class="generated-card"><div class="generated-card-head"><strong>'+esc(label)+'</strong><button type="button" class="button secondary small" data-copy-block aria-label="'+esc(t('Copy','Copiar')+' '+label)+'">'+esc(t('Copy','Copiar'))+'</button></div><pre class="generated-value'+(codeBlock?' output':'')+'">'+esc(value)+'</pre><span class="generated-copy-status" role="status" aria-live="polite"></span></div>';
}
function generatedFields(fields){
 return '<div class="generated-fields">'+fields.map(([label,value])=>generatedCard(label,value)).join('')+'</div>';
}
function bindGeneratedCopy(root){
 (root?.querySelectorAll('[data-copy-block]')||[]).forEach(button=>{
  if(button.dataset.copyBound==='1')return;button.dataset.copyBound='1';
  button.addEventListener('click',async()=>{
   const card=button.closest('.generated-card'),value=card?.querySelector('.generated-value'),feedback=card?.querySelector('.generated-copy-status');
   if(!value||!feedback)return;
   const demo=!!button.closest('#example-results');
   try{
    await navigator.clipboard.writeText(value.textContent);
    feedback.textContent=demo?'Copied.':t('Copied.','Copiado.');
   }catch{
    try{const selection=window.getSelection(),range=document.createRange();range.selectNodeContents(value);selection.removeAllRanges();selection.addRange(range);}catch{}
    feedback.textContent=demo?'Select and copy the text.':t('Select and copy the text.','Selecciona y copia el texto.');
   }
  });
 });
}
function code(text,file){show(generatedCard(file,text,true),text,file)}

function status(msg,err=false,cta=null){
 const node=$('status');if(!node)return;
 if(cta){
  node.className='action-notice conversion-card conversion-'+(cta.variant||'neutral');
  node.innerHTML='<span class="action-notice-icon conversion-icon" aria-hidden="true">'+seoBrandIcon+'</span><div class="action-notice-copy conversion-copy"><strong>'+esc(cta.heading||msg)+'</strong>'+(cta.detail?'<p>'+esc(cta.detail)+'</p>':'')+'</div><a class="button conversion-button" href="'+esc(cta.href)+'">'+esc(cta.label)+' →</a>';
 }else{node.textContent=msg;node.className=err?'notice error':'subtle'}
}
function researchCompleteMessage(data){
 const partial=Object.keys(data.errors||{}).length>0;
 const message=partial?t('Partial report: some sections are unavailable.','Informe parcial: algunas secciones no están disponibles.'):t('Research complete.','Consulta completada.');
 if(!data.cached_at||!Number.isFinite(Number(data.cached_at)))return message;
 const date=new Intl.DateTimeFormat(fmtLocale,{dateStyle:'medium',timeZone:'UTC'}).format(new Date(Number(data.cached_at)*1000));
 return message+' · '+t('Includes saved data from','Incluye datos guardados del')+' '+date;
}
function words(s){return s.toLocaleLowerCase().match(/[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu)||[]}
function csvCell(value){const s=String(value??'');return '"'+(/^(?:\s*[=+\-@]|[\t\r\n])/.test(s)?"'"+s:s).replaceAll('"','""')+'"'}
function trend(hist){if(!Array.isArray(hist)||!hist.length)return '—';const ordered=hist.slice().sort((a,b)=>a.year-b.year||a.month-b.month).slice(-12),max=Math.max(1,...ordered.map(x=>x.search_volume||0));return '<div class="trend" aria-label="'+t('Monthly search trend','Tendencia de búsquedas mensuales')+'">'+ordered.map(x=>'<i title="'+esc(x.year+'-'+String(x.month).padStart(2,'0')+': '+fmt(x.search_volume))+'" style="height:'+Math.max(3,Math.round((x.search_volume||0)/max*30))+'px"></i>').join('')+'</div>'}
function countryFlag(iso){
 const code=String(iso||'').toUpperCase();
 return /^[A-Z]{2}$/.test(code)?String.fromCodePoint(...Array.from(code,c=>0x1F1E6+c.charCodeAt(0)-65)):'🌐';
}
function resultCountry(){
 const option=countrySelect?.selectedOptions[0];
 return {name:option?.textContent||t('Country','País'),iso:option?.dataset.iso||''};
}
function countryMetric(country,city=''){
 const code=String(country?.iso||'').toLowerCase(),known=/^[a-z]{2}$/.test(code)&&(globalThis.SEO_FLAGS||[]).includes(code);
 return '<div class="metric metric-country"><small>'+esc((country?.name||t('Country','País'))+(String(city||'').trim()?' - '+String(city).trim():''))+'</small><span class="country-flag-frame" aria-hidden="true">'+(known?'<img class="country-flag-img" src="/assets/flags/'+code+'.svg" width="64" height="48" alt="">':'<span class="country-flag">'+countryFlag(country?.iso)+'</span>')+'</span></div>';
}
// Keep the original query and its loaded rows separate from the visible table.
const KEYWORD_EXPAND_STEPS=[10,20,50,100];
let activeKeywordReport=null;
function uniqueKeywordRows(items){
 const seen=new Set();
 return items.filter(item=>{const key=String(item?.keyword||'').trim().toLowerCase();if(!key||seen.has(key))return false;seen.add(key);return true});
}
function startKeywordReport(data,request){
 const cap=keywordIdeaLimit(data.plan);
 const received=(Array.isArray(data.items)?data.items:[]).slice(0,Math.min(request.limit,cap));
 rows=uniqueKeywordRows(received);
 activeKeywordReport={data,request:{...request},offset:received.length,visible:Math.min(10,rows.length),exhausted:received.length<request.limit,busy:false,error:'',cta:null};
 return activeKeywordReport;
}
function keywordExpansion(data){
 const state=activeKeywordReport?.data===data?activeKeywordReport:null;
 const shown=state?Math.min(state.visible,rows.length):rows.length;
 const cap=keywordIdeaLimit(data.plan),known=data.total!=null&&Number.isFinite(Number(data.total)),total=known?Math.max(0,Number(data.total)):Infinity;
 let next=null;
 if(state&&shown>0){
  if(shown<rows.length){
   next={visible:Math.min(rows.length,KEYWORD_EXPAND_STEPS.find(n=>n>shown)||rows.length),fetch:false};
  }else if(!state.exhausted&&state.offset<Math.min(cap,total)){
   const target=Math.min(cap,total,KEYWORD_EXPAND_STEPS.find(n=>n>state.offset)||cap);
   if(target>state.offset)next={offset:state.offset,limit:target-state.offset,fetch:true};
  }
 }
 const reachedCap=state?state.offset>=cap:rows.length>=cap;
 return {state,shown,next,locked:isFreePlan(data)&&reachedCap&&shown>=rows.length};
}
function keywordExpandControl(view){
 const state=view.state;if(!state)return '';
 const next=view.next;
 const cta=state.cta,notice=state.error?'<div class="notice '+(cta?'':'error')+'" role="status">'+esc(cta?.heading||state.error)+(cta?.href?' <a class="button small" href="'+esc(cta.href)+'">'+esc(cta.label)+' →</a>':'')+'</div>':'';
 if(!next)return notice;
 const hint=next.fetch?t('Load additional results. Uses one search.','Carga resultados adicionales. Utiliza una consulta.'):fmt(rows.length)+' '+t('results loaded','resultados cargados');
 return '<div class="keyword-expand">'+notice+'<button id="expand-keywords" type="button" class="button secondary keyword-expand-button" '+(state.busy?'disabled':'')+'><span>'+esc(t('Show more results','Mostrar más resultados'))+'</span><span class="expand-chevron" aria-hidden="true">↓</span></button><p class="subtle">'+esc(hint)+'</p></div>';
}
async function expandKeywordReport(data){
 const view=keywordExpansion(data),state=view.state,next=view.next;
 if(!state||!next||state.busy||$('submit-tool')?.hasAttribute?.('data-loading'))return;
 state.error='';state.cta=null;
 if(!next.fetch){state.visible=next.visible;tableMeta(data);return;}
 state.busy=true;
 const expandButton=$('expand-keywords'),searchButton=$('submit-tool');
 seoButtonLoading(expandButton,true);
 if(searchButton)searchButton.disabled=true;
 try{
  const response=await fetch('/api.php',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...state.request,offset:next.offset,limit:next.limit})});
  let page;try{page=await response.json()}catch{throw Error(t('Something went wrong.','Ocurrió un error.'))}
  checkResearchResponse(response,page);
  if(activeKeywordReport!==state)return;
  const received=(Array.isArray(page.items)?page.items:[]).slice(0,next.limit);
  if(page.plan)data.plan=page.plan;
  if(page.total!=null)data.total=page.total;
  if(page.cached_at){data.cached_at=data.cached_at?Math.min(Number(data.cached_at),Number(page.cached_at)):page.cached_at;status(researchCompleteMessage(data));}
  state.offset=next.offset+received.length;
  state.exhausted=received.length<next.limit;
  rows=uniqueKeywordRows([...rows,...received]).slice(0,keywordIdeaLimit(data.plan));
  state.visible=rows.length;
 }catch(err){state.error=err.message||t('Something went wrong.','Ocurrió un error.');state.cta=err.cta||null;}
 finally{
  state.busy=false;
  seoButtonLoading(expandButton,false);
  if(searchButton)searchButton.disabled=selectedLanguageSource()==='';
  if(activeKeywordReport===state)tableMeta(data);
 }
}
function tableMeta(data){
 const cols=[['keyword',t('Keyword','Palabra clave')],['volume',t('Volume','Volumen')],['kd','KD'],['cpc','CPC'],['ads',t('Ads competition','Competencia Ads')],['intent',t('Intent','Intención')],['trend',t('Trend','Tendencia')]];
 const sorted=rows.slice().sort((a,b)=>{let av=a[sort.key],bv=b[sort.key];if(av==null)return bv==null?0:1;if(bv==null)return -1;return sort.dir*(typeof av==='number'&&typeof bv==='number'?av-bv:String(av).localeCompare(String(bv)))});
 const intents={informational:t('Informational','Informativa'),commercial:t('Commercial','Comercial'),transactional:t('Transactional','Transaccional'),navigational:t('Navigational','Navegacional')};
 const header=cols.map(([key,label])=>metricHeader(label,key==='keyword'?'':key,key==='trend'?esc(label):'<button type="button" class="sortbtn" data-sort="'+key+'">'+esc(label)+(key===sort.key?(sort.dir===1?' ↑':' ↓'):' ↕')+'</button>')).join('');
 const view=keywordExpansion(data),visible=sorted.slice(0,view.shown);
 const locked=view.locked?previewUpsell(view.shown,data.total,cols.length,'',data.plan):'';
 const html=(data.source==='google_ads'?'<div class="notice">'+esc(adsWarning())+'</div>':'')+'<div class="metrics keyword-metrics">'+countryMetric(data.country)+domainMetric(t('Matching keywords','Coincidencias'),fmt(data.total),'','keywords')+domainMetric(t('Results shown','Resultados mostrados'),fmt(view.shown),'','list')+'</div><div class="tablewrap"><table><thead><tr>'+header+'</tr></thead><tbody>'+visible.map(r=>'<tr><td>'+esc(r.keyword)+'</td><td>'+fmt(r.volume)+'</td><td>'+(r.kd==null?'—':'<span class="pill '+(r.kd<=20?'green':r.kd<=50?'amber':'red')+'">'+fmt(r.kd)+'</span>')+'</td><td>'+money(r.cpc)+'</td><td>'+esc(adsLabels[r.ads]??r.ads??'—')+'</td><td>'+esc(intents[r.intent]??r.intent??'—')+'</td><td>'+trend(r.history)+'</td></tr>').join('')+'</tbody></table>'+locked+'</div>'+keywordExpandControl(view)+(!rows.length?'<p class="empty">'+t('No matching data. Try different filters.','No hay datos coincidentes. Prueba otros filtros.')+'</p>':'')+'<p class="subtle">'+t('Source: DataForSEO. KD is organic difficulty; Ads competition is advertising competition. Metrics are estimates.','Fuente: DataForSEO. KD es dificultad orgánica; Ads es competencia publicitaria. Las métricas son estimaciones.')+'</p>';
 const csv=[[t('Keyword','Palabra clave'),t('Volume','Volumen'),'KD','CPC',t('Ads competition','Competencia Ads'),t('Intent','Intención')],...sorted.map(r=>[r.keyword,r.volume,r.kd,r.cpc,r.ads,r.intent])].map(r=>r.map(csvCell).join(',')).join('\r\n');
 show(html,rows.length?csv:'','keywords.csv');$('expand-keywords')?.addEventListener('click',()=>expandKeywordReport(data));$('result-content').querySelectorAll('[data-sort]').forEach(b=>b.addEventListener('click',()=>{sort={key:b.dataset.sort,dir:sort.key===b.dataset.sort?-sort.dir:(b.dataset.sort==='keyword'?1:-1)};tableMeta(data)}));
}
const domainSectionLabels=()=>({
 overview:t('Search visibility','Visibilidad en buscadores'),summary:t('Link profile — global','Perfil de enlaces — global'),
 keywords:t('Top organic keywords','Principales palabras orgánicas'),backlinks:t('Top backlinks — global','Principales backlinks — global'),
 referrers:t('Referring domains — global','Dominios referentes — global'),competitors:t('Search competitors','Competidores en buscadores')
});
const domainNumber=n=>n==null||!Number.isFinite(Number(n))?'—':fmt(Math.round(Number(n)));
function metricIcon(kind){
 const paths={chart:'<path d="M3 4v17h18M7 16l4-5 4 2 5-7" /><path d="M16 6h4v4"/>',keywords:'<circle cx="10" cy="10" r="5.5"/><path d="m14 14 6 6M8 10h4"/>',link:'<path d="M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-2 2M14 11a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l2-2"/>',globe:'<circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18"/>',paid:'<circle cx="12" cy="12" r="9"/><path d="M15 8h-4a2 2 0 0 0 0 4h2a2 2 0 0 1 0 4H9m3-10v12"/>',business:'<rect x="4" y="9" width="16" height="11" rx="2"/><path d="M3 9l2-5h14l2 5M9 20v-6h6v6"/>',target:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',list:'<path d="M5 6h14M5 12h14M5 18h14"/>',up:'<path d="m3 17 7-7 4 4 7-8M16 6h5v5"/>',down:'<path d="m3 7 7 7 4-4 7 8M16 18h5v-5"/>',shield:'<path d="m12 3 8 3v6c0 5-8 9-8 9s-8-4-8-9V6zM12 8v5m0 3h.01"/>'};
 return '<svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(paths[kind]||paths.chart)+'</svg>';
}
function domainMetric(label,value,help='',kind='chart'){
 return '<div class="metric metric-visual metric-kind-'+kind+'"'+(help?' title="'+esc(help)+'"':'')+'><small>'+esc(label)+'</small><div class="metric-value-row"><strong>'+esc(value)+'</strong><span class="metric-visual-icon">'+metricIcon(kind)+'</span></div></div>';
}
function scoreMetric(label,value,kind='authority',help=''){
 const valid=value!==null&&value!==undefined&&value!==''&&Number.isFinite(Number(value))&&Number(value)>=0&&Number(value)<=100;
 const score=valid?Number(value):0,tone=kind==='spam'?(score<=20?'#169d76':score<=50?'#d5982c':'#db5259'):'#6755d9';
 const text=valid?domainNumber(score):'—';
 return '<div class="metric metric-score metric-score-'+kind+'"'+(help?' title="'+esc(help)+'"':'')+'><small>'+esc(label)+'</small><div class="score-gauge" style="--gauge-progress:'+score+'%;--gauge-color:'+(valid?tone:'#cbd5e1')+'" role="img" aria-label="'+esc(label+': '+text+(valid?' / 100':''))+'"><div class="score-gauge-center"><strong>'+esc(text)+'</strong><span aria-hidden="true">/ 100</span></div></div></div>';
}
function domainUrl(value,label=value){
 if(!value)return '—';
 try{
  const u=new URL(value);
  if(!['http:','https:'].includes(u.protocol)||u.username||u.password)throw Error('Invalid external URL');
  return '<a class="domain-url" href="'+esc(u.href)+'" target="_blank" rel="noopener noreferrer" title="'+esc(value)+'">'+esc(label)+'</a>';
 }catch{return '<span class="domain-url" title="'+esc(value)+'">'+esc(label)+'</span>'}
}
function domainHomepage(domain){
 if(!domain)return '—';
 return domainUrl('https://'+domain,domain);
}
function reportTable(items,columns,id,locked='',defaultSort=null){
 if(!items?.length)return '<p class="empty">'+t('No matching data. Try different filters.','No hay datos coincidentes. Prueba otros filtros.')+'</p>';
 return '<div class="tablewrap"><table class="domain-table" data-report-table="'+id+'"><thead><tr>'+columns.map(([label,fn,key],i)=>{const active=defaultSort?.index===i,dir=active?defaultSort.dir:null;return metricHeader(label,key,'<button type="button" class="sortbtn" data-report-sort="'+i+'"'+(active?' data-dir="'+dir+'"':'')+'>'+esc(label)+(active?(dir==='desc'?' ↓':' ↑'):' ↕')+'</button>',active?' aria-sort="'+(dir==='desc'?'descending':'ascending')+'"':'')}).join('')+'</tr></thead><tbody>'+items.map(r=>'<tr>'+columns.map(([label,fn])=>'<td>'+fn(r)+'</td>').join('')+'</tr>').join('')+'</tbody></table>'+locked+'</div>';
}
function domainPanel(key,report,contents,action=''){
 const label=domainSectionLabels()[key],error=report.errors?.[key];
 return '<section class="report-panel"><h3>'+esc(label)+'</h3>'+(!report.sections?.[key]?'<p class="notice error">'+esc(t('This section is unavailable.','Esta sección no está disponible.'))+(error?' ('+esc(error)+')':'')+'</p>':contents)+action+'</section>';
}
function rankingChart(organic){
 const bins=[['1','pos_1'],['2–3','pos_2_3'],['4–10','pos_4_10'],['11–20','pos_11_20'],['21–30','pos_21_30'],['31–40','pos_31_40'],['41–50','pos_41_50'],['51–60','pos_51_60'],['61–70','pos_61_70'],['71–80','pos_71_80'],['81–90','pos_81_90'],['91–100','pos_91_100']];
 if(!bins.some(([,key])=>organic[key]!=null))return '<p class="subtle">—</p>';
 const max=Math.max(1,...bins.map(([,key])=>Number(organic[key])||0));
 return '<div data-chart="bar" data-palette="rankings" data-series="'+esc(JSON.stringify(bins.map(([label,key])=>({label,value:organic[key]==null?null:Number(organic[key])}))))+'" aria-label="'+esc(t('Organic position distribution','Distribución de posiciones orgánicas'))+'"><div class="ranking-chart chart-fallback">'+bins.map(([label,key],i)=>{
  const value=organic[key],n=Number(value)||0;
  return '<div class="rank-bin"><span>'+domainNumber(value)+'</span><div class="rank-track"><i class="'+(i<3?'top-rank':'')+'" style="height:'+Math.min(100,Math.max(0,n/max*100))+'%"></i></div><small>'+label+'</small></div>';
 }).join('')+'</div></div>';
}
function domainLabels(){
 return {
 traffic:t('Estimated organic visits / month','Visitas orgánicas estimadas / mes'),organic:t('Organic keywords','Palabras clave orgánicas'),
 authority:t('Domain Rank (0–100)','Autoridad del dominio (0–100)'),backlinks:t('Backlinks','Backlinks'),
 referring:t('Referring domains','Dominios referentes'),spam:t('Backlink spam score','Spam Score de backlinks'),position:t('Position','Posición'),
 url:t('Ranking URL','URL posicionada'),anchor:t('Anchor text','Texto ancla'),source:t('Source URL','URL de origen'),target:t('Target URL','URL de destino'),
 domain:t('Domain','Dominio'),follow:t('Link attribute','Atributo del enlace'),first:t('First seen','Primera detección'),shared:t('Shared keywords','Palabras en común'),
 rank:t('Link contribution (0–100)','Autoridad aportada (0–100)'),paid:t('Estimated paid visits / month','Visitas pagadas estimadas / mes')
 };
}
function domainColumns(labels){
 return {
  keywords:[[t('Keyword','Palabra clave'),r=>esc(r.keyword??'—')],[labels.position,r=>domainNumber(r.position),'position'],[t('Volume','Volumen'),r=>domainNumber(r.volume),'volume'],['KD',r=>domainNumber(r.kd),'kd'],[labels.traffic,r=>domainNumber(r.traffic),'keyword_traffic'],[labels.url,r=>domainUrl(r.url),'ranking_url']],
  backlinks:[[labels.source,r=>domainUrl(r.url_from),'source_url'],[labels.target,r=>domainUrl(r.url_to),'target_url'],[labels.anchor,r=>esc(r.anchor||'—'),'anchor'],[labels.authority,r=>domainNumber(r.domain_from_rank),'authority'],[labels.follow,r=>r.dofollow==null?'—':r.dofollow?'<span class="pill green">Follow</span>':'<span class="pill">Nofollow</span>','follow'],[labels.spam,r=>domainNumber(r.backlink_spam_score),'spam'],[labels.first,r=>esc(r.first_seen?.slice(0,10)||'—'),'first_seen']],
  referrers:[[labels.domain,r=>domainHomepage(r.domain)],[labels.backlinks,r=>domainNumber(r.backlinks),'backlinks'],[labels.rank,r=>domainNumber(r.rank),'contribution'],[labels.first,r=>esc(r.first_seen?.slice(0,10)||'—'),'first_seen']],
  competitors:[[labels.domain,r=>domainHomepage(r.domain)],[labels.shared,r=>domainNumber(r.intersections),'shared'],[labels.organic,r=>domainNumber(r.keywords),'organic'],[labels.traffic,r=>domainNumber(r.traffic),'organic_traffic']]
 };
}
function competitorBubbleChart(rows,domain,labels){
 // Data from the exact same visible rows as the table: no hidden Pro records.
 const numeric=v=>v!==null&&v!==undefined&&v!==''&&Number.isFinite(Number(v))&&Number(v)>=0;
 const points=rows.filter(r=>r.domain&&numeric(r.keywords)&&numeric(r.traffic)&&numeric(r.intersections)).map(r=>({name:String(r.domain),x:Number(r.keywords),y:Number(r.traffic),size:Number(r.intersections)}));
 if(!points.length)return '';
 const title=t('Competitive positioning map','Mapa de posicionamiento competitivo'),sizeLabel=t('Bubble size: shared keywords','Tamaño de burbuja: palabras clave compartidas'),scaleLabel=t('Logarithmic axes (including zero)','Ejes logarítmicos (incluido el cero)');
 const W=780,H=350,L=65,R=35,T=30,B=58,maxX=Math.max(1,...points.map(p=>p.x)),maxY=Math.max(1,...points.map(p=>p.y)),maxSize=Math.max(1,...points.map(p=>p.size));
 const ceiling=n=>Math.max(10,10**Math.ceil(Math.log10(n)));
 const xMax=ceiling(maxX),yMax=ceiling(maxY);
 const project=(v,max)=>Math.log10(1+v)/Math.log10(1+max);
 const px=v=>L+28+project(v,xMax)*(W-L-R-56),py=v=>H-B-28-project(v,yMax)*(H-T-B-56);
 const ticks=max=>[0,...Array.from({length:Math.floor(Math.log10(max))+1},(_,i)=>10**i)];
 const compact=new Intl.NumberFormat(fmtLocale,{notation:'compact',maximumFractionDigits:1});
 const palette=['#3b82f6','#0ea78e','#8a63d2','#ec9967','#d45891','#1596b7','#7a9e38','#ce6a44','#6a83bd','#bf7ad5'];
 points.forEach((p,i)=>{p.id=i;p.own=p.name.toLowerCase().replace(/^www\./,'')===String(domain).toLowerCase().replace(/^www\./,'');p.color=p.own?'#235de4':palette[(i+1)%palette.length];p.radius=p.size===0?3:Math.max(4,29*Math.sqrt(p.size/maxSize));p.detail=p.name+' · '+labels.organic+': '+fmt(p.x)+' · '+labels.traffic+': '+fmt(p.y)+' · '+labels.shared+': '+fmt(p.size)});
 const grids=ticks(xMax).map(v=>'<line x1="'+px(v)+'" y1="'+T+'" x2="'+px(v)+'" y2="'+(H-B)+'" class="bubble-grid"/><text x="'+px(v)+'" y="'+(H-B+19)+'" text-anchor="middle">'+esc(compact.format(v))+'</text>').join('')+ticks(yMax).map(v=>'<line x1="'+L+'" y1="'+py(v)+'" x2="'+(W-R)+'" y2="'+py(v)+'" class="bubble-grid"/><text x="'+(L-10)+'" y="'+(py(v)+4)+'" text-anchor="end">'+esc(compact.format(v))+'</text>').join('');
 const circles=points.slice().sort((a,b)=>Number(a.own)-Number(b.own)||b.radius-a.radius).map(p=>'<circle class="bubble-point'+(p.own?' bubble-own':'')+'" data-bubble="'+p.id+'" data-detail="'+esc(p.detail)+'" aria-label="'+esc(p.detail)+'" tabindex="0" cx="'+px(p.x)+'" cy="'+py(p.y)+'" r="'+p.radius+'" fill="'+p.color+'" stroke="'+p.color+'"><title>'+esc(p.detail)+'</title></circle>').join('');
 const target=points.find(p=>p.own);
 const targetLabel=target?(()=>{const name=target.name.length>65?target.name.slice(0,62)+'…':target.name,half=Math.min((W-16)/2,name.length*4+8);return '<text class="bubble-target-label" x="'+Math.max(half,Math.min(W-half,px(target.x)))+'" y="'+Math.max(14,py(target.y)-target.radius-8)+'" text-anchor="middle">'+esc(name)+'</text>'})():'';
 const legend=points.map(p=>'<button type="button" class="bubble-legend-item'+(p.own?' own-domain':'')+'" data-bubble="'+p.id+'" data-detail="'+esc(p.detail)+'" aria-label="'+esc(p.detail)+'"><span style="--bubble-color:'+p.color+'" class="bubble-swatch"></span>'+esc(p.name)+'</button>').join('');
 return '<div class="competitor-bubble-chart"><div class="bubble-heading"><div><h4>'+esc(title)+'</h4><p class="subtle">'+esc(sizeLabel)+' · '+esc(scaleLabel)+'</p></div></div><div class="bubble-plot-scroll"><svg class="bubble-plot" viewBox="0 0 '+W+' '+H+'" role="group" aria-label="'+esc(title)+'"><rect class="bubble-plot-bg" x="'+L+'" y="'+T+'" width="'+(W-L-R)+'" height="'+(H-T-B)+'" rx="9"/><g class="bubble-ticks">'+grids+'</g><path class="bubble-axis" d="M'+px(0)+' '+T+'V'+py(0)+'H'+(W-R)+'"/><text class="bubble-axis-label" x="'+((L+W-R)/2)+'" y="'+(H-8)+'" text-anchor="middle">'+esc(labels.organic)+'</text><text class="bubble-axis-label" x="15" y="'+((T+H-B)/2)+'" text-anchor="middle" transform="rotate(-90 15 '+((T+H-B)/2)+')">'+esc(labels.traffic)+'</text>'+circles+targetLabel+'</svg></div><div class="bubble-legend">'+legend+'</div><div class="bubble-detail" role="status" aria-live="polite">'+esc(t('Hover over a bubble to compare metrics.','Pasa el cursor sobre una burbuja para comparar métricas.'))+'</div></div>';
}
function bindBubbleCharts(root){
 root.querySelectorAll('.competitor-bubble-chart').forEach(chart=>{
  const detail=chart.querySelector('.bubble-detail'),initial=detail.textContent;
  const items=Array.from(chart.querySelectorAll('[data-bubble]'));
  const activate=item=>{items.forEach(x=>x.classList.toggle('bubble-active',x.dataset.bubble===item.dataset.bubble));detail.textContent=item.dataset.detail};
  const clear=()=>{items.forEach(x=>x.classList.remove('bubble-active'));detail.textContent=initial};
  items.forEach(item=>{item.addEventListener('mouseenter',()=>activate(item));item.addEventListener('focus',()=>activate(item));item.addEventListener('click',()=>activate(item));item.addEventListener('mouseleave',()=>{if(document.activeElement!==item)clear()});item.addEventListener('blur',clear)});
 });
}

function sortCompetitors(rows){
 const traffic=r=>r.traffic!=null&&r.traffic!==''&&Number.isFinite(Number(r.traffic))?Number(r.traffic):null;
 return rows.slice().sort((a,b)=>{const x=traffic(a),y=traffic(b);return x===null?(y===null?0:1):y===null?-1:y-x});
}
function trafficHistorySeries(report){
 const months=new Map();
 for(const item of report.sections?.history?.items||[]){
  const year=Number(item.year),month=Number(item.month);
  if(!Number.isInteger(year)||year<2020||year>2100||!Number.isInteger(month)||month<1||month>12)continue;
  const value=item.traffic!=null&&item.traffic!==''&&Number.isFinite(Number(item.traffic))&&Number(item.traffic)>=0?Number(item.traffic):null;
  months.set(year*12+month-1,value);
 }
 if(!months.size)return [];
 const keys=Array.from(months.keys()).sort((a,b)=>a-b),end=keys.at(-1),start=Math.max(keys[0],end-(isFreePlan(report)?2:11));
 const fmtMonth=new Intl.DateTimeFormat(fmtLocale,{month:'short',year:'2-digit',timeZone:'UTC'});
 return Array.from({length:end-start+1},(_,i)=>{const n=start+i,date=new Date(Date.UTC(Math.floor(n/12),n%12,1));return {label:fmtMonth.format(date),value:months.get(n)??null}});
}
function trafficHistoryPanel(series){
 const title=t('Organic traffic history','Histórico de tráfico orgánico'),label=t('Estimated organic visits / month','Visitas orgánicas estimadas / mes');
 return '<section class="report-panel traffic-history-panel"><h3>'+esc(title)+'</h3><p class="subtle">'+esc(label)+'</p>'+(series.some(p=>p.value!==null)?'<div class="traffic-history-chart" data-chart="line" data-series="'+esc(JSON.stringify(series))+'" aria-label="'+esc(title+' · '+label)+'"><div class="chart-fallback traffic-history-fallback">'+series.map(p=>'<span>'+esc(p.label)+': <strong>'+domainNumber(p.value)+'</strong></span>').join('')+'</div></div>':'<p class="subtle">'+esc(t('Historical traffic data is unavailable for this market.','No hay datos históricos de tráfico disponibles para este mercado.'))+'</p>')+'</section>';
}
function domainReportView(report){
 const s=report.sections||{},o=s.overview?.organic||{},p=s.overview?.paid||{},b=s.summary||{};
 const labels=domainLabels();
 const cols=domainColumns(labels);
 const csvRows=[[t('Domain','Dominio'),report.domain],[t('Country','País'),report.country?.name??''],[labels.authority,b.rank],[labels.traffic,o.etv],[labels.organic,o.count],[labels.backlinks,b.backlinks],[labels.referring,b.referring_domains],[labels.spam,b.backlinks_spam_score]];
 const csvKeys={keywords:['keyword','position','volume','kd','traffic','url'],backlinks:['url_from','url_to','anchor','domain_from_rank','dofollow','backlink_spam_score','first_seen'],referrers:['domain','backlinks','rank','first_seen'],competitors:['domain','intersections','keywords','traffic']};
 const tablePanels=['keywords','competitors','backlinks','referrers'].map(key=>{
   const columns=cols[key],preview=['backlinks','referrers'].includes(key);
   const cap=preview?5:isFreePlan(report)?(key==='keywords'?5:3):Infinity;const visible=(s[key]?.items||[]).slice(0,cap),rows=key==='competitors'?sortCompetitors(visible):visible;csvRows.push([], [domainSectionLabels()[key]],columns.map(c=>c[0]),...rows.map(r=>csvKeys[key].map(k=>r[k])));
   return domainPanel(key,report,'<p class="subtle">'+t('Results shown','Resultados mostrados')+': '+fmt(rows.length)+(s[key]?.total!=null?' / '+fmt(s[key].total):'')+'</p>'+(key==='competitors'?competitorBubbleChart(rows,report.domain,labels):'')+reportTable(rows,columns,key,isFreePlan(report)&&s[key]&&(rows.length>=cap||Number(s[key].total)>rows.length)?previewUpsell(rows.length,s[key].total,columns.length,'',report.plan):'',key==='competitors'?{index:3,dir:'desc'}:null),isFreePlan(report)?'':preview?'<div class="report-actions"><a class="button secondary small" href="'+esc(linkReportHref(report.domain,key))+'" target="_blank" rel="noopener noreferrer">'+esc(key==='backlinks'?t('View all backlinks','Ver todos los backlinks'):t('View all referring domains','Ver todos los dominios referentes'))+' →</a></div>':'');
 }).join('');
 const history=trafficHistorySeries(report);if(history.length)csvRows.push([],[t('Organic traffic history','Histórico de tráfico orgánico')],[t('Month','Mes'),labels.traffic],...history.map(p=>[p.label,p.value]));
 const html='<div class="report-intro"><div><h2>'+esc(report.domain)+'</h2><p class="subtle">'+esc(t('Search market','Mercado de búsqueda'))+': '+esc(report.country?.name)+' · '+esc(report.languageName||'')+'</p></div></div>'+
 '<div class="metrics domain-metrics">'+countryMetric(report.country)+scoreMetric(labels.authority,b.rank,'authority',t('DataForSEO link authority, not Moz DA or Ahrefs DR.','Autoridad de enlaces de DataForSEO, no DA de Moz ni DR de Ahrefs.'))+domainMetric(labels.traffic,domainNumber(o.etv),'','chart')+domainMetric(labels.organic,domainNumber(o.count),'','keywords')+domainMetric(labels.backlinks,domainNumber(b.backlinks),'','link')+domainMetric(labels.referring,domainNumber(b.referring_domains),'','globe')+scoreMetric(labels.spam,b.backlinks_spam_score,'spam')+domainMetric(labels.paid,domainNumber(p.etv),'','paid')+'</div>'+
 trafficHistoryPanel(history)+'<div class="report-columns">'+domainPanel('overview',report,'<p class="subtle">'+t('Organic position distribution','Distribución de posiciones orgánicas')+'</p>'+rankingChart(o)+'<div class="metrics report-changes">'+domainMetric(t('New rankings','Nuevos rankings'),domainNumber(o.is_new),'','up')+domainMetric(t('Improved rankings','Rankings mejorados'),domainNumber(o.is_up),'','up')+domainMetric(t('Lost rankings','Rankings perdidos'),domainNumber(o.is_lost),'','down')+domainMetric(t('Declined rankings','Rankings empeorados'),domainNumber(o.is_down),'','down')+'</div>')+
 domainPanel('summary',report,'<div class="metrics report-changes">'+domainMetric(t('Referring pages','Páginas referentes'),domainNumber(b.referring_pages),'','link')+domainMetric(t('Referring IPs','IP referentes'),domainNumber(b.referring_ips))+domainMetric(t('Broken backlinks','Backlinks rotos'),domainNumber(b.broken_backlinks))+scoreMetric(t('Domain spam score','Spam Score del dominio'),b.target_spam_score,'spam')+domainMetric(t('Crawled pages','Páginas rastreadas'),domainNumber(b.crawled_pages))+domainMetric(t('Broken pages','Páginas rotas'),domainNumber(b.broken_pages))+'</div>')+'</div>'+tablePanels+'<p class="subtle">'+t('Source: DataForSEO. Search traffic and rankings are estimates for the selected market; link metrics are global. A dash means unavailable, not zero.','Fuente: DataForSEO. Tráfico y posiciones son estimaciones del mercado seleccionado; los enlaces son globales. Un guion significa no disponible, no cero.')+'</p>';
 show(html,csvRows.map(r=>r.map(csvCell).join(',')).join('\r\n'),'domain-report.csv');
 bindReportSorting();
}
function bindReportSorting(){
 $('result-content').querySelectorAll('[data-report-sort]').forEach(button=>button.addEventListener('click',()=>{
   const table=button.closest('table'),body=table.tBodies[0],index=Number(button.dataset.reportSort),dir=button.dataset.dir==='asc'?'desc':'asc';
   table.querySelectorAll('[data-report-sort]').forEach(b=>{b.textContent=b.textContent.replace(/ [↑↓↕]$/,' ↕');delete b.dataset.dir;b.closest('th').removeAttribute('aria-sort')});
   button.dataset.dir=dir;button.closest('th').setAttribute('aria-sort',dir==='asc'?'ascending':'descending');button.textContent=button.textContent.replace(/ ↕$/,dir==='asc'?' ↑':' ↓');
   const numeric=x=>Number(x.replaceAll(fmtLocale==='en-US'?',':'.','').replace(/\s/g,''));
   Array.from(body.rows).sort((a,b)=>{const av=a.cells[index].textContent.trim(),bv=b.cells[index].textContent.trim(),an=numeric(av),bn=numeric(bv);if(av==='—')return bv==='—'?0:1;if(bv==='—')return -1;return (dir==='asc'?1:-1)*(Number.isFinite(an)&&Number.isFinite(bn)&&av&&bv?an-bn:av.localeCompare(bv,fmtLocale))}).forEach(r=>body.appendChild(r));
 }));
}

function linkReportHref(domain,list){
 return (locale==='en'?'':'/'+locale)+'/backlink-checker/?'+new URLSearchParams({domain,view:list}).toString();
}
const linkPageSize=50;
let activeLinksReport=null;
function linksReportView(report){
 const s=report.sections||{},b=s.summary||{},labels=domainLabels(),key=report.list_type,columns=domainColumns(labels)[key];
 const rows=isFreePlan(report)?(s[key]?.items||[]).slice(0,5):(s[key]?.items||[]),total=s[key]?.total,offset=report.offset||0;
 const next=!!s[key]&&rows.length===linkPageSize&&(total==null||offset+rows.length<total)&&offset<9950;
 const keys=key==='backlinks'?['url_from','url_to','anchor','domain_from_rank','dofollow','backlink_spam_score','first_seen']:['domain','backlinks','rank','first_seen'];
 const label=key==='backlinks'?labels.backlinks:labels.referring;
 const csv=[columns.map(c=>c[0]),...rows.map(r=>keys.map(k=>r[k]))].map(r=>r.map(csvCell).join(',')).join('\r\n');
 const html='<div class="report-intro"><div><h2>'+esc(report.domain)+'</h2><p class="subtle">'+esc(t('Worldwide link data','Datos de enlaces globales'))+'</p></div></div>'+
 '<div class="metrics domain-metrics">'+scoreMetric(labels.authority,b.rank)+domainMetric(labels.backlinks,domainNumber(b.backlinks),'','link')+domainMetric(labels.referring,domainNumber(b.referring_domains),'','globe')+scoreMetric(labels.spam,b.backlinks_spam_score,'spam')+'</div>'+
 '<div class="link-tabs" role="group" aria-label="'+esc(t('Report type','Tipo de informe'))+'">'+['backlinks','referrers'].map(type=>'<button type="button" class="button small '+(type===key?'':'secondary')+'" data-link-list="'+type+'" aria-pressed="'+(type===key)+'">'+esc(type==='backlinks'?labels.backlinks:labels.referring)+'</button>').join('')+'</div>'+
 '<section class="report-panel"><h3>'+esc(label)+'</h3>'+(!s[key]?'<p class="notice error">'+esc(t('This section is unavailable.','Esta sección no está disponible.'))+'</p>':'<p class="subtle">'+esc(t('Results shown','Resultados mostrados'))+': '+(rows.length?fmt(offset+1)+'–'+fmt(offset+rows.length):'0')+(total!=null?' / '+fmt(total):'')+'</p>'+reportTable(rows,columns,key,isFreePlan(report)&&(rows.length>=5||Number(total)>rows.length)?previewUpsell(rows.length,total,columns.length,'',report.plan):''))+
 (isFreePlan(report)?'':'<div class="report-pagination"><button type="button" class="button secondary small" data-link-offset="'+Math.max(0,offset-linkPageSize)+'" '+(offset===0?'disabled':'')+'>'+esc(t('Previous page','Página anterior'))+'</button><span class="subtle">'+esc(t('Page','Página'))+' '+fmt(offset/linkPageSize+1)+'</span><button type="button" class="button secondary small" data-link-offset="'+(offset+linkPageSize)+'" '+(!next?'disabled':'')+'>'+esc(t('Next page','Página siguiente'))+' →</button></div>')+'</section>'+
 '<p class="subtle">'+esc(t('Results depend on the provider index. Download exports this page only.','Los resultados dependen del índice del proveedor. La descarga exporta únicamente esta página.'))+'</p>';
 show(html,rows.length?csv:'',key+'-page-'+(offset/linkPageSize+1)+'.csv');bindReportSorting();
 $('result-content').querySelectorAll('[data-link-offset]').forEach(button=>button.addEventListener('click',()=>requestLinksPage(report.domain,key,Number(button.dataset.linkOffset),button)));
 $('result-content').querySelectorAll('[data-link-list]').forEach(button=>button.addEventListener('click',()=>{if(button.dataset.linkList!==key)requestLinksPage(report.domain,button.dataset.linkList,0,button)}));
}
function parseReportDomain(raw){
 try{const target=new URL(/^https?:\/\//i.test(raw)?raw:'https://'+raw);if(target.username||target.password||target.port||!target.hostname.includes('.'))throw Error();return target.hostname}catch{throw Error(t('Enter a valid domain or website URL.','Ingresa un dominio o URL válida.'))}
}
async function fetchLinksReport(domain,list,offset){
 const response=await fetch('/api.php',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({mode:'links',domain,list_type:list,offset,report_confirmed:true})});
 let data;try{data=await response.json()}catch{throw Error(t('The live API is not available in this preview. Deploy the backend to use live research.','La API no está disponible en esta vista. Instala el backend para consultar datos reales.'))}
 checkResearchResponse(response,data);
 if(!data.sections?.summary&&data.domain===activeLinksReport?.domain&&activeLinksReport.sections?.summary)data.sections.summary=activeLinksReport.sections.summary;
 activeLinksReport=data;$('domain').value=data.domain;$('list-type').value=list;linksReportView(data);
 status(researchCompleteMessage(data));
}
async function requestLinksPage(domain,list,offset,clicked=null){
 const button=$('submit-tool');if(button.disabled)return;
 const controls=Array.from($('result-content').querySelectorAll('[data-link-offset],[data-link-list]')).filter(b=>!b.disabled);
 button.disabled=true;seoButtonLoading(clicked||button,true);status(t('Retrieving link data…','Consultando datos de enlaces…'));
 controls.forEach(b=>b.disabled=true);
 try{await fetchLinksReport(domain,list,offset)}catch(err){status(err.message||t('Something went wrong.','Ocurrió un error.'),true,err.cta)}finally{seoButtonLoading(clicked||button,false);button.disabled=false;controls.forEach(b=>b.disabled=false)}
}

let historySelection='',difficultyFilter='all';
const validHistory=r=>(Array.isArray(r?.history)?r.history:[]).filter(x=>Number.isFinite(x.search_volume)&&x.search_volume>=0&&x.month>=1&&x.month<=12).sort((a,b)=>a.year-b.year||a.month-b.month).slice(-12);
function monthLabel(x){return new Intl.DateTimeFormat(fmtLocale,{month:'short',year:'numeric',timeZone:'UTC'}).format(new Date(Date.UTC(x.year,x.month-1,1)))}
function historyDetails(r){
 const hist=validHistory(r),peak=hist.reduce((best,x)=>!best||x.search_volume>best.search_volume?x:best,null);
 return {hist,peak,latest:hist.at(-1),avg:hist.length?hist.reduce((n,x)=>n+x.search_volume,0)/hist.length:null};
}
function keywordFocusView(data){
 const isVolume=mode==='volume';
 const summary='<div class="metrics keyword-metrics">'+countryMetric(data.country)+domainMetric(t('Results shown','Resultados mostrados'),fmt(rows.length))+domainMetric(isVolume?t('Keywords with history','Palabras con historial'):t('KD 0–20','KD 0–20'),fmt(rows.filter(r=>isVolume?validHistory(r).length:r.kd!=null&&r.kd<=20).length))+'</div>';
 let html=summary,csv=[],downloadName='';
 if(isVolume){
   const options=rows.filter(r=>validHistory(r).length);
   const chosen=options.find(r=>r.keyword===historySelection)||options[0];
   if(chosen)historySelection=chosen.keyword;
   const details=historyDetails(chosen),max=Math.max(1,...details.hist.map(x=>x.search_volume));
   html+='<section class="report-panel"><div class="focus-heading"><div><h3>'+t('Monthly search history','Historial mensual de búsquedas')+'</h3><p class="subtle">'+t('Compare seasonality and peaks using historical search volumes.','Compara estacionalidad y picos con el historial de búsquedas.')+'</p></div>'+(options.length?'<select id="history-keyword" aria-label="'+esc(t('Keyword','Palabra clave'))+'">'+options.map(r=>'<option value="'+esc(r.keyword)+'" '+(r===chosen?'selected':'')+'>'+esc(r.keyword)+'</option>').join('')+'</select>':'')+'</div>';
   if(chosen)html+='<div class="metrics">'+domainMetric(t('Latest reported month','Último mes informado'),fmt(details.latest.search_volume))+domainMetric(t('Average of available months','Promedio de meses disponibles'),domainNumber(details.avg))+domainMetric(t('Peak month','Mes de mayor volumen'),monthLabel(details.peak)+' · '+fmt(details.peak.search_volume))+'</div><div data-chart="line" data-series="'+esc(JSON.stringify(details.hist.map(x=>({label:monthLabel(x),value:x.search_volume}))))+'" aria-label="'+esc(t('Monthly search history','Historial mensual de búsquedas'))+'"><div class="volume-chart chart-fallback">'+details.hist.map(x=>'<div class="volume-bin" title="'+esc(monthLabel(x)+': '+fmt(x.search_volume))+'"><span>'+fmt(x.search_volume)+'</span><div class="volume-track"><i style="height:'+Math.min(100,x.search_volume/max*100)+'%"></i></div><small>'+esc(monthLabel(x))+'</small></div>').join('')+'</div></div>';
   else html+='<p class="empty">'+t('No monthly history is available.','No hay historial mensual disponible.')+'</p>';
   html+='</section>';
   const sorted=rows.slice().sort((a,b)=>(b.volume??-1)-(a.volume??-1));
   const cols=[t('Keyword','Palabra clave'),t('Volume','Volumen'),t('Latest reported month','Último mes informado'),t('Average of available months','Promedio de meses disponibles'),t('Peak month','Mes de mayor volumen'),t('Trend','Tendencia')];
   html+='<div class="tablewrap"><table><thead><tr>'+cols.map((c,i)=>metricHeader(c,['','volume','latest','average','peak_month','trend'][i])).join('')+'</tr></thead><tbody>'+sorted.map(r=>{const d=historyDetails(r);return '<tr><td>'+esc(r.keyword)+'</td><td>'+fmt(r.volume)+'</td><td>'+fmt(d.latest?.search_volume)+'</td><td>'+domainNumber(d.avg)+'</td><td>'+(d.peak?esc(monthLabel(d.peak))+' · '+fmt(d.peak.search_volume):'—')+'</td><td>'+trend(r.history)+'</td></tr>'}).join('')+'</tbody></table></div>';
   csv=[cols.slice(0,5),...sorted.map(r=>{const d=historyDetails(r);return [r.keyword,r.volume,d.latest?.search_volume,d.avg==null?'':Math.round(d.avg),d.peak?monthLabel(d.peak):'']}),[],[t('Keyword','Palabra clave'),t('Month','Mes'),t('Volume','Volumen')],...sorted.flatMap(r=>validHistory(r).map(x=>[r.keyword,x.year+'-'+String(x.month).padStart(2,'0'),x.search_volume]))];downloadName='keyword-volume.csv';
 }else{
   const groups=[['0–20',r=>r.kd!=null&&r.kd<=20,'green'],['21–50',r=>r.kd!=null&&r.kd>20&&r.kd<=50,'amber'],['51–100',r=>r.kd!=null&&r.kd>50,'blue']];
   html+='<section class="report-panel"><h3>'+t('Difficulty distribution','Distribución de dificultad')+'</h3><div class="difficulty-bands">'+groups.map(([label,filter,color])=>{const count=rows.filter(filter).length;return '<button type="button" class="difficulty-band '+color+'" data-kd-filter="'+label+'" aria-pressed="'+String(difficultyFilter===label)+'"><span>KD '+label+'</span><strong>'+fmt(count)+'</strong><span class="band-track"><i style="width:'+count/Math.max(1,rows.length)*100+'%"></i></span></button>'}).join('')+'</div><div class="focus-heading"><p class="subtle">'+t('Click a band to filter by organic difficulty. Lower KD and meaningful search volume may indicate an opportunity.','Pulsa un rango para filtrar por dificultad orgánica. Una KD baja y un volumen relevante pueden señalar una oportunidad.')+'</p><button type="button" class="button secondary small" id="show-all-kd">'+t('Show all','Mostrar todas')+'</button></div></section>';
   const filtered=rows.filter(r=>difficultyFilter==='all'||groups.find(g=>g[0]===difficultyFilter)?.[1](r)).sort((a,b)=>a.kd==null?b.kd==null?0:1:b.kd==null?-1:a.kd-b.kd||(b.volume??0)-(a.volume??0));
   const cols=[t('Keyword','Palabra clave'),'KD (0–100)',t('Difficulty','Dificultad'),t('Volume','Volumen'),t('Intent','Intención')];
   const intents={informational:t('Informational','Informativa'),commercial:t('Commercial','Comercial'),transactional:t('Transactional','Transaccional'),navigational:t('Navigational','Navegacional')};
   html+='<div class="tablewrap"><table><thead><tr>'+cols.map((c,i)=>metricHeader(c,['','kd','difficulty','volume','intent'][i])).join('')+'</tr></thead><tbody>'+filtered.map(r=>'<tr><td>'+esc(r.keyword)+'</td><td>'+fmt(r.kd)+'</td><td>'+(r.kd==null?'—':'<span class="kd-meter" title="KD '+esc(r.kd)+'"><i class="'+(r.kd<=20?'low':r.kd<=50?'medium':'high')+'" style="width:'+Math.max(0,Math.min(100,r.kd))+'%"></i></span>')+'</td><td>'+fmt(r.volume)+'</td><td>'+esc(intents[r.intent]??r.intent??'—')+'</td></tr>').join('')+'</tbody></table></div>';
   if(!filtered.length)html+='<p class="empty">'+t('No matching data. Try different filters.','No hay datos coincidentes. Prueba otros filtros.')+'</p>';
   csv=[[cols[0],cols[1],cols[3],cols[4]],...filtered.map(r=>[r.keyword,r.kd,r.volume,r.intent])];downloadName='keyword-difficulty.csv';
 }
 html+='<p class="subtle">'+(isVolume?t('Search volume is an estimate for the selected country and language. It is not total global traffic.','El volumen es una estimación para el país e idioma seleccionados. No representa tráfico mundial.'):metricHelp.kd)+'</p>';
 show(html,csv.map(r=>r.map(csvCell).join(',')).join('\r\n'),downloadName);
 $('history-keyword')?.addEventListener('change',e=>{historySelection=e.target.value;keywordFocusView(data)});
 $('result-content').querySelectorAll('[data-kd-filter]').forEach(button=>button.addEventListener('click',()=>{difficultyFilter=difficultyFilter===button.dataset.kdFilter?'all':button.dataset.kdFilter;keywordFocusView(data)}));
 $('show-all-kd')?.addEventListener('click',()=>{difficultyFilter='all';keywordFocusView(data)});
}

let leadFilter='all',activeLeadsReport=null;
// Explicit international numbers are preserved. Recognize familiar national formats
// using the chosen market, without guessing an international number for ambiguous fragments.
const leadDialFormats={
 US:['1',10,10],CA:['1',10,10],MX:['52',10,10],UY:['598',8,8,true],AR:['54',10,11,true],BR:['55',10,11,true],CL:['56',9,9],CO:['57',10,10],PE:['51',9,9],EC:['593',8,9,true],PY:['595',9,9,true],BO:['591',8,8],VE:['58',10,10,true],CR:['506',8,8],PA:['507',7,8],GT:['502',8,8],HN:['504',8,8],SV:['503',8,8],NI:['505',8,8],DO:['1',10,10],PR:['1',10,10],
 ES:['34',9,9],PT:['351',9,9],FR:['33',9,9,true],DE:['49',5,13,true],IT:['39',6,11],GB:['44',9,10,true],IE:['353',7,9,true],NL:['31',9,9,true],BE:['32',8,9,true],CH:['41',9,9,true],AT:['43',7,13,true],SE:['46',7,10,true],NO:['47',8,8],DK:['45',8,8],FI:['358',5,12,true],PL:['48',9,9],CZ:['420',9,9],SK:['421',9,9,true],GR:['30',10,10],RO:['40',9,9,true],HU:['36',8,9],BG:['359',7,9,true],HR:['385',8,9,true],SI:['386',8,8,true],RS:['381',8,9,true],EE:['372',7,8],LV:['371',8,8],LT:['370',8,8],UA:['380',9,9,true],TR:['90',10,10,true],
 AU:['61',9,9,true],NZ:['64',8,10,true],IN:['91',10,10,true],PK:['92',10,10,true],BD:['880',10,10,true],JP:['81',9,10,true],KR:['82',8,10,true],CN:['86',10,11,true],HK:['852',8,8],TW:['886',8,9,true],SG:['65',8,8],MY:['60',8,10,true],PH:['63',10,10,true],ID:['62',8,12,true],TH:['66',8,9,true],VN:['84',9,10,true],ZA:['27',9,9,true],NG:['234',10,10,true],KE:['254',9,9,true],EG:['20',9,10,true],MA:['212',9,9,true],AE:['971',8,9,true],SA:['966',9,9,true],IL:['972',8,9,true]
};
function leadPhoneParts(raw,country){
 const phone=String(raw||'').trim();
 const clean=phone.replace(/\s*(?:ext\.?|x|anexo)\s*\d+$/i,'').trim();
 const digits=clean.replace(/\D/g,'');
 if(!/^(?:\+)?[\d\s().-]+$/.test(clean)||digits.length<5||digits.length>17)return {phone,tel:'',international:''};
 let international=clean.startsWith('+')?digits:clean.startsWith('00')?digits.slice(2):'';
 if(!international){
  const spec=leadDialFormats[String(country?.iso||'').toUpperCase()];
  if(spec){
   const [prefix,min,max,trunk]=spec;
   const local=trunk&&digits.startsWith('0')?digits.slice(1):digits;
   const already=digits.startsWith(prefix)?digits.slice(prefix.length):'';
   if(already.length>=min&&already.length<=max&&(local.length>max||(min===max&&digits.length===min+prefix.length)))international=digits;
   else if(local.length>=min&&local.length<=max)international=prefix+local;
  }
 }
 if(!/^[1-9]\d{6,14}$/.test(international))international='';
 return {phone,tel:international?'+'+international:digits,international};
}
function leadPhone(r,country){
 const {phone,tel}=leadPhoneParts(r.phone,country);
 return !phone?'—':tel?'<a class="lead-phone" href="tel:'+esc(tel)+'">'+esc(phone)+'</a>':esc(phone);
}
function leadWhatsApp(r,country){
 const {phone,international}=leadPhoneParts(r.phone,country);
 if(!phone)return '—';
 const label='<span class="whatsapp-icon" aria-hidden="true"></span>Try WhatsApp';
 const note=esc(t('WhatsApp availability is not verified.','No se comprueba si tiene WhatsApp.'));
 return international?'<a class="whatsapp-link" href="https://wa.me/'+esc(international)+'" target="_blank" rel="noopener noreferrer" title="'+note+'">'+label+'</a>':'<span class="whatsapp-link whatsapp-unavailable" title="'+esc(t('International phone number unavailable','Número internacional no disponible'))+'">'+label+'</span>';
}
function leadMapUrl(r,data){
 const query=[r.name,r.address||r.city||data.city,data.country?.name].filter(Boolean).join(', ');
 if(!r.name||!query)return '';
 const params=new URLSearchParams({api:'1',query});
 if(typeof r.maps_place_id==='string'&&r.maps_place_id.length<500&&/^[a-zA-Z0-9_-]+$/.test(r.maps_place_id))params.set('query_place_id',r.maps_place_id);
 return 'https://www.google.com/maps/search/?'+params.toString();
}
function leadMap(r,data){
 const url=leadMapUrl(r,data);
 return url?'<a class="lead-map-link" href="'+esc(url)+'" target="_blank" rel="noopener noreferrer" title="'+esc(t('Open in Google Maps','Abrir en Google Maps'))+'">'+esc(t('Open in Maps','Abrir en mapa'))+' <span class="lead-map-icon" aria-hidden="true"></span></a>':'';
}
function leadHttpUrl(raw){
 try{const u=new URL(raw);if(['http:','https:'].includes(u.protocol)&&!u.username&&!u.password)return u.href}catch{}
 return '';
}
const leadNetworks=['Facebook','Instagram','TikTok','LinkedIn','X','YouTube','WhatsApp'];
function leadPublicEmails(r){
 return (Array.isArray(r.emails)?r.emails:[]).filter(e=>typeof e==='string'&&/^[^\s@<>"?&]+@[^\s@<>"?&]+\.[a-z]{2,}$/i.test(e));
}
function leadCsv(data,shown){
 const headers=[t('Business','Negocio'),t('Address','Dirección'),t('Business category','Rubro del negocio'),t('Country','País'),t('Phone','Teléfono'),t('WhatsApp (unverified)','WhatsApp (sin verificar)'),t('Website','Sitio web'),t('Email','Correo electrónico'),t('Open in Google Maps','Abrir en Google Maps'),...leadNetworks.slice(0,-1),t('Listed WhatsApp profile','Perfil de WhatsApp publicado')];
 const records=shown.map(r=>{
  const phone=leadPhoneParts(r.phone,data.country);
  return [r.name,r.address||r.city||'',r.category,data.country?.name,phone.phone,phone.international?'https://wa.me/'+phone.international:'',leadHttpUrl(r.website),leadPublicEmails(r).join('; '),leadMapUrl(r,data),...leadNetworks.map(n=>leadHttpUrl(r.socials?.[n]))];
 });
 return [headers,...records].map(row=>row.map(csvCell).join(',')).join('\r\n');
}
function leadWebsite(url,label){
 try{const u=new URL(url);if(['http:','https:'].includes(u.protocol)&&!u.username&&!u.password)return '<a href="'+esc(u.href)+'" target="_blank" rel="noopener noreferrer" class="domain-url" title="'+esc(u.href)+'">'+esc(label||u.hostname)+'</a>'}catch{}
 return '—';
}
function leadSocials(r){
 const colors={Facebook:'fb',Instagram:'ig',TikTok:'tt',LinkedIn:'li',X:'x',YouTube:'yt',WhatsApp:'wa'};
 const labels={fb:'f',li:'in',x:'𝕏'};
 return Object.entries(r.socials||{}).filter(([n])=>Object.hasOwn(colors,n)).map(([n,u])=>{
  try{
   const link=new URL(u);
   if(!['https:','http:'].includes(link.protocol)||link.username||link.password)return '';
   const color=colors[n];
   return '<a class="social-chip social-'+color+'" target="_blank" rel="noopener noreferrer" href="'+esc(link.href)+'" title="'+esc(n)+'" aria-label="'+esc(n)+'"><span class="social-icon" aria-hidden="true">'+(labels[color]||'')+'</span></a>';
  }catch{return ''}
 }).join(' ')||'—';
}
function leadEmails(r,i){
 const emails=leadPublicEmails(r).map(e=>'<a class="lead-email" href="mailto:'+esc(encodeURIComponent(e))+'">'+esc(e)+'</a>').join('');
 const btn='<button type="button" class="button secondary small" data-contact-index="'+i+'">'+esc(t('Find contacts','Buscar contactos'))+'</button>';
 if(r.contactsStatus==='loading')return (emails||'')+'<span class="lead-loading"><i></i>'+esc(t('Finding contacts…','Buscando contactos…'))+'</span>';
 if(r.contactsStatus==='unavailable')return (emails||'')+'<small class="subtle">'+esc(t('Website unavailable','Web no disponible'))+'</small>';
 if(r.contactsStatus==='error')return '<small class="subtle">'+esc(t('Contact lookup failed. Try again.','No se encontraron contactos. Intenta de nuevo.'))+'</small>'+btn;
 if(r.contactsStatus==='done')return emails||'<small class="subtle">'+esc(t('No public email found','No se encontró correo público'))+'</small>';
 return emails||(r.contact_token?btn:'—');
}
async function lookupLeadContact(data,r){
 if(!r.contact_token||r.contactsStatus==='loading'||r.contactsStatus==='done'||r.contactsStatus==='unavailable')return;
 r.contactsStatus='loading';if(activeLeadsReport===data)leadsView(data);
 try{
  const response=await fetch('/api.php',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({mode:'lead_contacts',token:r.contact_token})});
  const result=await response.json();if(!response.ok||!result.ok)throw Error();
  r.contactsStatus=result.state==='unavailable'?'unavailable':'done';r.emails=result.emails||[];r.socials={...(r.socials||{}),...(result.socials||{})};
 }catch{r.contactsStatus='error'}
 if(activeLeadsReport===data)leadsView(data);
}
function leadsView(data){
 activeLeadsReport=data;
 const rows=isFreePlan(data)?(data.items||[]).slice(0,10):(data.items||[]),country=data.country;
 const shown=rows.filter(r=>leadFilter==='all'||(leadFilter==='no-site'&&(!r.website||r.profile_only))||(leadFilter==='phone'&&r.phone));
 const label=t('Website not listed','Web no indicada'),phoneLabel=t('Phone listed','Teléfono indicado');
 const pending=shown.filter(r=>r.contact_token&&!r.contactsStatus), busy=rows.some(r=>r.contactsStatus==='loading')||data.contactsBatch;
 let html='<div class="report-intro"><div><h2>'+esc(data.term)+' · '+esc(data.city)+'</h2><p class="subtle">'+esc(country.name)+' · '+esc(data.languageName||'')+'</p></div></div>';
 html+='<div class="metrics domain-metrics">'+countryMetric(country,data.city)+domainMetric(t('Businesses found','Negocios encontrados'),fmt(rows.length),'','business')+domainMetric(label,fmt(rows.filter(r=>!r.website||r.profile_only).length),'','globe')+domainMetric(phoneLabel,fmt(rows.filter(r=>r.phone).length),'','target')+'</div>';
 html+='<div class="focus-heading"><h3>'+t('Local business opportunities','Oportunidades de negocios locales')+'</h3><div class="lead-actions"><select id="lead-filter" aria-label="'+esc(t('Filter businesses','Filtrar negocios'))+'">'+[['all',t('All businesses','Todos los negocios')],['no-site',label],['phone',phoneLabel]].map(([v,l])=>'<option value="'+v+'" '+(v===leadFilter?'selected':'')+'>'+esc(l)+'</option>').join('')+'</select>'+(pending.length||busy?'<button id="find-lead-contacts" type="button" class="button small" '+(busy?'disabled':'')+'>'+esc(busy?t('Finding contacts…','Buscando contactos…'):t('Find contacts (up to 10)','Buscar contactos (hasta 10)'))+'</button>':'')+'</div></div>';
 html+='<p class="subtle">'+esc(t('Find contacts checks public business websites for email and social links. WhatsApp availability is not verified.','Buscar contactos revisa las webs públicas de los negocios para encontrar correos y redes. No se comprueba si tienen WhatsApp.'))+'</p>';
 const total=data.available_count??((data.items||[]).length>rows.length?(data.items||[]).length:null);
 const cols=[t('Business','Negocio'),t('Phone','Teléfono'),'WhatsApp',t('Website','Sitio web'),t('Email','Correo electrónico'),t('Social profiles','Redes sociales')];
 html+='<p class="subtle">'+t('Results shown','Resultados mostrados')+': '+fmt(shown.length)+'</p><div class="tablewrap"><table class="domain-table lead-table"><thead><tr>'+cols.map(c=>'<th>'+esc(c)+'</th>').join('')+'</tr></thead><tbody>'+shown.map(r=>{
   const site=r.website?leadWebsite(r.website):'—';
   return '<tr><td><strong>'+esc(r.name)+'</strong><small class="lead-address">'+esc(r.address||r.city||'')+'</small><small class="lead-address">'+esc(r.category||'')+'</small>'+leadMap(r,data)+'</td><td>'+leadPhone(r,country)+'</td><td>'+leadWhatsApp(r,country)+'</td><td>'+(r.website?(r.profile_only?site+'<span class="pill amber">'+esc(t('External profile only','Solo perfil externo'))+'</span>':site):'<span class="pill amber">'+esc(label)+'</span>')+'</td><td>'+leadEmails(r,rows.indexOf(r))+'</td><td><div class="social-list">'+leadSocials(r)+'</div></td></tr>';
 }).join('')+'</tbody></table>'+(isFreePlan(data)&&leadFilter==='all'&&(rows.length>=10||Number(total)>rows.length)?previewUpsell(rows.length,total,cols.length,'leads',data.plan):'')+'</div>';
 if(!shown.length)html+='<p class="empty">'+t('No matching data. Try different filters.','No hay datos coincidentes. Prueba otros filtros.')+'</p>';
 show(html,shown.length?leadCsv(data,shown):'','local-businesses.csv');
 $('lead-filter')?.addEventListener('change',e=>{leadFilter=e.target.value;leadsView(data)});
 if(typeof document.querySelectorAll==='function')document.querySelectorAll('[data-contact-index]').forEach(b=>{
  b.disabled=!!busy;
  b.addEventListener('click',()=>lookupLeadContact(data,rows[Number(b.dataset.contactIndex)]));
 });
 $('find-lead-contacts')?.addEventListener('click',async()=>{
  if(data.contactsBatch||busy)return;data.contactsBatch=true;
  for(let i=0;i<Math.min(pending.length,10);i+=2){if(activeLeadsReport!==data)break;await Promise.all(pending.slice(i,i+2).map(r=>lookupLeadContact(data,r)))}
  data.contactsBatch=false;if(activeLeadsReport===data)leadsView(data);
 });
}

if(mode==='links'&&$('domain')){
 const params=new URLSearchParams(location.search);
 if(params.has('domain'))$('domain').value=params.get('domain').slice(0,253);
 if(params.get('view')==='referrers')$('list-type').value='referrers';
}
if(mode==='domain'){
 const params=new URLSearchParams(location.search);
 if(params.has('domain'))$('domain').value=params.get('domain').slice(0,253);
 if(params.has('country')&&Array.from(countrySelect.options).some(o=>o.value===params.get('country'))){
  countrySelect.value=params.get('country');countrySelect.dispatchEvent(new Event('change'));
 }
 if(params.has('language')&&Array.from(languageSelect.options).some(o=>o.value===params.get('language'))){
  languageSelect.value=params.get('language');languageSelect.dispatchEvent(new Event('change'));
 }
}
function recordBrowserToolUsage(tool,event){
 if(globalThis.SEOPrivacy?.analyticsAllowed()!==true||event.isTrusted!==true||document.visibilityState==='hidden'||globalThis.navigator?.webdriver===true||!['serp','meta','density','robots','sitemap'].includes(tool))return;
 fetch('/account.php',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'tool_usage',tool}),keepalive:true,credentials:'same-origin'}).catch(()=>{});
}
async function submit(e){
 e.preventDefault();const button=$('submit-tool');if(!button||button.disabled||activeKeywordReport?.busy)return;status('');seoButtonLoading(button,true);
 try{
  if(mode==='links'){
   const target=parseReportDomain(val('domain')),list=val('list-type');
   status(t('Retrieving link data…','Consultando datos de enlaces…'));
   await fetchLinksReport(target,list,0);
  }else if(mode==='leads'){
   if(selectedLanguageSource()!=='labs')throw Error(domainUnavailable());
   const requestedCountry=resultCountry(),countryCode=Number(val('country')),languageCode=val('language'),languageName=languageSelect.selectedOptions[0]?.textContent;
   activeLeadsReport=null;status(t('Finding local businesses…','Buscando negocios locales…'));
   const response=await fetch('/api.php',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({mode,term:val('term'),city:val('city'),country:countryCode,language:languageCode,report_confirmed:true})});
   let data;try{data=await response.json()}catch{throw Error(t('The live API is not available in this preview. Deploy the backend to use live research.','La API no está disponible en esta vista. Instala el backend para consultar datos reales.'))}
   checkResearchResponse(response,data);
   data.country=requestedCountry;data.countryCode=countryCode;data.languageCode=languageCode;data.languageName=languageName;leadFilter='all';leadsView(data);
   status(researchCompleteMessage(data));
  }else if(mode==='domain'){
   if(selectedLanguageSource()!=='labs')throw Error(domainUnavailable());
   let target;try{const raw=val('domain');target=new URL(/^https?:\/\//i.test(raw)?raw:'https://'+raw);if(target.username||target.password||target.port||!target.hostname.includes('.'))throw Error()}catch{throw Error(t('Enter a valid domain or website URL.','Ingresa un dominio o URL válida.'))}
   const requestedCountry=resultCountry(),languageName=languageSelect.selectedOptions[0]?.textContent;
   status(t('Analyzing domain and backlinks…','Analizando dominio y backlinks…'));
   const response=await fetch('/api.php',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({mode,domain:target.hostname,country:Number(val('country')),language:val('language'),report_confirmed:true})});
   let data;try{data=await response.json()}catch{throw Error(t('The live API is not available in this preview. Deploy the backend to use live research.','La API no está disponible en esta vista. Instala el backend para consultar datos reales.'))}
   checkResearchResponse(response,data);
   data.country=requestedCountry;data.languageName=languageName;domainReportView(data);
   status(researchCompleteMessage(data));
  }else if(['ideas','volume','difficulty'].includes(mode)){
   const keyword=val('keyword');const min=Number(val('minvol')||0),max=Number(val('maxkd')||100);
   if(mode==='ideas'&&(!Number.isInteger(min)||min<0||!Number.isInteger(max)||max<0||max>100))throw Error(t('Use a nonnegative volume and difficulty from 0 to 100.','Usa volumen no negativo y dificultad de 0 a 100.'));
   const source=selectedLanguageSource(),ads=source==='google_ads';
   if(!source)throw Error(languageUnavailable());
   if(ads&&['difficulty','domain','leads'].includes(mode))throw Error(difficultyUnavailable());
   const requestedCountry=resultCountry();
   status(t('Retrieving keyword data…','Consultando datos de palabras clave…'));
   const request={mode,keyword,country:Number(val('country')),language:val('language'),limit:Number(val('limit')||10),minvol:min,maxkd:ads?100:max,ads_confirmed:ads};
   const response=await fetch('/api.php',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(request)});
   let data;try{data=await response.json()}catch{throw Error(t('The live API is not available in this preview. Deploy the backend to use live research.','La API no está disponible en esta vista. Instala el backend para consultar datos reales.'))}
   checkResearchResponse(response,data);
   data.country=requestedCountry;sort={key:mode==='difficulty'?'kd':'volume',dir:mode==='difficulty'?1:-1};historySelection='';difficultyFilter='all';if(mode==='ideas'){startKeywordReport(data,request);tableMeta(data);}else{rows=data.items;keywordFocusView(data);}status(researchCompleteMessage(data));
  }else if(mode==='serp'||mode==='meta'){
   const title=val('page-title'),desc=val('description'),url=val('page-url')?absoluteUrl(val('page-url')):'';
   if(!title&&!desc)throw Error(t('Enter a title or description.','Ingresa título o descripción.'));
   const counts='<p class="subtle">'+t('Title','Título')+': '+[...title].length+' '+t('characters','caracteres')+' · '+t('Description','Descripción')+': '+[...desc].length+' '+t('characters','caracteres')+'</p>';
   if(mode==='serp'){
    const previewUrl=url||'https://example.com/',previewTitle=title||t('Your page title','Título de tu página');
    const fields=[[t('Title','Título'),title],[t('Description','Descripción'),desc],[t('URL','URL'),url||previewUrl]];
    show('<div class="preview"><p class="url">'+esc(previewUrl)+'</p><p class="resulttitle">'+esc(previewTitle)+'</p><p class="snippet">'+esc(desc)+'</p></div>'+counts+generatedFields(fields),fields.map(([label,value])=>label+': '+value).join('\n'),'serp-preview.txt');
   }else{
    const tags=[[t('Title tag','Etiqueta de título'),'<title>'+esc(title)+'</title>'],[t('Meta description','Meta descripción'),'<meta name="description" content="'+esc(desc)+'">']];
    if(url)tags.push([t('Canonical URL','URL canónica'),'<link rel="canonical" href="'+esc(url)+'">']);
    const html=tags.map(([,value])=>value).join('\n')+'\n';
    show(generatedCard('HTML',html,true)+generatedFields(tags),html,'meta-tags.html');
   }
  }else if(mode==='density'){
   const list=words(val('content'));if(!list.length)throw Error(t('Enter some text.','Ingresa texto.'));const counts=new Map();for(const word of list)counts.set(word,(counts.get(word)||0)+1);
   const items=[...counts.entries()].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0],fmtLocale)).slice(0,100);
   const csv=[[t('Word','Palabra'),t('Occurrences','Apariciones'),t('Density (%)','Densidad (%)')],...items.map(([w,n])=>[w,n,(n/list.length*100).toFixed(2)])].map(r=>r.map(csvCell).join(',')).join('\r\n');
   show('<div class="metrics"><div class="metric"><small>'+t('Words','Palabras')+'</small><strong>'+fmt(list.length)+'</strong></div><div class="metric"><small>'+t('Unique words','Palabras únicas')+'</small><strong>'+fmt(counts.size)+'</strong></div></div><div class="tablewrap"><table><thead><tr><th>'+t('Word','Palabra')+'</th><th>'+t('Occurrences','Apariciones')+ '</th>'+metricHeader(t('Density','Densidad'),'density')+'</tr></thead><tbody>'+items.map(([w,n])=>'<tr><td>'+esc(w)+'</td><td>'+n+'</td><td>'+(n/list.length*100).toFixed(2)+'%</td></tr>').join('')+'</tbody></table></div>',csv,'keyword-density.csv');
  }else if(mode==='robots'){
   const url=val('page-url')?absoluteUrl(val('page-url')):'', paths=val('paths').split(/\r?\n/).map(s=>s.trim()).filter(Boolean);
   if(paths.some(p=>!p.startsWith('/')||/[\s\x00-\x1f]/.test(p)))throw Error(t('Blocked paths must begin with / and contain no whitespace.','Las rutas bloqueadas deben empezar con / y no contener espacios.'));
   code('User-agent: *\n'+(paths.length?paths.map(p=>'Disallow: '+p).join('\n'):'Disallow:')+'\n'+(url?'\nSitemap: '+url+'\n':''),'robots.txt');
  }else if(mode==='sitemap'){
   const raw=val('urls').split(/\r?\n/).map(s=>s.trim()).filter(Boolean);if(!raw.length||raw.length>5000)throw Error(t('Enter 1–5,000 URLs.','Ingresa entre 1 y 5.000 URLs.'));
   const urls=[...new Set(raw.map(absoluteUrl))];if(new Set(urls.map(u=>new URL(u).origin)).size>1)throw Error(t('All sitemap URLs must use the same website origin.','Todas las URLs deben pertenecer al mismo sitio.'));
   code('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+urls.map(u=>'  <url><loc>'+esc(u)+'</loc></url>').join('\n')+'\n</urlset>\n','sitemap.xml');
  }
  recordBrowserToolUsage(mode,e);
 }catch(err){status(err.message||t('Something went wrong.','Ocurrió un error.'),true,err.cta)}finally{seoButtonLoading(button,false,['ideas','volume','difficulty','domain','leads'].includes(mode)&&(selectedLanguageSource()===''||(['difficulty','domain','leads'].includes(mode)&&selectedLanguageSource()==='google_ads')))}
}
$('limit')?.addEventListener('change',()=>{const {cap,reason}=keywordLimitGate(globalThis.SEOAccount?.role,Number(val('limit')));if(reason){$('limit').value=String(cap);status('',false,researchCta(reason,globalThis.SEOAccount?.role||'guest'));openUpgrade(reason)}});
form?.addEventListener('submit',submit);
$('copy')?.addEventListener('click',async()=>{try{await navigator.clipboard.writeText(output);status(t('Copied.','Copiado.'))}catch{status(t('Clipboard unavailable. Use Download.','Portapapeles no disponible. Usa Descargar.'),true)}});
$('download')?.addEventListener('click',()=>{const url=URL.createObjectURL(new Blob(filename.endsWith('.csv')?['\uFEFF',output]:[output],{type:filename.endsWith('.csv')?'text/csv;charset=utf-8':'text/plain;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)});

// Example tables already exist on page load; metric hover/focus stays in English within them.
bindMetricTooltips($('example-results'));bindGeneratedCopy($('example-results'));
