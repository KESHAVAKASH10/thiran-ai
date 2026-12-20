export interface FrameMetadata {frameId:string;timestampMs:number;width:number;height:number;fingerprint?:string}
export interface IntegrityReason {code:string;timestampMs:number|null;previousTimestampMs:number|null}
export interface IntegrityResult {accepted:boolean;continuous:boolean;reasonCodes:string[];reasons:IntegrityReason[]}
/** Bounded technical replay detection, never identity/fake-video detection. */
export class IntegrityEngine {
 private seen=new Set<string>();private events=new Set<string>();private previous?:FrameMetadata;
 constructor(public maxGapMs=250,private capacity=2048){}
 reset(){this.seen.clear();this.events.clear();this.previous=undefined;}
 inspect(frame:FrameMetadata):IntegrityResult {const codes=new Set<string>();const p=this.previous;
 if(!frame.frameId||![frame.width,frame.height].every(v=>Number.isInteger(v)&&v>0))codes.add('INVALID_METADATA');if(!Number.isFinite(frame.timestampMs)||frame.timestampMs<0)codes.add('INVALID_TIMESTAMP');if(this.seen.has(frame.frameId))codes.add('DUPLICATE_FRAME');
 if(p){if(frame.timestampMs===p.timestampMs)codes.add('DUPLICATE_FRAME');if(frame.timestampMs<p.timestampMs)codes.add('INVALID_TIMESTAMP');if(frame.timestampMs-p.timestampMs>this.maxGapMs)codes.add('FRAME_GAP');if(frame.width!==p.width||frame.height!==p.height)codes.add('INPUT_DIMENSIONS_CHANGED');if(frame.fingerprint&&frame.fingerprint===p.fingerprint)codes.add('REPEATED_IMAGE');}
 const accepted=!['INVALID_METADATA','INVALID_TIMESTAMP','DUPLICATE_FRAME'].some(v=>codes.has(v));if(accepted){this.previous={...frame};this.remember(this.seen,frame.frameId);}
 return {accepted,continuous:codes.size===0,reasonCodes:[...codes],reasons:[...codes].map(code=>({code,timestampMs:Number.isFinite(frame.timestampMs)?frame.timestampMs:null,previousTimestampMs:p?.timestampMs??null}))};
 }
 acceptEvent(eventId:string):boolean {if(!eventId||this.events.has(eventId))return false;this.remember(this.events,eventId);return true;}
 private remember(set:Set<string>,value:string){set.add(value);if(set.size>this.capacity)set.delete(set.values().next().value!);}
}
