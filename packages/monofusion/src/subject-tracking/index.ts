import type {PoseObservation,Landmark} from '../types';
export interface PoseCandidate {landmarks:Landmark[];worldLandmarks:Landmark[]}
export interface CandidateObservation extends PoseObservation {candidates?:PoseCandidate[]}
export interface SubjectSelection {pose:PoseObservation;status:'locked'|'lost'|'ambiguous';reasonCodes:string[];trackId:string|null;motion:'stable-torso'|'torso-lowered'|'moving-away'|'unknown'}
interface Anchor {x:number;y:number;scale:number;shape:number[];timestamp:number}
const descriptor=(landmarks:Landmark[],timestamp:number):Anchor|null=>{const p=[11,12,23,24].map(i=>landmarks[i]);if(p.some(l=>!l||l.visibility<.5||l.presence<.5||![l.x,l.y].every(Number.isFinite)))return null;const x=p.reduce((s,l)=>s+l.x,0)/4,y=p.reduce((s,l)=>s+l.y,0)/4;const scale=Math.hypot((p[0].x+p[1].x-p[2].x-p[3].x)/2,(p[0].y+p[1].y-p[2].y-p[3].y)/2);if(scale<.025)return null;return {x,y,scale,shape:p.flatMap(l=>[(l.x-x)/scale,(l.y-y)/scale]),timestamp};};
/** Visual session association only. Never identifies a person or uses face landmarks. */
export class SubjectTracker {
 private anchor?:Anchor;private origin?:Anchor;private id:string|null=null;private sequence=0;private target?:{x:number;y:number};private requiresReady=false;private away=0;
 constructor(private holdMs=1000){}
 reset(){this.anchor=undefined;this.origin=undefined;this.id=null;this.target=undefined;this.requiresReady=false;this.away=0;}
 ready(){if(this.requiresReady)this.reset();}
 selectAt(x:number,y:number){if(![x,y].every(Number.isFinite)||x<0||x>1||y<0||y>1)throw Error('Invalid normalized target');this.reset();this.target={x,y};}
 select(observation:CandidateObservation):SubjectSelection {
 const candidates=observation.candidates??(observation.landmarks.length?[{landmarks:observation.landmarks,worldLandmarks:observation.worldLandmarks}]:[]);
 const described=candidates.map(candidate=>({candidate,d:descriptor(candidate.landmarks,observation.timestampMs)})).filter((v):v is {candidate:PoseCandidate;d:Anchor}=>v.d!==null);
 const absent=(status:'lost'|'ambiguous',reason:string):SubjectSelection=>({pose:{...observation,landmarks:[],worldLandmarks:[]},status,reasonCodes:[reason],trackId:this.id,motion:'unknown'});
 if(!Number.isFinite(observation.timestampMs)||observation.timestampMs<0)return absent('lost','SUBJECT_TIMESTAMP_INVALID');
 if(this.requiresReady)return absent('lost','SUBJECT_READY_REQUIRED');
 const old=this.anchor;
 if(old&&observation.timestampMs-old.timestamp>this.holdMs){this.requiresReady=true;return absent('lost','SUBJECT_READY_REQUIRED');}
 if(old&&observation.timestampMs<=old.timestamp)return absent('lost','SUBJECT_TIMESTAMP_INVALID');
 let selected:typeof described[number]|undefined;
 if(!old){if(this.target){const ranked=described.map(v=>({...v,distance:Math.hypot(v.d.x-this.target!.x,v.d.y-this.target!.y)})).sort((a,b)=>a.distance-b.distance);if(ranked[0]&&ranked[0].distance<.3&&(!ranked[1]||ranked[1].distance-ranked[0].distance>.08))selected=ranked[0];}else if(described.length===1&&candidates.length===1)selected=described[0];if(!selected)return absent(candidates.length>1?'ambiguous':'lost',candidates.length>1?'SUBJECT_SELECTION_REQUIRED':'SUBJECT_NOT_OBSERVED');}
 else {const ranked=described.map(v=>{const absoluteDisplacement=Math.hypot(v.d.x-old.x,v.d.y-old.y);const elapsed=Math.max(0,(v.d.timestamp-old.timestamp)/1000);const maxDisplacement=Math.min(.18,.025+elapsed*1.2);const displacement=absoluteDisplacement/old.scale;const ratio=Math.abs(Math.log(v.d.scale/old.scale));const shape=Math.sqrt(v.d.shape.reduce((s,n,i)=>s+(n-old.shape[i])**2,0)/8);return {...v,score:displacement+ratio+shape,valid:absoluteDisplacement<=maxDisplacement&&displacement<1.1&&ratio<.35&&shape<.6};}).filter(v=>v.valid).sort((a,b)=>a.score-b.score);
 if(!ranked.length)return absent('lost','LOCKED_SUBJECT_NOT_OBSERVED');if(ranked[1]&&ranked[1].score-ranked[0].score<.35)return absent('ambiguous','SUBJECT_ASSOCIATION_AMBIGUOUS');selected=ranked[0];}
 this.anchor=selected.d;if(!this.id){this.id=`subject-track-${++this.sequence}`;this.origin=selected.d;}this.target=undefined;
 const origin=this.origin!;this.away=selected.d.scale<origin.scale*.85?this.away+1:0;
 const motion=this.away>=5?'moving-away':selected.d.y-origin.y>origin.scale*.3?'torso-lowered':'stable-torso';
 return {pose:{...observation,landmarks:selected.candidate.landmarks,worldLandmarks:selected.candidate.worldLandmarks},status:'locked',reasonCodes:[],trackId:this.id,motion};
 }
}


