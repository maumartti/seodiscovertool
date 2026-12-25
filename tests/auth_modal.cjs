const assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm');
const source=fs.readFileSync('src/account.js','utf8');
function element(){
 return {handlers:{},attributes:{},hidden:false,disabled:false,textContent:'',innerHTML:'',className:'',addEventListener(name,fn){this.handlers[name]=fn},setAttribute(k,v){this.attributes[k]=v},removeAttribute(k){delete this.attributes[k]},append(){},focus(){},reset(){this.resetCalled=true}};
}
(async()=>{
 const password={type:'password'},submit=element(),form=element(),feedback=element(),toggle=element(),close=element(),switcher=element(),social=element();
 form.elements={password,marketing:{checked:false}};form.querySelector=()=>submit;
 const dialog=Object.assign(element(),{isConnected:false,open:false,showModal(){this.open=true},close(){this.open=false;this.onclose?.()},querySelector(s){return ({form,'#auth-feedback':feedback,'.auth-password-toggle':toggle,'.upgrade-close':close,'.auth-switch-button':switcher,'.auth-social':social,input:element()})[s]}});
 const calls=[];let savedLanguage=null;
 const document={documentElement:{lang:'en'},querySelectorAll:()=>[],getElementById:()=>null,createElement:()=>dialog,body:{append(){dialog.isConnected=true}}};
 const ctx=vm.createContext({document,localStorage:{getItem:()=>savedLanguage},location:{pathname:'/keyword-research-tool/',search:'',origin:'https://seodiscovertool.com'},URL,URLSearchParams,FormData:class{*[Symbol.iterator](){yield ['name','Example'];yield ['email','example@example.com'];yield ['password','a-test-password-long']}},fetch:async(url,opts)=>{calls.push([url,opts]);const data=opts?.method==='POST'?{ok:true,user:{role:'pending',name:'Example'},mail_sent:true}:{ok:true,user:null,guest:{remaining:0},google:true};return {ok:true,json:async()=>data}}});
 vm.runInContext(fs.readFileSync('src/loading.js','utf8'),ctx);vm.runInContext(source,ctx);await new Promise(r=>setImmediate(r));
 assert.equal(ctx.openSEOAuth({register:true,reason:'guest_limit'}),true);
 assert.equal(dialog.open,true);
 assert.match(dialog.innerHTML,/Create your free account/);assert.match(dialog.innerHTML,/unlock more searches/);
 assert.match(dialog.innerHTML,/name="name"/);assert.match(dialog.innerHTML,/type="email"/);assert.match(dialog.innerHTML,/minlength="12"/);
 assert.match(dialog.innerHTML,/google-g\.svg/);assert.match(dialog.innerHTML,/action=google&amp;lang=en&amp;return=%2Fkeyword-research-tool%2F&amp;mail_lang=/);
 assert.doesNotMatch(dialog.innerHTML,/Discord|7 daily|200 queries/);
 toggle.handlers.click();assert.equal(password.type,'text');assert.equal(toggle.attributes['aria-pressed'],'true');toggle.handlers.click();assert.equal(password.type,'password');
 switcher.handlers.click();assert.match(dialog.innerHTML,/Welcome back/);assert.doesNotMatch(dialog.innerHTML,/name="name"/);
 switcher.handlers.click();assert.match(dialog.innerHTML,/Create your free account/);
 savedLanguage='en';
 const pending=form.handlers.submit({preventDefault(){}});assert.equal(submit.disabled,true);assert.equal(submit.attributes['data-loading'],'true');assert.equal(submit.attributes['aria-busy'],'true');await pending;assert.equal(submit.disabled,false);assert.equal(submit.attributes['data-loading'],undefined);
 assert.equal(JSON.parse(calls.at(-1)[1].body).action,'register');assert.equal(JSON.parse(calls.at(-1)[1].body).marketing,false);assert.equal(JSON.parse(calls.at(-1)[1].body).mail_lang,'en');assert.match(dialog.innerHTML,/Verification email sent/);assert.match(dialog.innerHTML,/href="\/account\/\?return=/);
 assert.equal(ctx.SEOAccount.role,'pending');
 console.log('PASS: quick registration, login toggle, password visibility, Google destination and email verification.');
})().catch(e=>{console.error(e);process.exit(1)});
