import { KeystrokeCapture } from './keystroke-capture.js';
import * as API from './api.js';
import * as Viz from './visualizer.js';

// ── State ──────────────────────────────────────────────────
const S={username:null,phrase:'',phraseIndex:0,authPhrase:'',
  nSamples:0,modelTrained:false,sensitivity:2.5,
  enrollSamples:[],allDwells:{},allFlights:{},authHistory:[]};

// ── DOM ────────────────────────────────────────────────────
const $=id=>document.getElementById(id);

// ── Helpers ────────────────────────────────────────────────
function setStatus(m){$('status-msg').textContent=m;}
function mergeMap(t,s){for(const[k,v]of Object.entries(s))(t[k]=t[k]||[]).push(v);}
function meanMap(o){const r={};for(const[k,vs]of Object.entries(o))r[k]=vs.reduce((a,b)=>a+b,0)/vs.length;return r;}
function renderPhrase(el,phrase,typed=''){
  el.innerHTML='';[...phrase].forEach((ch,i)=>{
    const sp=document.createElement('span');sp.className='pc';sp.textContent=ch;
    if(i<typed.length)sp.classList.add(typed[i]===ch?'ok':'bad');
    else if(i===typed.length)sp.classList.add('cur');
    el.appendChild(sp);
  });
}

// ── Clock ──────────────────────────────────────────────────
setInterval(()=>$('status-clock').textContent=new Date().toLocaleTimeString('en-GB',{hour12:false}),1000);

// ── Boot sequence ──────────────────────────────────────────
const BOOT=[
  '╔══════════════════════════════════════════════════════╗',
  '║                Keycheck Authentication               ║',
  '║                MAD Z-Score Model                     ║',
  '╚══════════════════════════════════════════════════════╝',
  'CONNECTING TO SERVER..... ',
];

async function runBoot(){
  const el=$('boot-text'); el.textContent='';
  for(let i=0;i<BOOT.length;i++){await delay(i<4?55:80);el.textContent+=BOOT[i]+'\n';}
  let online=false;
  try{await API.getPhrase(0);online=true;}catch(_){}
  el.textContent+=(online?'CONNECTED\n':'FAILED\n');
  $('tb-status').textContent=online?'■ ONLINE':'■ OFFLINE';
  $('tb-status').className=online?'s-on':'s-off';
  if(!online){el.textContent+='\nERROR: Backend not running.\nRUN:   cd backend && pip install -r requirements.txt && python main.py\n';return;}
  el.textContent+='\nLOGIN REQUIRED\n\n';
  $('login-line').classList.remove('hidden');
  $('username-input').focus();
  setStatus('ENTER USERNAME AND PRESS ENTER');
}

function delay(ms){return new Promise(r=>setTimeout(r,ms));}
runBoot();

// ── Login ──────────────────────────────────────────────────
$('username-input').addEventListener('keydown',async e=>{
  if(e.key!=='Enter')return;
  const u=$('username-input').value.trim();if(!u)return;
  try{
    setStatus('LOADING USER PROFILE...');
    const[user,pd,apd]=await Promise.all([API.getUser(u),API.getPhrase(0),API.getAuthPhrase()]);
    S.username=u;S.nSamples=user.n_samples;S.modelTrained=user.model_trained;
    S.phrase=pd.text;S.phraseIndex=0;
    S.authPhrase=apd.text;
    applyPhrase(pd);
    $('tb-user').textContent=u.toUpperCase();
    $('auth-user-lbl').textContent=u.toUpperCase();
    $('screen-boot').classList.add('hidden');
    $('screen-main').classList.remove('hidden');
    updateEnrollUI();showTab('enroll');
    setStatus(S.modelTrained?'MODEL LOADED — GO TO [F2] AUTHENTICATE':`NEED ${Math.max(0,8-S.nSamples)} MORE SAMPLES TO TRAIN`);
  }catch(err){$('login-err').textContent='> ERROR: '+err.message;$('login-err').classList.remove('hidden');}
});

$('btn-logout').addEventListener('click',()=>{
  Object.assign(S,{username:null,nSamples:0,modelTrained:false,enrollSamples:[],allDwells:{},allFlights:{},authHistory:[]});
  $('screen-main').classList.add('hidden');$('screen-boot').classList.remove('hidden');
  $('username-input').value='';$('login-err').classList.add('hidden');$('boot-text').textContent='';runBoot();
});

// ── Tabs ────────────────────────────────────────────────────
function showTab(name){
  document.querySelectorAll('.tab-btn').forEach(b=>b.classList.toggle('active',b.dataset.tab===name));
  document.querySelectorAll('.tab').forEach(p=>{p.classList.toggle('hidden',!p.id.endsWith(name));p.classList.toggle('active',p.id.endsWith(name));});
  if(name==='analyze')renderAnalyze();
  if(name==='auth'){loadAuthHistory();renderPhrase($('auth-phrase-box'),S.authPhrase);if(!authCap&&S.modelTrained)startAuthCap();}
}
document.querySelectorAll('.tab-btn').forEach(b=>b.addEventListener('click',()=>showTab(b.dataset.tab)));

