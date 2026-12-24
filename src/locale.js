'use strict';
// Remember the chosen interface language in this browser. Localized URLs stay indexable.
(()=>{
 const key='seo-discover-language',languages=new Set(['en','es','de','fr','it','pt']);
 const current=document.documentElement.lang;
 if(!languages.has(current))return;
 function get(){try{return localStorage.getItem(key)}catch{return null}}
 function store(value){try{localStorage.setItem(key,value)}catch{}}
 const preferred=get();
 // An explicit localized URL takes precedence. Unprefixed (default English) pages
 // honor a previously selected language; selecting English in the picker saves 'en'.
 if(current!=='en')store(current);
 else if(languages.has(preferred)&&preferred!=='en'){
  location.replace('/'+preferred+location.pathname+location.search+location.hash);
  return;
 }
 const prepareLinks=()=>{
  document.querySelectorAll('[data-site-language]').forEach(link=>{
   // Keep domain/view parameters, return URLs and home-section anchors when changing language.
   const target=new URL(link.href,location.href);
   target.search=location.search;target.hash=location.hash;link.href=target.href;
  });
 };
 const remember=event=>{
  const link=event.target.closest('[data-site-language]');
  if(link&&languages.has(link.dataset.siteLanguage))store(link.dataset.siteLanguage);
 };
 document.addEventListener('click',remember,true);
 document.addEventListener('auxclick',event=>{if(event.button===1)remember(event)},true);
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',prepareLinks,{once:true});else prepareLinks();
})();
