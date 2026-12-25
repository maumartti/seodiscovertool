#!/usr/bin/env python3
"""Generate multilingual, independently indexable pages; no dependencies."""
from pathlib import Path
from html import escape as h
import shutil, json, os, hashlib
from example_results import example_panel
from legal_pages import legal_document, legal_title
from cookie_banner import cookie_banner, cookie_settings_button
from contact_page import contact_page, MAIL
from checkout_page import checkout_page
ROOT=Path(__file__).resolve().parent
OUT=ROOT/'public'
DOMAIN='https://seodiscovertool.com'
LANGUAGES={'en':'English','es':'Español','de':'Deutsch','fr':'Français','it':'Italiano','pt':'Português'}
# Version the frontend assets so an older browser cache cannot hide newly available languages.
ASSET_VERSION=hashlib.sha256(b''.join((ROOT/f).read_bytes() for f in ('src/locale.js','src/loading.js','src/contact.js','src/checkout.js','src/app.js','src/account.js','src/admin.js','src/activity.js','src/privacy.js','src/charts.js','src/style.css','src/google-g.svg','translations.tsv'))).hexdigest()[:12]
FLAG_DIRS=[ROOT/'src'/'flags']
if os.environ.get('SEO_FLAGS_DIR'):
 FLAG_DIRS.append(Path(os.environ['SEO_FLAGS_DIR']))
