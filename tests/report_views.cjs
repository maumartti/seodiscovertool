const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync('src/app.js','utf8');
function context(mode){
 const node={querySelectorAll:()=>[],addEventListener:()=>{}};
 const document={documentElement:{lang:'en'},getElementById:id=>id==='result-content'?node:null,querySelector:s=>s==='[data-tool]'?{dataset:{tool:mode}}:null};
 const ctx=vm.createContext({document,location:{search:''},console,URL});
 vm.runInContext(source.replace("if(mode==='domain'){\n const params=new URLSearchParams(location.search);","if(false){\n const params=new URLSearchParams(location.search);"),ctx);
 vm.runInContext('show=(html,text,file)=>{globalThis.rendered=html;globalThis.exportText=text;globalThis.exportName=file};',ctx);
 return ctx;
}
const country={name:'United States',iso:'US'};
const domain=context('domain');
domain.report={domain:'example.com',country,languageName:'English',cost:.1132,sections:{overview:{organic:{etv:200,count:10,pos_1:2}},summary:{rank:15,backlinks:25,referring_domains:5},keywords:{items:[{keyword:'sample',position:3,volume:100,url:'https://example.com/'}]},backlinks:{items:[{url_from:'https://other.example',url_to:'https://example.com',anchor:'<script>alert(1)</script>',dofollow:true}]},referrers:{items:[]}},errors:{competitors:40000}};
vm.runInContext('domainReportView(report)',domain);
assert.match(domain.rendered,/Organic position distribution/);assert.match(domain.rendered,/Top backlinks/);assert.match(domain.rendered,/This section is unavailable/);assert.match(domain.rendered,/&lt;script&gt;/);assert.doesNotMatch(domain.rendered,/<script>/);
assert.equal(domain.exportName,'domain-report.csv');
assert.match(domain.rendered,/href="https:\/\/other.example\/" target="_blank" rel="noopener noreferrer"/);
assert.match(domain.rendered,/href="https:\/\/example.com\/" target="_blank" rel="noopener noreferrer"/);
assert.doesNotMatch(vm.runInContext("domainUrl('javascript:alert(1)')",domain),/<a /);
assert.doesNotMatch(vm.runInContext("domainUrl('https://user:pass@example.com')",domain),/<a /);
for(const mode of ['volume','difficulty']){
 const c=context(mode);c.data={country,cost:.0132};c.items=[{keyword:'example keyword',volume:500,kd:15,history:[{year:2026,month:1,search_volume:300},{year:2026,month:2,search_volume:500}]}];
 vm.runInContext('rows=items;keywordFocusView(data)',c);
 assert.match(c.rendered,mode==='volume'?/Peak month/:/Difficulty distribution/);
 assert.equal(c.exportName,mode==='volume'?'keyword-volume.csv':'keyword-difficulty.csv');
}
const leads=context('leads');leads.data={country,countryCode:2840,languageCode:'en',languageName:'English',city:'Miami',term:'dentists',cost:.043,items:[{name:'Dentist',phone:'1234',domain:'example.com',website:'https://example.com',rank:15,traffic:20,opportunity:80},{name:'No site',opportunity:100}]};
vm.runInContext('leadsView(data)',leads);
assert.match(leads.rendered,/Dentist/);assert.match(leads.rendered,/domain-overview\/\?domain=example.com/);assert.match(leads.rendered,/Website not listed/);assert.equal(leads.exportText,undefined);
console.log('PASS: domain, local lead, volume and difficulty views with simulated data.');
