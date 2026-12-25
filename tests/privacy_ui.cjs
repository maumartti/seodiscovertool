const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync('src/privacy.js','utf8');
(async()=>{
 const now=1760000000,receipt=c=>'v1.'+c+'.'+now+'.'+'a'.repeat(64);
 const tick=()=>new Promise(setImmediate);
 function browser(initial='',fail=false){
  let cookie=initial,calls=[],listeners={};
  const button=decision=>({dataset:{cookieChoice:decision},disabled:false,setAttribute(){},removeAttribute(){},addEventListener(n,fn){this.click=fn}});
  const buttons=[button('reject'),button('accept')];
  const panel={hidden:true,querySelectorAll:()=>buttons},error={hidden:true},heading={focus(){}};const settings={addEventListener(n,fn){this.click=fn},focus(){}};
  const doc={get cookie(){return cookie?'SDT_PRIVACY='+cookie:''},set cookie(value){if(value.includes('Max-Age=0'))cookie=''},getElementById(id){return {'privacy-banner':panel,'privacy-error':error,'privacy-title':heading}[id]},querySelectorAll:()=>[settings]};
  const ctx=vm.createContext({document:doc,Date:{now:()=>now*1000},fetch:async(url,opts)=>{assert.equal(url,'/privacy-preferences.php');assert.equal(opts.credentials,'same-origin');const decision=JSON.parse(opts.body).choice;calls.push(decision);if(fail)throw Error('network');cookie=receipt(decision);return {ok:true,json:async()=>({ok:true,choice:decision,version:'v1'})}}});
  vm.runInContext(source,ctx);
  return {allowed:()=>ctx.SEOPrivacy.analyticsAllowed(),panel,error,settings,buttons,calls,setCookie:v=>cookie=v};
 }
 const b=browser();
 assert.equal(b.allowed(),false);assert.equal(b.panel.hidden,false);assert.equal(b.calls.length,0);
 b.buttons[1].click();assert.equal(b.allowed(),false,'pending response is not consent');await tick();
 assert.equal(b.allowed(),true);assert.equal(b.panel.hidden,true);
 b.settings.click();assert.equal(b.panel.hidden,false);
 b.buttons[0].click();assert.equal(b.allowed(),false,'withdrawal immediately blocks metrics');await tick();
 assert.equal(b.allowed(),false);assert.equal(b.panel.hidden,true);
 assert.deepEqual(b.calls,['accept','reject']);
 const remembered=browser(receipt('reject'));assert.equal(remembered.panel.hidden,true);assert.equal(remembered.allowed(),false);
 const accepted=browser(receipt('accept'));assert.equal(accepted.panel.hidden,true);assert.equal(accepted.allowed(),true);
 accepted.setCookie(receipt('reject'));assert.equal(accepted.allowed(),false,'another tab withdraws');
 const old=browser('v0.accept.'+now+'.'+'a'.repeat(64));assert.equal(old.allowed(),false);assert.equal(old.panel.hidden,false);
 const failure=browser(receipt('accept'),true);failure.settings.click();failure.buttons[0].click();await tick();
 assert.equal(failure.allowed(),false);assert.equal(failure.error.hidden,false);
 console.log('PASS: optional by default, accept/reject, persisted choice, version, cross-tab withdrawal and failed save');
})();
