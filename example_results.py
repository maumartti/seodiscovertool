"""Static English-only demo panels. No provider calls or account data."""
from html import escape as h
from dataclasses import dataclass
from pathlib import Path
import json, os, math

@dataclass(frozen=True)
class Html:
    value: str

def cell(value):
    return value.value if isinstance(value, Html) else h(str(value))

def pill(label, tone=''):
    return Html(f'<span class="pill {tone}">{h(str(label))}</span>')

def kd(value):
    return pill(value, 'green' if value <= 20 else 'amber' if value <= 50 else 'red')

def num(value):
    return f'{value:,}'

def sparkline(index, volume):
    heights = [max(4, min(30, 8 + (month * 7 + index * 11) % 18 + month)) for month in range(12)]
    return Html('<span class="trend demo-trend" aria-label="Illustrative monthly trend">' +
                ''.join(f'<i style="height:{height}px"></i>' for height in heights) + '</span>')

# Only explain technical metrics; ordinary names and contact columns remain clean.
DEMO_METRIC_KEYS = {
    'Volume':'volume', 'Monthly volume':'volume', 'KD':'kd', 'KD (0–100)':'kd',
    'CPC':'cpc', 'Ads competition':'ads', 'Intent':'intent', 'Trend':'trend',
    '12-month trend':'trend', 'Peak month':'peak_month', 'Peak volume':'peak_volume',
    'Difficulty':'difficulty', 'Position':'position', 'Estimated visits / month':'keyword_traffic',
    'Estimated organic visits / month':'organic_traffic', 'Ranking URL':'ranking_url',
    'Source URL':'source_url', 'Target URL':'target_url', 'Anchor text':'anchor',
    'Source domain rank':'authority', 'Domain Rank':'authority', 'Link attribute':'follow',
    'Spam score':'spam', 'First seen':'first_seen', 'Backlinks':'backlinks',
    'Link contribution (0–100)':'contribution', 'Shared keywords':'shared',
    'Organic keywords':'organic', 'Density':'density','Title tag':'title_tag',
    'Canonical URL':'canonical','User-agent':'user_agent','Directive':'directive','XML element':'xml'
}

def demo_header(label):
    key=DEMO_METRIC_KEYS.get(label)
    if not key:
        return f'<th scope="col">{h(label)}</th>'
    return (f'<th scope="col" data-metric="{key}"><span class="metric-heading">{h(label)}'
            f'<button type="button" class="metric-info" aria-label="About this metric: {h(label)}" '
            'aria-describedby="metric-tooltip" aria-expanded="false">i</button></span></th>')

def table(columns, rows, limit=10, extra_class=""):
    assert len(rows) <= limit and all(len(row) == len(columns) for row in rows)
    if not rows:
        return '<p class="demo-caption">No saved rows are available for this section yet.</p>' 
    return '<div class="tablewrap"><table class="demo-table'+(' '+extra_class if extra_class else '')+'"><thead><tr>' + ''.join(
        demo_header(label) for label in columns) + '</tr></thead><tbody>' + ''.join(
        '<tr>' + ''.join(f'<td>{cell(value)}</td>' for value in row) + '</tr>' for row in rows
    ) + '</tbody></table></div>'

# Fictional tables use a fixed US example market. Heiwork uses its real saved Uruguay market.
def country_card(country, iso, city=None):
    assert iso in ('us','uy')
    return (f'<div class="metric metric-country"><small>{h(country)}</small>' +
            (f'<span class="metric-city">{h(city)}</span>' if city else '') +
            f'<span class="country-flag-frame"><img class="country-flag-img" src="/assets/flags/{iso}.svg" width="64" height="48" alt="{h(country)}"></span></div>')

def metrics(items, country=None):
    market = country_card(*country) if country else ''
    classes = 'metrics demo-metrics'
    if country:
        classes += ' demo-market-metrics' + (' demo-market-metrics-four' if len(items)==3 else '')
    return f'<div class="{classes}">' + market + ''.join(
        f'<div class="metric"><small>{h(label)}</small><strong>{h(str(value))}</strong></div>' for label, value in items
    ) + '</div>'

def generated_card(label, value, code=False):
    return (f'<div class="generated-card"><div class="generated-card-head"><strong>{h(label)}</strong>'
            f'<button type="button" class="button secondary small" data-copy-block aria-label="Copy {h(label)}">Copy</button></div>'
            f'<pre class="generated-value{" output" if code else ""}">{h(value)}</pre>'
            '<span class="generated-copy-status" role="status" aria-live="polite"></span></div>')

def generated_fields(fields):
    return '<div class="generated-fields">'+''.join(generated_card(label,value) for label,value in fields)+'</div>'

