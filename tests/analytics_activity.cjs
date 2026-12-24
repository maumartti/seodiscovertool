const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
(async()=>{
 let now=1_000_000,calls=[],listeners={};
 const document={visibilityState:'visible',addEventListener:(event,fn)=>listeners[event]=fn};
 const ctx=vm.createContext({window:{},document,location:{pathname:'/es/domain-overview/',search:'?secret=1'},Date:{now:()=>now},fetch:async(url,opts)=>{calls.push(JSON.parse(opts.body))},SEOAccountReady:Promise.resolve()});
 vm.runInContext(fs.readFileSync('src/activity.js','utf8'),ctx);
 await new Promise(setImmediate);
 assert.equal(calls.length,1);assert.equal(calls[0].event,'pageview');assert.equal(calls[0].path,'/es/domain-overview/');
 now+=30_000;listeners.pointerdown();assert.equal(calls.length,1);
 now+=31_000;listeners.keydown();assert.equal(calls.length,2);assert.equal(calls[1].event,'activity');
 now+=61_000;document.visibilityState='hidden';listeners.scroll();assert.equal(calls.length,2);
 document.visibilityState='visible';listeners.visibilitychange();assert.equal(calls.length,3);
 console.log('PASS: visitor activity only on entry and real interaction; no query strings');
})();
