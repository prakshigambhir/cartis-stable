// Back always returns to Your stable (#overview). No screen history, records, media or form values are kept.
let appNavigating=false;
const APP_HOME='#overview';
function appNavigationReset(){}
function appNavigationAtHome(){return (location.hash||APP_HOME)===APP_HOME}
function appNavigationPaint(){
 if(!cartisSession||!workspaceReady||!cartisProfile?.complete||document.body.classList.contains('entry-mode'))return;
 if((location.hash||'').startsWith('#sale/'))return;
 const main=document.querySelector('#app');if(!main)return;
 // Replace older local back links with the single Back to Your stable action.
 for(const el of main.querySelectorAll('button,a'))if(/^Back(?:\s|$)|^←\s*(Marketplace|Back)/i.test(el.textContent.trim()))el.hidden=true;
 main.querySelector('.app-backbar')?.remove();
 if(appNavigationAtHome())return;
 main.insertAdjacentHTML('afterbegin',`<div class="app-backbar"><button type="button" class="app-back" onclick="appBack()" aria-label="Back to Your stable"><span aria-hidden="true">←</span> Back</button></div>`);
}
async function appBack(){
 if(appNavigating)return;
 if(typeof exState!=='undefined'&&exState.busy)return toast('Please wait for this save to finish.');
 if(appNavigationAtHome())return;
 appNavigating=true;
 try{
  if(typeof stopHorseCamera==='function')stopHorseCamera();
  if(typeof exState!=='undefined'&&exState.detail&&typeof exReset==='function')exReset();
  carrotSection='stable';
  history.replaceState(null,'',APP_HOME);
  render();
 }finally{appNavigating=false;appNavigationPaint()}
}
let appLastScreen=null,appEnterTimer=null;
function appMarkScreenChange(){const main=document.querySelector?.('#app'),key=location.hash||APP_HOME;if(!main||key===appLastScreen)return;appLastScreen=key;if(!main.classList)return;main.classList.remove('app-enter');void main.offsetWidth;main.classList.add('app-enter');clearTimeout(appEnterTimer);appEnterTimer=setTimeout(()=>main.classList.remove('app-enter'),700)}
const appNavigationRender=render;render=function(){appNavigationRender();appNavigationPaint();appMarkScreenChange()};
const appNavigationResearchPaint=exPaintPage;exPaintPage=function(){appNavigationResearchPaint();if(location.hash==='#experts')appNavigationPaint()};
const appNavigationClear=clearWorkspaceMemory;clearWorkspaceMemory=function(){appNavigationClear();appNavigationReset()};
