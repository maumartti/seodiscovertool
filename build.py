#!/usr/bin/env python3
"""Generate multilingual, independently indexable pages; no dependencies."""
from pathlib import Path
from html import escape as h
import shutil, json, os, hashlib
ROOT=Path(__file__).resolve().parent
OUT=ROOT/'public'
DOMAIN='https://seodiscovertool.com'
LANGUAGES={'en':'English','es':'Español','de':'Deutsch','fr':'Français','it':'Italiano','pt':'Português'}
# Version the frontend assets so an older browser cache cannot hide newly available languages.
ASSET_VERSION=hashlib.sha256(b''.join((ROOT/f).read_bytes() for f in ('src/app.js','src/style.css','translations.tsv'))).hexdigest()[:12]
NEW_LANGS=('de','fr','it','pt')
TRANSLATIONS={l:{} for l in NEW_LANGS}
for line in (ROOT/'translations.tsv').read_text(encoding='utf-8').splitlines():
 key,*values=line.split('|')
 if len(values)!=len(NEW_LANGS): raise ValueError(f'Invalid translation row: {key}')
 for locale,value in zip(NEW_LANGS,values):
  if key in TRANSLATIONS[locale] or not value: raise ValueError(f'Invalid translation: {locale} {key}')
  TRANSLATIONS[locale][key]=value
# Offline preview only. Production deploy synchronizes the full provider catalogue.
FALLBACK_LOCATIONS=[
 (2840,'US','United States',{'en':'English','es':'Spanish'}),(2826,'GB','United Kingdom',{'en':'English'}),(2124,'CA','Canada',{'en':'English','fr':'French'}),(2036,'AU','Australia',{'en':'English'}),(2484,'MX','Mexico',{'es':'Spanish'}),(2724,'ES','Spain',{'es':'Spanish'}),(2276,'DE','Germany',{'de':'German'}),(2250,'FR','France',{'fr':'French'}),(2380,'IT','Italy',{'it':'Italian'}),(2620,'PT','Portugal',{'pt':'Portuguese'}),(2076,'BR','Brazil',{'pt':'Portuguese'}),(2858,'UY','Uruguay',{'es':'Spanish'})]
def catalogue():
 source=os.environ.get('SEO_LOCATIONS_FILE')
 if source: return json.loads(Path(source).read_text(encoding='utf-8'))
 return [{'code':code,'iso':iso,'name':name,'languages':langs,'ads_languages':{'en':'English','es':'Spanish','de':'German','fr':'French','it':'Italian','pt':'Portuguese'}} for code,iso,name,langs in FALLBACK_LOCATIONS]
