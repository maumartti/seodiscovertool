const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync('src/account.js','utf8');
(async()=>{
 const promotion={},label={},detail={},link={},inlineLabel={},inlineDetail={},inlineLink={},inline={hidden:false,dataset:{proDetail:'Encuentra más negocios'},querySelector:s=>({'.conversion-title':inlineLabel,'.conversion-detail':inlineDetail,a:inlineLink})[s]},notice={querySelector:s=>({'.conversion-title':label,'.conversion-detail':detail,a:link})[s]},accountNav={};
 const document={documentElement:{lang:'es'},querySelectorAll:s=>s==='.plan-inline'?[inline]:s==='[data-account-promotion]'?[promotion]:[],getElementById:id=>({'tool-account':notice,'account-nav':accountNav})[id]||null};
 accountNav.addEventListener=()=>{};
 let user=null;
 const ctx=vm.createContext({document,location:{pathname:'/es/local-seo-lead-finder/',search:'',origin:'https://seodiscovertool.com'},URL,URLSearchParams,fetch:async()=>({ok:true,json:async()=>({ok:true,user,guest:{remaining:2},google:true})})});
 vm.runInContext(source,ctx);await new Promise(r=>setImmediate(r));
 assert.match(notice.className,/conversion-free/);assert.equal(inline.hidden,false);assert.match(inline.className,/conversion-free/);assert.match(inlineLink.href,/register=1/);assert.match(promotion.href,/register=1/);assert.match(link.href,/register=1/);assert.match(detail.textContent,/más búsquedas/);
 user={role:'free',used_today:0,daily_limit:7,monthly_data_remaining_pct:100};await ctx.refreshSEOAccount();
 assert.match(notice.className,/conversion-pro/);assert.equal(inline.hidden,false);assert.match(inline.className,/conversion-pro/);assert.match(inlineLink.href,/upgrade=1/);assert.match(promotion.href,/upgrade=1/);assert.match(inlineDetail.textContent,/Encuentra más negocios/);assert.match(link.href,/upgrade=1/);
 user.used_today=7;await ctx.refreshSEOAccount();assert.match(label.textContent,/límite diario/);
 for(const role of ['pro','admin','pending']){
  user={role};await ctx.refreshSEOAccount();assert.match(notice.className,/conversion-neutral/);assert.equal(inline.hidden,true);assert.doesNotMatch(link.href,/upgrade=1/);
 }
 for(const prefix of ['','es/','de/','fr/','it/','pt/']){
  const html=fs.readFileSync('public/'+prefix+'local-seo-lead-finder/index.html','utf8');
  assert.match(html,/conversion-card conversion-free/);assert.match(html,/conversion-card conversion-free conversion-invitation field full plan-inline/);
 }
 console.log('PASS: localized conversion cards and role-specific offers.');
})().catch(e=>{console.error(e);process.exit(1)});
