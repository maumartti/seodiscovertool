const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
(async()=>{
 let submit,reset=0,result={ok:true,code:'sent'},networkError=false,request;
 const form={dataset:{sent:'Sent',invalid:'Invalid',slow_down:'Slow',mail_unavailable:'Failed'},reportValidity:()=>true,addEventListener:(_,cb)=>submit=cb,reset:()=>reset++};
 const button={disabled:false},status={textContent:'',dataset:{}};
 const document={documentElement:{lang:'es'},getElementById:id=>({'contact-form':form,'contact-submit':button,'contact-status':status})[id]};
 const context=vm.createContext({document,FormData:class{constructor(){return [['name','A'],['email','a@example.org'],['message','Hello'],['website','']]}},seoButtonLoading:(b,v)=>b.disabled=v,fetch:async(url,opts)=>{request={url,opts};assert.equal(button.disabled,true);if(networkError)throw Error('Network');return {ok:result.ok,json:async()=>result}}});
 vm.runInContext(fs.readFileSync('src/contact.js','utf8'),context);
 await submit({preventDefault(){}});
 assert.equal(request.url,'/contact.php');assert.equal(JSON.parse(request.opts.body).lang,'es');
 assert.equal(reset,1);assert.equal(status.textContent,'Sent');assert.equal(status.dataset.state,'success');
 result={ok:false,code:'slow_down'};await submit({preventDefault(){}});assert.equal(reset,1);assert.equal(status.textContent,'Slow');assert.equal(status.dataset.state,'error');
 networkError=true;await submit({preventDefault(){}});assert.equal(status.textContent,'Failed');assert.equal(button.disabled,false);assert.equal(reset,1);
 console.log('PASS: localized contact form, loading, success and error handling');
})().catch(e=>{console.error(e);process.exit(1)});
