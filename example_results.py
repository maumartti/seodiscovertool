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

def table(columns, rows, limit=10):
    assert len(rows) <= limit and all(len(row) == len(columns) for row in rows)
    if not rows:
        return '<p class="demo-caption">No saved rows are available for this section yet.</p>' 
    return '<div class="tablewrap"><table class="demo-table"><thead><tr>' + ''.join(
        f'<th scope="col">{h(label)}</th>' for label in columns) + '</tr></thead><tbody>' + ''.join(
        '<tr>' + ''.join(f'<td>{cell(value)}</td>' for value in row) + '</tr>' for row in rows
    ) + '</tbody></table></div>'

def metrics(items):
    return '<div class="metrics demo-metrics">' + ''.join(
        f'<div class="metric"><small>{h(label)}</small><strong>{h(str(value))}</strong></div>'
        for label, value in items) + '</div>'

def output_preview(text):
    return f'<details class="demo-output"><summary>View sample output</summary><pre class="demo-code">{h(text)}</pre></details>'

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
    country = '<div class="metric metric-country"><small>Uruguay</small><span class="country-flag-frame"><img class="country-flag-img" src="/assets/flags/uy.svg" width="64" height="48" alt="Uruguay"></span></div>'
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
        return table(['Keyword', 'Volume', 'KD', 'CPC', 'Ads competition', 'Intent', 'Trend'], [
            (word, num(vol), kd(diff), f'${cpc:.2f}', ads, intent, sparkline(i, vol))
            for i, (word, vol, diff, cpc, ads, intent) in enumerate(KEYWORDS)])
    if mode == 'volume':
        return metrics([('Keywords analyzed', '10'), ('Combined monthly volume', num(sum(row[1] for row in KEYWORDS))), ('Highest volume', '14,800')]) + table(
            ['Keyword', 'Monthly volume', 'Peak month', 'Peak volume', '12-month trend'],
            [(word, num(vol), ['March','January','September','June','October'][i%5], num(round(vol*1.25)), sparkline(i, vol))
             for i, (word, vol, *_rest) in enumerate(KEYWORDS)])
    if mode == 'difficulty':
        return metrics([('Keywords analyzed', '10'), ('KD 0–20', str(sum(row[2]<=20 for row in KEYWORDS))), ('Average KD', str(round(sum(row[2] for row in KEYWORDS)/10)))]) + table(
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
        ranks = [None, 12, 16, 30, None, 18, 44, 24, 9, 51]
        traffic = [None, 45, 120, 60, None, 17, 890, 350, 4, 2400]
        def lead(i, name):
            rank, visits = ranks[i], traffic[i]
            score = 100 if rank is None else 80 if rank<=20 and visits<100 else 55 if rank<=20 or visits<100 else 20
            site = pill('Website not listed','amber') if rank is None else name.lower().replace(' ','-') + '.example'
            return (Html(f'<strong>{h(name)}</strong><small class="lead-address">Sample City · Dental clinic</small>'), f'+1 202-555-01{i:02}', f'{4.9-i%4*.1:.1f} / {42+i*17}', site, rank if rank is not None else '—', num(visits) if visits is not None else '—', pill(f'{score}/100','green' if score>=80 else 'amber' if score>=55 else ''))
        return metrics([('Businesses found','10'), ('Website not listed','2'), ('Sample search','Dental clinics')]) + table(
            ['Business','Phone','Rating / reviews','Website','Domain Rank','Estimated organic visits / month','Opportunity score'],
            [lead(i,name) for i,name in enumerate(names)])
    if mode == 'serp':
        path,title,description = PAGES[0]
        preview = f'<div class="demo-serp"><span>{h("https://"+DEMO_DOMAIN+path)}</span><strong>{h(title)}</strong><p>{h(description)}</p></div>'
        return preview + table(['Page URL','Title','Description'], [(DEMO_DOMAIN+p,title,desc) for p,title,desc in PAGES])
    if mode == 'meta':
        path,title,desc = PAGES[0]
        return table(['Page URL','Title tag','Description','Canonical URL'], [(DEMO_DOMAIN+p,title,desc,'https://'+DEMO_DOMAIN+p) for p,title,desc in PAGES]) + output_preview(f'<title>{title}</title>\n<meta name="description" content="{desc}">\n<link rel="canonical" href="https://{DEMO_DOMAIN}{path}">')
    if mode == 'density':
        counts = [('project', 18), ('task', 14), ('team', 12), ('planning', 10), ('deadline', 8), ('workflow', 7), ('progress', 6), ('report', 5), ('schedule', 4), ('milestone', 3)]
        return metrics([('Words','250'),('Unique words','94')]) + table(['Word','Occurrences','Density'], [(word,n,f'{n/250*100:.2f}%') for word,n in counts])
    if mode == 'robots':
        paths = ['/admin/','/private/','/account/','/checkout/','/cart/','/internal/','/preview/','/drafts/','/tmp/','/search/']
        return table(['User-agent','Directive','Path'], [('*','Disallow',p) for p in paths]) + output_preview('User-agent: *\n'+'\n'.join('Disallow: '+p for p in paths)+f'\n\nSitemap: https://{DEMO_DOMAIN}/sitemap.xml')
    if mode == 'sitemap':
        urls = [f'https://{DEMO_DOMAIN}{p}' for p,*_ in PAGES]
        return table(['URL','XML element'], [(url,'<loc>'+url+'</loc>') for url in urls]) + output_preview('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+'\n'.join('  <url><loc>'+url+'</loc></url>' for url in urls)+'\n</urlset>')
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
