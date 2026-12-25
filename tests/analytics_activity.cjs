const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
(async()=>{
 const source=fs.readFileSync('src/activity.js','utf8');
 function browser(webdriver=false,allowed=false){
  let now=1_000_000,calls=[],listeners={};
  const document={visibilityState:'visible',addEventListener:(event,fn)=>listeners[event]=fn};
  const ctx=vm.createContext({window:{},navigator:{webdriver},document,location:{pathname:'/es/domain-overview/',search:'?secret=1'},Date:{now:()=>now},fetch:async(url,opts)=>{calls.push(JSON.parse(opts.body))},SEOAccountReady:Promise.resolve(),SEOPrivacy:{analyticsAllowed:()=>allowed}});
  vm.runInContext(source,ctx);
  return {document,calls,listeners,advance:ms=>now+=ms,consent:value=>allowed=value};
 }
 const b=browser();
 await new Promise(setImmediate);
 assert.equal(b.calls.length,0,'page load alone is never a visitor');
 assert.equal(b.listeners.visibilitychange,undefined,'tab focus alone is never an event');
 assert.equal(b.listeners.scroll,undefined,'programmatic scroll is never an event');
 b.listeners.pointerdown({isTrusted:false});
 b.listeners.keydown({isTrusted:false});
 assert.equal(b.calls.length,0,'synthetic input ignored');
 b.listeners.pointerdown({isTrusted:true});assert.equal(b.calls.length,0,'no tracking without explicit consent');
 b.consent(true);b.listeners.pointerdown({isTrusted:true});
 assert.equal(b.calls.length,1);assert.equal(b.calls[0].event,'human_pageview');assert.equal(b.calls[0].input,'pointerdown');assert.equal(b.calls[0].path,'/es/domain-overview/');
 b.advance(30_000);b.listeners.wheel({isTrusted:true});assert.equal(b.calls.length,1);
 b.advance(31_000);b.listeners.keydown({isTrusted:true});assert.equal(b.calls.length,2);assert.equal(b.calls[1].event,'human_activity');
 b.advance(61_000);b.document.visibilityState='hidden';b.listeners.touchstart({isTrusted:true});assert.equal(b.calls.length,2);
 b.document.visibilityState='visible';assert.equal(b.calls.length,2);b.listeners.touchstart({isTrusted:true});assert.equal(b.calls.length,3);
 b.consent(false);b.advance(61_000);b.listeners.pointerdown({isTrusted:true});assert.equal(b.calls.length,3,'withdrawal stops statistics');
 const automated=browser(true,true);await new Promise(setImmediate);assert.equal(automated.calls.length,0);assert.equal(Object.keys(automated.listeners).length,0);
 const early=browser(false,true);early.listeners.keydown({isTrusted:true});await new Promise(setImmediate);assert.equal(early.calls.length,1,'early trusted interaction preserved');
 console.log('PASS: only visible trusted input; no page-load, synthetic input, idle tabs, automated browsers or query strings');
})();
