import type {PoseObservation,EvidenceDecision} from '../types';
import {calculateAngle2D,toPixels} from '../geometry';
export type ReferenceKind='barLine'|'floorLine';
export interface ReferenceEstimate {status:'LEARNING'|'READY';kind:ReferenceKind;value?:number;source:'AUTO_POSE'|'MANUAL'|null;samples:number;reason:string}
/** Estimates a frozen wrist/ankle image baseline. It does not detect a physical bar or ground plane. */
export class AutomaticReference {
 private samples:{time:number;value:number}[]=[];private value?:number;private last=-Infinity;
 constructor(readonly kind:ReferenceKind){}
 reset(){this.samples=[];this.value=undefined;this.last=-Infinity;}
 getState():ReferenceEstimate{return {status:this.value===undefined?'LEARNING':'READY',kind:this.kind,value:this.value,source:this.value===undefined?null:'AUTO_POSE',samples:this.samples.length,reason:this.value===undefined?'AUTO_REFERENCE_LEARNING':'AUTO_REFERENCE_READY'};}
 update(p:PoseObservation,d:EvidenceDecision):ReferenceEstimate{
  if(this.value!==undefined)return this.getState();
  if(!Number.isFinite(p.timestampMs)||p.timestampMs<0||![p.width,p.height].every(v=>Number.isFinite(v)&&v>0)||p.timestampMs<=this.last)return this.getState();
  if(p.timestampMs-this.last>250)this.samples=[];this.last=p.timestampMs;
  const ids=this.kind==='barLine'?[9,10,11,12,13,14,15,16]:[11,12,23,24,25,26,27,28];
  const valid=!d.failedChecks.length&&['OBSERVED','ESTIMATED'].includes(d.status)&&ids.every(i=>{const l=p.landmarks[i];return l&&[l.x,l.y,l.visibility,l.presence].every(Number.isFinite)&&l.x>=0&&l.x<=1&&l.y>=0&&l.y<=1&&l.visibility>=.65&&l.visibility<=1&&l.presence>=.65&&l.presence<=1;});
  const angle=(a:number,b:number,c:number)=>calculateAngle2D(toPixels(p.landmarks[a],p.width,p.height),toPixels(p.landmarks[b],p.width,p.height),toPixels(p.landmarks[c],p.width,p.height));
  if(!valid){this.samples=[];return this.getState();}
  const l=p.landmarks;let value:number,stableStart=false;
  if(this.kind==='barLine'){
   value=(l[15].y+l[16].y)/2;const left=angle(11,13,15),right=angle(12,14,16);
   stableStart=left!==null&&right!==null&&left>30&&right>30&&Math.abs(l[15].y-l[16].y)<.06&&l[15].y<l[11].y-.02&&l[16].y<l[12].y-.02&&(l[9].y+l[10].y)/2>value+.02;
  }else{
   value=(l[27].y+l[28].y)/2;const left=angle(23,25,27),right=angle(24,26,28);
   stableStart=left!==null&&right!==null&&left>=45&&right>=45&&Math.abs(l[27].y-l[28].y)<.04&&(l[23].y+l[24].y)/2<value-.12&&(l[11].y+l[12].y)/2<(l[23].y+l[24].y)/2-.05;
  }
  if(!stableStart){this.samples=[];return this.getState();}
  this.samples.push({time:p.timestampMs,value});if(this.samples.length>64)this.samples.shift();
  const values=this.samples.map(s=>s.value);if(Math.max(...values)-Math.min(...values)>.025){this.samples=this.samples.slice(-1);return this.getState();}
  if(this.samples.length>=3&&p.timestampMs-this.samples[0].time>=100)this.value=[...values].sort((a,b)=>a-b)[Math.floor(values.length/2)];
  return this.getState();
 }
}
