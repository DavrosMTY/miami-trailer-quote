(function(root){
  'use strict';
  const clone=v=>v==null?v:JSON.parse(JSON.stringify(v));let diagnostics=[];
  const map={primaryColor:'--brand-primary',secondaryColor:'--brand-secondary',accentColor:'--brand-accent',backgroundColor:'--brand-background',surfaceColor:'--brand-surface',textColor:'--brand-text',mutedTextColor:'--brand-muted-text',dangerColor:'--brand-danger',successColor:'--brand-success',warningColor:'--brand-warning',borderColor:'--brand-border',sidebarBackground:'--brand-sidebar-background',sidebarText:'--brand-sidebar-text',headerBackground:'--brand-header-background',borderRadius:'--brand-radius',fontFamily:'--brand-font-family',headingFontFamily:'--brand-heading-font-family'};
  function getBranding(){return root.appProfile.branding}
  function resolveBrandAsset(name){const rel=getBranding()[name];if(!rel||/^(?:[a-z]+:|\/|\\)|\.\./i.test(rel))throw new Error('Unsafe brand asset');return `generated/brand-assets/${rel.split('/').pop()}`}
  function luminance(hex){const x=hex.slice(1).match(/../g).map(v=>{const n=parseInt(v,16)/255;return n<=.03928?n/12.92:Math.pow((n+.055)/1.055,2.4)});return .2126*x[0]+.7152*x[1]+.0722*x[2]}
  function contrast(a,b){const x=luminance(a),y=luminance(b);return(Math.max(x,y)+.05)/(Math.min(x,y)+.05)}
  function applyBrandingCssVariables(theme=document.documentElement.getAttribute('data-theme')||'dark'){const b=getBranding(),resolved={...b,...(b[theme]||{})},style=document.documentElement.style;for(const[k,v]of Object.entries(map))style.setProperty(v,resolved[k]);const ratio=contrast(resolved.textColor,resolved.backgroundColor);if(ratio<4.5)diagnostics.push({level:'warning',code:'low_contrast',theme,ratio});return resolved}
  function setText(selector,value){document.querySelectorAll(selector).forEach(el=>{el.textContent=value})}
  function applyBranding(){const b=getBranding();applyBrandingCssVariables();document.title=root.appProfile.productName||'Quote Builder';setText('[data-company-name]',b.companyDisplayName||'Company');setText('[data-application-name]',root.appProfile.productName||'Quote Builder');setText('[data-brand-tagline]',b.tagline||'');setText('[data-brand-welcome-title]',b.welcomeTitle||'Quote Builder');setText('[data-brand-welcome-message]',b.welcomeMessage||'');document.querySelectorAll('[data-company-logo]').forEach(img=>{if(b.showLogo){img.src=resolveBrandAsset('logo');img.alt=`${b.companyDisplayName||'Company'} logo`}else img.hidden=true});document.querySelectorAll('link[rel~=\"icon\"]').forEach(x=>x.href=resolveBrandAsset('appIcon'));diagnostics.push({level:'info',code:'branding_applied',profileId:root.appProfile.profileId});return b}
  function getBrandingDiagnostics(){return clone(diagnostics)}
  const api=Object.freeze({getBranding,applyBranding,applyBrandingCssVariables,resolveBrandAsset,getBrandingDiagnostics,contrast});root.brandingService=api;
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',applyBranding,{once:true});else applyBranding();
  if(typeof MutationObserver!=='undefined')new MutationObserver(()=>applyBrandingCssVariables()).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(typeof window!=='undefined'?window:globalThis);
