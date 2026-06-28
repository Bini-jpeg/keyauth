const BG='#030c03',BG2='#081008',G='#00cc44',GB='#00ff55',GD='#006622',GDD='#003311',AMB='#cc8800',RED='#cc2200';
function clr(cv){const ctx=cv.getContext('2d');ctx.clearRect(0,0,cv.width,cv.height);ctx.fillStyle=BG;ctx.fillRect(0,0,cv.width,cv.height);return ctx;}
function hc(t){t=Math.max(0,Math.min(1,t));if(t<0.5){const f=t/0.5;return`rgb(0,${Math.round(50+f*154)},${Math.round(17+f*27)})`;}const f=(t-0.5)/0.5;return`rgb(${Math.round(f*204)},${Math.round(204-f*72)},${Math.round(68-f*68)})`;}

export function drawKeyboard(cv,dwellMap={}){
  const ctx=clr(cv);
  const rows=[['q','w','e','r','t','y','u','i','o','p'],['a','s','d','f','g','h','j','k','l'],['z','x','c','v','b','n','m']];
  const KW=27,KH=21,GAP=2,SX=6,SY=5;
  const vals=Object.values(dwellMap).filter(v=>v>0);
  const mn=vals.length?Math.min(...vals):0,mx=vals.length?Math.max(...vals):1;
  rows.forEach((row,ri)=>{
    const ox=ri*(KW/2+GAP/2);
    row.forEach((k,ci)=>{
      const x=SX+ox+ci*(KW+GAP),y=SY+ri*(KH+GAP);
      const d=dwellMap[k]||0,t=d>0?(d-mn)/Math.max(mx-mn,1):0;
      ctx.fillStyle=d>0?hc(t):BG2;ctx.strokeStyle=GDD;ctx.lineWidth=1;
      ctx.fillRect(x,y,KW,KH);ctx.strokeRect(x,y,KW,KH);
      ctx.fillStyle=t>0.65?'#000':GD;ctx.font='8px monospace';ctx.textAlign='center';ctx.textBaseline='middle';
      ctx.fillText(k.toUpperCase(),x+KW/2,y+KH/2-(d>0?3:0));
      if(d>0){ctx.fillStyle=t>0.65?'#000':'#444';ctx.font='7px monospace';ctx.fillText(Math.round(d)+'ms',x+KW/2,y+KH/2+6);}
    });
  });
  const sy=SY+3*(KH+GAP),sd=dwellMap[' ']||0,st=sd>0?(sd-mn)/Math.max(mx-mn,1):0;
  ctx.fillStyle=sd>0?hc(st):BG2;ctx.strokeStyle=GDD;ctx.fillRect(SX+42,sy,108,KH);ctx.strokeRect(SX+42,sy,108,KH);
  ctx.fillStyle=st>0.65?'#000':GD;ctx.font='8px monospace';ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.fillText('SPACE'+(sd>0?'  '+Math.round(sd)+'ms':''),SX+42+54,sy+KH/2);
}

export function drawRhythm(cv,flights=[],color=G){
  const ctx=clr(cv);const W=cv.width,H=cv.height;
  ctx.strokeStyle=GDD;ctx.lineWidth=1;ctx.setLineDash([2,4]);
  for(let i=1;i<4;i++){const y=H-i*(H/4);ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(W,y);ctx.stroke();}
  ctx.setLineDash([]);
  if(flights.length<2){ctx.fillStyle=GD;ctx.font='10px monospace';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText('START TYPING...',W/2,H/2);return;}
  const mx=Math.max(...flights,150);
  ctx.beginPath();ctx.strokeStyle=color;ctx.lineWidth=1.5;ctx.shadowColor=color;ctx.shadowBlur=5;
  flights.forEach((v,i)=>{const x=(i/(flights.length-1))*W,y=H-4-(v/mx)*(H-8);i===0?ctx.moveTo(x,y):ctx.lineTo(x,y);});
  ctx.stroke();ctx.shadowBlur=0;
  ctx.fillStyle=GD;ctx.font='8px monospace';ctx.textAlign='left';ctx.fillText('MAX '+Math.round(mx)+'ms',2,10);
}

export function drawConsistency(cv,samples=[]){
  const ctx=clr(cv);const W=cv.width,H=cv.height;
  if(!samples.length)return;
  const mx=Math.max(...samples.map(s=>s.wpm||0),60);
  const n=samples.length,bw=Math.max(3,(W-14)/n-2);
  samples.forEach((s,i)=>{
    const x=7+i*((W-14)/n),h=((s.wpm||0)/mx)*(H-18);
    ctx.fillStyle=G;ctx.shadowColor=G;ctx.shadowBlur=3;ctx.fillRect(x,H-h-12,bw,h);ctx.shadowBlur=0;
    ctx.fillStyle=GD;ctx.font='8px monospace';ctx.textAlign='center';ctx.fillText(i+1,x+bw/2,H-3);
  });
  ctx.fillStyle=GD;ctx.font='9px monospace';ctx.textAlign='left';ctx.fillText('WPM PER SAMPLE  MAX:'+Math.round(mx),2,10);
}

