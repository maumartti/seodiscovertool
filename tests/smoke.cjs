const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({executablePath:'/usr/bin/chromium',headless:true,args:['--no-sandbox']});
 const page=await browser.newPage({viewport:{width:1440,height:960}});
 const base=process.env.PREVIEW_URL||'http://127.0.0.1:8765';
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(base+'/');assert.match(await page.locator('h1').innerText(),/Discover better keywords/);
 assert.equal(await page.locator('.toolcard').count(),11);
 await page.screenshot({path:'/tmp/seo-home.png',fullPage:true});
 await page.locator('.lang-picker summary').click();await page.locator('.lang-options a[hreflang="es"]').click();assert.equal(await page.locator('html').getAttribute('lang'),'es');
 await page.locator('a.toolcard[href="/es/keyword-density-checker/"]').click();
 await page.locator('#content').fill('hola hola mundo');await page.locator('#submit-tool').click();assert.match(await page.locator('#result-content').innerText(),/66.67%/);assert.equal(await page.locator('#example-results').isHidden(),true);
 await page.goto(base+'/keyword-research-tool/');await page.waitForURL('**/es/keyword-research-tool/');assert.equal(await page.locator('html').getAttribute('lang'),'es');
 assert.equal(await page.locator('#example-results tbody tr').count(),10);assert.equal(await page.locator('#example-results').getAttribute('lang'),'en');
 await page.locator('.lang-picker summary').click();await page.locator('.lang-options a[hreflang="en"]').click();await page.waitForURL('**/keyword-research-tool/');assert.equal(await page.locator('html').getAttribute('lang'),'en');
 await page.goto(base+'/serp-preview-tool/');await page.locator('#page-title').fill('My test');await page.locator('#description').fill('A preview');await page.locator('#submit-tool').click();assert.equal(await page.locator('.resulttitle').innerText(),'My test');
 await page.goto(base+'/meta-tag-generator/');await page.locator('#page-title').fill('<hello>');await page.locator('#submit-tool').click();assert.match(await page.locator('#result-content .output').innerText(),/&lt;hello&gt;/);
 await page.goto(base+'/robots-txt-generator/');await page.locator('#paths').fill('/admin/');await page.locator('#submit-tool').click();assert.match(await page.locator('#result-content .output').innerText(),/Disallow: \/admin\//);
 await page.goto(base+'/sitemap-generator/');await page.locator('#urls').fill('https://example.com/\nhttps://example.com/about/');await page.locator('#submit-tool').click();assert.match(await page.locator('#result-content .output').innerText(),/<loc>https:\/\/example.com\/about\/<\/loc>/);
 // Mock API here ONLY to test client rendering; does not contact the provider.
 await page.route('**/api.php',route=>route.fulfill({contentType:'application/json',body:JSON.stringify({ok:true,cost:0.0132,total:1,items:[{keyword:'test keyword',volume:1200,kd:12,cpc:1.2,ads:'LOW',intent:'commercial',history:[{year:2026,month:10,search_volume:1200}]}]})}));
 await page.goto(base+'/keyword-research-tool/');await page.locator('#keyword').fill('test');await page.locator('#submit-tool').click();await page.locator('#results').waitFor();assert.match(await page.locator('#result-content').innerText(),/test keyword/);
 await page.screenshot({path:'/tmp/seo-tool.png',fullPage:true});
 for(const locale of ['de','fr','it','pt']){await page.goto(base+'/'+locale+'/keyword-research-tool/');assert.equal(await page.locator('html').getAttribute('lang'),locale);assert.equal(await page.locator('#language').inputValue(),locale);assert.equal(await page.locator('link[rel=alternate][hreflang]').count(),7);}

 await page.locator('.lang-picker summary').click();await page.locator('.lang-options a[hreflang="en"]').click();await page.waitForURL('**/keyword-research-tool/');
 await page.goto(base+'/keyword-volume-checker/');await page.locator('#keyword').fill('test keyword');await page.locator('#submit-tool').click();await page.locator('#results').waitFor();assert.equal(await page.locator('.volume-chart').count(),1);assert.match(await page.locator('#result-content').innerText(),/Monthly search history/);
 await page.goto(base+'/keyword-difficulty-checker/');await page.locator('#keyword').fill('test keyword');await page.locator('#submit-tool').click();await page.locator('#results').waitFor();assert.equal(await page.locator('.difficulty-band').count(),3);await page.locator('[data-kd-filter="51–100"]').click();assert.equal(await page.locator('#result-content tbody tr').count(),0);await page.locator('#show-all-kd').click();assert.equal(await page.locator('#result-content tbody tr').count(),1);
 await page.unroute('**/api.php');
 await page.route('**/api.php',route=>{
  const input=route.request().postDataJSON();
  const report=input.mode==='domain'?{ok:true,domain:'example.com',cost:0.1132,sections:{overview:{organic:{etv:1000,count:250,pos_1:5,pos_2_3:10,pos_4_10:20,pos_11_20:40,is_new:10},paid:{etv:20}},summary:{rank:25,backlinks:151,referring_domains:32,backlinks_spam_score:5},keywords:{total:250,items:[{keyword:'test domain',position:3,volume:80,kd:6,traffic:12,url:'https://example.com/test'}]},backlinks:{total:151,items:[{url_from:'https://other.example/',url_to:'https://example.com/',anchor:'example',dofollow:true,domain_from_rank:49}]},referrers:{total:32,items:[{domain:'other.example',rank:15,backlinks:3}]},competitors:{total:10,items:[{domain:'competition.example',intersections:4,keywords:100,traffic:300}]}},errors:{}}:input.mode==='links'?{ok:true,domain:'example.com',cost:0.05,sections:{summary:{rank:25,backlinks:75,referring_domains:32},[input.list_type]:{total:input.list_type==='backlinks'?75:32,items:Array.from({length:input.list_type==='backlinks'?(input.offset===0?50:25):32},(_,i)=>({url_from:'https://other.example/'+i,domain:'other.example',anchor:'example',backlinks:1}))}},list_type:input.list_type,offset:input.offset,limit:50,errors:{}}:{ok:true,city:'Montevideo',term:'dentists',cost:0.04,errors:{},items:[{name:'Local Dental',city:'Montevideo',maps_place_id:'ChIJ-example',phone:'+12025550123',address:'Example address',website:'https://example.com/',contact_token:'signed',rating:4.5,reviews:12},{name:'No website Dental',phone:'12345'}]};
  if(input.mode==='lead_contacts')return route.fulfill({contentType:'application/json',body:JSON.stringify({ok:true,state:'done',emails:['info@dental.example'],socials:{Instagram:'https://instagram.com/dental'}})});
  assert.equal(input.report_confirmed,true);
  return route.fulfill({contentType:'application/json',body:JSON.stringify(report)});
 });
 page.on('dialog',d=>d.accept());
 await page.goto(base+'/domain-overview/');await page.locator('#domain').fill('example.com');await page.locator('#submit-tool').click();await page.locator('#results').waitFor();
 assert.match(await page.locator('#result-content').innerText(),/Top backlinks/);assert.equal(await page.locator('.ranking-chart').count(),1);assert.equal(await page.locator('[data-report-table="backlinks"] tbody tr').count(),1);
 await page.screenshot({path:'/tmp/seo-domain.png',fullPage:true});
 const [linksTab]=await Promise.all([page.context().waitForEvent('page'),page.locator('a[href*="backlink-checker/?domain="][href*="view=backlinks"]').click()]);await linksTab.waitForLoadState();assert.equal(await linksTab.locator('#domain').inputValue(),'example.com');assert.equal(await linksTab.locator('#list-type').inputValue(),'backlinks');await linksTab.close();
 await page.goto(base+'/backlink-checker/?domain=example.com&view=backlinks');await page.locator('#submit-tool').click();await page.locator('[data-report-table="backlinks"]').waitFor();assert.equal(await page.locator('[data-report-table="backlinks"] tbody tr').count(),50);
 await page.locator('[data-link-offset="50"]').click();await page.locator('[data-link-offset="100"]').waitFor();assert.equal(await page.locator('[data-report-table="backlinks"] tbody tr').count(),25);assert.equal(await page.locator('[data-link-offset="100"]').isDisabled(),true);
 await page.locator('[data-link-list="referrers"]').click();await page.locator('[data-report-table="referrers"]').waitFor();assert.equal(await page.locator('[data-report-table="referrers"] tbody tr').count(),32);
 await page.goto(base+'/local-seo-lead-finder/');await page.locator('#term').fill('dentists');await page.locator('#city').fill('Montevideo');await page.locator('#submit-tool').click();await page.locator('#results').waitFor();assert.equal(await page.locator('.lead-table tbody tr').count(),2);await page.locator('#lead-filter').selectOption('no-site');assert.equal(await page.locator('.lead-table tbody tr').count(),1);await page.locator('#lead-filter').selectOption('all');await page.screenshot({path:'/tmp/seo-leads.png',fullPage:true});
 assert.equal(await page.locator('.whatsapp-link[href]').getAttribute('href'),'https://wa.me/12025550123');assert.match(await page.locator('.lead-map-link').first().getAttribute('href'),/query_place_id=ChIJ-example/);assert.match(await page.locator('.lead-table thead').innerText(),/WhatsApp/);await page.locator('[data-contact-index="0"]').click();await page.locator('a.lead-email').waitFor();assert.match(await page.locator('a.lead-email').innerText(),/info@dental.example/);assert.equal(await page.locator('.social-ig').getAttribute('href'),'https://instagram.com/dental');const [leadDownload]=await Promise.all([page.waitForEvent('download'),page.locator('#download').click()]);assert.equal(leadDownload.suggestedFilename(),'local-businesses.csv');
 for(const lang of ['es','de','fr','it','pt'])for(const slug of ['domain-overview','backlink-checker','local-seo-lead-finder']){await page.goto(base+'/'+lang+'/'+slug+'/');assert.equal(await page.locator('html').getAttribute('lang'),lang);assert.equal(await page.locator('#access').count(),0);}
 await page.locator('.lang-picker summary').click();await page.locator('.lang-options a[hreflang="en"]').click();
 await page.setViewportSize({width:390,height:844});await page.goto(base+'/');await page.screenshot({path:'/tmp/seo-mobile.png',fullPage:true});
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth),true);
 await page.locator('.mobilemenu').click();assert.equal(await page.locator('.mobilemenu').getAttribute('aria-expanded'),'true');
 assert.deepEqual(errors,[]);await browser.close();console.log('PASS: bilingual home, 5 browser tools, mocked live UI, mobile navigation and overflow.');
})().catch(e=>{console.error(e);process.exit(1)});