LOCATIONS=catalogue()
DEFAULT_COUNTRY={'en':2840,'es':2724,'de':2276,'fr':2250,'it':2380,'pt':2076}
ICONS={
'logo':'<circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 5 5M6.5 13l3-4 3 2 3-5"/>',
'search':'<circle cx="10.5" cy="10.5" r="7"/><path d="m16 16 5 5"/>',
'chart':'<path d="M3 3v18h18M7 16v-4m5 4V7m5 9V4"/>',
'target':'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
'text':'<path d="M4 5h16M4 10h16M4 15h10M4 20h13"/>',
'code':'<path d="m8 6-6 6 6 6m8-12 6 6-6 6m-3-15-2 18"/>',
'globe':'<circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18"/>',
'map':'<rect x="9" y="3" width="6" height="5" rx="1"/><path d="M12 8v5M4 16v-3h16v3"/><rect x="1" y="16" width="6" height="5" rx="1"/><rect x="17" y="16" width="6" height="5" rx="1"/>',
'check':'<path d="m5 12 4 4L19 6"/>',
'arrow':'<path d="M4 12h15m-6-6 6 6-6 6"/>',
'shield':'<path d="m12 3 8 3v6c0 5-8 9-8 9s-8-4-8-9V6z"/><path d="m8 12 3 3 5-5"/>',
'menu':'<path d="M4 6h16M4 12h16M4 18h16"/>',
'info':'<circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-8h.01"/>',
'bolt':'<path d="m13 2-9 12h7l-1 8 10-13h-7z"/>',
}
def ico(name): return f'<svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">{ICONS[name]}</svg>'
# slug, mode, icon, English/Spanish title and description
TOOLS=[
('keyword-research-tool','ideas','search','Keyword Explorer','Explorador de palabras clave','Discover related keywords with search volume, organic difficulty, CPC and intent.','Descubre palabras relacionadas con volumen, dificultad orgánica, CPC e intención.'),
('keyword-volume-checker','volume','chart','Keyword Volume Checker','Comprobador de volumen','Check monthly search estimates and historical trends for specific keywords.','Consulta búsquedas mensuales estimadas y tendencias históricas de palabras específicas.'),
('keyword-difficulty-checker','difficulty','target','Keyword Difficulty Checker','Comprobador de dificultad SEO','Compare organic ranking difficulty for the keywords you want to target.','Compara la dificultad de posicionamiento orgánico de tus palabras clave.'),
('serp-preview-tool','serp','globe','SERP Preview Tool','Vista previa de Google','Preview how your title and description might appear in search results.','Previsualiza cómo podrían aparecer tu título y descripción en los resultados.'),
('meta-tag-generator','meta','code','Meta Tag Generator','Generador de meta etiquetas','Create title, description and canonical HTML tags for your pages.','Crea etiquetas HTML de título, descripción y URL canónica.'),
('keyword-density-checker','density','text','Keyword Density Checker','Comprobador de densidad','Count words and repeated terms in your content, right in your browser.','Cuenta palabras y términos repetidos en tu contenido, desde el navegador.'),
('robots-txt-generator','robots','shield','Robots.txt Generator','Generador de robots.txt','Generate a robots.txt file with crawl directives and a sitemap reference.','Genera un robots.txt con directivas de rastreo y referencia al sitemap.'),
('sitemap-generator','sitemap','map','XML Sitemap Generator','Generador de sitemap XML','Turn a list of URLs into a downloadable XML sitemap.','Convierte una lista de URLs en un sitemap XML descargable.'),
]
def t(en,es,l):
 if l=='en': return en
 if l=='es': return es
 return TRANSLATIONS[l][en]
def url(slug,l): return ('/'+l if l!='en' else '')+'/'+(slug+'/' if slug else '')
def brand(l): return f'<a class="brand" href="{url("",l)}"><span class="brandmark">{ico("logo")}</span><span>SEO<em>Discover</em>Tool</span></a>'
def btn(txt,href,secondary=False): return f'<a class="button{" secondary" if secondary else ""}" href="{href}">{h(txt)} {ico("arrow") if not secondary else ""}</a>'
def language_picker(l,slug):
 links=''.join(f'<a href="{url(slug,code)}" lang="{code}" hreflang="{code}" {"aria-current=page" if code==l else ""}>{name}<span>{code.upper()}</span></a>' for code,name in LANGUAGES.items())
 return f'<details class="lang-picker"><summary class="lang" aria-label="{h(t("Language","Idioma",l))}">{ico("globe")} {l.upper()} <span aria-hidden="true">▾</span></summary><div class="lang-options">{links}</div></details>'
def nav(l,slug):
 x=lambda a,b:t(a,b,l)
 return f'<header class="top"><div class="wrap nav">{brand(l)}<nav class="navlinks" id="navlinks" aria-label="{x("Main navigation","Navegación")}"><a href="{url("",l)}">{x("Home","Inicio")}</a><a href="{url("",l)}#tools">{x("Free tools","Herramientas gratis")}</a><a href="{url("keyword-research-tool",l)}">{x("Keyword research","Investigación SEO")}</a><a href="{url("",l)}#beta">{x("Beta access","Acceso beta")}</a></nav><div class="navright">{language_picker(l,slug)}{btn(x("Explore tools","Ver herramientas"),url("",l)+"#tools")}<button class="mobilemenu" aria-label="{x("Menu","Menú")}" aria-expanded="false" aria-controls="navlinks">{ico("menu")}</button></div></div></header>'
def footer(l):
 x=lambda a,b:t(a,b,l)
 def links(items):return ''.join(f'<a href="{url(s,l)}">{h(n)}</a>' for s,n in items)
 return f'<footer class="footer"><div class="wrap"><div class="footergrid"><div>{brand(l)}<p>{x("Practical SEO tools to discover keywords and improve your website.","Herramientas SEO prácticas para descubrir palabras clave y mejorar tu sitio.")}</p></div><div><h3>{x("Keyword research","Investigación SEO")}</h3>{links([(a[0],t(a[3],a[4],l)) for a in TOOLS[:3]])}</div><div><h3>{x("Free tools","Herramientas gratis")}</h3>{links([(a[0],t(a[3],a[4],l)) for a in TOOLS[3:]])}</div><div><h3>{x("Company","Información")}</h3>{links([("about",x("About","Acerca de")),("privacy",x("Privacy","Privacidad")),("terms",x("Beta terms","Términos de beta"))])}</div></div><div class="footbottom"><span>© 2026 SEO Discover Tool</span><span>{x("Built for people who want to rank smarter.","Creado para quienes quieren posicionar mejor.")}</span></div></div></footer>'
