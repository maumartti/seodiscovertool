const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync('src/app.js','utf8');
function context(mode,lang='en',translations={}){
 const node={querySelectorAll:()=>[],addEventListener:()=>{}};
 const document={documentElement:{lang},getElementById:id=>id==='result-content'?node:null,querySelector:s=>s==='[data-tool]'?{dataset:{tool:mode}}:null};
 const ctx=vm.createContext({document,location:{search:''},console,URL,URLSearchParams,SEO_FLAGS:['us','uy'],SEO_TRANSLATIONS:translations});
 vm.runInContext(source.replace("if(mode==='domain'){\n const params=new URLSearchParams(location.search);","if(false){\n const params=new URLSearchParams(location.search);"),ctx);
 vm.runInContext('globalThis.actualShow=show;show=(html,text,file)=>{globalThis.rendered=html;globalThis.exportText=text;globalThis.exportName=file};',ctx);
 return ctx;
}
const demoContext=context('ideas'),demoNodes=Object.fromEntries(['example-results','results','result-content','copy','download'].map(id=>[id,{hidden:id==='results',querySelectorAll:()=>[]}]));
demoContext.document.getElementById=id=>demoNodes[id]||null;
vm.runInContext("actualShow('<p>Live fixture</p>','test','real.csv')",demoContext);
assert.equal(demoNodes['example-results'].hidden,true);
assert.equal(demoNodes.results.hidden,false);
assert.equal(demoNodes['result-content'].innerHTML,'<p>Live fixture</p>');
const country={name:'United States',iso:'US'};
const domain=context('domain');
domain.report={domain:'example.com',country,languageName:'English',cost:.1132,sections:{overview:{organic:{etv:200,count:10,pos_1:2}},summary:{rank:15,backlinks:25,referring_domains:5},keywords:{items:[{keyword:'sample',position:3,volume:100,url:'https://example.com/'}]},backlinks:{items:[{url_from:'https://other.example',url_to:'https://example.com',anchor:'<script>alert(1)</script>',dofollow:true}]},referrers:{items:[]}},errors:{competitors:40000}};
vm.runInContext('domainReportView(report)',domain);
assert.match(domain.rendered,/Organic position distribution/);assert.match(domain.rendered,/data-chart="bar" data-palette="rankings"/);assert.match(domain.rendered,/Top backlinks/);assert.match(domain.rendered,/This section is unavailable/);assert.match(domain.rendered,/&lt;script&gt;/);assert.doesNotMatch(domain.rendered,/<script>/);
assert.equal(domain.exportName,'domain-report.csv');
assert.match(domain.rendered,/metric-score-authority/);assert.match(domain.rendered,/--gauge-progress:15%/);assert.match(domain.rendered,/\/assets\/flags\/us\.svg/);
assert.match(vm.runInContext("countryMetric({name:'Uruguay',iso:'UY'})",domain),/\/assets\/flags\/uy\.svg/);
assert.doesNotMatch(vm.runInContext("countryMetric({name:'Unknown',iso:'../bad'})",domain),/\/assets\/flags\//);
assert.match(vm.runInContext("countryMetric({name:'Uruguay',iso:'UY'},'Montevideo')",domain),/<small>Uruguay - Montevideo<\/small>/);
assert.doesNotMatch(vm.runInContext("countryMetric({name:'Uruguay',iso:'UY'})",domain),/Uruguay - /);
assert.match(vm.runInContext("scoreMetric('Rank',null)",domain),/Rank: —/);

assert.match(domain.rendered,/backlink-checker\/\?domain=example.com&amp;view=backlinks/);
assert.match(domain.rendered,/backlink-checker\/\?domain=example.com&amp;view=referrers/);
assert.match(domain.rendered,/View all backlinks/);
assert.match(domain.rendered,/href="https:\/\/other.example\/" target="_blank" rel="noopener noreferrer"/);
assert.match(domain.rendered,/View all referring domains/);
domain.report.sections.backlinks.items=Array.from({length:20},(_,i)=>({url_from:'https://example.net/'+i,anchor:'preview-row-'+i}));
vm.runInContext('domainReportView(report)',domain);
assert.match(domain.rendered,/preview-row-4/);assert.doesNotMatch(domain.rendered,/preview-row-5/);
domain.report.plan='free';
domain.report.sections.keywords={total:20,items:Array.from({length:20},(_,i)=>({keyword:'restricted-keyword-'+i,url:'https://example.com/'}))};
domain.report.sections.competitors={total:10,items:Array.from({length:10},(_,i)=>({domain:'competitor-'+i+'.example',keywords:i*100,traffic:i*200,intersections:i*10}))};
vm.runInContext('domainReportView(report)',domain);
assert.match(domain.rendered,/View more with Pro/);assert.match(domain.rendered,/restricted-keyword-4/);assert.doesNotMatch(domain.rendered,/restricted-keyword-5/);
assert.doesNotMatch(domain.exportText,/restricted-keyword-5/);assert.match(domain.rendered,/competitor-2/);assert.doesNotMatch(domain.rendered,/competitor-3/);
assert.match(domain.rendered,/Competitive positioning map/);
assert.equal((domain.rendered.match(/class="bubble-point(?: bubble-own)?"/g)||[]).length,3);
assert.match(domain.rendered,/Logarithmic axes/);
assert.match(domain.rendered,/Shared keywords: 20/);
assert.doesNotMatch(domain.rendered,/competitor-3/);
const missing=vm.runInContext("competitorBubbleChart([{domain:'incomplete',keywords:null,traffic:10,intersections:1}],'example.com',domainLabels())",domain);
assert.equal(missing,'');
const competitorTable=domain.rendered.match(/<table class="domain-table" data-report-table="competitors">[\s\S]*?<\/table>/)[0];
assert.match(competitorTable,/aria-sort="descending"><span class="metric-heading"><button[^>]+data-report-sort="3" data-dir="desc">Estimated organic visits \/ month ↓/);
assert.ok(competitorTable.indexOf('competitor-2')<competitorTable.indexOf('competitor-1'));
assert.ok(competitorTable.indexOf('competitor-1')<competitorTable.indexOf('competitor-0'));
assert.ok(domain.exportText.indexOf('competitor-2')<domain.exportText.indexOf('competitor-0'));
const sorted=vm.runInContext("sortCompetitors([{domain:'missing',traffic:null},{domain:'zero',traffic:0},{domain:'large',traffic:1200},{domain:'small',traffic:9}]).map(r=>r.domain).join(',')",domain);
assert.equal(sorted,'large,small,zero,missing');
const labeled=vm.runInContext("competitorBubbleChart([{domain:'www.example.com',keywords:100,traffic:10,intersections:50},{domain:'other.example',keywords:200,traffic:50,intersections:20}],'example.com',domainLabels())",domain);
assert.equal((labeled.match(/class="bubble-target-label"/g)||[]).length,1);
assert.match(labeled,/<text class="bubble-target-label"[^>]*>www.example.com<\/text>/);
domain.report.plan='pro';
domain.report.sections.history={items:[{year:2026,month:4,traffic:150},{year:2026,month:1,traffic:100},{year:2026,month:2,traffic:0}]};
vm.runInContext('domainReportView(report)',domain);
assert.match(domain.rendered,/Organic traffic history/);
assert.match(domain.rendered,/class="traffic-history-chart" data-chart="line"/);
const values=vm.runInContext('JSON.stringify(trafficHistorySeries(report).map(r=>r.value))',domain);
assert.equal(values,'[100,0,null,150]');
assert.match(domain.exportText,/Organic traffic history/);
domain.report.plan='free';
assert.equal(vm.runInContext('JSON.stringify(trafficHistorySeries(report).map(r=>r.value))',domain),'[0,null,150]');
domain.report.sections.history={items:[]};
vm.runInContext('domainReportView(report)',domain);
assert.match(domain.rendered,/Historical traffic data is unavailable/);



const links=context('links');
links.report={domain:'example.com',cost:.05,list_type:'backlinks',offset:0,sections:{summary:{rank:20,backlinks:75,referring_domains:12},backlinks:{total:75,items:Array.from({length:50},(_,i)=>({url_from:'https://example.net/'+i,anchor:'test-'+i}))}}};
vm.runInContext('linksReportView(report)',links);
assert.match(links.rendered,/data-link-offset="50" >/);assert.match(links.rendered,/data-link-offset="0" disabled/);assert.match(links.rendered,/test-49/);
assert.equal(links.exportName,'backlinks-page-1.csv');
links.report.plan='free';vm.runInContext('linksReportView(report)',links);
assert.match(links.rendered,/test-4/);assert.doesNotMatch(links.rendered,/test-5/);assert.doesNotMatch(links.exportText,/test-5/);
assert.match(links.rendered,/70 additional matches/);assert.match(links.rendered,/View more with Pro/);assert.doesNotMatch(links.rendered,/data-link-offset=/);
links.report.plan='pro';

links.report.offset=50;links.report.sections.backlinks.items=links.report.sections.backlinks.items.slice(0,25);
vm.runInContext('linksReportView(report)',links);
assert.match(links.rendered,/data-link-offset="100" disabled/);assert.match(links.rendered,/51–75/);
links.report.list_type='referrers';links.report.offset=0;links.report.sections.referrers={total:1,items:[{domain:'sample.example',backlinks:4}]};
vm.runInContext('linksReportView(report)',links);assert.match(links.rendered,/sample.example/);assert.match(links.rendered,/Referring domains/);assert.equal(links.exportName,'referrers-page-1.csv');
assert.match(domain.rendered,/href="https:\/\/example.com\/" target="_blank" rel="noopener noreferrer"/);
assert.doesNotMatch(vm.runInContext("domainUrl('javascript:alert(1)')",domain),/<a /);
assert.doesNotMatch(vm.runInContext("domainUrl('https://user:pass@example.com')",domain),/<a /);
for(const mode of ['volume','difficulty']){
 const c=context(mode);c.data={country,cost:.0132};c.items=[{keyword:'example keyword',volume:500,kd:15,history:[{year:2026,month:1,search_volume:300},{year:2026,month:2,search_volume:500}]}];
 vm.runInContext('rows=items;keywordFocusView(data)',c);
 assert.match(c.rendered,mode==='volume'?/Peak month/:/Difficulty distribution/);
 if(mode==='volume')assert.match(c.rendered,/data-chart="line"/);
 assert.equal(c.exportName,mode==='volume'?'keyword-volume.csv':'keyword-difficulty.csv');
}
const leads=context('leads');leads.data={country,countryCode:2840,languageCode:'en',languageName:'English',city:'Miami',term:'dentists',cost:.043,items:[{name:'Dentist',address:'1 Test St',maps_place_id:'ChIJ-test_123',phone:'+12025550123',website:'https://example.com',contact_token:'signed',socials:{Instagram:'https://instagram.com/test'},emails:['info@dental.example']},{name:'No site',opportunity:100}]};
vm.runInContext('leadsView(data)',leads);
assert.match(leads.rendered,/Dentist/);assert.match(leads.rendered,/<th>WhatsApp<\/th>/);assert.doesNotMatch(leads.rendered,/Rating \/ reviews/);assert.match(leads.rendered,/class="lead-map-link" href="https:\/\/www.google.com\/maps\/search\/\?api=1&amp;query=Dentist/);assert.match(leads.rendered,/query_place_id=ChIJ-test_123/);assert.match(leads.rendered,/Open in Maps <span class="lead-map-icon"/);assert.match(leads.rendered,/<span class="whatsapp-icon" aria-hidden="true"><\/span>Try WhatsApp/);assert.match(leads.rendered,/class="social-chip social-ig"[^>]+aria-label="Instagram"/);assert.match(leads.rendered,/https:\/\/wa.me\/12025550123/);assert.match(leads.rendered,/tel:\+12025550123/);assert.match(leads.rendered,/info@dental.example/);assert.match(leads.rendered,/instagram.com\/test/);assert.doesNotMatch(leads.rendered,/Estimated organic visits|Opportunity score/);assert.match(leads.rendered,/Website not listed/);assert.equal(leads.exportName,'local-businesses.csv');assert.match(leads.exportText,/info@dental.example/);assert.match(leads.exportText,/wa.me\/12025550123/);assert.match(leads.exportText,/query_place_id=ChIJ-test_123/);assert.match(leads.exportText,/instagram.com\/test/);assert.doesNotMatch(leads.exportText,/signed|0.043/);
assert.match(vm.runInContext("leadWhatsApp({phone:'099 123 456'},{iso:'UY'})",leads),/wa.me\/59899123456/);
assert.match(vm.runInContext("leadWhatsApp({phone:'998 123 4567'},{iso:'MX'})",leads),/wa.me\/529981234567/);
assert.match(vm.runInContext("leadWhatsApp({phone:'0012025550123'},{iso:'UY'})",leads),/wa.me\/12025550123/);
assert.doesNotMatch(vm.runInContext("leadWhatsApp({phone:'12345'},{iso:'UY'})",leads),/href=/);
for(const lang of ['en','es','de','fr','it','pt']){
 const translated=context('leads',lang,{'Try WhatsApp':'Translated label'});
 assert.match(vm.runInContext("leadWhatsApp({phone:'+12025550123'},{iso:'US'})",translated),/<\/span>Try WhatsApp<\/a>/);
}
leads.data.plan='free';leads.data.items=Array.from({length:50},(_,i)=>({name:'lead-'+i}));
vm.runInContext('leadsView(data)',leads);assert.match(leads.rendered,/lead-9/);assert.doesNotMatch(leads.rendered,/lead-10/);assert.match(leads.exportText,/lead-9/);assert.doesNotMatch(leads.exportText,/lead-10/);assert.match(leads.rendered,/View more with Pro/);
assert.equal((leads.rendered.match(/class="locked-preview-row"/g)||[]).length,2);
assert.match(leads.rendered,/data-upgrade="pro_preview"/);
leads.data.available_count=11;vm.runInContext('leadsView(data)',leads);
assert.equal((leads.rendered.match(/class="locked-preview-row"/g)||[]).length,1);
leads.data.available_count=10;vm.runInContext('leadsView(data)',leads);
assert.doesNotMatch(leads.rendered,/locked-preview-row/);
leads.data.available_count=50;leads.data.plan='pro';vm.runInContext('leadsView(data)',leads);
assert.match(leads.rendered,/lead-49/);assert.match(leads.exportText,/lead-49/);assert.doesNotMatch(leads.rendered,/locked-preview-row/);
leads.data.plan='guest';vm.runInContext('leadsView(data)',leads);
assert.match(leads.rendered,/Create free account/);assert.match(leads.rendered,/locked-results-free/);assert.match(leads.rendered,/data-upgrade="guest_preview"/);assert.doesNotMatch(leads.rendered,/View more with Pro/);assert.doesNotMatch(leads.rendered,/lead-10/);
vm.runInContext("leadFilter='phone';leadsView(data)",leads);assert.doesNotMatch(leads.rendered,/locked-preview-row/);assert.equal(leads.exportText,'');
leads.data.items=[{name:'  =1+1',phone:'+12025550123',website:'javascript:alert(1)',socials:{Instagram:'javascript:alert(1)'},emails:['sales@business.example']}];
vm.runInContext('leadFilter="all";leadsView(data)',leads);
assert.match(leads.exportText,/"'  =1\+1"/);assert.match(leads.exportText,/"'\+12025550123"/);assert.doesNotMatch(leads.exportText,/javascript:/);assert.match(leads.exportText,/sales@business.example/);

vm.runInContext("openUpgrade=reason=>{globalThis.modalReason=reason}",links);
assert.throws(()=>vm.runInContext("checkResearchResponse({ok:false},{ok:false,plan:'free',error_code:'daily_limit',error:'Daily query limit reached.'})",links));
assert.equal(links.modalReason,'daily_limit');
links.modalReason=null;assert.throws(()=>vm.runInContext("checkResearchResponse({ok:false},{plan:'admin',error_code:'daily_limit',error:'Daily query limit reached.'})",links));assert.equal(links.modalReason,null);
for(const c of [domain,links,leads]){assert.doesNotMatch(c.rendered,/Request cost|report-cost|\$0\.0[0-9]+/);}
const ideas=context('ideas');ideas.data={country,cost:.0132,total:1};ideas.items=[{keyword:'keyword',volume:100,kd:10,cpc:3.25}];
vm.runInContext('rows=items;tableMeta(data)',ideas);assert.doesNotMatch(ideas.rendered,/Request cost|\$0\.0132/);assert.match(ideas.rendered,/\$3\.25/);
for(const key of ['volume','kd','cpc','ads','intent','trend']) assert.ok(ideas.rendered.includes('data-metric="'+key+'"'),key);
assert.doesNotMatch(leads.rendered,/class="metric-info"/);
links.report.plan='guest';links.report.list_type='backlinks';links.report.offset=0;
vm.runInContext('linksReportView(report)',links);
assert.match(links.rendered,/Create free account/);assert.match(links.rendered,/data-upgrade="guest_preview"/);assert.doesNotMatch(links.rendered,/View more with Pro|test-5|data-link-offset=/);
links.modalReason=null;
assert.throws(()=>vm.runInContext("checkResearchResponse({ok:false},{plan:'guest',error_code:'guest_limit',error:'trial used'})",links));
assert.equal(links.modalReason,'guest_limit');
assert.throws(()=>vm.runInContext("checkResearchResponse({ok:false},{plan:'guest',error_code:'pro_preview',error:'gate'})",links));
assert.equal(links.modalReason,'guest_preview');
assert.equal(vm.runInContext("researchCta('pro_preview','guest').variant",links),'free');
assert.equal(vm.runInContext("isFreePlan({plan:'guest'})",links),true);
const trial=context('ideas');trial.location.pathname='/keyword-research-tool/';
const dialog={open:false,innerHTML:'',setAttribute(){},querySelector(){return {addEventListener(){}}},showModal(){this.open=true}};
trial.document.createElement=()=>dialog;trial.document.body={append(){}};
vm.runInContext("openUpgrade('guest_limit')",trial);
assert.equal(dialog.open,true);assert.match(dialog.innerHTML,/Ready to discover more/);assert.match(dialog.innerHTML,/upgrade-modal-mark[^>]*><svg/);assert.doesNotMatch(dialog.innerHTML,/◈/);
assert.match(dialog.innerHTML,/More searches with your free account/);assert.match(dialog.innerHTML,/register=1/);
assert.doesNotMatch(dialog.innerHTML,/\$17\.99|Request Pro access/);
dialog.open=false;vm.runInContext("openUpgrade('pro_preview')",trial);
assert.match(dialog.innerHTML,/\$17\.99/);assert.match(dialog.innerHTML,/upgrade-modal-mark[^>]*><svg/);assert.match(dialog.innerHTML,/Request Pro access/);assert.match(dialog.innerHTML,/upgrade=1&amp;register=1/);

// Dropdown gating mirrors the server: 10 for guests, 20 for Free, 50/100 for Pro.
for(const [role,requested,expectedCap,reason] of [
 [undefined,10,10,null],[undefined,20,10,'guest_preview'],[undefined,50,10,'guest_preview'],['guest',100,10,'guest_preview'],
 ['free',10,20,null],['free',20,20,null],['free',100,20,'pro_preview'],
 ['pro',50,100,null],['admin',100,100,null]
]){
 trial.role=role;trial.requested=requested;
 const gate=vm.runInContext('keywordLimitGate(role,requested)',trial);
 assert.equal(gate.cap,expectedCap);assert.equal(gate.reason,reason);
}
dialog.open=false;vm.runInContext("openUpgrade('guest_preview')",trial);
assert.match(dialog.innerHTML,/Keep researching for free/);assert.doesNotMatch(dialog.innerHTML,/\$17\.99/);
// A persistent CTA must survive dismissing the modal and lead directly to the correct form.
const notice={className:'',innerHTML:'',textContent:''};
trial.document.getElementById=id=>id==='status'?notice:null;
vm.runInContext("status('',false,researchCta('guest_limit','guest'))",trial);
assert.match(notice.innerHTML,/Create free account/);
assert.match(notice.innerHTML,/href="\/account\/\?register=1&amp;return=/);
assert.doesNotMatch(notice.innerHTML,/7 daily|2 guest/);
assert.equal(notice.className,'action-notice conversion-card conversion-free');
vm.runInContext("status('',false,researchCta('daily_limit','free'))",trial);
assert.match(notice.innerHTML,/View Pro plan/);assert.match(notice.className,/conversion-pro/);
assert.match(notice.innerHTML,/upgrade=1/);
assert.doesNotMatch(notice.innerHTML,/7 free|200 queries/);
vm.runInContext("status('Daily limit reached',true,researchCta('daily_limit','pro'))",trial);
assert.match(notice.innerHTML,/View account usage/);
assert.doesNotMatch(notice.innerHTML,/upgrade=1/);
vm.runInContext("status('Provider unavailable',true)",trial);
assert.equal(notice.className,'notice error');assert.equal(notice.textContent,'Provider unavailable');
console.log('PASS: report views, guest and free previews, persistent CTAs and plan-specific notices.');
