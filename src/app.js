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
const adsWarning=()=>t('Google Ads data: volume, CPC and ad competition; organic KD and intent are unavailable. Estimated request cost: $0.09.','Datos de Google Ads: volumen, CPC y competencia publicitaria; KD orgánico e intención no disponibles. Costo estimado: $0.09.');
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
  if(note){note.hidden=!ads&&!unavailable;note.textContent=unavailable?languageUnavailable():ads?(mode==='difficulty'?difficultyUnavailable():adsWarning()):'';}
  if(kd){if(ads)kd.value='100';kd.disabled=ads;}
  const submit=$('submit-tool');if(submit)submit.disabled=unavailable||(ads&&mode==='difficulty');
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

const metricHelp={
 keyword:t('The search term being analyzed.','El término de búsqueda analizado.'),
 volume:t('Estimated average monthly Google searches for the selected country and language.','Promedio estimado de búsquedas mensuales en Google para el país e idioma seleccionados.'),
 kd:t("Organic keyword difficulty from 0 to 100. Lower values generally indicate easier competition for Google's first page. This is a DataForSEO estimate, not a ranking guarantee.",'Dificultad orgánica de 0 a 100. Los valores bajos suelen indicar menor competencia para aparecer en la primera página de Google. Es una estimación de DataForSEO, no una garantía de posicionamiento.'),
 cpc:t('Estimated cost per click in Google Ads, in USD. It is not the price of this SEO query.','Costo estimado por clic en Google Ads, en USD. No es el costo de esta consulta SEO.'),
 ads:t('Competition among advertisers bidding on the keyword in Google Ads. It is not organic SEO difficulty.','Competencia entre los anunciantes que pujan por la palabra clave en Google Ads. No es la dificultad SEO orgánica.'),
 intent:t('Likely goal behind the search: informational, commercial, transactional or navigational.','Objetivo probable de la búsqueda: informativo, comercial, transaccional o navegacional.'),
 trend:t('Monthly search volume history, when available. Taller bars represent more searches.','Historial mensual de volumen de búsqueda, cuando está disponible. Las barras más altas representan más búsquedas.')
};
let metricTooltip=null,tooltipAnchor=null;
function hideMetricTooltip(){
 if(metricTooltip)metricTooltip.hidden=true;
 if(tooltipAnchor)tooltipAnchor.setAttribute('aria-expanded','false');
 tooltipAnchor=null;
}
function showMetricTooltip(anchor,key){
 hideMetricTooltip();
 if(!metricTooltip){metricTooltip=document.createElement('div');metricTooltip.id='metric-tooltip';metricTooltip.className='metric-tooltip';metricTooltip.setAttribute('role','tooltip');document.body.append(metricTooltip)}
 metricTooltip.textContent=metricHelp[key]||'';metricTooltip.hidden=false;tooltipAnchor=anchor;anchor.setAttribute('aria-expanded','true');
 const rect=anchor.closest('th').getBoundingClientRect(),tip=metricTooltip.getBoundingClientRect(),margin=10;
 const left=Math.max(margin,Math.min(rect.left+rect.width/2-tip.width/2,window.innerWidth-tip.width-margin));
 let top=rect.top-tip.height-8;if(top<margin)top=rect.bottom+8;
 metricTooltip.style.left=left+'px';metricTooltip.style.top=Math.max(margin,Math.min(top,window.innerHeight-tip.height-margin))+'px';
}
function bindMetricTooltips(){
 const ths=$('result-content').querySelectorAll('[data-metric]');
 ths.forEach(th=>{
  const key=th.dataset.metric,info=th.querySelector('.metric-info');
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
function show(html,text='',file='result.txt'){hideMetricTooltip();$('results').hidden=false;$('result-content').innerHTML=html;output=text;filename=file;$('copy').hidden=!text;$('download').hidden=!text}
function code(text,file){show('<pre class="output">'+esc(text)+'</pre>',text,file)}
function status(msg,err=false){$('status').textContent=msg;$('status').className=err?'notice error':'subtle'}
function words(s){return s.toLocaleLowerCase().match(/[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu)||[]}
function csvCell(value){const s=String(value??'');return '"'+(/^[=+\-@\t\r]/.test(s)?"'"+s:s).replaceAll('"','""')+'"'}
function trend(hist){if(!Array.isArray(hist)||!hist.length)return '—';const ordered=hist.slice().sort((a,b)=>a.year-b.year||a.month-b.month).slice(-12),max=Math.max(1,...ordered.map(x=>x.search_volume||0));return '<div class="trend" aria-label="'+t('Monthly search trend','Tendencia de búsquedas mensuales')+'">'+ordered.map(x=>'<i title="'+esc(x.year+'-'+String(x.month).padStart(2,'0')+': '+fmt(x.search_volume))+'" style="height:'+Math.max(3,Math.round((x.search_volume||0)/max*30))+'px"></i>').join('')+'</div>'}
function countryFlag(iso){
 const code=String(iso||'').toUpperCase();
 return /^[A-Z]{2}$/.test(code)?String.fromCodePoint(...Array.from(code,c=>0x1F1E6+c.charCodeAt(0)-65)):'🌐';
}
function resultCountry(){
 const option=countrySelect?.selectedOptions[0];
 return {name:option?.textContent||t('Country','País'),iso:option?.dataset.iso||''};
}
function countryMetric(country){
 return '<div class="metric metric-country"><small>'+esc(country?.name||t('Country','País'))+'</small><span class="country-flag" aria-hidden="true">'+countryFlag(country?.iso)+'</span></div>';
}
function tableMeta(data){
 const cols=[['keyword',t('Keyword','Palabra clave')],['volume',t('Volume','Volumen')],['kd','KD'],['cpc','CPC'],['ads',t('Ads competition','Competencia Ads')],['intent',t('Intent','Intención')],['trend',t('Trend','Tendencia')]];
 const sorted=rows.slice().sort((a,b)=>{let av=a[sort.key],bv=b[sort.key];if(av==null)return bv==null?0:1;if(bv==null)return -1;return sort.dir*(typeof av==='number'&&typeof bv==='number'?av-bv:String(av).localeCompare(String(bv)))});
 const intents={informational:t('Informational','Informativa'),commercial:t('Commercial','Comercial'),transactional:t('Transactional','Transaccional'),navigational:t('Navigational','Navegacional')};
 const header=cols.map(([key,label])=>'<th data-metric="'+key+'"><span class="metric-heading">'+ (key==='trend'?esc(label):'<button type="button" class="sortbtn" data-sort="'+key+'">'+esc(label)+(key===sort.key?(sort.dir===1?' ↑':' ↓'):' ↕')+'</button>')+'<button type="button" class="metric-info" aria-label="'+esc(t('About this metric','Acerca de esta métrica')+': '+label)+'" aria-describedby="metric-tooltip" aria-expanded="false">i</button></span></th>').join('');
 const html=(data.source==='google_ads'?'<div class="notice">'+esc(adsWarning())+'</div>':'')+'<div class="metrics keyword-metrics">'+countryMetric(data.country)+'<div class="metric"><small>'+t('Matching keywords','Coincidencias')+'</small><strong>'+fmt(data.total)+'</strong></div><div class="metric"><small>'+t('Results shown','Resultados mostrados')+'</small><strong>'+fmt(rows.length)+'</strong></div><div class="metric"><small>'+t('Request cost','Costo de consulta')+'</small><strong>'+ (data.cost==null?'—':'$'+Number(data.cost).toFixed(4))+'</strong></div></div><div class="tablewrap"><table><thead><tr>'+header+'</tr></thead><tbody>'+sorted.map(r=>'<tr><td>'+esc(r.keyword)+'</td><td>'+fmt(r.volume)+'</td><td>'+(r.kd==null?'—':'<span class="pill '+(r.kd<=20?'green':r.kd<=50?'amber':'')+'">'+fmt(r.kd)+'</span>')+'</td><td>'+money(r.cpc)+'</td><td>'+esc(adsLabels[r.ads]??r.ads??'—')+'</td><td>'+esc(intents[r.intent]??r.intent??'—')+'</td><td>'+trend(r.history)+'</td></tr>').join('')+'</tbody></table></div>'+(!rows.length?'<p class="empty">'+t('No matching data. Try different filters.','No hay datos coincidentes. Prueba otros filtros.')+'</p>':'')+'<p class="subtle">'+t('Source: DataForSEO. KD is organic difficulty; Ads competition is advertising competition. Metrics are estimates.','Fuente: DataForSEO. KD es dificultad orgánica; Ads es competencia publicitaria. Las métricas son estimaciones.')+'</p>';
 const csv=[[t('Keyword','Palabra clave'),t('Volume','Volumen'),'KD','CPC',t('Ads competition','Competencia Ads'),t('Intent','Intención')],...sorted.map(r=>[r.keyword,r.volume,r.kd,r.cpc,r.ads,r.intent])].map(r=>r.map(csvCell).join(',')).join('\r\n');
 show(html,rows.length?csv:'','keywords.csv');bindMetricTooltips();$('result-content').querySelectorAll('[data-sort]').forEach(b=>b.addEventListener('click',()=>{sort={key:b.dataset.sort,dir:sort.key===b.dataset.sort?-sort.dir:(b.dataset.sort==='keyword'?1:-1)};tableMeta(data)}));
}
async function submit(e){
 e.preventDefault();$('results').hidden=true;status('');const button=$('submit-tool');button.disabled=true;
 try{
  if(['ideas','volume','difficulty'].includes(mode)){
   const keyword=val('keyword');const min=Number(val('minvol')||0),max=Number(val('maxkd')||100);
   if(mode==='ideas'&&(!Number.isInteger(min)||min<0||!Number.isInteger(max)||max<0||max>100))throw Error(t('Use a nonnegative volume and difficulty from 0 to 100.','Usa volumen no negativo y dificultad de 0 a 100.'));
   const source=selectedLanguageSource(),ads=source==='google_ads';
   if(!source)throw Error(languageUnavailable());
   if(ads&&mode==='difficulty')throw Error(difficultyUnavailable());
   if(ads&&!window.confirm(adsWarning()+' '+t('Continue?','¿Continuar?')))return;
   const requestedCountry=resultCountry();
   status(t('Retrieving keyword data…','Consultando datos de palabras clave…'));
   const response=await fetch('/api.php',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({mode,keyword,country:Number(val('country')),language:val('language'),limit:Number(val('limit')||10),minvol:min,maxkd:ads?100:max,access:val('access'),ads_confirmed:ads})});
   let data;try{data=await response.json()}catch{throw Error(t('The live API is not available in this preview. Deploy the backend to use live research.','La API no está disponible en esta vista. Instala el backend para consultar datos reales.'))}
   if(!response.ok||!data.ok)throw Error(apiError(data));
   data.country=requestedCountry;rows=data.items;sort={key:mode==='difficulty'?'kd':'volume',dir:mode==='difficulty'?1:-1};tableMeta(data);status(data.cached?t('Loaded from cache; no new provider charge.','Cargado de caché; sin nuevo cargo.'):t('Research complete.','Consulta completada.'));
  }else if(mode==='serp'||mode==='meta'){
   const title=val('page-title'),desc=val('description'),url=val('page-url')?absoluteUrl(val('page-url')):'';
   if(!title&&!desc)throw Error(t('Enter a title or description.','Ingresa título o descripción.'));
   const counts='<p class="subtle">'+t('Title','Título')+': '+[...title].length+' '+t('characters','caracteres')+' · '+t('Description','Descripción')+': '+[...desc].length+' '+t('characters','caracteres')+'</p>';
   if(mode==='serp')show('<div class="preview"><p class="url">'+esc(url||'https://example.com/')+'</p><p class="resulttitle">'+esc(title||t('Your page title','Título de tu página'))+'</p><p class="snippet">'+esc(desc)+'</p></div>'+counts);
   else code('<title>'+esc(title)+'</title>\n<meta name="description" content="'+esc(desc)+'">\n'+(url?'<link rel="canonical" href="'+esc(url)+'">\n':''),'meta-tags.html');
  }else if(mode==='density'){
   const list=words(val('content'));if(!list.length)throw Error(t('Enter some text.','Ingresa texto.'));const counts=new Map();for(const word of list)counts.set(word,(counts.get(word)||0)+1);
   const items=[...counts.entries()].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0],fmtLocale)).slice(0,100);
   const csv=[[t('Word','Palabra'),t('Occurrences','Apariciones'),t('Density (%)','Densidad (%)')],...items.map(([w,n])=>[w,n,(n/list.length*100).toFixed(2)])].map(r=>r.map(csvCell).join(',')).join('\r\n');
   show('<div class="metrics"><div class="metric"><small>'+t('Words','Palabras')+'</small><strong>'+fmt(list.length)+'</strong></div><div class="metric"><small>'+t('Unique words','Palabras únicas')+'</small><strong>'+fmt(counts.size)+'</strong></div></div><div class="tablewrap"><table><thead><tr><th>'+t('Word','Palabra')+'</th><th>'+t('Occurrences','Apariciones')+'</th><th>'+t('Density','Densidad')+'</th></tr></thead><tbody>'+items.map(([w,n])=>'<tr><td>'+esc(w)+'</td><td>'+n+'</td><td>'+(n/list.length*100).toFixed(2)+'%</td></tr>').join('')+'</tbody></table></div>',csv,'keyword-density.csv');
  }else if(mode==='robots'){
   const url=val('page-url')?absoluteUrl(val('page-url')):'', paths=val('paths').split(/\r?\n/).map(s=>s.trim()).filter(Boolean);
   if(paths.some(p=>!p.startsWith('/')||/[\s\x00-\x1f]/.test(p)))throw Error(t('Blocked paths must begin with / and contain no whitespace.','Las rutas bloqueadas deben empezar con / y no contener espacios.'));
   code('User-agent: *\n'+(paths.length?paths.map(p=>'Disallow: '+p).join('\n'):'Disallow:')+'\n'+(url?'\nSitemap: '+url+'\n':''),'robots.txt');
  }else if(mode==='sitemap'){
   const raw=val('urls').split(/\r?\n/).map(s=>s.trim()).filter(Boolean);if(!raw.length||raw.length>5000)throw Error(t('Enter 1–5,000 URLs.','Ingresa entre 1 y 5.000 URLs.'));
   const urls=[...new Set(raw.map(absoluteUrl))];if(new Set(urls.map(u=>new URL(u).origin)).size>1)throw Error(t('All sitemap URLs must use the same website origin.','Todas las URLs deben pertenecer al mismo sitio.'));
   code('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+urls.map(u=>'  <url><loc>'+esc(u)+'</loc></url>').join('\n')+'\n</urlset>\n','sitemap.xml');
  }
 }catch(err){status(err.message||t('Something went wrong.','Ocurrió un error.'),true)}finally{button.disabled=['ideas','volume','difficulty'].includes(mode)&&(selectedLanguageSource()===''||(mode==='difficulty'&&selectedLanguageSource()==='google_ads'))}
}
form?.addEventListener('submit',submit);
$('copy')?.addEventListener('click',async()=>{try{await navigator.clipboard.writeText(output);status(t('Copied.','Copiado.'))}catch{status(t('Clipboard unavailable. Use Download.','Portapapeles no disponible. Usa Descargar.'),true)}});
$('download')?.addEventListener('click',()=>{const url=URL.createObjectURL(new Blob([output],{type:'text/plain;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)});