def shell(l,slug,title,desc,body):
 alternates=''.join(f'<link rel="alternate" hreflang="{locale}" href="{DOMAIN+url(slug,locale)}">' for locale in LANGUAGES)
 return f'''<!doctype html><html lang="{l}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>{h(title)}</title><meta name="description" content="{h(desc)}"><link rel="canonical" href="{DOMAIN+url(slug,l)}">{alternates}<link rel="alternate" hreflang="x-default" href="{DOMAIN+url(slug,'en')}"><meta property="og:title" content="{h(title)}"><meta property="og:description" content="{h(desc)}"><meta property="og:type" content="website"><meta property="og:url" content="{DOMAIN+url(slug,l)}"><meta name="theme-color" content="#235de4"><link rel="icon" href="/assets/favicon.svg"><link rel="stylesheet" href="/assets/style.css?v={ASSET_VERSION}"><script defer src="/assets/i18n-{l}.js?v={ASSET_VERSION}"></script><script defer src="/assets/app.js?v={ASSET_VERSION}"></script></head><body>{nav(l,slug)}{body}{footer(l)}</body></html>'''
def write(l,slug,title,desc,body):
 dest=OUT/url(slug,l).strip('/')/'index.html'; dest.parent.mkdir(parents=True,exist_ok=True); dest.write_text(shell(l,slug,title,desc,body),encoding='utf-8')
def cards(l,items):
 x=lambda a,b:t(a,b,l)
 return ''.join(f'<a class="toolcard" href="{url(a[0],l)}"><div class="cardtop"><span class="tileicon">{ico(a[2])}</span><span class="pill {"green" if a[1] not in ("ideas","volume","difficulty") else ""}">{x("Free","Gratis") if a[1] not in ("ideas","volume","difficulty") else x("Private beta","Beta privada")}</span></div><h3>{h(t(a[3],a[4],l))}</h3><p>{h(t(a[5],a[6],l))}</p><span class="textlink">{x("Open tool","Abrir herramienta")} {ico("arrow")}</span></a>' for a in items)
