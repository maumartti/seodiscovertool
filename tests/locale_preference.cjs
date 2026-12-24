const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync('src/locale.js','utf8'),key='seo-discover-language';
function load(url,lang,storage){
 const loc=new URL(url),events={},redirects=[],links=['en','es','de','fr','it','pt'].map(code=>({
  dataset:{siteLanguage:code},href:'https://seodiscovertool.com/'+(code==='en'?'':code+'/')+'backlink-checker/',
  closest(){return this}
 }));
 loc.replace=value=>redirects.push(value);
 const document={documentElement:{lang},readyState:'complete',querySelectorAll:()=>links,addEventListener:(type,handler)=>events[type]=handler};
 vm.runInNewContext(source,{document,location:loc,URL,localStorage:{
  getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)
 }});
 return {links,events,redirects};
}
const storage=new Map();
let page=load('https://seodiscovertool.com/backlink-checker/?domain=demo.example&view=referrers#example-results','en',storage);
assert.deepEqual(page.redirects,[]);
assert.equal(new URL(page.links[1].href).search,'?domain=demo.example&view=referrers');
assert.equal(new URL(page.links[1].href).hash,'#example-results');
page.events.click({target:page.links[1]});
assert.equal(storage.get(key),'es');
page=load('https://seodiscovertool.com/backlink-checker/?domain=demo.example&view=referrers#example-results','en',storage);
assert.deepEqual(page.redirects,['/es/backlink-checker/?domain=demo.example&view=referrers#example-results']);
page=load('https://seodiscovertool.com/es/backlink-checker/','es',storage);
assert.deepEqual(page.redirects,[]);
assert.equal(storage.get(key),'es');
page=load('https://seodiscovertool.com/fr/backlink-checker/','fr',storage);
assert.equal(storage.get(key),'fr');
page.events.click({target:page.links[0]});
assert.equal(storage.get(key),'en');
page=load('https://seodiscovertool.com/backlink-checker/','en',storage);
assert.deepEqual(page.redirects,[]);
storage.set(key,'https://malicious.example');
assert.deepEqual(load('https://seodiscovertool.com/','en',storage).redirects,[]);
assert.doesNotThrow(()=>vm.runInNewContext(source,{document:{documentElement:{lang:'es'},readyState:'complete',querySelectorAll:()=>[],addEventListener(){}},location:new URL('https://seodiscovertool.com/es/'),URL,localStorage:{getItem(){throw Error('disabled')},setItem(){throw Error('disabled')}}}));
console.log('PASS: locale preference persistence, explicit language, query/hash, invalid storage and denied storage.');
