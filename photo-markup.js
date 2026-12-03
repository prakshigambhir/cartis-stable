// Uploader illustrations are baked into a private copy, never into reviewer reference labels.
let rsMarkup={marks:[],tool:'arrow',original:false,prepared:null,file:null};
function rsMarkupReset(){rsMarkup={marks:[],tool:'arrow',original:false,prepared:null,file:null}}
function rsMarkupEditable(){return exState.tab==='new'&&!exState.detail&&!rsVideo&&!!exState.file&&!!exState.image&&!exState.busy&&!exState.caseId}
function rsMarkupToolbar(){return `<section id="rs-markup" class="rs-markup" hidden aria-label="Photo markup"><div class="rs-markup-tools" role="group" aria-label="Drawing tools">${[['arrow','↗','Arrow'],['line','╱','Line'],['circle','○','Circle'],['pin','⊙','Marker']].map(([tool,icon,label])=>`<button type="button" data-markup-tool="${tool}" aria-pressed="${tool==='arrow'}" onclick="rsMarkupTool('${tool}')"><span aria-hidden="true">${icon}</span>${label}</button>`).join('')}<button type="button" data-markup-undo onclick="rsMarkupUndo()" disabled>Undo</button><button type="button" data-markup-reset onclick="rsMarkupClear()" disabled>Reset</button></div><p id="rs-markup-hint" class="ex-muted" aria-live="polite">Drag on the photo to add an arrow.</p><div class="rs-markup-footer"><span id="rs-markup-count" role="status">No marks</span><button type="button" data-markup-original aria-pressed="false" onclick="rsMarkupOriginal()" disabled>View original</button></div><p class="ex-muted">Marks are saved on the copy sent for review. Your original file stays unchanged. Describe numbered markers in the notes below.</p></section>`}
const rsMarkupNew=exNew;
exNew=function(){return rsMarkupNew().replace('<video id="rs-video"',rsMarkupToolbar()+'<video id="rs-video"')};
function rsMarkupTool(tool){if(!rsMarkupEditable()||!['arrow','line','circle','pin'].includes(tool))return;rsMarkup.tool=tool;rsMarkup.original=false;rsMarkupRefresh();rsMarkupDraw()}
function rsMarkupRefresh(){const panel=$('#rs-markup');if(!panel)return;panel.hidden=!exState.file||!exState.image||!!rsVideo;const locked=!rsMarkupEditable(),n=rsMarkup.marks.length;
 for(const b of panel.querySelectorAll('[data-markup-tool]')){b.setAttribute('aria-pressed',String(b.dataset.markupTool===rsMarkup.tool));b.disabled=locked}
 for(const key of ['undo','reset'])panel.querySelector('[data-markup-'+key+']').disabled=locked||!n;
 const original=panel.querySelector('[data-markup-original]');original.disabled=!n||exState.busy;original.textContent=rsMarkup.original?'View marks':'View original';original.setAttribute('aria-pressed',String(rsMarkup.original));
 $('#rs-markup-count').textContent=n?`${n} ${n===1?'mark':'marks'}`:'No marks';
 $('#rs-markup-hint').textContent=exState.caseId?'Photo locked for this submission. Retry sending to finish.':rsMarkup.original?'Original preview. Switch back to add marks.':rsMarkup.tool==='pin'?'Tap the photo to place a numbered marker.':`Drag on the photo to add ${rsMarkup.tool==='arrow'?'an arrow':rsMarkup.tool==='circle'?'a circle':'a line'}.`;
}
function rsMarkupUndo(){if(!rsMarkupEditable())return;rsMarkup.marks.pop();rsMarkup.prepared=null;rsMarkup.original=false;rsMarkupDraw();rsMarkupRefresh()}
function rsMarkupClear(){if(!rsMarkupEditable())return;rsMarkup.marks=[];rsMarkup.prepared=null;rsMarkup.original=false;rsMarkupDraw();rsMarkupRefresh()}
function rsMarkupOriginal(){if(exState.busy||!rsMarkup.marks.length)return;rsMarkup.original=!rsMarkup.original;rsMarkupDraw();rsMarkupRefresh()}
function rsMarkupPoint(e,canvas){const r=canvas.getBoundingClientRect();return {x:Math.max(0,Math.min(1,(e.clientX-r.left)/r.width)),y:Math.max(0,Math.min(1,(e.clientY-r.top)/r.height))}}
function rsMarkupShape(start,end,tool){if(tool==='pin')return {type:tool,x:start.x,y:start.y};if(Math.hypot(end.x-start.x,end.y-start.y)<.008)return null;if(tool==='circle'&&(Math.abs(end.x-start.x)<.008||Math.abs(end.y-start.y)<.008))return null;return {type:tool,x:start.x,y:start.y,x2:end.x,y2:end.y}}
function rsMarkupRender(canvas,marks){const ctx=canvas.getContext('2d'),w=canvas.width,h=canvas.height,unit=Math.max(1,Math.min(w,h)/450);let pin=0;
 for(const m of marks){const x=m.x*w,y=m.y*h,x2=m.x2*w,y2=m.y2*h;
  ctx.save();ctx.lineCap='round';ctx.lineJoin='round';
  if(m.type==='pin'){pin++;ctx.beginPath();ctx.arc(x,y,12*unit,0,Math.PI*2);ctx.fillStyle='#a3482f';ctx.fill();ctx.strokeStyle='#fff';ctx.lineWidth=2*unit;ctx.stroke();ctx.fillStyle='#fff';ctx.font=`600 ${12*unit}px sans-serif`;ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(String(pin),x,y);ctx.restore();continue}
  const path=()=>{ctx.beginPath();if(m.type==='circle')ctx.ellipse((x+x2)/2,(y+y2)/2,Math.abs(x2-x)/2,Math.abs(y2-y)/2,0,0,Math.PI*2);else{ctx.moveTo(x,y);ctx.lineTo(x2,y2);if(m.type==='arrow'){const a=Math.atan2(y2-y,x2-x),size=15*unit;ctx.moveTo(x2-Math.cos(a-.45)*size,y2-Math.sin(a-.45)*size);ctx.lineTo(x2,y2);ctx.lineTo(x2-Math.cos(a+.45)*size,y2-Math.sin(a+.45)*size)}}};
  path();ctx.strokeStyle='#fff';ctx.lineWidth=5*unit;ctx.stroke();path();ctx.strokeStyle='#a3482f';ctx.lineWidth=2.5*unit;ctx.stroke();ctx.restore();
 }
}
function rsMarkupDraw(preview){const c=$('#ex-canvas');if(!c||!exState.image)return;c.getContext('2d').drawImage(exState.image,0,0,c.width,c.height);if(!rsMarkup.original)rsMarkupRender(c,[...rsMarkup.marks,...(preview?[preview]:[])])}
function rsMarkupBind(){const c=$('#ex-canvas');if(!c||!exState.image||rsVideo)return;let start=null,pointer=null;
 c.onpointerdown=e=>{if(!rsMarkupEditable()||rsMarkup.original||e.isPrimary===false||e.button>0)return;if(rsMarkup.marks.length>=50)return toast('Use up to 50 marks per photo. Undo a mark to add another.');start=rsMarkupPoint(e,c);pointer=e.pointerId;c.setPointerCapture(pointer);e.preventDefault()};
 c.onpointermove=e=>{if(!start||e.pointerId!==pointer||!rsMarkupEditable())return;rsMarkupDraw(rsMarkupShape(start,rsMarkupPoint(e,c),rsMarkup.tool))};
 c.onpointerup=e=>{if(!start||e.pointerId!==pointer)return;const shape=rsMarkupShape(start,rsMarkupPoint(e,c),rsMarkup.tool);start=null;pointer=null;if(shape&&rsMarkupEditable()){rsMarkup.marks.push(shape);rsMarkup.prepared=null}rsMarkupDraw();rsMarkupRefresh()};
 c.onpointercancel=c.onlostpointercapture=()=>{start=null;pointer=null;rsMarkupDraw()};rsMarkupDraw();rsMarkupRefresh();
}
const rsMarkupBindBase=exBindCanvas;
exBindCanvas=function(){rsMarkupBindBase();if(exState.tab==='new'&&!exState.detail&&!rsVideo)rsMarkupBind()};
const rsMarkupChoose=rsChooseMedia;
let rsMarkupSelection=0;
rsChooseMedia=async function(event){if(exState.busy){event.target.value='';return}const selection=++rsMarkupSelection;await rsMarkupChoose(event);if(selection!==rsMarkupSelection)return;if(rsMarkup.file!==exState.file){rsMarkupReset();rsMarkup.file=exState.file}if(exState.tab==='new'&&!exState.detail){rsMarkupRefresh();if(!rsVideo)rsMarkupBind()}};
async function rsMarkupUpload(){const original={blob:exState.file,info:rsVideo||{width:exState.image.naturalWidth,height:exState.image.naturalHeight}};if(rsVideo||!rsMarkup.marks.length)return original;if(rsMarkup.prepared)return rsMarkup.prepared;
 const owner=cartisSession?.id,epoch=workspaceEpoch,view=exState.view,image=exState.image,file=exState.file,canvas=document.createElement('canvas'),scale=Math.min(1,1600/Math.max(image.naturalWidth,image.naturalHeight));canvas.width=Math.round(image.naturalWidth*scale);const photoHeight=Math.round(image.naturalHeight*scale),band=Math.max(24,Math.round(canvas.width*.023));canvas.height=photoHeight+band;
 const ctx=canvas.getContext('2d');ctx.drawImage(image,0,0,canvas.width,photoHeight);
 // Draw against photo dimensions; the attribution strip is outside the clinical image.
 const overlay=document.createElement('canvas');overlay.width=canvas.width;overlay.height=photoHeight;rsMarkupRender(overlay,rsMarkup.marks);ctx.drawImage(overlay,0,0);ctx.fillStyle='#fff';ctx.fillRect(0,photoHeight,canvas.width,band);ctx.fillStyle='#59432f';ctx.font=`${Math.max(10,Math.round(band*.48))}px sans-serif`;ctx.textBaseline='middle';ctx.fillText('Uploader markup · illustrative observations',8,photoHeight+band/2,canvas.width-16);
 const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.92));if(owner!==cartisSession?.id||epoch!==workspaceEpoch||view!==exState.view||file!==exState.file)throw Error('Your account or photo changed. Please reopen the case.');if(!blob||blob.size>8388608)throw Error('The marked photo could not be prepared within the 8 MB limit. Use a smaller photo.');rsMarkup.prepared={blob,info:{width:canvas.width,height:canvas.height}};return rsMarkup.prepared;
}
const rsMarkupResetBase=exReset;exReset=function(){rsMarkupSelection++;rsMarkupReset();rsMarkupResetBase()};
const rsMarkupTabBase=exTab;exTab=function(tab){if(exState.busy)return rsMarkupTabBase(tab);rsMarkupSelection++;rsMarkupReset();rsMarkupTabBase(tab)};
