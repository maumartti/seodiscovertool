const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
(async()=>{
 for(const prefix of ['','es/','de/','fr/','it/','pt/']){
  const html=fs.readFileSync('public/'+prefix+'contact/index.html','utf8');
  assert.match(html,/href="https:\/\/wa\.me\/59891403253"/);
  assert.match(html,/id="nav-logout" hidden/);
  assert.match(html,/id="contact-form"/);
  assert.match(html,/href="mailto:hello@seodiscovertool.com"/);
  assert.match(html,/name="message"/);
  assert.match(html,new RegExp('href="/'+prefix+'contact/"'));
  const home=fs.readFileSync('public/'+prefix+'index.html','utf8');
  assert.match(home,/href="mailto:hello@seodiscovertool.com"/);
  assert.match(home,new RegExp('href="/'+prefix+'contact/"'));
 }
 let user=null,clicked,requests=[];
 const button={hidden:true,addEventListener:(event,cb)=>{clicked=cb}};
 const location={pathname:'/es/keyword-research-tool/',search:'',origin:'https://seodiscovertool.com',href:''};
 const document={documentElement:{lang:'es'},querySelectorAll:()=>[],getElementById:id=>id==='nav-logout'?button:null};
 const context=vm.createContext({document,location,URL,URLSearchParams,window:{alert:()=>{}},seoButtonLoading:()=>{},fetch:async(url,opts)=>{requests.push({url,opts});return {ok:true,json:async()=>({ok:true,user,google:true})}}});
 vm.runInContext(fs.readFileSync('src/account.js','utf8'),context);
 await new Promise(setImmediate);
 assert.equal(button.hidden,true);
 user={role:'free',used_today:0,daily_limit:10};await context.refreshSEOAccount();
 assert.equal(button.hidden,false);
 await clicked({currentTarget:button});await new Promise(setImmediate);
 assert.equal(JSON.parse(requests.at(-1).opts.body).action,'logout');
 assert.equal(location.href,'/es/account/');
 console.log('PASS: localized WhatsApp contact, account-only logout, and server logout request');
})().catch(e=>{console.error(e);process.exit(1)});
