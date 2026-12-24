const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync('src/app.js','utf8');
function ctxFor(plan,limit,total=1000){
 const nodes={'result-content':{querySelectorAll:()=>[]}};
 const document={documentElement:{lang:'en'},querySelector:s=>s==='[data-tool]'?{dataset:{tool:'ideas'}}:null,getElementById:id=>nodes[id]||null};
 const ctx=vm.createContext({document,console,URL,URLSearchParams,location:{search:'',pathname:'/keyword-research-tool/'},SEO_FLAGS:[],seoButtonLoading:()=>{}});
 vm.runInContext(source,ctx);vm.runInContext("show=(html,text)=>{globalThis.rendered=html;globalThis.exported=text};",ctx);
 const items=(offset,count)=>Array.from({length:count},(_,i)=>({keyword:'keyword-'+(offset+i),volume:1000-offset-i,kd:15}));
 ctx.data={plan,source:'labs',total,country:{name:'United States',iso:'US'},items:items(0,Math.min(limit,total))};
 ctx.request={mode:'ideas',keyword:'seed',country:2840,language:'en',limit,minvol:100,maxkd:50,ads_confirmed:false};
 const calls=[];ctx.fetch=async(_url,opts)=>{const body=JSON.parse(opts.body);calls.push(body);return {ok:true,json:async()=>({ok:true,plan,total,items:items(body.offset,Math.min(body.limit,total-body.offset))})}};
 vm.runInContext('startKeywordReport(data,request);tableMeta(data)',ctx);
 const expand=()=>vm.runInContext('expandKeywordReport(data)',ctx);
 const shown=()=>vm.runInContext('keywordExpansion(data).shown',ctx);
 return {ctx,calls,expand,shown};
}
(async()=>{
 const pro=ctxFor('pro',50);
 assert.equal(pro.shown(),10);assert.match(pro.ctx.rendered,/Show more results/);assert.match(pro.ctx.rendered,/50 results loaded/);assert.doesNotMatch(pro.ctx.rendered,/keyword-10<\/td>/);assert.match(pro.ctx.exported,/keyword-49/);
 await pro.expand();assert.equal(pro.shown(),20);assert.equal(pro.calls.length,0);
 await pro.expand();assert.equal(pro.shown(),50);assert.equal(pro.calls.length,0);assert.match(pro.ctx.rendered,/Uses one search/);
 await pro.expand();assert.equal(pro.shown(),100);assert.equal(pro.calls.length,1);assert.equal(pro.calls[0].offset,50);assert.equal(pro.calls[0].limit,50);
 assert.equal(pro.calls[0].country,2840);assert.equal(pro.calls[0].keyword,'seed');assert.equal(pro.calls[0].minvol,100);assert.equal(pro.calls[0].maxkd,50);
 assert.match(pro.ctx.rendered,/keyword-99<\/td>/);assert.doesNotMatch(pro.ctx.rendered,/Show more results/);
 await pro.expand();assert.equal(pro.calls.length,1);
 const free=ctxFor('free',10);assert.equal(free.shown(),10);assert.doesNotMatch(free.ctx.rendered,/View more with Pro/);
 await free.expand();assert.equal(free.shown(),20);assert.equal(free.calls[0].offset,10);assert.equal(free.calls[0].limit,10);assert.match(free.ctx.rendered,/View more with Pro/);
 await free.expand();assert.equal(free.calls.length,1);
 const guest=ctxFor('guest',10);assert.match(guest.ctx.rendered,/Create free account/);assert.doesNotMatch(guest.ctx.rendered,/Show more results/);await guest.expand();assert.equal(guest.calls.length,0);
 const small=ctxFor('pro',10,13);await small.expand();assert.equal(small.shown(),13);assert.equal(small.calls[0].limit,3);assert.doesNotMatch(small.ctx.rendered,/Show more results/);
 const error=ctxFor('free',10);error.ctx.fetch=async()=>({ok:false,json:async()=>({ok:false,plan:'free',error:'Try again'})});await error.expand();assert.equal(error.shown(),10);assert.match(error.ctx.rendered,/Try again/);assert.match(error.ctx.rendered,/Show more results/);
 const duplicates=ctxFor('pro',10);duplicates.ctx.fetch=async()=>({ok:true,json:async()=>({ok:true,plan:'pro',total:1000,items:Array.from({length:10},(_,i)=>({keyword:'keyword-'+(i+5),volume:1000-i}))})});
 await duplicates.expand();assert.equal(duplicates.shown(),15);assert.equal(vm.runInContext('activeKeywordReport.offset',duplicates.ctx),20);assert.equal((duplicates.ctx.rendered.match(/keyword-9<\/td>/g)||[]).length,1);
 console.log('PASS: progressive rendering, offset requests, original filters, plan caps, export, short pages, deduplication and retry.');
})().catch(e=>{console.error(e);process.exit(1)});