// ── Phrases ────────────────────────────────────────────────
function applyPhrase(pd){
  S.phrase=pd.text;S.phraseIndex=pd.index;
  renderPhrase($('phrase-box'),S.phrase);
  $('focus-label').textContent=pd.focus?'FOCUS: '+pd.focus.toUpperCase():'';
  $('chip-list').innerHTML=(pd.targets||[]).map(d=>`<span class="chip">${d}</span>`).join('');
  $('target-chips').classList.remove('hidden');
  $('sample-badge').textContent=`SAMPLE ${S.nSamples+1}/8`;
}

// ── Enroll ──────────────────────────────────────────────────
let enrollCap=null;

function updateEnrollUI(){
  const n=S.nSamples,m=8;
  $('sample-badge').textContent=`SAMPLE ${n+1}/${m}`;
  $('enroll-bar').style.width=Math.min(100,n/m*100)+'%';
  $('prog-lbl').textContent=`${n} / ${m}`;
  if(n>=m||S.modelTrained)$('train-box').classList.remove('hidden');
  if(S.modelTrained){$('train-msg').textContent=`MODEL ACTIVE — ${n} samples. Retrain to update.`;$('train-btn').textContent='> RETRAIN MODEL';}
}

function startEnrollCap(){
  if(enrollCap)return;
  enrollCap=new KeystrokeCapture($('enroll-ta'));
  enrollCap.onUpdate=stats=>{
    if(!stats)return;
    $('lv-wpm').textContent=stats.wpm||'--';$('lv-acc').textContent=stats.accuracy!=null?stats.accuracy:'--';
    $('lv-dwell').textContent=stats.avgDwell||'--';$('lv-flight').textContent=stats.avgFlight||'--';
    Viz.drawRhythm($('cv-rhythm'),stats.flight);
    Viz.drawKeyboard($('cv-kb'),enrollCap.getKeyDwells());
    renderPhrase($('phrase-box'),S.phrase,$('enroll-ta').value);
  };
  enrollCap.start();
}

$('enroll-ta').addEventListener('focus',startEnrollCap);
$('enroll-ta').addEventListener('input',async()=>{
  renderPhrase($('phrase-box'),S.phrase,$('enroll-ta').value);
  if($('enroll-ta').value.length>=S.phrase.length)await submitSample();
});

async function submitSample(){
  if(!enrollCap)return;
  const events=enrollCap.stop();enrollCap=null;
  if(events.length<8){$('enroll-ta').value='';setTimeout(startEnrollCap,300);return;}
  try{
    setStatus('SAVING SAMPLE...');
    const res=await API.submitSample(S.username,S.phraseIndex,events);
    S.nSamples=res.n_samples;
    // local viz
    const tmp=new KeystrokeCapture(null);tmp.events=events;
    const stats=tmp.getStats();
    if(stats){S.enrollSamples.push(stats);mergeMap(S.allDwells,tmp.getKeyDwells());mergeMap(S.allFlights,tmp.getDigraphFlights());}
    Viz.drawConsistency($('cv-con'),S.enrollSamples);
    // next phrase
    const pd=await API.getPhrase(S.nSamples);applyPhrase(pd);
    $('enroll-ta').value='';updateEnrollUI();
    const left=Math.max(0,8-S.nSamples);
    setStatus(left>0?`SAMPLE SAVED — ${left} MORE TO GO`:'SAMPLES COLLECTED — TRAIN MODEL BELOW');
    setTimeout(startEnrollCap,400);
  }catch(err){setStatus('ERROR: '+err.message);$('enroll-ta').value='';setTimeout(startEnrollCap,400);}
}

$('train-btn').addEventListener('click',async()=>{
  $('train-btn').disabled=true;$('train-btn').textContent='> TRAINING...';$('train-fb').textContent='';
  try{
    const res=await API.trainModel(S.username);
    S.modelTrained=true;
    $('train-btn').textContent='> MODEL TRAINED';$('train-btn').disabled=false;
    $('train-fb').textContent=`OK — ${res.n_samples} SAMPLES — AVG SCORE: ${res.avg_train_score}σ`;
    setStatus('MODEL READY — GO TO [F2] AUTHENTICATE');
    setTimeout(()=>showTab('auth'),1200);
  }catch(err){$('train-btn').disabled=false;$('train-btn').textContent='> TRAIN MODEL';$('train-fb').textContent='ERROR: '+err.message;}
});

// ── Auth ────────────────────────────────────────────────────
let authCap=null;

// Sensitivity slider
$('sens-slider').addEventListener('input',function(){
  S.sensitivity=parseFloat(this.value);
  $('sens-val').textContent=S.sensitivity.toFixed(1)+'σ';
});

