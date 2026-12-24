const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync('src/app.js','utf8');
function context(lang){
 const node={querySelectorAll:()=>[]};
 const ctx=vm.createContext({document:{documentElement:{lang},getElementById:id=>id==='result-content'?node:null,querySelector:()=>null},console,URL,URLSearchParams,location:{search:''}});
 vm.runInContext(fs.readFileSync('public/assets/i18n-'+lang+'.js','utf8'),ctx);
 vm.runInContext(source,ctx);
 return ctx;
}
(async()=>{
 for(const lang of ['de','fr','it','pt']){
  const ctx=context(lang);
  const missing=vm.runInContext("Object.values(metricDefinitions).map(x=>x[0]).filter(x=>!Object.hasOwn(dictionary,x))",ctx);
  assert.equal(missing.length,0,lang+': '+missing.join('; '));
 }
 const ctx=context('es');
 const tool={hidden:true,style:{},setAttribute(){},getBoundingClientRect:()=>({height:55,width:220})};
 ctx.window={innerWidth:1200,innerHeight:900};
 ctx.document.createElement=()=>tool;ctx.document.body={append(){}};
 for(const demo of [true,false]){
  const th={dataset:{metric:'volume'},listeners:{},querySelector:()=>button,addEventListener(name,fn){this.listeners[name]=fn},getBoundingClientRect:()=>({top:300,bottom:340,left:150,width:100})};
  const button={listeners:{},attrs:{},closest(s){return s==='th'?th:s==='#example-results'&&demo?{}:null},setAttribute(k,v){this.attrs[k]=v},addEventListener(name,fn){this.listeners[name]=fn}};
  ctx.root={querySelectorAll:()=>[th]};
  vm.runInContext('bindMetricTooltips(root)',ctx);
  th.listeners.pointerenter({pointerType:'mouse'});
  assert.equal(tool.hidden,false);
  assert.equal(tool.lang,demo?'en':'es');
  assert.match(tool.textContent,demo?/Estimated average monthly/:/Promedio estimado/);
  th.listeners.pointerleave();assert.equal(tool.hidden,true);
  let stopped=false;button.listeners.click({stopPropagation(){stopped=true}});
  assert.equal(stopped,true);assert.equal(button.attrs['aria-expanded'],'true');
  button.listeners.keydown({key:'Escape',stopPropagation(){}});assert.equal(tool.hidden,true);
 }
 for(const demo of [true,false]){
  const value={textContent:'<title>Example &amp; test</title>'},feedback={textContent:''},card={querySelector:s=>s==='.generated-value'?value:feedback};
  const btn={dataset:{},closest:s=>s==='.generated-card'?card:s==='#example-results'&&demo?{}:null,addEventListener(name,fn){this.fn=fn}};
  ctx.copyRoot={querySelectorAll:()=>[btn]};
  let copied;ctx.navigator={clipboard:{writeText:async text=>{copied=text}}};
  vm.runInContext('bindGeneratedCopy(copyRoot)',ctx);await btn.fn();
  assert.equal(copied,value.textContent);assert.equal(feedback.textContent,demo?'Copied.':'Copiado.');
  ctx.navigator.clipboard.writeText=async()=>{throw Error('Denied')};await btn.fn();
  assert.equal(feedback.textContent,demo?'Select and copy the text.':'Selecciona y copia el texto.');
 }
 assert.match(vm.runInContext("generatedCard('HTML','<title>Test</title>',true)",ctx),/&lt;title&gt;Test&lt;\/title&gt;/);
 console.log('PASS: translated metric tooltips, English demos, hover, click, Escape, copy and clipboard fallback.');
})().catch(e=>{console.error(e);process.exit(1)});
