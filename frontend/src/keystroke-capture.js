export class KeystrokeCapture {
  constructor(el){this.el=el;this.events=[];this.t0=null;this.onUpdate=null;
    this._kd=e=>this._push(e.key,'down');this._ku=e=>this._push(e.key,'up')}
  start(){this.events=[];this.t0=performance.now();
    this.el.addEventListener('keydown',this._kd);this.el.addEventListener('keyup',this._ku)}
  stop(){this.el.removeEventListener('keydown',this._kd);this.el.removeEventListener('keyup',this._ku);return[...this.events]}
  _push(key,type){
    this.events.push({key,type,timestamp:performance.now()-this.t0});
    if(this.onUpdate)this.onUpdate(this._stats());
  }
  _stats(){
    const evs=this.events;if(evs.length<4)return null;
    const dn={};const dw=[],fl=[];let lu=null,chars=0,backs=0;
    for(const e of evs){
      if(e.type==='down'){dn[e.key]=e.timestamp;if(e.key==='Backspace')backs++;else chars++;if(lu!==null)fl.push(Math.max(0,e.timestamp-lu));}
      else if(dn[e.key]!==undefined){dw.push(Math.max(0,e.timestamp-dn[e.key]));lu=e.timestamp;}
    }
    const t=evs[evs.length-1].timestamp,avg=a=>a.length?Math.round(a.reduce((s,v)=>s+v,0)/a.length):0;
    return{dwell:dw,flight:fl,wpm:Math.round((chars/5)/(t/60000)),accuracy:Math.max(0,Math.round((1-backs/Math.max(chars,1))*100)),avgDwell:avg(dw),avgFlight:avg(fl)};
  }
  getKeyDwells(){
    const dn={},out={};
    for(const e of this.events){if(e.type==='down')dn[e.key]=e.timestamp;else if(dn[e.key]!==undefined)(out[e.key]=out[e.key]||[]).push(e.timestamp-dn[e.key]);}
    const r={};for(const[k,vs]of Object.entries(out))r[k]=vs.reduce((a,b)=>a+b,0)/vs.length;return r;
  }
  getDigraphFlights(){
    const out={};let lk=null,lu=null;
    for(const e of this.events){
      if(e.type==='down'){if(lk&&lu!==null)(out[lk+e.key]=out[lk+e.key]||[]).push(Math.max(0,e.timestamp-lu));}
      else{lk=e.key;lu=e.timestamp;}
    }
    const r={};for(const[d,vs]of Object.entries(out))r[d]=vs.reduce((a,b)=>a+b,0)/vs.length;return r;
  }
  getStats(){return this._stats();}
}
