/* Belles Creators · registratiepagina voor uitgenodigde teamleden.
   De uitnodigingsmail (Supabase Auth → Invite user) linkt naar
   /registreren.html?token_hash=…&type=invite  (aanbevolen template)  of de standaardlink met #access_token.
   Stap 1: eigen wachtwoord kiezen. Stap 2: eigen PIN van 4 cijfers. Daarna naar het atelier,
   waar de Gouden glans speelt (de login is dan gebeurd). */
(function(){
'use strict';
const CLOUD=window.BCCloud;
const app=document.getElementById('app');
const REG_KEY='bc_reg_uid';
const ROLE={owner:'Architect',admin:'Admin',planner:'Wedding coordinator',stylist:'Styliste',decoration:'Decoratie-meesteres',service:'Service manager',catering:'Service manager',partners:'Vendor Manager'};
const s={phase:'boot',err:'',busy:false,pin:'',pin1:'',email:'',showPw:false};
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const first=()=>String(CLOUD&&CLOUD.profile&&CLOUD.profile.name||'').split(' ')[0];
const logo='<img class="reg-logo" src="./assets/img/monogram.png" alt="BC · Created once. Remembered forever.">';
const err=()=>s.err?`<p class="reg-err" role="alert">${esc(s.err)}</p>`:'';
const steps=n=>`<div class="reg-steps" aria-label="Stap ${n} van 2"><span>Stap ${n} van 2</span><i class="on"></i><i class="${n>1?'on':''}"></i></div>`;

function strength(pw){let n=0;if(pw.length>=10)n++;if(pw.length>=14)n++;if(/[a-z]/.test(pw)&&/[A-Z]/.test(pw))n++;if(/\d/.test(pw))n++;if(/[^A-Za-z0-9]/.test(pw))n++;return Math.min(100,n*20);}

function view(){
  if(s.phase==='boot')return `${logo}<p class="muted">Je uitnodiging wordt gecontroleerd…</p>`;
  if(s.phase==='invalid')return `${logo}<section class="reg-card"><span class="script">Oh là là</span><h1>Deze link werkt niet meer</h1>
<p class="muted">${esc(s.err||'De uitnodiging is verlopen of werd al gebruikt.')} Vraag Tyna om je opnieuw uit te nodigen: je krijgt dan meteen een nieuwe mail.</p>
<a class="bc-btn ghost" href="./atelier.html">Ik heb al een account: inloggen</a></section>`;
  if(s.phase==='notsetup')return `${logo}<section class="reg-card"><h1>Nog even geduld</h1><p class="muted">De registratie is nog niet beschikbaar. Probeer het later opnieuw.</p></section>`;
  const p=CLOUD.profile;
  const role=`<span class="bc-pill gold">${esc(ROLE[p&&p.role]||'Team')}</span>`;
  if(s.phase==='password')return `${logo}<section class="reg-card">${steps(1)}
<div><span class="script">Bienvenue${first()?',':''}</span><h1>${first()?esc(first()):'Welkom in het team'}</h1></div>
<p class="muted" style="margin:0">Je bent uitgenodigd in het atelier van Belles Creators als ${role}. Kies een wachtwoord om je account te activeren.</p>
<form onsubmit="BCReg.savePw(event)" novalidate>
<label class="bc-field"><span>E-mail</span><input type="email" value="${esc(s.email)}" autocomplete="username" readonly></label>
<label class="bc-field"><span>Wachtwoord</span><div class="reg-pw"><input id="pw" type="${s.showPw?'text':'password'}" name="pw" autocomplete="new-password" required minlength="10" maxlength="128" oninput="BCReg.meter(this.value)"><button type="button" onclick="BCReg.togglePw()" aria-label="Wachtwoord ${s.showPw?'verbergen':'tonen'}">${s.showPw?'Verberg':'Toon'}</button></div></label>
<div class="reg-meter" aria-hidden="true"><b id="meter"></b></div>
<p class="reg-hint">Minstens 10 tekens. Een korte zin werkt goed, bv. <i>Rozen-in-de-zomer-2027</i>.</p>
<label class="bc-field"><span>Herhaal wachtwoord</span><input type="${s.showPw?'text':'password'}" name="pw2" autocomplete="new-password" required minlength="10" maxlength="128"></label>
${err()}<button class="bc-btn" type="submit" ${s.busy?'disabled':''}>${s.busy?'Bezig…':'Wachtwoord opslaan'}</button></form></section>
<p class="reg-foot">Alleen voor het Belles Creators-team. Created once. Remembered forever.</p>`;
  if(s.phase==='pin'){const confirm=!!s.pin1;return `${logo}<section class="reg-card">${steps(2)}
<div><span class="script">Presque fini</span><h1>${confirm?'Herhaal je PIN':'Kies je PIN'}</h1></div>
<p class="muted" style="margin:0">${confirm?'Typ dezelfde 4 cijfers nog eens.':'Met deze 4 cijfers open je het atelier de volgende keren snel op dit toestel.'}</p>
<div class="bc-dots ${s.err?'err':''}" aria-live="polite" aria-label="${s.pin.length} van 4 cijfers">${[0,1,2,3].map(i=>`<i class="${i<s.pin.length?'on':''}"></i>`).join('')}</div>${err()}
<div class="bc-pad">${['1','2','3','4','5','6','7','8','9'].map(k=>`<button type="button" onclick="BCReg.key('${k}')" ${s.busy?'disabled':''}>${k}</button>`).join('')}<span></span><button type="button" onclick="BCReg.key('0')" ${s.busy?'disabled':''}>0</button><button type="button" class="txt" onclick="BCReg.key('del')" aria-label="Wissen">Wis</button></div>
</section>`;}
  return `${logo}<section class="reg-card"><span class="script">Merci</span><h1>Je account is klaar</h1><p class="muted">Het atelier wordt geopend…</p></section>`;
}
function render(){app.innerHTML=`<div class="reg-box">${view()}</div>`;if(s.phase==='password'){const i=document.getElementById('pw');if(i&&!s.busy&&document.activeElement===document.body)i.focus();}}

function cleanUrl(){try{history.replaceState(null,'',location.pathname);}catch(e){}}
function done(){
  s.phase='done';render();
  try{sessionStorage.removeItem(REG_KEY);}catch(e){}
  CLOUD.unlock();CLOUD.introOnce();
  setTimeout(()=>location.replace('./atelier.html'),900);
}
async function afterSession(){
  if(!CLOUD.profile){s.phase='invalid';s.err='Dit account is niet (meer) actief.';render();return;}
  s.email=await CLOUD.currentEmail();
  try{sessionStorage.setItem(REG_KEY,CLOUD.profile.id);}catch(e){}
  s.phase='password';render();
}

window.BCReg={
  meter(v){const b=document.getElementById('meter');if(b)b.style.width=strength(v)+'%';},
  togglePw(){const f=document.querySelector('.reg form');const a=f&&f.pw.value,b=f&&f.pw2.value;s.showPw=!s.showPw;render();const g=document.querySelector('.reg form');if(g){g.pw.value=a||'';g.pw2.value=b||'';BCReg.meter(a||'');}},
  async savePw(e){
    e.preventDefault();const f=new FormData(e.target),a=String(f.get('pw')||''),b=String(f.get('pw2')||'');
    if(a.length<10){s.err='Je wachtwoord moet minstens 10 tekens hebben.';render();return;}
    if(a!==b){s.err='De twee wachtwoorden zijn niet gelijk.';render();return;}
    s.err='';s.busy=true;render();
    try{await CLOUD.updatePassword(a);s.busy=false;
      if(await CLOUD.hasPin()){done();return;}
      s.phase='pin';s.pin='';s.pin1='';render();
    }catch(x){s.busy=false;s.err=/different from the old|same password/i.test(x.message)?'Kies een ander wachtwoord dan je vorige.':/weak|short|characters/i.test(x.message)?'Dit wachtwoord is te zwak. Maak het langer.':x.message;render();}
  },
  async key(k){
    if(s.busy)return;
    if(k==='del'){s.pin=s.pin.slice(0,-1);s.err='';render();return;}
    if(s.pin.length>=4)return;s.pin+=k;s.err='';render();
    if(s.pin.length<4)return;
    if(!s.pin1){s.pin1=s.pin;s.pin='';setTimeout(render,120);return;}
    if(s.pin!==s.pin1){s.pin='';s.pin1='';s.err='De PIN-codes waren niet gelijk. Kies opnieuw.';render();return;}
    s.busy=true;render();
    try{await CLOUD.setPin(s.pin);s.busy=false;done();}catch(x){s.busy=false;s.pin='';s.pin1='';s.err=x.message;render();}
  }
};

async function boot(){
  if(!CLOUD||!CLOUD.enabled){s.phase='notsetup';render();return;}
  const q=new URLSearchParams(location.search);
  const tokenHash=q.get('token_hash'),type=q.get('type')||'invite';
  const hashErr=new URLSearchParams(location.hash.replace(/^#/,'')).get('error_description');
  const hashLink=/access_token=/.test(location.hash); // supabase-js clears the hash while reading it
  try{
    await CLOUD.init(); // also picks up the default #access_token link
    if(tokenHash){
      let mine='';try{mine=sessionStorage.getItem(REG_KEY)||'';}catch(e){}
      try{await CLOUD.acceptInvite(tokenHash,type);}
      catch(x){
        // A reload after the link was already used in this tab: carry on with that same session.
        if(!(mine&&CLOUD.profile&&CLOUD.profile.id===mine))throw x;
      }
    }else if(hashErr){throw new Error('Deze uitnodiging is verlopen of al gebruikt.');}
    else if(!hashLink){
      let mine='';try{mine=sessionStorage.getItem(REG_KEY)||'';}catch(e){}
      if(!(mine&&CLOUD.profile&&CLOUD.profile.id===mine))throw new Error('Open deze pagina via de link in je uitnodigingsmail.');
    }
    cleanUrl();
    await afterSession();
  }catch(x){cleanUrl();s.phase='invalid';s.err=x.message;render();}
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot);else boot();
})();