def home(l):
 x=lambda a,b:t(a,b,l)
 mockrows=''.join(f'<tr><td>{k}</td><td>{v}</td><td><span class="pill green">{kd}</span></td><td>{c}</td></tr>' for k,v,kd,c in [('seo tools for small business','1,900','12','$3.40'),('free keyword research tool','1,300','8','$2.10'),('website seo checklist','880','6','$1.85'),('local seo keywords','720','10','$4.20')])
 proof=''.join(f'<span>{ico("check")}{x(a,b)}</span>' for a,b in [('No card for free tools','Sin tarjeta para herramientas gratis'),('Available in six languages','Disponible en seis idiomas')])
 faq=[('Are the tools free?','¿Son gratuitas las herramientas?','The browser-based tools are free and do not require an account. Live keyword data is currently available in a private beta.','Las herramientas del navegador son gratuitas y no requieren cuenta. Los datos en vivo están en beta privada.'),('Where do the keyword metrics come from?','¿De dónde provienen las métricas?','Live keyword estimates are supplied by DataForSEO. Search volume and organic difficulty are estimates, not guarantees.','Las métricas en vivo proceden de DataForSEO. El volumen y la dificultad son estimaciones, no garantías.'),('Does this replace every SEO platform?','¿Reemplaza todas las plataformas SEO?','Our first version focuses on keyword discovery and practical on-page tools. Competitor and backlink analysis are not yet available.','Nuestra primera versión se centra en keywords y herramientas on-page. Competidores y backlinks aún no están disponibles.')]
 fq=''.join(f'<details><summary>{x(a,b)}</summary><p>{x(c,d)}</p></details>' for a,b,c,d in faq)
 return f'''<main><section class="hero"><div class="wrap"><div><span class="eyebrow">{x("SEO tools for smarter research","Herramientas SEO para investigar mejor")}</span><h1>{x("Discover better keywords.","Descubre mejores palabras clave.")}<br><span>{x("Rank smarter.","Posiciona mejor.")}</span></h1><p class="lead">{x("Find new keyword opportunities, understand search demand and improve your website with practical, accessible SEO tools.","Encuentra nuevas oportunidades, entiende la demanda de búsqueda y mejora tu sitio con herramientas SEO prácticas y accesibles.")}</p><div class="actions">{btn(x("Explore free tools","Explorar herramientas gratis"),"#tools")}{btn(x("Keyword Explorer","Explorador SEO"),url("keyword-research-tool",l),True)}</div><div class="proof">{proof}</div></div><div class="mock"><div class="mocktop"><span>{ico("search")} &nbsp; {x("Keyword Explorer","Explorador SEO")}</span><div class="dots"><i></i><i></i><i></i></div></div><div class="mockbody"><div class="mocksearch">{ico("search")}<span>seo tools</span><b>US · EN</b></div><div class="metrics"><div class="metric"><small>{x("Search volume","Volumen")}</small><strong>1,900</strong></div><div class="metric"><small>{x("Difficulty","Dificultad")}</small><strong class="green">12/100</strong></div><div class="metric"><small>CPC</small><strong>$3.40</strong></div></div><div class="paneltitle">{x("Keyword opportunities","Oportunidades SEO")}<span class="pill">{x("Illustrative preview","Vista ilustrativa")}</span></div><div class="tablewrap"><table><thead><tr><th>{x("Keyword","Palabra clave")}</th><th>{x("Volume","Volumen")}</th><th>KD</th><th>CPC</th></tr></thead><tbody>{mockrows}</tbody></table></div><p class="mocknote">{x("Example data only. The beta explorer retrieves actual provider estimates.","Datos de ejemplo. El explorador beta consulta estimaciones reales del proveedor.")}</p></div></div></div></section>
<section class="section" id="tools"><div class="wrap"><div class="sectionheading"><div><span class="eyebrow">{x("Your SEO toolkit","Tu kit de SEO")}</span><h2>{x("Find the right keywords. Improve every page.","Encuentra las palabras clave. Mejora cada página.")}</h2><p>{x("Choose a tool to get started. The five on-page tools work instantly, without registration.","Elige una herramienta. Las cinco herramientas on-page funcionan sin registro.")}</p></div></div><div class="grid">{cards(l,TOOLS)}</div></div></section>
<section class="section alt"><div class="wrap features"><div class="diagram"><div class="paneltitle">{x("Research workflow","Flujo de investigación")}<span class="pill">{x("3 steps","3 pasos")}</span></div>{''.join(f'<div class="diagramrow"><span class="tileicon">{ico(i)}</span><div><strong>{x(a,b)}</strong><p>{x(c,d)}</p></div><span class="number">0{n}</span></div>' for n,(i,a,b,c,d) in enumerate([("search","Discover keywords","Descubre keywords","Start with a topic or seed keyword","Comienza con un tema"),("target","Compare opportunities","Compara oportunidades","Filter by demand and difficulty","Filtra por demanda y dificultad"),("code","Optimize your content","Optimiza tu contenido","Prepare titles, descriptions and a sitemap","Prepara títulos, descripciones y sitemap")],1))}</div><div><span class="eyebrow">{x("A practical approach","Un enfoque práctico")}</span><div class="sectionheading"><div><h2>{x("From search demand to your next page.","De la demanda a tu próxima página.")}</h2><p>{x("Make better decisions without an overwhelming interface.","Toma mejores decisiones sin una interfaz abrumadora.")}</p></div></div><div class="featurelist">{''.join(f'<div>{ico("check")}<div><strong>{x(a,b)}</strong><p>{x(c,d)}</p></div></div>' for a,b,c,d in [("Research with real metrics","Investiga con métricas reales","Keyword data powered by DataForSEO in private beta.","Datos de DataForSEO en beta privada."),("Understand the difference","Entiende la diferencia","Organic keyword difficulty and advertising competition are separate.","La dificultad orgánica y la competencia publicitaria son distintas."),("Keep SEO accessible","SEO al alcance de todos","Free browser tools for everyday optimization.","Herramientas gratuitas en el navegador para tu día a día.")])}</div></div></div></section>
<section class="section" id="beta"><div class="wrap"><div class="cta"><div><h2>{x("Start with the free SEO toolkit.","Empieza con las herramientas SEO gratis.")}</h2><p>{x("No payment needed. Live keyword research is in private testing; public allowances and paid plans will follow after validation.","Sin pago. La investigación en vivo está en pruebas privadas; los límites públicos y planes de pago llegarán tras validar el servicio.")}</p></div>{btn(x("Use free tools","Usar herramientas gratis"),"#tools",True)}</div></div></section><section class="section alt"><div class="wrap"><div class="center"><h2>{x("Frequently asked questions","Preguntas frecuentes")}</h2></div><div class="faq">{fq}</div></div></section></main>'''
def field(label,ident,default='',kind='text',full=False,placeholder='',required=False):
 cls='field full' if full else 'field'
 if kind=='textarea': control=f'<textarea id="{ident}" placeholder="{h(placeholder)}" {"required" if required else ""}>{h(default)}</textarea>'
 else:control=f'<input id="{ident}" type="{kind}" value="{h(default)}" placeholder="{h(placeholder)}" {"required" if required else ""}>'
 return f'<div class="{cls}"><label for="{ident}">{h(label)}</label>{control}</div>'