KEYWORDS = [
    ('project management software', 14800, 62, 6.40, 'High', 'Commercial'),
    ('project planning tools', 6600, 34, 3.20, 'Medium', 'Commercial'),
    ('free project management tool', 4400, 42, 4.80, 'High', 'Commercial'),
    ('task management software', 3600, 38, 3.70, 'Medium', 'Commercial'),
    ('project timeline template', 2900, 18, 1.25, 'Low', 'Informational'),
    ('project tracker for freelancers', 1900, 13, 2.10, 'Medium', 'Commercial'),
    ('simple project planner', 1300, 16, 1.75, 'Low', 'Commercial'),
    ('weekly project status report', 1000, 9, 0.90, 'Low', 'Informational'),
    ('project checklist template', 880, 11, 0.65, 'Low', 'Informational'),
    ('how to track project deadlines', 720, 7, 1.10, 'Low', 'Informational'),
]
PAGES = [
    ('/', 'Plan projects with Taskflow', 'Organize tasks, deadlines and team projects in one simple workspace.'),
    ('/features/', 'Project management features', 'Explore boards, tasks, timelines and reporting tools.'),
    ('/pricing/', 'Plans and pricing', 'Compare plans for individuals and growing teams.'),
    ('/templates/', 'Project planning templates', 'Start your next project with ready-to-use templates.'),
    ('/blog/', 'Project management blog', 'Learn practical ways to organize projects and meet deadlines.'),
    ('/integrations/', 'Connect your favorite tools', 'Explore integrations for a connected workspace.'),
    ('/teams/', 'Project planning for teams', 'Keep team members aligned on tasks and milestones.'),
    ('/resources/', 'Project planning resources', 'Find guides and checklists for more organized work.'),
    ('/about/', 'About Taskflow', 'Learn about our example project planning platform.'),
    ('/contact/', 'Contact Taskflow', 'Get in touch to learn more about the platform.'),
]
DEMO_DOMAIN = 'taskflow.example'

def load_heiwork_snapshot():
    bundled = Path(__file__).resolve().parent / 'data' / 'heiwork-demo.json'
    configured = os.environ.get('SEO_HEIWORK_DEMO_FILE')
    source = Path(configured) if configured and Path(configured).is_file() else bundled
    snapshot = json.loads(source.read_text(encoding='utf-8'))
    if snapshot.get('domain') != 'heiwork.com' or not isinstance(snapshot.get('sections'), dict):
        raise ValueError('Invalid Heiwork demo snapshot')
    return snapshot

def display_number(value):
    if isinstance(value, (int, float)) and not isinstance(value, bool) and math.isfinite(value):
        return num(math.floor(value + 0.5))
    return '—'

def display_text(value):
    return str(value) if value is not None and value != '' else '—'

def plain_url(value):
    # URLs are visible text, not links. Do not include credentials or query fragments.
    text = display_text(value)
    if text == '—':
        return text
    from urllib.parse import urlsplit
    try:
        parsed = urlsplit(text)
        if parsed.username or parsed.password:
            return '—'
    except ValueError:
        return '—'
    text = text.split('#', 1)[0].split('?', 1)[0]
    return Html(f'<span class="demo-url">{h(text[:180] + ("…" if len(text)>180 else ""))}</span>')

def demo_score(label, value, spam=False):
    valid = isinstance(value, (int, float)) and not isinstance(value, bool) and math.isfinite(value) and 0<=value<=100
    score = value if valid else 0
    color = ('#169d76' if score<=20 else '#d5982c' if score<=50 else '#db5259') if spam else '#6755d9'
    return f'<div class="metric metric-score"><small>{h(label)}</small><div class="score-gauge" style="--gauge-progress:{score}%;--gauge-color:{color if valid else "#cbd5e1"}" role="img" aria-label="{h(label+": "+display_number(value))}"><div class="score-gauge-center"><strong>{display_number(value)}</strong><span aria-hidden="true">/ 100</span></div></div></div>'