FLAG_FILES={p.name:p for directory in FLAG_DIRS for p in directory.glob('*.svg') if len(p.stem)==2 and p.stem.isalpha() and p.stem.islower()}
ASSET_VERSION=hashlib.sha256((ASSET_VERSION+'|'+','.join(sorted(FLAG_FILES))).encode()).hexdigest()[:12]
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
'link':'<path d="M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-2 2M14 11a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l2-2"/>',
'globe':'<circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18"/>',
'map':'<rect x="9" y="3" width="6" height="5" rx="1"/><path d="M12 8v5M4 16v-3h16v3"/><rect x="1" y="16" width="6" height="5" rx="1"/><rect x="17" y="16" width="6" height="5" rx="1"/>',
'check':'<path d="m5 12 4 4L19 6"/>',
'cross':'<path d="m6 6 12 12M18 6 6 18"/>',
'limited':'<circle cx="12" cy="12" r="9"/><path d="M8 12h8"/>',
'arrow':'<path d="M4 12h15m-6-6 6 6-6 6"/>',
'shield':'<path d="m12 3 8 3v6c0 5-8 9-8 9s-8-4-8-9V6z"/><path d="m8 12 3 3 5-5"/>',
'menu':'<path d="M4 6h16M4 12h16M4 18h16"/>',
'info':'<circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-8h.01"/>',
'mail':'<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
'logout':'<path d="M10 17l5-5-5-5m5 5H3m10-9h5a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-5"/>',
'whatsapp':'<path d="M20.5 11.7a8.5 8.5 0 0 1-12.6 7.5L3 20.5l1.3-4.7A8.5 8.5 0 1 1 20.5 11.7Z"/><path d="M8.5 7.5c-.7 0-1 .6-1 1.2 0 3 3.8 6.8 6.8 6.8.7 0 1.2-.5 1.2-1.1l-2.4-1.2-.9.9c-1.4-.7-2.4-1.7-3.1-3.1l.9-.9Z"/>',
'bolt':'<path d="m13 2-9 12h7l-1 8 10-13h-7z"/>',
}
def ico(name): return f'<svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">{ICONS[name]}</svg>'
# slug, mode, icon, English/Spanish title and description
TOOLS=[
('keyword-research-tool','ideas','search','Keyword Explorer','Explorador de palabras clave','Discover related keywords with search volume, organic difficulty, CPC and intent.','Descubre palabras relacionadas con volumen, dificultad orgánica, CPC e intención.'),
('keyword-volume-checker','volume','chart','Keyword Volume Checker','Comprobador de volumen','Compare 12-month search history, seasonal peaks and monthly demand for up to 10 keywords.','Compara historial de búsquedas de 12 meses, picos estacionales y demanda mensual de hasta 10 palabras.'),
('keyword-difficulty-checker','difficulty','target','Keyword Difficulty Checker','Comprobador de dificultad SEO','Find easier ranking opportunities with difficulty ranges, volume and search intent.','Encuentra oportunidades de posicionamiento con rangos de dificultad, volumen e intención.'),
('domain-overview','domain','globe','Domain Overview','Análisis de dominio','Analyze organic traffic, domain authority, ranked keywords, backlinks and competitors.','Analiza tráfico orgánico, autoridad, palabras posicionadas, backlinks y competidores.'),
('backlink-checker','links','link','Backlink & Referring Domains Checker','Analizador de backlinks y dominios referentes','Explore incoming links and referring domains, link authority, anchor text and follow attributes.','Explora backlinks y dominios referentes, autoridad, textos ancla y atributos de enlaces.'),
('local-seo-lead-finder','leads','map','Local SEO Lead Finder','Buscador de oportunidades SEO locales','Find local businesses and discover public contact details from Maps and their websites.','Encuentra negocios locales y descubre contactos públicos en Maps y en sus sitios web.'),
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
def btn(txt,href,secondary=False,promotion=False):
 attr=' data-account-promotion' if promotion else ''
 return f'<a class="button{" secondary" if secondary else ""}" href="{href}"{attr}>{h(txt)} {ico("arrow") if not secondary else ""}</a>' 
def language_picker(l,slug):
 links=''.join(f'<a href="{url(slug,code)}" lang="{code}" hreflang="{code}" data-site-language="{code}" {"aria-current=page" if code==l else ""}>{name}<span>{code.upper()}</span></a>' for code,name in LANGUAGES.items())
 return f'<details class="lang-picker"><summary class="lang" aria-label="{h(t("Language","Idioma",l))}">{ico("globe")} {l.upper()} <span aria-hidden="true">▾</span></summary><div class="lang-options">{links}</div></details>'
def nav(l,slug):
 x=lambda a,b:t(a,b,l)
 return f'<header class="top"><div class="wrap nav">{brand(l)}<nav class="navlinks" id="navlinks" aria-label="{x("Main navigation","Navegación")}"><a href="{url("",l)}">{x("Home","Inicio")}</a><a href="{url("",l)}#tools">{x("Free tools","Herramientas gratis")}</a><a href="{url("keyword-research-tool",l)}">{x("Keyword research","Investigación SEO")}</a><a href="{url("",l)}#beta">{x("Plans","Planes")}</a><a href="{url("contact",l)}">{x("Contact","Contacto")}</a></nav><div class="navright">{language_picker(l,slug)}<a class="button account-nav" id="account-nav" href="{url("account",l)}">{x("Sign in","Iniciar sesión")}</a><button class="nav-logout" type="button" id="nav-logout" hidden aria-label="{x("Sign out","Cerrar sesión")}" title="{x("Sign out","Cerrar sesión")}">{ico("logout")}<span>{x("Sign out","Cerrar sesión")}</span></button><button class="mobilemenu" aria-label="{x("Menu","Menú")}" aria-expanded="false" aria-controls="navlinks">{ico("menu")}</button></div></div></header>'
def footer(l):
 x=lambda a,b:t(a,b,l)
 def links(items):return ''.join(f'<a href="{url(s,l)}">{h(n)}</a>' for s,n in items)
 return f'<footer class="footer"><div class="wrap"><div class="footergrid"><div>{brand(l)}<p>{x("Practical SEO tools to discover keywords and improve your website.","Herramientas SEO prácticas para descubrir palabras clave y mejorar tu sitio.")}</p></div><div><h3>{x("Keyword research","Investigación SEO")}</h3>{links([(a[0],t(a[3],a[4],l)) for a in TOOLS[:6]])}</div><div><h3>{x("Free tools","Herramientas gratis")}</h3>{links([(a[0],t(a[3],a[4],l)) for a in TOOLS[6:]])}</div><div><h3>{x("Company","Información")}</h3>{links([("about",x("About","Acerca de")),("contact",x("Contact","Contacto")),("privacy",legal_title("privacy",l)),("terms",legal_title("terms",l))])}<a class="footer-email" href="mailto:{MAIL}">{MAIL}</a>{cookie_settings_button(l)}</div></div><div class="footbottom"><span>© 2026 SEO Discover Tool</span><span>{x("Built for people who want to rank smarter.","Creado para quienes quieren posicionar mejor.")}</span></div></div></footer>'
def shell(l,slug,title,desc,body):
 alternates=''.join(f'<link rel="alternate" hreflang="{locale}" href="{DOMAIN+url(slug,locale)}">' for locale in LANGUAGES)
 return f'''<!doctype html><html lang="{l}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>{h(title)}</title><meta name="description" content="{h(desc)}">{"<meta name=robots content=noindex>" if slug in ("account","checkout") else ""}<link rel="canonical" href="{DOMAIN+url(slug,l)}">{alternates}<link rel="alternate" hreflang="x-default" href="{DOMAIN+url(slug,'en')}"><meta property="og:title" content="{h(title)}"><meta property="og:description" content="{h(desc)}"><meta property="og:type" content="website"><meta property="og:url" content="{DOMAIN+url(slug,l)}"><meta name="theme-color" content="#235de4"><link rel="icon" href="/assets/favicon.svg"><link rel="stylesheet" href="/assets/style.css?v={ASSET_VERSION}"><script src="/assets/locale.js?v={ASSET_VERSION}"></script><script defer src="/assets/i18n-{l}.js?v={ASSET_VERSION}"></script><script defer src="/assets/charts.js?v={ASSET_VERSION}"></script><script defer src="/assets/loading.js?v={ASSET_VERSION}"></script><script defer src="/assets/contact.js?v={ASSET_VERSION}"></script><script defer src="/assets/privacy.js?v={ASSET_VERSION}"></script><script defer src="/assets/app.js?v={ASSET_VERSION}"></script><script defer src="/assets/admin.js?v={ASSET_VERSION}"></script><script defer src="/assets/account.js?v={ASSET_VERSION}"></script><script defer src="/assets/activity.js?v={ASSET_VERSION}"></script><script defer src="/assets/checkout.js?v={ASSET_VERSION}"></script></head><body>{nav(l,slug)}{body}{footer(l)}{cookie_banner(l,url("privacy",l),legal_title("privacy",l),ico("logo"))}</body></html>'''
def write(l,slug,title,desc,body):
 dest=OUT/url(slug,l).strip('/')/'index.html'; dest.parent.mkdir(parents=True,exist_ok=True); dest.write_text(shell(l,slug,title,desc,body),encoding='utf-8')
def cards(l,items):
 x=lambda a,b:t(a,b,l)
 return ''.join(f'<a class="toolcard" href="{url(a[0],l)}"><div class="cardtop"><span class="tileicon">{ico(a[2])}</span><span class="pill {"green" if a[1] not in ("ideas","volume","difficulty","domain","leads","links") else ""}">{x("Free","Gratis") if a[1] not in ("ideas","volume","difficulty","domain","leads","links") else x("Try free","Prueba gratis")}</span></div><h3>{h(t(a[3],a[4],l))}</h3><p>{h(t(a[5],a[6],l))}</p><span class="textlink">{x("Open tool","Abrir herramienta")} {ico("arrow")}</span></a>' for a in items)
def hero_showcase(l):
 x=lambda a,b:t(a,b,l)
 months={
  'en':['Jan','Mar','May','Jul','Sep','Dec'],
  'es':['Ene','Mar','May','Jul','Sep','Dic'],
  'de':['Jan','Mär','Mai','Jul','Sep','Dez'],
  'fr':['Jan','Mars','Mai','Juil','Sept','Déc'],
  'it':['Gen','Mar','Mag','Lug','Set','Dic'],
  'pt':['Jan','Mar','Mai','Jul','Set','Dez'],
 }[l]
 volume=[2500,3200,3000,4400,4000,5300,4900,6400,5700,7000,6800,8100]
 points=[(round(3+94*i/(len(volume)-1),2),round(100-v/100,2)) for i,v in enumerate(volume)]
 polygon=lambda pts:'polygon('+','.join(f'{px}% {py}%' for px,py in pts)+')'
 area=polygon([(points[0][0],100)]+points+[(points[-1][0],100)])
 line=polygon([(px,py-1.25) for px,py in points]+[(px,py+1.25) for px,py in reversed(points)])
 chart_months=''.join(f'<span style="left:{points[i][0]}%">{h(m)}</span>' for i,m in zip([0,2,4,6,8,11],months))
 keywords=[('seo audit checklist','1,900','12','low'),('keyword research tool','4,400','28','medium'),('local seo services','2,900','57','high')]
 rows=''.join(f'<tr><td>{h(word)}</td><td>{h(vol)}</td><td><span class="showcase-kd {level}">{kd}</span></td></tr>' for word,vol,kd,level in keywords)
 def section_title(icon,title,cls='blue'):
  return f'<div class="showcase-heading"><span class="showcase-icon {cls}">{ico(icon)}</span><h3>{h(title)}</h3></div>'
 return f'''<figure class="hero-showcase" aria-label="{x("SEO research tools preview","Vista previa de herramientas SEO")}">
 <div class="showcase-grid">
  <div class="showcase-card showcase-volume">
   {section_title("chart",x("Search volume","Volumen de búsqueda"))}
   <div class="showcase-volume-stat"><div><span class="showcase-context">seo tools</span><strong>8,100</strong></div><span class="showcase-period">{x("Last month","Último mes")}</span></div>
   <div class="showcase-line-chart" role="img" aria-label="{x("Illustrative monthly search history","Ejemplo de historial mensual de búsquedas")}" style="--showcase-area:{area};--showcase-line:{line};--showcase-last-x:{points[-1][0]}%;--showcase-last-y:{points[-1][1]}%">
    <div class="showcase-axis" aria-hidden="true"><span>10k</span><span>5k</span><span>0</span></div>
    <div class="showcase-plot"><div class="showcase-area"></div><div class="showcase-line"></div><i class="showcase-last-dot"></i></div>
   </div><div class="showcase-months" aria-hidden="true">{chart_months}</div>
  </div>
  <div class="showcase-card showcase-domain">
   {section_title("globe",x("Domain Overview","Análisis de dominio"),"purple")}
   <div class="showcase-domain-name">example.com</div>
   <div class="showcase-authority"><div class="showcase-gauge" role="img" aria-label="{x("Domain Rank","Autoridad del dominio")}: 67 / 100"><div><strong>67</strong><small>/ 100</small></div></div><div><span class="showcase-label">{x("Domain Rank","Autoridad del dominio")}</span></div></div>
   <div class="showcase-domain-stats"><div><small>{x("Organic keywords","Keywords orgánicas")}</small><strong>3,240</strong></div><div><small>{x("Estimated organic visits","Visitas orgánicas estimadas")}</small><strong>18,500</strong></div></div>
  </div>
  <div class="showcase-card showcase-keywords">
   {section_title("target",x("Keyword opportunities","Oportunidades SEO"),"teal")}
   <table class="showcase-table"><thead><tr><th>{x("Keyword","Palabra clave")}</th><th>{x("Volume","Volumen")}</th><th>KD</th></tr></thead><tbody>{rows}</tbody></table>
  </div>
  <div class="showcase-card showcase-links">
   {section_title("link",x("Backlinks","Backlinks"),"amber")}
   <div class="showcase-link-stats"><div><small>{x("Backlinks","Backlinks")}</small><strong>2,480</strong></div><div><small>{x("Referring domains","Dominios referentes")}</small><strong>186</strong></div></div>
   <div class="showcase-referrers"><p>{x("Top referring domains","Principales dominios referentes")}</p><div><span>example.net</span><i style="--link-width:82%"></i><b>124</b></div><div><span>example.org</span><i style="--link-width:55%"></i><b>83</b></div></div>
  </div>
 </div>
 <figcaption class="showcase-caption">{ico("info")} {x("Illustrative preview","Vista ilustrativa")} · {x("Example data only","Solo datos de ejemplo")}</figcaption>
 </figure>'''
def home(l):
 x=lambda a,b:t(a,b,l)
 proof=''.join(f'<span>{ico("check")}{x(a,b)}</span>' for a,b in [('No card for free tools','Sin tarjeta para herramientas gratis'),('Available in six languages','Disponible en seis idiomas')])
 faq=[('Are the tools free?','¿Son gratuitas las herramientas?','Browser tools are free without an account. Try live research, then create a free account to unlock more searches. Usage limits apply.','Las herramientas del navegador son gratuitas sin cuenta. Prueba las consultas en vivo y crea una cuenta gratis para desbloquear más búsquedas. Se aplican límites de uso.'),('Where do the keyword metrics come from?','¿De dónde provienen las métricas?','Live keyword estimates are supplied by DataForSEO. Search volume and organic difficulty are estimates, not guarantees.','Las métricas en vivo proceden de DataForSEO. El volumen y la dificultad son estimaciones, no garantías.'),('Does this replace every SEO platform?','¿Reemplaza todas las plataformas SEO?','Our platform offers keyword research, domain and backlink analysis, local SEO opportunities and free on-page tools.','Ofrecemos investigación de palabras clave, dominios y backlinks, oportunidades de SEO local y herramientas on-page gratuitas.')]
 fq=''.join(f'<details><summary>{x(a,b)}</summary><p>{x(c,d)}</p>{btn(x("Create free account","Crear cuenta gratis"),url("account",l)+"?register=1",promotion=True) if a=="Are the tools free?" else ""}</details>' for a,b,c,d in faq)
 return f'''<main><section class="hero"><div class="wrap"><div><span class="eyebrow">{x("SEO tools for smarter research","Herramientas SEO para investigar mejor")}</span><h1>{x("Discover better keywords.","Descubre mejores palabras clave.")}<br><span>{x("Rank smarter.","Posiciona mejor.")}</span></h1><p class="lead">{x("Find new keyword opportunities, understand search demand and improve your website with practical, accessible SEO tools.","Encuentra nuevas oportunidades, entiende la demanda de búsqueda y mejora tu sitio con herramientas SEO prácticas y accesibles.")}</p><div class="actions">{btn(x("Create free account","Crear cuenta gratis"),url("account",l)+"?register=1",promotion=True)}{btn(x("Keyword Explorer","Explorador SEO"),url("keyword-research-tool",l),True)}</div><div class="proof">{proof}</div></div>{hero_showcase(l)}</div></section>
<section class="section" id="tools"><div class="wrap"><div class="sectionheading"><div><span class="eyebrow">{x("Your SEO toolkit","Tu kit de SEO")}</span><h2>{x("Find the right keywords. Improve every page.","Encuentra las palabras clave. Mejora cada página.")}</h2><p>{x("Try live SEO research without an account. On-page tools remain free and unlimited.","Prueba las consultas SEO sin cuenta. Las herramientas on-page siguen siendo gratuitas e ilimitadas.")}</p></div></div><div class="grid">{cards(l,TOOLS)}</div></div></section>
<section class="section alt"><div class="wrap features"><div class="diagram"><div class="paneltitle">{x("Research workflow","Flujo de investigación")}<span class="pill">{x("3 steps","3 pasos")}</span></div>{''.join(f'<div class="diagramrow"><span class="tileicon">{ico(i)}</span><div><strong>{x(a,b)}</strong><p>{x(c,d)}</p></div><span class="number">0{n}</span></div>' for n,(i,a,b,c,d) in enumerate([("search","Discover keywords","Descubre keywords","Start with a topic or seed keyword","Comienza con un tema"),("target","Compare opportunities","Compara oportunidades","Filter by demand and difficulty","Filtra por demanda y dificultad"),("code","Optimize your content","Optimiza tu contenido","Prepare titles, descriptions and a sitemap","Prepara títulos, descripciones y sitemap")],1))}</div><div><span class="eyebrow">{x("A practical approach","Un enfoque práctico")}</span><div class="sectionheading"><div><h2>{x("From search demand to your next page.","De la demanda a tu próxima página.")}</h2><p>{x("Make better decisions without an overwhelming interface.","Toma mejores decisiones sin una interfaz abrumadora.")}</p></div></div><div class="featurelist">{''.join(f'<div>{ico("check")}<div><strong>{x(a,b)}</strong><p>{x(c,d)}</p></div></div>' for a,b,c,d in [("Research with real metrics","Investiga con métricas reales","Keyword data powered by DataForSEO.","Datos de DataForSEO."),("Understand the difference","Entiende la diferencia","Organic keyword difficulty and advertising competition are separate.","La dificultad orgánica y la competencia publicitaria son distintas."),("Keep SEO accessible","SEO al alcance de todos","Free browser tools for everyday optimization.","Herramientas gratuitas en el navegador para tu día a día.")])}</div></div></div></section>
<section class="section alt" id="beta"><div class="wrap"><div class="center"><h2>{x("Find your next SEO opportunity","Descubre tu próxima oportunidad SEO")}</h2><p class="subtle">{x("Start free. Upgrade when you are ready to research more, compare competitors and uncover new opportunities.","Empieza gratis. Pasa a Pro cuando quieras investigar más, comparar competidores y descubrir nuevas oportunidades.")}</p></div><div class="pricing-grid"><article class="price-card plan-free"><h3>{x("Free","Gratis")}</h3><div class="price">$0<small> / {x("month","mes")}</small></div><p class="plan-description">{x("Basic access for occasional SEO research.","Acceso básico para consultas SEO ocasionales.")}</p><ul><li class="plan-limited">{ico("limited")}{x("Limited daily searches","Consultas diarias limitadas")}</li><li class="plan-limited">{ico("limited")}{x("Limited keyword ideas per search","Ideas de palabras clave limitadas por búsqueda")}</li><li class="plan-limited">{ico("limited")}{x("Domain and backlink previews only","Solo vistas previas de dominios y backlinks")}</li><li class="plan-limited">{ico("limited")}{x("Limited local business results","Resultados de negocios locales limitados")}</li><li class="plan-unavailable">{ico("cross")}{x("No extended backlink pagination","Sin páginas adicionales de backlinks")}</li><li class="plan-unavailable">{ico("cross")}{x("No expanded competitor reports","Sin informes ampliados de competidores")}</li><li>{ico("check")}{x("Search volume and SEO difficulty","Volumen de búsqueda y dificultad SEO")}</li><li>{ico("check")}{x("Free on-page optimization tools","Herramientas de optimización on-page gratuitas")}</li></ul>{btn(x("Create free account","Crear cuenta gratis"),url("account",l)+"?register=1",True)}</article><article class="price-card featured"><h3>Pro <span class="pill">{x("Recommended","Recomendado")}</span></h3><div class="price">US$17.99<small> / {x("month","mes")}</small></div><p class="plan-description">{x("A bigger research workspace for ambitious SEOs, freelancers and small agencies.","Un espacio de investigación más amplio para SEOs, freelancers y pequeñas agencias.")}</p><ul><li>{ico("check")}{x("Expanded daily research allowance","Cupo diario de investigación ampliado")}</li><li>{ico("check")}{x("Expanded keyword research results","Resultados ampliados de palabras clave")}</li><li>{ico("check")}{x("Expanded domain and competitor insights","Análisis ampliado de dominios y competidores")}</li><li>{ico("check")}{x("Expanded backlink and referring domain reports","Informes ampliados de backlinks y dominios referentes")}</li><li>{ico("check")}{x("Expanded local business discovery","Búsqueda ampliada de negocios locales")}</li><li>{ico("check")}{x("Browse additional backlink pages","Explora más páginas de backlinks")}</li><li>{ico("check")}{x("Export expanded keyword and domain reports to CSV","Exporta informes ampliados de palabras clave y dominios a CSV")}</li><li>{ico("check")}{x("Free on-page optimization tools","Herramientas de optimización on-page gratuitas")}</li></ul>{btn(x("Request Pro access","Solicitar acceso Pro"),url("account",l)+"?upgrade=1")}<p class="plan-note">{x("Early access · No payment will be collected yet.","Acceso anticipado · Aún no se realizará ningún cobro.")}</p></article></div><p class="plan-terms subtle">{x("Daily limits are maximums. New-data reports also use a monthly allowance; larger reports use more of it. Track your remaining allowance in your account.","Los límites diarios son máximos. Los informes con datos nuevos también utilizan un cupo mensual; los informes más amplios consumen más. Consulta el cupo restante en tu cuenta.")} <a href="{url("terms",l)}">{x("Terms","Términos")}</a></p></div></section><section class="section alt"><div class="wrap"><div class="center"><h2>{x("Frequently asked questions","Preguntas frecuentes")}</h2></div><div class="faq">{fq}</div></div></section></main>'''
def field(label,ident,default='',kind='text',full=False,placeholder='',required=False):
 cls='field full' if full else 'field'
 if kind=='textarea': control=f'<textarea id="{ident}" placeholder="{h(placeholder)}" {"required" if required else ""}>{h(default)}</textarea>'
 else:control=f'<input id="{ident}" type="{kind}" value="{h(default)}" placeholder="{h(placeholder)}" {"required" if required else ""}>'
 return f'<div class="{cls}"><label for="{ident}">{h(label)}</label>{control}</div>'
def toolpage(l,a):
 x=lambda a,b:t(a,b,l)
 slug,mode,icon,en,es,de,ds=a
 title=x(en,es); desc=x(de,ds)
 live=mode in ('ideas','volume','difficulty','domain','leads','links')
 sidebar=''.join('<h3>'+x(a,b)+'</h3>'+''.join(f'<a class="{"active" if itm[0]==slug else ""}" href="{url(itm[0],l)}">{ico(itm[2])}{h(t(itm[3],itm[4],l))}</a>' for itm in group) for a,b,group in [('Keyword research','Investigación SEO',TOOLS[:3]),('Domain and local SEO','Dominios y SEO local',TOOLS[3:6]),('Free on-page tools','Herramientas on-page',TOOLS[6:])])
 if live:
  labels={'ideas':x('Seed keyword','Palabra clave inicial'),'volume':x('Keywords (one per line, maximum 10)','Palabras (una por línea, máximo 10)'),'difficulty':x('Keywords (one per line, maximum 10)','Palabras (una por línea, máximo 10)')}
  f=field(x('Domain or website URL','Dominio o URL del sitio'),'domain',full=True,placeholder='example.com',required=True) if mode in ('domain','leads','links') else field(labels[mode],'keyword',kind='text' if mode=='ideas' else 'textarea',full=True,placeholder=x('e.g. project management software','ej. software de gestión'),required=True)
  if mode=='leads': f=field(x('Business category','Rubro del negocio'),'term',full=True,placeholder='dentists',required=True)+field(x('City','Ciudad'),'city',full=True,placeholder='Montevideo',required=True)
  if mode!='links':
   default=next((row for row in LOCATIONS if row['code']==DEFAULT_COUNTRY[l]),LOCATIONS[0])
   country_options=''.join(f'<option value="{row["code"]}" data-iso="{h(row["iso"])}" data-primary-language="{h(row.get("primary_language",next(iter(row["languages"]))))}" data-languages="{h(json.dumps(row["languages"],ensure_ascii=False))}" data-ads-languages="{h(json.dumps(row.get("ads_languages",{}),ensure_ascii=False))}" {"selected" if row["code"]==default["code"] else ""}>{h(row["name"])}</option>' for row in sorted(LOCATIONS,key=lambda r:r['name'].casefold()))
   selected_lang=default.get('primary_language',next(iter(default['languages'])))
   language_options=''.join(f'<option value="{h(code)}" {"selected" if code==selected_lang else ""}>{h(name)}</option>' for code,name in (LANGUAGES | default.get('ads_languages',{}) | default['languages']).items())
   f+=f'<div class="field"><label for="country">{x("Country","País")}</label><select id="country" required>{country_options}</select></div><div class="field"><label for="language">{x("Search language","Idioma de búsqueda")}</label><select id="language" required>{language_options}</select></div><p class="subtle field full" id="language-note" role="status" hidden></p>' 
  else:
   f+=f'<div class="field full"><label for="list-type">{x("Report type","Tipo de informe")}</label><select id="list-type"><option value="backlinks">{x("Backlinks","Backlinks")}</option><option value="referrers">{x("Referring domains","Dominios referentes")}</option></select></div>'
  if mode=='ideas':
   f+=f'<div class="field"><label for="limit">{x("Maximum results","Máximo de resultados")}</label><select id="limit"><option value="10">10</option><option value="20">20 · {x("Free account","Cuenta Free")}</option><option value="50">50 · Pro</option><option value="100">100 · Pro</option></select></div>'+field(x('Minimum search volume','Volumen mínimo'),'minvol','0','number')+field(x('Maximum organic difficulty','Dificultad orgánica máxima'),'maxkd','100','number')
  note=f'<div class="account-notice conversion-card conversion-free" id="tool-account"><span class="conversion-icon" aria-hidden="true">{ico("logo")}</span><div class="conversion-copy"><strong class="conversion-title">{x("Keep researching for free","Sigue investigando gratis")}</strong><p class="conversion-detail">{x("Create a free account to unlock more searches.","Crea una cuenta gratis para desbloquear más búsquedas.")}</p></div><a class="button conversion-button" href="{url("account",l)}?register=1">{x("Create free account","Crear cuenta gratis")} →</a></div>'
  action=x('Find businesses','Buscar negocios') if mode=='leads' else x('Analyze domain','Analizar dominio') if mode=='domain' else x('Explore links','Explorar enlaces') if mode=='links' else x('Search keywords','Buscar palabras clave')
  if mode in ('leads','domain','links'):
   detail={'leads':x("Find more local businesses and uncover new opportunities for your SEO services.","Encuentra más negocios locales y descubre nuevas oportunidades para tus servicios SEO."),
           'domain':x("Explore more organic keywords, competitors and opportunities to grow your website.","Explora más palabras clave orgánicas, competidores y oportunidades para hacer crecer tu web."),
           'links':x("Explore more backlinks and referring domains to discover new link opportunities.","Explora más backlinks y dominios referentes para descubrir nuevas oportunidades de enlaces.")}[mode]
   f+=f'<div class="conversion-card conversion-free conversion-invitation field full plan-inline" data-pro-detail="{h(detail)}"><span class="conversion-icon" aria-hidden="true">{ico("logo")}</span><div class="conversion-copy"><strong class="conversion-title">{x("More searches with your free account","Más búsquedas con tu cuenta gratis")}</strong><p class="conversion-detail">{x("No credit card required","No requiere tarjeta de crédito")}</p></div><a class="button conversion-button" href="{url("account",l)}?register=1">{x("Create free account","Crear cuenta gratis")} →</a></div>'
 elif mode in ('serp','meta'):
  f=field(x('Page title','Título de página'),'page-title','',full=True,placeholder=x('Your page title','Título de tu página'))+field(x('URL','URL'),'page-url','https://example.com/',kind='url',full=True)+field(x('Meta description','Meta descripción'),'description',kind='textarea',full=True,placeholder=x('Write a concise page description','Escribe una descripción breve'))
  note='';action=x('Generate preview' if mode=='serp' else 'Generate HTML','Generar vista previa' if mode=='serp' else 'Generar HTML')
 elif mode=='density':
  f=field(x('Paste your content','Pega tu contenido'),'content',kind='textarea',full=True,required=True);note='';action=x('Analyze text','Analizar texto')
 elif mode=='robots':
  f=field(x('Sitemap URL (optional)','URL de sitemap (opcional)'),'page-url','https://example.com/sitemap.xml',kind='url',full=True)+field(x('Disallow paths (one per line, optional)','Rutas bloqueadas (una por línea, opcional)'),'paths',kind='textarea',full=True,placeholder='/admin/');note='';action=x('Generate robots.txt','Generar robots.txt')
 else:
  f=field(x('Absolute URLs (one per line)','URLs absolutas (una por línea)'),'urls',kind='textarea',full=True,placeholder='https://example.com/\nhttps://example.com/about/',required=True);note='';action=x('Generate XML sitemap','Generar sitemap XML')
 info={'links':x('Enter a domain or website URL to analyze incoming links worldwide. Switch report type to explore referring domains. Each page shows up to 50 results from the provider.','Introduce un dominio o URL para analizar enlaces entrantes a nivel mundial. Cambia el tipo de informe para explorar dominios referentes. Cada página muestra hasta 50 resultados del proveedor.'),'leads':x('Search a category and city. Results may include nearby towns. Website not listed does not prove the business has no website. Use Find contacts to look for publicly listed emails and social profiles.','Busca un rubro y ciudad. Pueden aparecer localidades cercanas. Si no figura una web, no significa que el negocio no tenga una. Usa Buscar contactos para encontrar correos y redes publicados.'),'domain':x('Enter a domain and select a market. Authority is the DataForSEO rank on a 0–100 scale, not Moz DA or Ahrefs DR. Organic traffic is estimated; links are global. Missing data is not zero.','Introduce un dominio y selecciona un mercado. La autoridad es el Rank de DataForSEO de 0 a 100, no DA de Moz ni DR de Ahrefs. El tráfico orgánico es estimado; los enlaces son globales. Los datos ausentes no equivalen a cero.'),'ideas':x('Filter at the source to find search terms matching your criteria, then sort results by volume or difficulty. Missing metrics are shown as unavailable.','Filtra desde la fuente para encontrar términos que cumplen tus criterios. Ordena por volumen o dificultad. Los datos ausentes se muestran como no disponibles.'),'volume':x('Search volume is an estimate for the selected country and language. It is not total global traffic.','El volumen es una estimación para el país e idioma seleccionados. No representa tráfico mundial.'),'difficulty':x('DataForSEO organic difficulty is measured on a 0–100 scale; it is not Google Ads competition or a guaranteed ranking result.','La dificultad orgánica de DataForSEO se mide de 0 a 100. No equivale a competencia de anuncios ni garantiza posicionamiento.'),'serp':x('Search engines can rewrite snippets. This is a visual approximation, not a live Google result.','Los buscadores pueden reescribir los fragmentos. Esta vista es aproximada, no un resultado real.'),'meta':x('Copy the generated HTML into the head of your page. Only absolute HTTP or HTTPS URLs are accepted.','Copia el HTML generado en la cabecera de tu página. Solo se aceptan URLs HTTP o HTTPS absolutas.'),'density':x('Density is the proportion of word occurrences in a text. There is no universal ideal keyword density.','La densidad es la proporción de apariciones de palabras. No existe una densidad ideal universal.'),'robots':x('Robots.txt controls crawler access, not authentication or guaranteed removal from search results.','Robots.txt controla el acceso de rastreadores; no autentica usuarios ni garantiza eliminar resultados.'),'sitemap':x('Submit your sitemap in Search Console after uploading it to your website. This tool does not crawl your site.','Envía tu sitemap a Search Console después de subirlo. La herramienta no rastrea tu sitio.') }
 return f'''<main class="workspace"><aside class="side" aria-label="{x("Tools","Herramientas")}">{sidebar}</aside><div class="main" data-tool="{mode}"><div class="toolhead"><h1>{h(title)}</h1><p>{h(desc)}</p></div>{note}<section class="formcard"><form id="tool-form" autocomplete="off"><div class="formgrid">{f}</div><div class="actions"><button class="button" id="submit-tool" type="submit">{ico(icon)} {action}</button></div><div id="status" class="subtle" role="status" aria-live="polite"></div></form></section><section id="results" class="resultcard" hidden><div class="resulthead"><h2>{x("Results","Resultados")}</h2><div><button class="button secondary small" id="copy" type="button" hidden>{x("Copy","Copiar")}</button> <button class="button secondary small" id="download" type="button" hidden>{x("Download","Descargar")}</button></div></div><div id="result-content"></div></section>{example_panel(mode)}<section class="resultcard"><h2>{x("How to use this tool","Cómo usar esta herramienta")}</h2><p class="subtle">{info[mode]}</p></section><div class="sectionheading"><div><h2 style="font-size:24px">{x("More SEO tools","Más herramientas SEO")}</h2></div></div><div class="grid">{cards(l,[z for z in TOOLS if z!=a][:3])}</div></div></main>'''
def accountpage(l):
 x=lambda a,b:t(a,b,l)
 return f'''<main class="account-workspace"><div class="account-layout"><section class="account-art"><span class="brandmark">{ico("logo")}</span><h1>{x("Your SEO workspace","Tu espacio de trabajo SEO")}</h1><p>{x("Research keywords, analyze domains and discover new opportunities in one place.","Investiga palabras clave, analiza dominios y descubre nuevas oportunidades en un solo lugar.")}</p><div class="account-benefits"><div>{ico("chart")}<span>{x("Search volume and difficulty","Volumen y dificultad SEO")}</span></div><div>{ico("link")}<span>{x("Backlinks and competitor research","Backlinks y análisis de competidores")}</span></div><div>{ico("map")}<span>{x("Local SEO opportunities","Oportunidades SEO locales")}</span></div></div></section><section id="account-card" class="formcard account-card"><h2>{x("Welcome","Bienvenido")}</h2><p id="account-status" class="subtle" role="status" aria-live="polite">{x("Loading your account…","Cargando tu cuenta…")}</p><div id="account-guest" hidden><div id="account-pro-intro" class="account-pro-intro" hidden><strong>SEO Discover Pro · US$17.99 / {x("month","mes")}</strong><p>{x("Create an account to request Pro access.","Crea una cuenta para solicitar acceso Pro.")}</p><p>{x("More research, more opportunities.","Más investigación, más oportunidades.")}</p><p class="subtle">{x("Early access · No payment will be collected yet.","Acceso anticipado · Aún no se realizará ningún cobro.")} <a href="{url("terms",l)}">{x("View usage limits","Ver límites de uso")}</a></p></div><a class="google-button" id="google-signin" href="/account.php?action=google&amp;lang={l}"><img class="google-g" src="/assets/google-g.svg" alt="" width="22" height="22">{x("Continue with Google","Continuar con Google")}</a><div class="account-divider"><span>{x("or use email","o utiliza tu correo")}</span></div><div class="link-tabs"><button type="button" class="button small" id="login-tab">{x("Sign in","Iniciar sesión")}</button><button type="button" class="button secondary small" id="register-tab">{x("Create account","Crear cuenta")}</button></div><form id="login-form" class="account-form"><label>{x("Email","Correo electrónico")}<input type="email" name="email" required autocomplete="email" maxlength="254"></label><label>{x("Password","Contraseña")}<input name="password" type="password" required autocomplete="current-password" maxlength="72"></label><button class="button" type="submit">{x("Sign in","Iniciar sesión")}</button></form><form id="register-form" class="account-form" hidden><label>{x("Full name","Nombre completo")}<input name="name" required autocomplete="name" maxlength="100"></label><label>{x("Email","Correo electrónico")}<input name="email" type="email" required autocomplete="email" maxlength="254"></label><label>{x("Password","Contraseña")}<input name="password" type="password" required autocomplete="new-password" minlength="12" maxlength="72" placeholder="{x("At least 12 characters","Al menos 12 caracteres")}"></label><label class="checkline"><input name="marketing" type="checkbox">{x("Send me product news and offers (optional).","Enviarme novedades y ofertas (opcional).")}</label><p class="subtle">{x("Verify your email to activate Free access while launch spots are available.","Verifica tu correo para activar Free mientras haya lugares disponibles.")}</p><button class="button" type="submit">{x("Create account","Crear cuenta")}</button></form><p class="auth-legal">{x("By continuing, you agree to our terms and acknowledge our privacy policy.","Al continuar, aceptas nuestros términos y reconoces nuestra política de privacidad.")}<br><a href="{url("terms",l)}">{h(legal_title("terms",l))}</a> · <a href="{url("privacy",l)}">{h(legal_title("privacy",l))}</a></p></div><div id="account-signed" hidden></div></section></div><section id="admin-panel" class="formcard admin-panel" hidden></section></main>'''

DOCS={
'about':('About SEO Discover Tool','Acerca de SEO Discover Tool','SEO Discover Tool is an independent project focused on practical and accessible SEO research. Our browser-based tools are free; live research is available with limited guest trials and accounts using DataForSEO.','SEO Discover Tool es un proyecto independiente centrado en investigación SEO práctica y accesible. Las herramientas del navegador son gratuitas; las consultas en vivo están disponibles con pruebas limitadas y cuentas, usando DataForSEO.')}

def build():
 OUT.mkdir(exist_ok=True); (OUT/'assets').mkdir(exist_ok=True)
 flags_out=OUT/'assets'/'flags'; flags_out.mkdir(exist_ok=True)
 for name,source in FLAG_FILES.items(): shutil.copy2(source,flags_out/name)
 shutil.copy2(ROOT/'src'/'flags'/'LICENSE',flags_out/'LICENSE')
 for f in ['style.css','locale.js','loading.js','contact.js','checkout.js','app.js','account.js','admin.js','activity.js','privacy.js','charts.js','favicon.svg','google-g.svg']:shutil.copy2(ROOT/'src'/f,OUT/'assets'/f)
 for f in ['api.php','database.php','search-cache.php','tool-usage.php','budget.php','domain-report.php','local-leads.php','local-contacts.php','auth.php','analytics.php','privacy.php','privacy-preferences.php','account.php','mailer.php','contact.php','paddle.php','paddle-core.php','paddle-webhook.php','.htaccess']:shutil.copy2(ROOT/'src'/f,OUT/f)
 (OUT/'assets'/'locations.json').write_text(json.dumps(LOCATIONS,ensure_ascii=False),encoding='utf-8')
 paths=[]
 for l in LANGUAGES:
  (OUT/'assets'/f'i18n-{l}.js').write_text('globalThis.SEO_TRANSLATIONS = '+json.dumps(TRANSLATIONS.get(l,{}),ensure_ascii=False)+';\n'+'globalThis.SEO_FLAGS = '+json.dumps(sorted(p[:-4] for p in FLAG_FILES))+';\n',encoding='utf-8')
  title=t('Free SEO Tools & Keyword Research','Herramientas SEO gratis e investigación de palabras clave',l)
  write(l,'',title+' | SEO Discover Tool',t('Discover keyword opportunities and use free on-page SEO tools.','Descubre oportunidades de palabras clave y usa herramientas SEO on-page gratis.',l),home(l));paths.append(url('',l))
  write(l,'account',t('Your SEO workspace','Tu espacio de trabajo SEO',l)+' | SEO Discover Tool',t('Sign in','Iniciar sesión',l),accountpage(l))
  checkout_title,checkout_desc,checkout_body=checkout_page(l,url,legal_title)
  write(l,'checkout',checkout_title+' | SEO Discover Tool',checkout_desc,checkout_body)
  shutil.copy2(ROOT/'src'/'checkout.htaccess',OUT/url('checkout',l).strip('/')/'.htaccess')
  for a in TOOLS:
   write(l,a[0],t(a[3],a[4],l)+' | SEO Discover Tool',t(a[5],a[6],l),toolpage(l,a));paths.append(url(a[0],l))
  x=lambda a,b:t(a,b,l)
  contact_title=x("Contact","Contacto")

  whatsapp=f'''<section class="contact-card"><span class="contact-icon">{ico("whatsapp")}</span><div><h2>{x("WhatsApp support","Soporte por WhatsApp")}</h2><p>{x("Need help with your account, a tool or the Pro plan? Send us a message.","¿Necesitas ayuda con tu cuenta, alguna herramienta o el plan Pro? Envíanos un mensaje.")}</p><a class="button whatsapp-support" href="https://wa.me/59891403253" target="_blank" rel="noopener noreferrer">{ico("whatsapp")} {x("Chat on WhatsApp","Hablar por WhatsApp")}</a><p class="contact-number">+598 91 403 253</p></div></section>'''
  contact_desc,contact_body=contact_page(l,contact_title,legal_title('privacy',l),url('privacy',l),whatsapp,ico('mail'))
  write(l,'contact',contact_title+' | SEO Discover Tool',contact_desc,contact_body);paths.append(url('contact',l))
  for slug,(en,es,de,ds) in DOCS.items():
   title=t(en,es,l); desc=t(de,ds,l)
   write(l,slug,title+' | SEO Discover Tool',desc,f'<main class="doc"><h1>{h(title)}</h1><p>{h(desc)}</p>{btn(t("Explore tools","Explorar herramientas",l),url("",l)+"#tools")}</main>');paths.append(url(slug,l))
  for slug in ('terms','privacy'):
   title,desc,body=legal_document(slug,l,url)
   write(l,slug,title+' | SEO Discover Tool',desc,body);paths.append(url(slug,l))
 (OUT/'robots.txt').write_text('User-agent: *\nAllow: /\nDisallow: /api.php\nSitemap: '+DOMAIN+'/sitemap.xml\n')
 (OUT/'sitemap.xml').write_text('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+''.join(f'<url><loc>{DOMAIN+p}</loc></url>\n' for p in paths)+'</urlset>\n')
 print(f'Generated {len(paths)} indexable pages in {OUT}')
if __name__=='__main__':build()