def toolpage(l,a):
 x=lambda a,b:t(a,b,l)
 slug,mode,icon,en,es,de,ds=a
 title=x(en,es); desc=x(de,ds)
 live=mode in ('ideas','volume','difficulty')
 sidebar=''.join('<h3>'+x(a,b)+'</h3>'+''.join(f'<a class="{"active" if itm[0]==slug else ""}" href="{url(itm[0],l)}">{ico(itm[2])}{h(t(itm[3],itm[4],l))}</a>' for itm in group) for a,b,group in [('Keyword research','Investigación SEO',TOOLS[:3]),('Free on-page tools','Herramientas on-page',TOOLS[3:])])
 if live:
  labels={'ideas':x('Seed keyword','Palabra clave inicial'),'volume':x('Keywords (one per line, maximum 10)','Palabras (una por línea, máximo 10)'),'difficulty':x('Keywords (one per line, maximum 10)','Palabras (una por línea, máximo 10)')}
  f=field(labels[mode],'keyword',kind='text' if mode=='ideas' else 'textarea',full=True,placeholder=x('e.g. project management software','ej. software de gestión'),required=True)
  default=next((row for row in LOCATIONS if row['code']==DEFAULT_COUNTRY[l]),LOCATIONS[0])
  country_options=''.join(f'<option value="{row["code"]}" data-iso="{h(row["iso"])}" data-primary-language="{h(row.get("primary_language",next(iter(row["languages"]))))}" data-languages="{h(json.dumps(row["languages"],ensure_ascii=False))}" data-ads-languages="{h(json.dumps(row.get("ads_languages",{}),ensure_ascii=False))}" {"selected" if row["code"]==default["code"] else ""}>{h(row["name"])}</option>' for row in sorted(LOCATIONS,key=lambda r:r['name'].casefold()))
  selected_lang=default.get('primary_language',next(iter(default['languages'])))
  language_options=''.join(f'<option value="{h(code)}" {"selected" if code==selected_lang else ""}>{h(name)}</option>' for code,name in (LANGUAGES | default.get('ads_languages',{}) | default['languages']).items())
  f+=f'<div class="field"><label for="country">{x("Country","País")}</label><select id="country" required>{country_options}</select></div><div class="field"><label for="language">{x("Search language","Idioma de búsqueda")}</label><select id="language" required>{language_options}</select></div><p class="subtle field full" id="language-note" role="status" hidden></p>' 
  if mode=='ideas':
   f+=f'<div class="field"><label for="limit">{x("Maximum results","Máximo de resultados")}</label><select id="limit"><option>10</option><option>20</option><option>50</option><option>100</option></select></div>'+field(x('Minimum search volume','Volumen mínimo'),'minvol','0','number')+field(x('Maximum organic difficulty','Dificultad orgánica máxima'),'maxkd','100','number')
  f+=field(x('Private beta access code','Código de acceso beta'),'access',kind='password',full=True,required=True)
  note=f'<div class="notice">{ico("shield")}<span>{x("Live DataForSEO requests are restricted to the owner during development. Public free tools are available without a code.","Las consultas en vivo de DataForSEO están restringidas al propietario durante el desarrollo. Las herramientas gratuitas públicas no requieren código.")}</span></div>'
  action=x('Search keywords','Buscar palabras clave')
 elif mode in ('serp','meta'):
  f=field(x('Page title','Título de página'),'page-title','',full=True,placeholder=x('Your page title','Título de tu página'))+field(x('URL','URL'),'page-url','https://example.com/',kind='url',full=True)+field(x('Meta description','Meta descripción'),'description',kind='textarea',full=True,placeholder=x('Write a concise page description','Escribe una descripción breve'))
  note='';action=x('Generate preview' if mode=='serp' else 'Generate HTML','Generar vista previa' if mode=='serp' else 'Generar HTML')
 elif mode=='density':
  f=field(x('Paste your content','Pega tu contenido'),'content',kind='textarea',full=True,required=True);note='';action=x('Analyze text','Analizar texto')
 elif mode=='robots':
  f=field(x('Sitemap URL (optional)','URL de sitemap (opcional)'),'page-url','https://example.com/sitemap.xml',kind='url',full=True)+field(x('Disallow paths (one per line, optional)','Rutas bloqueadas (una por línea, opcional)'),'paths',kind='textarea',full=True,placeholder='/admin/');note='';action=x('Generate robots.txt','Generar robots.txt')
 else:
  f=field(x('Absolute URLs (one per line)','URLs absolutas (una por línea)'),'urls',kind='textarea',full=True,placeholder='https://example.com/\nhttps://example.com/about/',required=True);note='';action=x('Generate XML sitemap','Generar sitemap XML')
 info={'ideas':x('Filter at the source to find search terms matching your criteria, then sort results by volume or difficulty. Missing metrics are shown as unavailable.','Filtra desde la fuente para encontrar términos que cumplen tus criterios. Ordena por volumen o dificultad. Los datos ausentes se muestran como no disponibles.'),'volume':x('Search volume is an estimate for the selected country and language. It is not total global traffic.','El volumen es una estimación para el país e idioma seleccionados. No representa tráfico mundial.'),'difficulty':x('DataForSEO organic difficulty is measured on a 0–100 scale; it is not Google Ads competition or a guaranteed ranking result.','La dificultad orgánica de DataForSEO se mide de 0 a 100. No equivale a competencia de anuncios ni garantiza posicionamiento.'),'serp':x('Search engines can rewrite snippets. This is a visual approximation, not a live Google result.','Los buscadores pueden reescribir los fragmentos. Esta vista es aproximada, no un resultado real.'),'meta':x('Copy the generated HTML into the head of your page. Only absolute HTTP or HTTPS URLs are accepted.','Copia el HTML generado en la cabecera de tu página. Solo se aceptan URLs HTTP o HTTPS absolutas.'),'density':x('Density is the proportion of word occurrences in a text. There is no universal ideal keyword density.','La densidad es la proporción de apariciones de palabras. No existe una densidad ideal universal.'),'robots':x('Robots.txt controls crawler access, not authentication or guaranteed removal from search results.','Robots.txt controla el acceso de rastreadores; no autentica usuarios ni garantiza eliminar resultados.'),'sitemap':x('Submit your sitemap in Search Console after uploading it to your website. This tool does not crawl your site.','Envía tu sitemap a Search Console después de subirlo. La herramienta no rastrea tu sitio.') }
 return f'''<main class="workspace"><aside class="side" aria-label="{x("Tools","Herramientas")}">{sidebar}</aside><div class="main" data-tool="{mode}"><div class="crumb"><a href="{url("",l)}">{x("Home","Inicio")}</a> / {x("Tools","Herramientas")}</div><div class="toolhead"><span class="pill {"green" if not live else ""}">{x("Private beta","Beta privada") if live else x("Free tool","Herramienta gratuita")}</span><h1>{h(title)}</h1><p>{h(desc)}</p></div>{note}<section class="formcard"><form id="tool-form" autocomplete="off"><div class="formgrid">{f}</div><div class="actions"><button class="button" id="submit-tool" type="submit">{ico(icon)} {action}</button></div><p id="status" class="subtle" role="status" aria-live="polite"></p></form></section><section id="results" class="resultcard" hidden><div class="resulthead"><h2>{x("Results","Resultados")}</h2><div><button class="button secondary small" id="copy" type="button" hidden>{x("Copy","Copiar")}</button> <button class="button secondary small" id="download" type="button" hidden>{x("Download","Descargar")}</button></div></div><div id="result-content"></div></section><section class="resultcard"><h2>{x("How to use this tool","Cómo usar esta herramienta")}</h2><p class="subtle">{info[mode]}</p></section><div class="sectionheading"><div><h2 style="font-size:24px">{x("More SEO tools","Más herramientas SEO")}</h2></div></div><div class="grid">{cards(l,[z for z in TOOLS if z!=a][:3])}</div></div></main>'''