def heiwork_panel(snapshot):
    sections = snapshot['sections']
    overview = sections.get('overview') or {}
    organic, paid, summary = overview.get('organic') or {}, overview.get('paid') or {}, sections.get('summary') or {}
    def metric(label, value):
        return f'<div class="metric"><small>{h(label)}</small><strong>{h(display_number(value))}</strong></div>'
    country = country_card('Uruguay','uy')
    html = '<div class="demo-domain-intro"><h3>heiwork.com</h3><p class="subtle">Uruguay · Spanish · Snapshot saved '+h(display_text(snapshot.get('captured_at')))+' · Link data worldwide</p></div>'
    html += '<div class="metrics domain-metrics demo-metrics">'+country+demo_score('Domain Rank (0–100)', summary.get('rank'))+metric('Estimated organic visits / month',organic.get('etv'))+metric('Organic keywords',organic.get('count'))+metric('Backlinks',summary.get('backlinks'))+metric('Referring domains',summary.get('referring_domains'))+demo_score('Backlink spam score',summary.get('backlinks_spam_score'),True)+metric('Estimated paid visits / month',paid.get('etv'))+'</div>'
    def items(key):
        rows = [row for row in (sections.get(key) or {}).get('items', []) if isinstance(row, dict)]
        if key=='competitors':
            rows.sort(key=lambda row:row.get('traffic') if isinstance(row.get('traffic'),(int,float)) else -1, reverse=True)
        return rows[:4]
    def diff(value):
        return kd(value) if isinstance(value,(int,float)) and 0<=value<=100 else '—'
    tables = [
        ('Top organic keywords', ['Keyword','Position','Volume','KD','Estimated visits / month','Ranking URL'],
            [(display_text(r.get('keyword')),display_number(r.get('position')),display_number(r.get('volume')),diff(r.get('kd')),display_number(r.get('traffic')),plain_url(r.get('url'))) for r in items('keywords')]),
        ('Search competitors', ['Domain','Shared keywords','Organic keywords','Estimated organic visits / month'],
            [(plain_url(r.get('domain')),display_number(r.get('intersections')),display_number(r.get('keywords')),display_number(r.get('traffic'))) for r in items('competitors')]),
        ('Top backlinks — global', ['Source URL','Target URL','Anchor text','Source domain rank','Link attribute','Spam score','First seen'],
            [(plain_url(r.get('url_from')),plain_url(r.get('url_to')),display_text(r.get('anchor')),display_number(r.get('domain_from_rank')),
              pill('Follow','green') if r.get('dofollow') is True else pill('Nofollow') if r.get('dofollow') is False else '—',
              display_number(r.get('backlink_spam_score')),display_text(r.get('first_seen'))[:10]) for r in items('backlinks')]),
        ('Referring domains — global', ['Domain','Backlinks','Link contribution (0–100)','First seen'],
            [(plain_url(r.get('domain')),display_number(r.get('backlinks')),display_number(r.get('rank')),display_text(r.get('first_seen'))[:10]) for r in items('referrers')]),
    ]
    for title,columns,rows in tables:
        html += '<div class="demo-report-section"><h3>'+h(title)+'</h3>'+table(columns,rows,limit=4)+'</div>'
    return html

