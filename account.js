// Real account access. Browser profile fields never grant database access.
let cartisProfile=null,cartisSession=null,authReady=false,workspaceReady=false,accountFailure='',authSubscription=null,accountLoad=0;
function carrotWordmark(){return '<span class="fc-wordmark" role="img" aria-label="feedmecarrot"><span class="fc-feedme" aria-hidden="true">feedme</span><span class="fc-carrot" aria-hidden="true">carr<svg class="fc-horseshoe" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M6 4C2.5 8 2.5 15 6 18C9 21 15 21 18 18C21.5 15 21.5 8 18 4" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round"/><g class="fc-nails"><circle cx="4.8" cy="9" r=".65"/><circle cx="4.7" cy="13.4" r=".65"/><circle cx="7" cy="17.8" r=".65"/><circle cx="19.2" cy="9" r=".65"/><circle cx="19.3" cy="13.4" r=".65"/><circle cx="17" cy="17.8" r=".65"/></g></svg>t</span></span>'}
function accountBrand(){return '<a class="brand account-brand" href="#home" aria-label="feedmecarrot home">'+carrotWordmark()+'</a>'}
function authRedirect(){const target=new URL('./',location.href);if(['127.0.0.1','localhost'].includes(target.hostname)&&new URLSearchParams(location.search).get('auth')==='real')target.search='?auth=real';return target.href}
function accountMessage(message,error=false){const el=$('#account-message');if(el){el.textContent=message;el.classList.toggle('error',error)}}
function renderAccountRoute(){
 if(typeof publicSaleRoute==='function'&&publicSaleRoute())return true;
 let route=location.hash.slice(1).split('/')[0]||'home';
 if(route==='home'&&!cartisSession&&typeof publicHomepage==='function'){document.body.classList.add('entry-mode');document.body.classList.remove('menu-open','workspace-screen');$('#app').innerHTML=publicHomepage();document.title='Carrot · Stable management & horse health';if(typeof homeLoadEvents==='function')homeLoadEvents();return true;}
 if(!authReady||(!workspaceReady&&cartisSession)){
  document.body.classList.add('entry-mode');$('#app').innerHTML=`<section class="entry-layout">${accountBrand()}<div class="entry-card"><h1>${accountFailure?'We couldn’t open your stable':'Opening your stable…'}</h1><p class="subtitle" role="status">${esc(accountFailure||'Connecting securely to your account.')}</p>${accountFailure?'<button class="btn primary spaced" onclick="startCarrot()">Try again</button><button class="btn spaced" onclick="signOutDemo()">Sign out</button>':''}</div></section>`;return true;
 }
 if(!cartisSession&&!['login','signup','forgot'].includes(route)){route='login';history.replaceState(null,'','#login')}
 if(cartisSession&&!cartisProfile?.complete&&!['setup','reset'].includes(route)){route='setup';history.replaceState(null,'','#setup')}
 if(cartisSession&&cartisProfile?.complete&&['home','login','signup'].includes(route)){route=accountLanding();history.replaceState(null,'','#'+route)}
 if(!cartisSession&&route==='reset'){route='login';history.replaceState(null,'','#login')}
 const entry=['login','signup','forgot','setup','reset'].includes(route);document.body.classList.toggle('entry-mode',entry);
 if(entry){document.body.classList.remove('menu-open');$('#app').innerHTML=route==='setup'?profileSetup(false):route==='reset'?resetPasswordPage():accessPage(route);document.title=(route==='signup'?'Create account':route==='setup'?'Create profile':route==='forgot'?'Reset password':'Sign in')+' · Carrot';bindAccountForm(route);return true}
 if(route==='account'){$('#app').innerHTML=profileSetup(true);$('#crumb').textContent='Your profile';document.title='Your profile · Carrot';bindProfileForm(true);return true}
 $('.stable-label').textContent=cartisProfile?.stable||'Your stable';return false;
}
function accessPage(route){const signup=route==='signup',forgot=route==='forgot';return `<section class="entry-layout">${accountBrand()}<div class="entry-card"><h1>${signup?'Create your account':forgot?'Reset your password':'Welcome back'}</h1><p class="subtitle">${signup?'Secure your account first. Add your profile next.':forgot?'We’ll email you a link to choose a new password.':'Sign in to your account.'}</p>${!forgot?'<button type="button" class="btn google-access" id="google-signin" onclick="signInWithGoogle(this)"><span aria-hidden="true" class="google-mark">G</span>Continue with Google</button><div class="auth-divider"><span>or use email</span></div>':''}<form id="access-form" class="entry-form"><label class="field">Email address<input name="email" type="email" autocomplete="email" required maxlength="254" placeholder="you@example.com"></label>${forgot?'':`<label class="field">${signup?'Create password':'Password'}<input name="password" type="password" autocomplete="${signup?'new-password':'current-password'}" ${signup?'minlength="12" aria-describedby="password-hint"':''} maxlength="128" required placeholder="${signup?'At least 12 characters':'Your password'}"></label>${signup?'<p class="field-hint" id="password-hint">Use at least 12 characters.</p><label class="field">Confirm password<input name="confirmPassword" type="password" autocomplete="new-password" minlength="12" maxlength="128" required></label>':''}`}<button class="btn primary">${signup?'Create account':forgot?'Send reset link':'Sign in'}</button></form><p id="account-message" class="account-message" role="status" aria-live="polite"></p><p class="entry-switch">${signup?'Already have an account? <a href="#login">Sign in</a>':forgot?'<a href="#login">Back to sign in</a>':'New to Carrot? <a href="#signup">Create an account</a>'}</p>${!signup&&!forgot?'<p class="entry-switch"><a href="#forgot">Forgot password?</a></p>':''}<p class="entry-notice">${signup?'Confirm your email before creating your profile. With Google, use your Google account to authenticate.':'Your horses and stable records are private to your account.'}</p></div></section>`}
let accountOAuthBusy=false;
async function signInWithGoogle(button){
 if(accountOAuthBusy)return;accountOAuthBusy=true;button.disabled=true;accountMessage('Opening Google…');
 try{const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),8000);let settings;try{const response=await fetch(CARTIS_CLOUD.url+'/auth/v1/settings',{headers:{apikey:CARTIS_CLOUD.publishableKey},signal:controller.signal});if(!response.ok)throw Error('Authentication unavailable');settings=await response.json()}finally{clearTimeout(timer)}if(!settings.external?.google){accountMessage('Google sign-in is being connected. Please use email for now.',true);return}const {error}=await getCarrotClient().auth.signInWithOAuth({provider:'google',options:{redirectTo:authRedirect(),queryParams:{prompt:'select_account'}}});if(error)throw error}
 catch(error){accountMessage('Google sign-in could not start. Please try again later.',true)}
 finally{accountOAuthBusy=false;if(button.isConnected)button.disabled=false}
}
function accountLanding(){return cartisProfile?.complete?(cartisProfile.role==='Veterinarian'?'experts':'overview'):'setup'}
function profileSetup(edit){const p=cartisProfile||{},vet=p.role==='Veterinarian';return `<section class="${edit?'account-edit':'entry-layout'}">${edit?'':accountBrand()}<div class="entry-card"><h1>${edit?'Your profile':'Create your profile'}</h1><form id="profile-form" class="entry-form"><label class="field">Full name<input name="name" autocomplete="name" required maxlength="100" value="${esc(p.name||cartisSession?.name||'')}"></label><label class="field">Email address<input type="email" readonly value="${esc(cartisSession?.email||'')}"></label><label class="field">Your role<select name="role" onchange="accountRoleFields(this.value)">${['Ranch owner','Veterinarian','Stable owner','Stable manager','Rider','Trainer','Other'].map(v=>`<option ${p.role===v?'selected':''}>${v}</option>`).join('')}</select></label><label class="field"><span id="profile-organisation-label">${vet?'Practice / organisation (optional)':'Ranch / stable name'}</span><input name="stable" ${vet?'':'required'} maxlength="120" value="${esc(p.stable||'')}"></label><details class="quiet-form-section"><summary>Location <span>optional</span></summary><div class="profile-location"><label class="field">Country${countrySelect('country',p.country||'United States')}</label><label class="field">City / region<input name="city" maxlength="120" value="${esc(p.city||'')}"></label></div></details><p id="profile-role-note" class="field-hint">${vet?'Reviewer access requires independently verified veterinary credentials. A second reviewer uses a separate account.':'Your horses and care records stay private to your account.'}</p><p id="account-message" class="account-message" role="status"></p><div class="form-actions">${edit?'<button type="button" class="btn" onclick="appBack()">Cancel</button>':''}<button class="btn primary">${edit?'Save profile':'Continue'}</button></div></form></div></section>`}
function accountRoleFields(role){const vet=role==='Veterinarian',form=$('#profile-form');if(!form)return;form.querySelector('[name=stable]').required=!vet;$('#profile-organisation-label').textContent=vet?'Practice / organisation (optional)':'Ranch / stable name';$('#profile-role-note').textContent=vet?'Reviewer access requires independently verified veterinary credentials. A second reviewer uses a separate account.':'Your horses and care records stay private to your account.'}
function resetPasswordPage(){return `<section class="entry-layout">${accountBrand()}<div class="entry-card"><h1>Choose a new password</h1><form id="reset-form" class="entry-form"><label class="field">New password<input name="password" type="password" autocomplete="new-password" minlength="12" maxlength="128" required></label><button class="btn primary">Save password</button><p id="account-message" class="account-message" role="status"></p></form></div></section>`}
function bindAccountForm(route){
 if(route==='setup'){bindProfileForm(false);return}
 if(route==='reset'){$('#reset-form').onsubmit=async event=>{event.preventDefault();const button=event.target.querySelector('button');button.disabled=true;try{const {error}=await getCarrotClient().auth.updateUser({password:new FormData(event.target).get('password')});if(error)throw error;location.hash='overview';toast('Password updated')}catch(error){accountMessage(error.message,true)}finally{button.disabled=false}};return}
 $('#access-form').onsubmit=async event=>{
  event.preventDefault();const form=new FormData(event.target),email=String(form.get('email')).trim().toLowerCase(),button=event.target.querySelector('button');button.disabled=true;accountMessage('Please wait…');
  try{
   const client=getCarrotClient();
   if(route==='signup'){
    const password=String(form.get('password'));if(password.length<12)throw Error('Use a password with at least 12 characters.');if(password!==String(form.get('confirmPassword')))throw Error('The passwords do not match.');
    const {data,error}=await client.auth.signUp({email,password,options:{emailRedirectTo:authRedirect()}});if(error)throw error;
    if(data.session){await acceptAccount(data.session.user);location.hash='setup';render()}else{accountMessage('Check your email to confirm your account, then sign in.');button.textContent='Confirmation email sent'}
   }else if(route==='forgot'){
    const {error}=await client.auth.resetPasswordForEmail(email,{redirectTo:authRedirect()+'#reset'});if(error)throw error;accountMessage('If an account exists for this email, you’ll receive a password reset link.');
   }else{
    const {data,error}=await client.auth.signInWithPassword({email,password:String(form.get('password'))});if(error)throw error;await acceptAccount(data.user);location.hash=accountLanding();render();
   }
  }catch(error){accountMessage(error.message||'We couldn’t complete that request. Please try again.',true)}finally{if(button.isConnected)button.disabled=false}
 };
}
function bindProfileForm(edit){$('#profile-form').onsubmit=async event=>{event.preventDefault();const form=event.target,fields=Object.fromEntries(new FormData(form));if(!fields.name.trim()||fields.role!=='Veterinarian'&&!fields.stable.trim())return;const owner=cartisSession.id,epoch=workspaceEpoch,button=form.querySelector('button[type="submit"],button.primary');button.disabled=true;cartisProfile={name:fields.name.trim(),email:cartisSession.email,role:fields.role,stable:fields.stable.trim(),country:fields.country,city:fields.city.trim(),complete:true};try{await persistAsync();if(owner!==cartisSession?.id||epoch!==workspaceEpoch)return;if(edit&&typeof appBack==='function'){await appBack();toast('Profile saved')}else{history.replaceState(null,'',fields.role==='Veterinarian'?'#experts':'#overview');render()}}catch(error){if(owner===cartisSession?.id&&epoch===workspaceEpoch)accountMessage('Your profile could not be saved. Please retry.',true)}finally{if(button.isConnected)button.disabled=false}}}
async function acceptAccount(user){
 if(cartisSession?.id===user.id&&workspaceReady)return;
 const loading=++accountLoad;authReady=true;workspaceReady=false;accountFailure='';cartisSession={id:user.id,email:user.email};render();
 try{await loadAccountWorkspace(user);if(loading!==accountLoad)return;workspaceReady=true;render()}catch(error){if(loading!==accountLoad)return;accountFailure=error.message;workspaceReady=false;render();throw error}
}
async function refreshSignedInWorkspace(){workspaceReady=false;accountFailure='';render();try{const {data,error}=await getCarrotClient().auth.getUser();if(error||!data.user)throw Error('Please sign in again.');await loadAccountWorkspace(data.user);workspaceReady=true;render()}catch(error){accountFailure=error.message;render()}}
async function signOutDemo(force=false){
 if(!force&&saveGeneration>savedGeneration){openModal('Save before signing out',`<p class="subtitle">Your latest changes have not been saved yet.</p><div class="capture-actions"><button class="btn primary" onclick="saveAndSignOut()">Save & sign out</button><button class="btn" onclick="closeModal()">Stay signed in</button></div>`);return}
 const {error}=await getCarrotClient().auth.signOut();if(error)return toast('Sign out failed. Please retry.');accountLoad++;cartisSession=null;workspaceReady=false;clearWorkspaceMemory();authReady=true;closeModal();location.hash='login';render();
}
async function saveAndSignOut(){try{await flushWorkspaceSave();await signOutDemo(true)}catch{toast('Your changes could not be saved. You are still signed in.')}}
async function startCarrot(){
 const callbackError=new URLSearchParams(location.search).has('error')||new URLSearchParams(location.hash.slice(1)).has('error');if(callbackError)history.replaceState(null,'',authRedirect()+'#login');
 authReady=false;workspaceReady=false;accountFailure='';render();
 try{
  const client=getCarrotClient();
  if(!authSubscription){authSubscription=client.auth.onAuthStateChange((event,session)=>{setTimeout(async()=>{
   if(event==='SIGNED_OUT'){accountLoad++;cartisSession=null;workspaceReady=false;clearWorkspaceMemory();authReady=true;location.hash='login';render()}
   if(event==='PASSWORD_RECOVERY'){if(session){await acceptAccount(session.user);location.hash='reset';render()}}
   if(event==='SIGNED_IN'&&session&&cartisSession?.id!==session.user.id)acceptAccount(session.user).catch(()=>{});
  },0)}).data.subscription}
  const {data,error}=await client.auth.getUser();authReady=true;
  if(data.user&&!error){await acceptAccount(data.user)}else{cartisSession=null;clearWorkspaceMemory();render();if(callbackError)accountMessage('Sign-in was cancelled or could not be completed. Please try again.',true)}
 }catch(error){authReady=false;accountFailure=error.message;render()}
}