DOCS={
'about':('About SEO Discover Tool','Acerca de SEO Discover Tool','SEO Discover Tool is an independent project focused on practical and accessible SEO research. Our browser-based tools are free to use; live keyword research is being tested privately using DataForSEO.','SEO Discover Tool es un proyecto independiente centrado en investigación SEO práctica y accesible. Las herramientas del navegador son gratuitas; las consultas de keywords están en pruebas privadas con DataForSEO.'),
'privacy':('Privacy during beta','Privacidad durante la beta','The free browser tools process your inputs locally and do not transmit their contents to our API. Private beta keyword queries are sent to DataForSEO, and the server records request charges and temporary query results only if caching is explicitly enabled. Server access logs may record connection metadata. Do not submit confidential information.','Las herramientas gratuitas procesan datos localmente sin enviar su contenido a nuestra API. Las consultas privadas de keywords se envían a DataForSEO y el servidor registra costos; los resultados solo se guardan temporalmente si se habilita caché. Los registros del servidor pueden guardar metadatos de conexión. No ingreses datos confidenciales.'),
'terms':('Beta terms','Términos de beta','Tools are provided for evaluation, without a guarantee of rankings or completeness. Live data is estimated and may be unavailable or outdated. Private beta access is restricted; do not share the access code or automate requests. No paid subscriptions are offered in this version.','Las herramientas se ofrecen para evaluación, sin garantía de posicionamiento ni exhaustividad. Los datos son estimaciones y pueden faltar o estar desactualizados. El acceso beta es restringido; no compartas el código ni automatices consultas. Esta versión no ofrece suscripciones de pago.')}
def build():
 OUT.mkdir(exist_ok=True); (OUT/'assets').mkdir(exist_ok=True)
 for f in ['style.css','app.js','favicon.svg']:shutil.copy2(ROOT/'src'/f,OUT/'assets'/f)
 for f in ['api.php','.htaccess']:shutil.copy2(ROOT/'src'/f,OUT/f)
 (OUT/'assets'/'locations.json').write_text(json.dumps(LOCATIONS,ensure_ascii=False),encoding='utf-8')
 paths=[]
 for l in LANGUAGES:
  (OUT/'assets'/f'i18n-{l}.js').write_text('globalThis.SEO_TRANSLATIONS = '+json.dumps(TRANSLATIONS.get(l,{}),ensure_ascii=False)+';\n',encoding='utf-8')
  title=t('Free SEO Tools & Keyword Research','Herramientas SEO gratis e investigación de palabras clave',l)
  write(l,'',title+' | SEO Discover Tool',t('Discover keyword opportunities and use free on-page SEO tools.','Descubre oportunidades de palabras clave y usa herramientas SEO on-page gratis.',l),home(l));paths.append(url('',l))
  for a in TOOLS:
   write(l,a[0],t(a[3],a[4],l)+' | SEO Discover Tool',t(a[5],a[6],l),toolpage(l,a));paths.append(url(a[0],l))
  for slug,(en,es,de,ds) in DOCS.items():
   title=t(en,es,l); desc=t(de,ds,l)
   write(l,slug,title+' | SEO Discover Tool',desc,f'<main class="doc"><h1>{h(title)}</h1><p>{h(desc)}</p>{btn(t("Explore tools","Explorar herramientas",l),url("",l)+"#tools")}</main>');paths.append(url(slug,l))
 (OUT/'robots.txt').write_text('User-agent: *\nAllow: /\nDisallow: /api.php\nSitemap: '+DOMAIN+'/sitemap.xml\n')
 (OUT/'sitemap.xml').write_text('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+''.join(f'<url><loc>{DOMAIN+p}</loc></url>\n' for p in paths)+'</urlset>\n')
 print(f'Generated {len(paths)} indexable pages in {OUT}')
if __name__=='__main__':build()