function startAuthCap(){
  if(authCap)return;
  authCap=new KeystrokeCapture($('auth-ta'));
  authCap.onUpdate=stats=>{
    if(!stats)return;
    Viz.drawRhythm($('cv-auth-rhythm'),stats.flight,AMB);
    renderPhrase($('auth-phrase-box'),S.authPhrase,$('auth-ta').value);
  };
  authCap.start();
  $('auth-ta').disabled=false;$('auth-ta').value='';
  $('auth-result').classList.add('hidden');
  $('auth-again').classList.add('hidden');$('auth-reset').classList.add('hidden');
  renderPhrase($('auth-phrase-box'),S.authPhrase);
}

const AMB='#cc8800';
$('auth-ta').addEventListener('focus',()=>{if(!authCap)startAuthCap();});
$('auth-ta').addEventListener('input',async()=>{
  renderPhrase($('auth-phrase-box'),S.authPhrase,$('auth-ta').value);
  if($('auth-ta').value.length>=S.authPhrase.length)await runAuth();
});

async function runAuth(){
  if(!authCap)return;
  const events=authCap.stop();authCap=null;
  $('auth-ta').disabled=true;
  setStatus('ANALYSING KEYSTROKE SIGNATURE...');
  try{
    const res=await API.authenticate(S.username,events,S.sensitivity);
    showResult(res);
    S.authHistory.unshift({...res,timestamp:new Date().toISOString()});
    Viz.drawHistory($('cv-hist'),S.authHistory);updateAuthStats();
  }catch(err){setStatus('AUTH ERROR: '+err.message);$('auth-again').classList.remove('hidden');}
}

function showResult(res){
  const ok=res.accepted,el=$('auth-result');
  el.classList.remove('hidden','ok','fail');el.classList.add(ok?'ok':'fail');
  $('result-icon').textContent=ok?'[OK]':'[FAIL]';
  $('result-icon').style.color=ok?'#00ff55':'#cc2200';
  $('result-verdict').textContent=ok?'IDENTITY VERIFIED':'IDENTITY REJECTED';
  $('result-verdict').style.color=ok?'#00ff55':'#cc2200';
  $('result-conf').textContent=`score=${res.score}σ  threshold=${res.threshold}σ`;
  $('conf-fill').style.width=res.confidence+'%';
  $('conf-fill').style.background=ok?'#00cc44':'#cc2200';
  $('conf-pct').textContent=res.confidence.toFixed(1)+'%';
  // Per-feature breakdown
  const fg=$('feat-grid');fg.innerHTML='';
  const LABELS={'mean_dwell_ms':'DWELL μ','cv_dwell':'DWELL CV','mean_flight_ms':'FLIGHT μ','cv_flight':'FLIGHT CV','flight_dwell_ratio':'FD RATIO','wpm':'WPM'};
  if(res.per_feature_z){
    for(const[k,z] of Object.entries(res.per_feature_z)){
      const pct=Math.min(100,z/5*100);
      const col=z<1.5?'#00cc44':z<2.5?'#cc8800':'#cc2200';
      fg.innerHTML+=`<div class="feat-cell"><div class="feat-name">${LABELS[k]||k}</div><div class="feat-bar-wrap"><div class="feat-bar" style="width:${pct}%;background:${col}"></div></div><span class="feat-z" style="color:${col}">${z.toFixed(2)}σ</span></div>`;
    }
  }
  $('auth-again').classList.remove('hidden');$('auth-reset').classList.remove('hidden');
  setStatus(ok?`VERIFIED — score ${res.score}σ < ${res.threshold}σ threshold`:`REJECTED — score ${res.score}σ exceeds ${res.threshold}σ threshold — try adjusting sensitivity`);
}

$('auth-again').addEventListener('click',startAuthCap);
$('auth-reset').addEventListener('click',async()=>{
  if(!confirm(`RESET all data for "${S.username}"?`))return;
  await API.resetUser(S.username);
  Object.assign(S,{nSamples:0,modelTrained:false,enrollSamples:[],allDwells:{},allFlights:{},authHistory:[]});
  updateEnrollUI();$('train-box').classList.add('hidden');showTab('enroll');setStatus('PROFILE RESET');
});

async function loadAuthHistory(){
  try{const d=await API.getHistory(S.username);S.authHistory=d.history||[];Viz.drawHistory($('cv-hist'),S.authHistory);updateAuthStats();}catch(_){}
}

function updateAuthStats(){
  const h=S.authHistory,n=h.length,acc=h.filter(a=>a.accepted).length;
  $('ms-tot').textContent=n;$('ms-acc').textContent=acc;$('ms-rej').textContent=n-acc;
  $('ms-rate').textContent=n?Math.round(acc/n*100)+'%':'--';
}

// ── Analyze ────────────────────────────────────────────────
function renderAnalyze(){
  Viz.drawKeyboard($('cv-akb'),meanMap(S.allDwells));
  Viz.drawDigraphs($('cv-dig'),meanMap(S.allFlights));
  const dna=S.enrollSamples.map(s=>[...(s.dwell||[]),...(s.flight||[])]);
  Viz.drawDNA($('cv-dna'),dna);
  Viz.drawHistogram($('cv-dh'),Object.values(S.allDwells).flat(),'DWELL');
  Viz.drawHistogram($('cv-fh'),Object.values(S.allFlights).flat(),'FLIGHT');
}
