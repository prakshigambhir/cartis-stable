// Three destinations, derived from the active route. This is navigation, never authorization.
const carrotSections=[{id:'stable',label:'Your stable',href:'#overview'},{id:'research',label:'Research center',href:'#experts'},{id:'auction',label:'Auction',href:'#marketplace'}];
let carrotSection='stable',carrotSectionOwner=null;
function sectionForRoute(hash,previous='stable',horseMode='private'){const page=String(hash||'').replace(/^#/,'').split('/')[0];if(page==='experts')return 'research';if(page==='horse'&&horseMode==='sales')return 'auction';if(['marketplace','listing'].includes(page))return 'auction';if(['account','settings'].includes(page))return previous;return 'stable'}
function sectionForNav(page){return page==='experts'?'research':page==='marketplace'?'auction':'stable'}
function renderSectionNavigation(){
 const owner=cartisSession?.id;if(carrotSectionOwner!==owner){carrotSectionOwner=owner;carrotSection='stable'}
 const page=location.hash.slice(1).split('/')[0],ready=!!owner&&workspaceReady&&!document.body.classList.contains('entry-mode')&&page!=='sale';
 let switcher=document.querySelector('#carrot-sections');const header=document.querySelector('.shell>header');
 if(!switcher&&header){switcher=document.createElement('div');switcher.id='carrot-sections';switcher.className='carrot-sections';switcher.setAttribute('role','navigation');switcher.setAttribute('aria-label','Carrot sections');header.querySelector('.breadcrumb')?.after(switcher);header.classList.add('carrot-section-header')}
 if(switcher)switcher.hidden=!ready;if(!ready)return;
 const horseMode=typeof horseExperience!=='undefined'&&horseExperience.id===location.hash.slice(1).split('/')[1]?horseExperience.mode:'private';
 carrotSection=sectionForRoute(location.hash,carrotSection,horseMode);
 if(switcher)switcher.innerHTML=carrotSections.map(s=>`<a href="${s.href}" class="carrot-section ${carrotSection===s.id?'selected':''}" ${carrotSection===s.id?'aria-current="true"':''}>${s.label}</a>`).join('');
 // Keep hidden links mounted: existing renderers update their counters and selected states.
 for(const link of document.querySelectorAll('#nav>a[data-page]'))link.hidden=['overview','knowledge','experts','marketplace'].includes(link.dataset.page)||sectionForNav(link.dataset.page)!==carrotSection;
 if(['overview','horses'].includes(page)){const stableLink=document.querySelector('#nav>a[data-page="horses"]');if(stableLink)stableLink.classList.add('active')};
 const stableLabel=document.querySelector('.stable-label');if(stableLabel)stableLabel.textContent=carrotSection==='stable'?(cartisProfile?.stable||'Your stable'):carrotSection==='research'?'Research center':'Horse marketplace';
 document.body.dataset.carrotSection=carrotSection;
}
const sectionOriginalRender=render;render=function(){sectionOriginalRender();renderSectionNavigation()};
const sectionOriginalClear=clearWorkspaceMemory;clearWorkspaceMemory=function(){carrotSection='stable';carrotSectionOwner=null;sectionOriginalClear();const switcher=document.querySelector('#carrot-sections');if(switcher)switcher.hidden=true;delete document.body.dataset.carrotSection};
