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
let output='',filename='',rows=[],sort={key:'volume',dir:-1};
const val=id=>$(id)?.value.trim()??'';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=n=>n==null?'—':Number(n).toLocaleString(fmtLocale);
const money=n=>n==null?'—':'$'+Number(n).toFixed(2);
function absoluteUrl(s){let u;try{u=new URL(s)}catch{throw Error(t('Enter a valid absolute URL.','Ingresa una URL absoluta válida.'))}if(!['https:','http:'].includes(u.protocol)||u.username||u.password)throw Error(t('Use an HTTP or HTTPS URL without credentials.','Usa una URL HTTP o HTTPS sin credenciales.'));return u.href}
function show(html,text='',file='result.txt'){$('results').hidden=false;$('result-content').innerHTML=html;output=text;filename=file;$('copy').hidden=!text;$('download').hidden=!text}
function code(text,file){show('<pre class="output">'+esc(text)+'</pre>',text,file)}
function status(msg,err=false){$('status').textContent=msg;$('status').className=err?'notice error':'subtle'}
function words(s){return s.toLocaleLowerCase().match(/[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu)||[]}
function csvCell(value){const s=String(value??'');return '"'+(/^[=+\-@\t\r]/.test(s)?"'"+s:s).replaceAll('"','""')+'"'}
function trend(hist){if(!Array.isArray(hist)||!hist.length)return '—';const ordered=hist.slice().sort((a,b)=>a.year-b.year||a.month-b.month).slice(-12),max=Math.max(1,...ordered.map(x=>x.search_volume||0));return '<div class="trend" aria-label="'+t('Monthly search trend','Tendencia de búsquedas mensuales')+'">'+ordered.map(x=>'<i title="'+esc(x.year+'-'+String(x.month).padStart(2,'0')+': '+fmt(x.search_volume))+'" style="height:'+Math.max(3,Math.round((x.search_volume||0)/max*30))+'px"></i>').join('')+'</div>'}
function tableMeta(data){
 const cols=[['keyword',t('Keyword','Palabra clave')],['volume',t('Volume','Volumen')],['kd','KD'],['cpc','CPC'],['ads',t('Ads competition','Competencia Ads')],['intent',t('Intent','Intención')],['trend',t('Trend','Tendencia')]];
 const sorted=rows.slice().sort((a,b)=>{let av=a[sort.key],bv=b[sort.key];if(av==null)return bv==null?0:1;if(bv==null)return -1;return sort.dir*(typeof av==='number'&&typeof bv==='number'?av-bv:String(av).localeCompare(String(bv)))});
 const intents={informational:t('Informational','Informativa'),commercial:t('Commercial','Comercial'),transactional:t('Transactional','Transaccional'),navigational:t('Navigational','Navegacional')};
 const header=cols.map(([key,label])=>'<th>'+ (key==='trend'?esc(label):'<button type="button" class="sortbtn" data-sort="'+key+'">'+esc(label)+(key===sort.key?(sort.dir===1?' ↑':' ↓'):' ↕')+'</button>')+'</th>').join('');
 const html='<div class="metrics"><div class="metric"><small>'+t('Matching keywords','Coincidencias')+'</small><strong>'+fmt(data.total)+'</strong></div><div class="metric"><small>'+t('Results shown','Resultados mostrados')+'</small><strong>'+fmt(rows.length)+'</strong></div><div class="metric"><small>'+t('Request cost','Costo de consulta')+'</small><strong>'+ (data.cost==null?'—':'$'+Number(data.cost).toFixed(4))+'</strong></div></div><div class="tablewrap"><table><thead><tr>'+header+'</tr></thead><tbody>'+sorted.map(r=>'<tr><td>'+esc(r.keyword)+'</td><td>'+fmt(r.volume)+'</td><td>'+(r.kd==null?'—':'<span class="pill '+(r.kd<=20?'green':r.kd<=50?'amber':'')+'">'+fmt(r.kd)+'</span>')+'</td><td>'+money(r.cpc)+'</td><td>'+esc(adsLabels[r.ads]??r.ads??'—')+'</td><td>'+esc(intents[r.intent]??r.intent??'—')+'</td><td>'+trend(r.history)+'</td></tr>').join('')+'</tbody></table></div>'+(!rows.length?'<p class="empty">'+t('No matching data. Try different filters.','No hay datos coincidentes. Prueba otros filtros.')+'</p>':'')+'<p class="subtle">'+t('Source: DataForSEO. KD is organic difficulty; Ads competition is advertising competition. Metrics are estimates.','Fuente: DataForSEO. KD es dificultad orgánica; Ads es competencia publicitaria. Las métricas son estimaciones.')+'</p>';
 const csv=[[t('Keyword','Palabra clave'),t('Volume','Volumen'),'KD','CPC',t('Ads competition','Competencia Ads'),t('Intent','Intención')],...sorted.map(r=>[r.keyword,r.volume,r.kd,r.cpc,r.ads,r.intent])].map(r=>r.map(csvCell).join(',')).join('\r\n');
 show(html,rows.length?csv:'','keywords.csv');$('result-content').querySelectorAll('[data-sort]').forEach(b=>b.addEventListener('click',()=>{sort={key:b.dataset.sort,dir:sort.key===b.dataset.sort?-sort.dir:(b.dataset.sort==='keyword'?1:-1)};tableMeta(data)}));
}
async function submit(e){
 e.preventDefault();$('results').hidden=true;status('');const button=$('submit-tool');button.disabled=true;
 try{
  if(['ideas','volume','difficulty'].includes(mode)){
   const keyword=val('keyword');const min=Number(val('minvol')||0),max=Number(val('maxkd')||100);
   if(mode==='ideas'&&(!Number.isInteger(min)||min<0||!Number.isInteger(max)||max<0||max>100))throw Error(t('Use a nonnegative volume and difficulty from 0 to 100.','Usa volumen no negativo y dificultad de 0 a 100.'));
   status(t('Retrieving keyword data…','Consultando datos de palabras clave…'));
   const response=await fetch('/api.php',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({mode,keyword,country:Number(val('country')),language:val('language'),limit:Number(val('limit')||10),minvol:min,maxkd:max,access:val('access')})});
   let data;try{data=await response.json()}catch{throw Error(t('The live API is not available in this preview. Deploy the backend to use live research.','La API no está disponible en esta vista. Instala el backend para consultar datos reales.'))}
   if(!response.ok||!data.ok)throw Error(apiError(data));
   rows=data.items;sort={key:mode==='difficulty'?'kd':'volume',dir:mode==='difficulty'?1:-1};tableMeta(data);status(data.cached?t('Loaded from cache; no new provider charge.','Cargado de caché; sin nuevo cargo.'):t('Research complete.','Consulta completada.'));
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
 }catch(err){status(err.message||t('Something went wrong.','Ocurrió un error.'),true)}finally{button.disabled=false}
}
form?.addEventListener('submit',submit);
$('copy')?.addEventListener('click',async()=>{try{await navigator.clipboard.writeText(output);status(t('Copied.','Copiado.'))}catch{status(t('Clipboard unavailable. Use Download.','Portapapeles no disponible. Usa Descargar.'),true)}});
$('download')?.addEventListener('click',()=>{const url=URL.createObjectURL(new Blob([output],{type:'text/plain;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)});
