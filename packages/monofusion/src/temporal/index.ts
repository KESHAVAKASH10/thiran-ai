import {IntegrityEngine,type IntegrityReason} from '../integrity';
import type {PoseObservation,TemporalResult,Landmark} from '../types';
const observed=(l:Landmark|undefined):l is Landmark=>!!l&&l.visibility>=.5&&l.presence>=.5&&[l.x,l.y,l.z].every(Number.isFinite);
export class OneEuroFilter {
 private value?:number; private raw?:number; private derivative=0; private time?:number;
 constructor(public minCutoff=1,public beta=.03,public derivativeCutoff=1){if(![minCutoff,beta,derivativeCutoff].every(Number.isFinite)||minCutoff<=0||derivativeCutoff<=0||beta<0)throw Error('Invalid filter settings');}
 reset(){this.value=undefined;this.raw=undefined;this.time=undefined;this.derivative=0;}
 filter(x:number,t:number){if(!Number.isFinite(x)||!Number.isFinite(t))throw Error('Non-finite filter input');if(this.time===undefined||this.value===undefined){this.time=t;this.raw=x;return this.value=x;}const dt=(t-this.time)/1000;if(dt<=0)return this.value;const alpha=(c:number)=>1/(1+1/(2*Math.PI*c*dt));const d=(x-this.raw!)/dt;this.derivative+=alpha(this.derivativeCutoff)*(d-this.derivative);this.value+=alpha(this.minCutoff+this.beta*Math.abs(this.derivative))*(x-this.value);this.raw=x;this.time=t;return this.value;}
}
export class TemporalEngine {
 private previous?:PoseObservation; private filters:OneEuroFilter[][]=[];private integrity:IntegrityEngine;public lastIntegrityReasons:IntegrityReason[]=[];
 constructor(public maxGapMs=250){this.integrity=new IntegrityEngine(maxGapMs);}
 reset(){this.previous=undefined;this.filters=[];this.integrity.reset();this.lastIntegrityReasons=[];}
 process(raw:PoseObservation):TemporalResult {
 const p=this.previous;const integrity=this.integrity.inspect(raw);this.lastIntegrityReasons=integrity.reasons;const reasons=[...integrity.reasonCodes];
 if(raw.landmarks.some(l=>![l.x,l.y,l.z,l.visibility,l.presence].every(Number.isFinite)||l.visibility<0||l.visibility>1||l.presence<0||l.presence>1)){reasons.push('INVALID_COORDINATE');this.lastIntegrityReasons.push({code:'INVALID_COORDINATE',timestampMs:Number.isFinite(raw.timestampMs)?raw.timestampMs:null,previousTimestampMs:p?.timestampMs??null});}
 const continuous=reasons.length===0;if(!continuous)this.filters=[];const accepted=integrity.accepted&&!reasons.includes('INVALID_COORDINATE'); const landmarks=raw.landmarks.map((l,i)=>{if(!observed(l)||!accepted){this.filters[i]=[];return {...l};}const f=this.filters[i]??=[];return {...l,x:(f[0]??=new OneEuroFilter()).filter(l.x,raw.timestampMs),y:(f[1]??=new OneEuroFilter()).filter(l.y,raw.timestampMs),z:(f[2]??=new OneEuroFilter()).filter(l.z,raw.timestampMs)};});
 // Image-width/height normalized coordinate displacement per second, not physical speed.
 const velocities=raw.landmarks.map((l,i)=>p&&continuous&&observed(l)&&observed(p.landmarks[i])&&raw.timestampMs>p.timestampMs?Math.hypot(l.x-p.landmarks[i].x,l.y-p.landmarks[i].y)/((raw.timestampMs-p.timestampMs)/1000):null);
 if(accepted){this.previous=raw;}
 return {raw,filtered:{...raw,landmarks},continuous,reasonCodes:[...new Set(reasons)],velocities};
 }
}



