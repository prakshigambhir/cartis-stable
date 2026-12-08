// Private, in-memory screen history. Never retains records, media or form values.
let appNavigation={owner:null,epoch:null,section:'stable',stacks:{stable:[],research:[],auction:[]},trail:[]},appNavigating=false;
function appNavigationReset(){appNavigation={owner:cartisSession?.id||null,epoch:workspaceEpoch,section:'stable',stacks:{stable:[],research:[],auction:[]},trail:[]}}
function appNavigationSnapshot(){
 const hash=location.hash||'#overview',page=hash.slice(1).split('/')[0];
 const mode=typeof horseExperience!=='undefined'&&horseExperience.id===hash.split('/')[1]?horseExperience.mode:'private';
 const section=sectionForRoute(hash,appNavigation.section,mode),s={hash,section};
 if(page==='experts'){
  if(!exState.loaded||exState.detail?.loading)return null;
  const d=exState.detail;s.tab=exState.tab;
  if(d){s.kind=d.kind;s.caseId=d.caseId||d.data?.case?.id||d.data?.caseId;s.legacy=rsLegacy;if(!s.caseId)s.error=true}
 }
 if(page==='horse'){s.mode=mode;s.profileTab=typeof profileTab!=='undefined'?profileTab:'Overview'}
 if(['overview','horses'].includes(page)&&typeof wsState!=='undefined')s.workspace={horseId:wsState.horseId,panel:wsState.panel,taskOpen:wsState.taskOpen};
 if(page==='events'&&typeof eventView!=='undefined')s.eventView=eventView;
 return s;
}
function appNavigationKey(s){return JSON.stringify(s)}
function appNavigationParent(s){
 if(s.hash==='#experts'&&(s.caseId||s.error||!['cases','queue','admin'].includes(s.tab)))return {hash:'#experts',section:'research',tab:s.kind==='review'?'queue':s.kind==='admin'?'admin':s.kind==='owner'?'cases':exCurrent()?'queue':'cases'};
 const page=s.hash.slice(1).split('/')[0];
 if(page==='horse'||page==='listing'||page==='scan'||page==='account'||page==='settings')return {hash:s.section==='auction'?'#marketplace':s.section==='research'?'#experts':'#horses',section:s.section,...(s.section==='research'?{tab:exCurrent()?'queue':'cases'}:{})};
 return null;
}
function appNavigationPaint(){
 if(appNavigation.owner!==cartisSession?.id||appNavigation.epoch!==workspaceEpoch)appNavigationReset();
 if(!cartisSession||!workspaceReady||!cartisProfile?.complete||document.body.classList.contains('entry-mode'))return;
 const current=appNavigationSnapshot();if(!current||current.hash.startsWith('#sale/'))return;
 appNavigation.section=current.section;
 const stack=appNavigation.stacks[current.section];
 if(!appNavigating){const key=appNavigationKey(current),found=stack.findLastIndex(s=>appNavigationKey(s)===key);if(found>=0)stack.splice(found+1);else{stack.push(current);if(stack.length>40)stack.shift()}}
 if(!appNavigating){const last=appNavigation.trail.at(-1);if(!last||appNavigationKey(last)!==appNavigationKey(current)){appNavigation.trail.push(current);if(appNavigation.trail.length>60)appNavigation.trail.shift()}}
 const main=document.querySelector('#app');if(!main)return;
 // Replace older local back links with the same contextual action.
 for(const el of main.querySelectorAll('button,a'))if(/^Back(?:\s|$)|^←\s*(Marketplace|Back)/i.test(el.textContent.trim()))el.hidden=true;
 main.querySelector('.app-backbar')?.remove();
 const available=appNavigation.trail.length>1||stack.length>1||!!appNavigationParent(current);
 main.insertAdjacentHTML('afterbegin',`<div class="app-backbar"><button type="button" class="app-back" onclick="appBack()" ${available?'':'disabled'} aria-label="Back to previous screen"><span aria-hidden="true">←</span> Back</button></div>`);
}
async function appBack(){
 if(appNavigating)return;
 if(typeof exState!=='undefined'&&exState.busy)return toast('Please wait for this save to finish.');
 if(appNavigation.owner!==cartisSession?.id||appNavigation.epoch!==workspaceEpoch)appNavigationReset();
 const current=appNavigationSnapshot();if(!current)return;
 const stack=appNavigation.stacks[current.section],trail=appNavigation.trail,target=trail.length>1?trail[trail.length-2]:stack.length>1?stack[stack.length-2]:appNavigationParent(current);if(!target)return;
 if(trail.length>1)trail.pop();else trail.splice(0,trail.length,target);
 if(stack.length>1)stack.pop();else stack.splice(0,stack.length,target);
 appNavigating=true;
 try{
  appNavigation.section=target.section;carrotSection=target.section;
  if(typeof stopHorseCamera==='function')stopHorseCamera();
  if(target.workspace&&typeof wsState!=='undefined')Object.assign(wsState,target.workspace);
  if(target.mode&&typeof horseExperience!=='undefined'){horseExperience.id=target.hash.split('/')[1];horseExperience.mode=target.mode;profileTab=target.profileTab}
  if(target.eventView)eventView=target.eventView;
  history.replaceState(null,'',target.hash);
  if(target.hash==='#experts'){
   exTab(target.tab||'cases');render();
   if(target.caseId){if(target.legacy)await rsOpenLegacy(target.caseId);else await rsOpen(target.caseId,target.kind)}
  }else render();
 }finally{appNavigating=false;appNavigationPaint()}
}
const appNavigationRender=render;render=function(){appNavigationRender();appNavigationPaint()};
const appNavigationResearchPaint=exPaintPage;exPaintPage=function(){appNavigationResearchPaint();if(location.hash==='#experts')appNavigationPaint()};
const appNavigationClear=clearWorkspaceMemory;clearWorkspaceMemory=function(){appNavigationClear();appNavigationReset()};