export function drawHistory(cv,history=[]){
  const ctx=clr(cv);const W=cv.width,H=cv.height;
  ctx.strokeStyle=GDD;ctx.setLineDash([2,4]);ctx.beginPath();ctx.moveTo(0,H/2);ctx.lineTo(W,H/2);ctx.stroke();ctx.setLineDash([]);
  ctx.fillStyle=GD;ctx.font='8px monospace';ctx.textAlign='right';
  ctx.fillText('100%',W-2,10);ctx.fillText('50%',W-2,H/2+4);ctx.fillText('0%',W-2,H-4);
  if(!history.length){ctx.fillStyle=GD;ctx.textAlign='center';ctx.font='10px monospace';ctx.fillText('NO ATTEMPTS YET',W/2,H/2-8);return;}
  const n=history.length;
  if(n>1){ctx.beginPath();ctx.strokeStyle='rgba(0,102,34,.4)';ctx.lineWidth=1;
    history.forEach((a,i)=>{const x=7+(i/(n-1))*(W-14),y=H-7-(a.confidence/100)*(H-14);i===0?ctx.moveTo(x,y):ctx.lineTo(x,y);});ctx.stroke();}
  history.forEach((a,i)=>{
    const x=7+(i/Math.max(n-1,1))*(W-14),y=H-7-(a.confidence/100)*(H-14);
    const c=a.accepted?GB:RED;ctx.beginPath();ctx.arc(x,y,4,0,Math.PI*2);
    ctx.fillStyle=c;ctx.shadowColor=c;ctx.shadowBlur=6;ctx.fill();ctx.shadowBlur=0;
  });
}

export function drawDNA(cv,allSeqs=[]){
  const ctx=clr(cv);const W=cv.width,H=cv.height;
  if(!allSeqs.length){ctx.fillStyle=GD;ctx.font='10px monospace';ctx.textAlign='center';ctx.fillText('ENROLL SAMPLES TO SEE TYPING DNA',W/2,H/2);return;}
  const mxL=Math.max(...allSeqs.map(s=>s.length));
  const allV=allSeqs.flat().filter(v=>v>0);const mxV=allV.length?Math.max(...allV):1;
  allSeqs.forEach((seq,idx)=>{
    const alpha=0.28+(idx/allSeqs.length)*0.55;
    ctx.strokeStyle=`rgba(0,${Math.round(150+idx*9)},${Math.round(40+idx*6)},${alpha})`;
    ctx.lineWidth=1;ctx.beginPath();
    seq.forEach((v,i)=>{const x=4+(i/(mxL-1))*(W-8),y=H-4-((v||0)/mxV)*(H-8);i===0?ctx.moveTo(x,y):ctx.lineTo(x,y);});
    ctx.stroke();
  });
  ctx.fillStyle=GD;ctx.font='9px monospace';ctx.textAlign='left';ctx.fillText(allSeqs.length+' SESSIONS',2,H-4);
}

export function drawDigraphs(cv,map={}){
  const ctx=clr(cv);const W=cv.width,H=cv.height;
  const entries=Object.entries(map).filter(([k])=>k.length===2&&!/Shift|Back|Enter|Meta|Alt|Ctrl/.test(k))
    .sort((a,b)=>b[1]-a[1]).slice(0,14);
  if(!entries.length){ctx.fillStyle=GD;ctx.font='10px monospace';ctx.textAlign='center';ctx.fillText('NO DATA',W/2,H/2);return;}
  const mxV=entries[0][1],bh=(H-18)/entries.length;
  entries.forEach(([dg,val],i)=>{
    const y=12+i*bh,bw=(val/mxV)*(W-78);
    ctx.fillStyle=G;ctx.shadowColor=G;ctx.shadowBlur=2;ctx.fillRect(54,y+1,bw,bh-3);ctx.shadowBlur=0;
    ctx.fillStyle=GD;ctx.font='9px monospace';ctx.textAlign='right';ctx.fillText(dg.replace(' ','_'),48,y+bh/2+3);
    ctx.fillStyle=GDD;ctx.textAlign='left';ctx.fillText(Math.round(val)+'ms',58+bw+2,y+bh/2+3);
  });
  ctx.fillStyle=GD;ctx.font='9px monospace';ctx.textAlign='left';ctx.fillText('DIGRAPH FLIGHT TIMES',2,10);
}

export function drawHistogram(cv,values=[],label=''){
  const ctx=clr(cv);const W=cv.width,H=cv.height;
  if(!values.length)return;
  const mn=Math.min(...values),mx=Math.max(...values);
  const B=16,counts=new Array(B).fill(0);
  values.forEach(v=>{const b=Math.min(B-1,Math.floor(((v-mn)/(mx-mn+1))*B));counts[b]++;});
  const mc=Math.max(...counts);const bw=(W-14)/B;
  counts.forEach((c,i)=>{const x=7+i*bw,h=(c/mc)*(H-24);ctx.fillStyle=hc(i/B);ctx.fillRect(x,H-h-14,bw-1,h);});
  ctx.fillStyle=GD;ctx.font='9px monospace';ctx.textAlign='left';
  ctx.fillText(label+'  '+Math.round(mn)+'-'+Math.round(mx)+'ms',2,H-4);
}
