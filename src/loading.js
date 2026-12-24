'use strict';
// Shared loading state: CSS draws the spinner without replacing the button's label.
globalThis.seoButtonLoading=function(button,loading,keepDisabled=false){
 if(!button)return;
 button.disabled=loading||keepDisabled;
 if(loading){
  button.setAttribute('data-loading','true');
  button.setAttribute('aria-busy','true');
 }else{
  button.removeAttribute('data-loading');
  button.removeAttribute('aria-busy');
 }
};