def panel_contents(mode):
    if mode == 'ideas':
        return metrics([('Matching keywords', '10'), ('Results shown', '10')], country=('United States','us')) + table(['Keyword', 'Volume', 'KD', 'CPC', 'Ads competition', 'Intent', 'Trend'], [
            (word, num(vol), kd(diff), f'${cpc:.2f}', ads, intent, sparkline(i, vol))
            for i, (word, vol, diff, cpc, ads, intent) in enumerate(KEYWORDS)])
    if mode == 'volume':
        return metrics([('Keywords analyzed', '10'), ('Combined monthly volume', num(sum(row[1] for row in KEYWORDS))), ('Highest volume', '14,800')], country=('United States','us')) + table(
            ['Keyword', 'Monthly volume', 'Peak month', 'Peak volume', '12-month trend'],
            [(word, num(vol), ['March','January','September','June','October'][i%5], num(round(vol*1.25)), sparkline(i, vol))
             for i, (word, vol, *_rest) in enumerate(KEYWORDS)])
    if mode == 'difficulty':
        return metrics([('Keywords analyzed', '10'), ('KD 0–20', str(sum(row[2]<=20 for row in KEYWORDS))), ('Average KD', str(round(sum(row[2] for row in KEYWORDS)/10)))], country=('United States','us')) + table(
            ['Keyword', 'KD (0–100)', 'Difficulty', 'Volume', 'Intent'],
            [(word, kd(diff), Html(f'<span class="kd-meter" aria-label="KD {diff}"><i class="{"low" if diff<=20 else "medium" if diff<=50 else "high"}" style="width:{diff}%"></i></span>'), num(vol), intent)
             for word, vol, diff, _cpc, _ads, intent in sorted(KEYWORDS, key=lambda row: row[2])])
    if mode == 'domain':
        return heiwork_panel(load_heiwork_snapshot())
    if mode == 'links':
        sources = ['growthdesk','workflowweekly','teamstack','plannerhub','digitalwork','resourcebase','productjournal','workguide','launchreview','taskcentral']
        return metrics([('Domain', DEMO_DOMAIN), ('Domain Rank (0–100)', '42'), ('Backlinks', '2,580'), ('Referring domains', '318')]) + table(
            ['Source URL', 'Target URL', 'Anchor text', 'Domain Rank', 'Link attribute', 'Spam score'],
            [(f'https://{name}.example/resources/', f'https://{DEMO_DOMAIN}{PAGES[i][0]}', ['Taskflow','project planning guide','project templates','team productivity'][i%4],
              72-i*5, pill('Nofollow' if i in (3,7) else 'Follow', '' if i in (3,7) else 'green'), 3+i)
             for i, name in enumerate(sources)])
    if mode == 'leads':
        names = ['Northfield Dental Studio','Silverleaf Family Dental','Maple Lane Dental','Brightview Orthodontics','Harbor Dental Care','Clearbrook Dental','Summit Smile Studio','Evergreen Dental Group','Oakside Dental','Westfield Family Dental']
        def social_icon(network, code, mark=""):
            return f'<span class="social-chip social-{code} demo-contact" title="{h(network)} · Demo only"><span class="social-icon" aria-hidden="true">{h(mark)}</span></span>'
        def lead(i, name):
            domain = name.lower().replace(' ','-') + '.example'
            site = pill('Website not listed','amber') if i in (0,4) else Html(f'<span class="demo-url demo-contact">{h(domain)}</span>')
            email = '—' if i in (0,4,7) else Html(f'<span class="lead-email demo-contact">hello@{h(domain)}</span>')
            fb = social_icon('Facebook','fb','f')
            ig = social_icon('Instagram','ig')
            social = Html('<div class="social-list">'+(fb+ig if i%3==0 else fb if i%3==1 else '—')+'</div>')
            business = Html(f'<strong>{h(name)}</strong><small class="lead-address">Sample City · Dental clinic</small><span class="lead-map-link demo-contact" title="Demo only">Open in Maps <span class="lead-map-icon" aria-hidden="true"></span></span>')
            phone = Html(f'<span class="lead-phone demo-contact" title="Demo number">+1 202-555-01{i:02}</span>')
            whatsapp = Html('<span class="whatsapp-link demo-contact" title="Demo only"><span class="whatsapp-icon" aria-hidden="true"></span>Try WhatsApp</span>')
            return (business, phone, whatsapp, site, email, social)
        return metrics([('Businesses found','10'), ('Website not listed','2'), ('Phone listed','10')], country=('United States','us','Sample City')) + table(
            ['Business','Phone','WhatsApp','Website','Email','Social profiles'],
            [lead(i,name) for i,name in enumerate(names)], extra_class='lead-table demo-lead-table')
    if mode == 'serp':
        path,title,description = PAGES[0]
        url = 'https://'+DEMO_DOMAIN+path
        preview = f'<div class="demo-serp"><span>{h(url)}</span><strong>{h(title)}</strong><p>{h(description)}</p></div>'
        return preview + generated_fields([('Title',title),('Description',description),('URL',url)])
    if mode == 'meta':
        path,title,desc = PAGES[0]
        url = 'https://'+DEMO_DOMAIN+path
        tags=[('Title tag',f'<title>{h(title)}</title>'),('Meta description',f'<meta name="description" content="{h(desc)}">'),('Canonical URL',f'<link rel="canonical" href="{h(url)}">')]
        return generated_card('HTML','\n'.join(value for _,value in tags)+'\n',code=True)+generated_fields(tags)
    if mode == 'density':
        counts = [('project', 18), ('task', 14), ('team', 12), ('planning', 10), ('deadline', 8), ('workflow', 7), ('progress', 6), ('report', 5), ('schedule', 4), ('milestone', 3)]
        return metrics([('Words','250'),('Unique words','94')]) + table(['Word','Occurrences','Density'], [(word,n,f'{n/250*100:.2f}%') for word,n in counts])
    if mode == 'robots':
        paths = ['/admin/','/private/','/account/']
        return generated_card('robots.txt','User-agent: *\n'+'\n'.join('Disallow: '+p for p in paths)+f'\n\nSitemap: https://{DEMO_DOMAIN}/sitemap.xml\n',code=True)
    if mode == 'sitemap':
        urls = [f'https://{DEMO_DOMAIN}{p}' for p,*_ in PAGES[:5]]
        return generated_card('sitemap.xml','<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+'\n'.join('  <url><loc>'+url+'</loc></url>' for url in urls)+'\n</urlset>\n',code=True)
    raise ValueError(f'Unknown tool: {mode}')

def example_panel(mode):
    if mode == 'domain':
        snapshot = load_heiwork_snapshot()
        badge = 'Saved example'
        caption = 'Saved real-domain snapshot. These are not live results and do not use your search allowance.'
        if snapshot.get('source') == 'screenshot':
            caption += ' Some sections have not been captured yet.'
        contents = heiwork_panel(snapshot)
    else:
        badge = 'Demo data'
        caption = 'Illustrative data only. These are not live results and do not use your search allowance.'
        contents = panel_contents(mode)
    return ('<section id="example-results" class="resultcard demo-results" lang="en" data-nosnippet aria-labelledby="example-title">'
            '<div class="demo-heading"><h2 id="example-title">Example results</h2><span class="demo-badge">'+h(badge)+'</span></div>'
            '<p class="demo-caption">'+h(caption)+'</p>'+contents+'</section>')
