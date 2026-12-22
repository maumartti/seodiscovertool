const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({executablePath:'/usr/bin/chromium',headless:true,args:['--no-sandbox']});
 const page=await browser.newPage({viewport:{width:1440,height:960}});
 const base=process.env.PREVIEW_URL||'http://127.0.0.1:8765';
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(base+'/');assert.match(await page.locator('h1').innerText(),/Discover better keywords/);
 assert.equal(await page.locator('.toolcard').count(),8);
 await page.screenshot({path:'/tmp/seo-home.png',fullPage:true});
 await page.locator('.lang-picker summary').click();await page.locator('.lang-options a[hreflang="es"]').click();assert.equal(await page.locator('html').getAttribute('lang'),'es');
 await page.locator('a.toolcard[href="/es/keyword-density-checker/"]').click();
 await page.locator('#content').fill('hola hola mundo');await page.locator('#submit-tool').click();assert.match(await page.locator('#result-content').innerText(),/66.67%/);
 await page.goto(base+'/serp-preview-tool/');await page.locator('#page-title').fill('My test');await page.locator('#description').fill('A preview');await page.locator('#submit-tool').click();assert.equal(await page.locator('.resulttitle').innerText(),'My test');
 await page.goto(base+'/meta-tag-generator/');await page.locator('#page-title').fill('<hello>');await page.locator('#submit-tool').click();assert.match(await page.locator('.output').innerText(),/&lt;hello&gt;/);
 await page.goto(base+'/robots-txt-generator/');await page.locator('#paths').fill('/admin/');await page.locator('#submit-tool').click();assert.match(await page.locator('.output').innerText(),/Disallow: \/admin\//);
 await page.goto(base+'/sitemap-generator/');await page.locator('#urls').fill('https://example.com/\nhttps://example.com/about/');await page.locator('#submit-tool').click();assert.match(await page.locator('.output').innerText(),/<loc>https:\/\/example.com\/about\/<\/loc>/);
 // Mock API here ONLY to test client rendering; does not contact the provider.
 await page.route('**/api.php',route=>route.fulfill({contentType:'application/json',body:JSON.stringify({ok:true,cost:0.0132,total:1,items:[{keyword:'test keyword',volume:1200,kd:12,cpc:1.2,ads:'LOW',intent:'commercial',history:[{year:2026,month:10,search_volume:1200}]}]})}));
 await page.goto(base+'/keyword-research-tool/');await page.locator('#keyword').fill('test');await page.locator('#access').fill('test-only');await page.locator('#submit-tool').click();await page.locator('#results').waitFor();assert.match(await page.locator('#result-content').innerText(),/test keyword/);
 await page.screenshot({path:'/tmp/seo-tool.png',fullPage:true});
 for(const locale of ['de','fr','it','pt']){await page.goto(base+'/'+locale+'/keyword-research-tool/');assert.equal(await page.locator('html').getAttribute('lang'),locale);assert.equal(await page.locator('#language').inputValue(),locale);assert.equal(await page.locator('link[rel=alternate][hreflang]').count(),7);}
 await page.setViewportSize({width:390,height:844});await page.goto(base+'/');await page.screenshot({path:'/tmp/seo-mobile.png',fullPage:true});
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth),true);
 await page.locator('.mobilemenu').click();assert.equal(await page.locator('.mobilemenu').getAttribute('aria-expanded'),'true');
 assert.deepEqual(errors,[]);await browser.close();console.log('PASS: bilingual home, 5 browser tools, mocked live UI, mobile navigation and overflow.');
})().catch(e=>{console.error(e);process.exit(1)});
