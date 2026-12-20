import {MediaPipePoseProvider,type PoseConfig} from '../pose';
import type {FrameInput,PoseObservation} from '../types';
type Reply={id:number;result?:PoseObservation;error?:string};
/** Serial inference with explicit, observable main-thread initialization fallback. */
export class ResilientPoseProvider {
 private config:PoseConfig={};private worker?:Worker;private main?:MediaPipePoseProvider;private id=0;private busy=false;private generation=0;
 private pending=new Map<number,{resolve:(value:PoseObservation|undefined)=>void;reject:(e:Error)=>void;timer:ReturnType<typeof setTimeout>}>();
 public executionPath:'uninitialized'|'worker'|'main-thread'='uninitialized';public fallbackReason?:string;
 constructor(private preferWorker=true){}
 private request(type:string,frame?:FrameInput,transfer:Transferable[]=[]):Promise<PoseObservation|undefined>{return new Promise((resolve,reject)=>{const id=++this.id;const timer=setTimeout(()=>{this.pending.delete(id);reject(Error('Worker request timed out'));},60000);this.pending.set(id,{resolve,reject,timer});try{this.worker!.postMessage({id,type,frame,config:this.config},transfer);}catch(e){clearTimeout(timer);this.pending.delete(id);reject(e instanceof Error?e:Error(String(e)));}});}
 async initialize(config:PoseConfig=this.config){if(config.delegate&&!['CPU','GPU'].includes(config.delegate))throw Error('UNSUPPORTED_INFERENCE_DELEGATE');if(config.modelVariant&&!['lite','full'].includes(config.modelVariant))throw Error('UNSUPPORTED_MODEL_VARIANT');this.config={...config};this.dispose();this.fallbackReason=undefined;const generation=this.generation;
 if(this.preferWorker&&typeof Worker!=='undefined'&&typeof OffscreenCanvas!=='undefined'&&typeof createImageBitmap==='function'){
 try{this.worker=new Worker('/pose-classic-worker.js');this.worker.onmessage=(event:MessageEvent<Reply>)=>{const p=this.pending.get(event.data.id);if(!p)return;clearTimeout(p.timer);this.pending.delete(event.data.id);event.data.error?p.reject(Error(event.data.error)):p.resolve(event.data.result);};this.worker.onerror=(e)=>this.rejectPending(Error(e.message||'Pose worker failed'));await this.request('initialize');if(generation!==this.generation)throw Error('Provider initialization cancelled');this.executionPath='worker';return;}catch(e){this.fallbackReason=e instanceof Error?e.message:String(e);this.stopWorker();if(generation!==this.generation)throw Error('Provider initialization cancelled');}
 }else this.fallbackReason=this.preferWorker?'Worker, OffscreenCanvas or createImageBitmap unavailable':'Main-thread inference selected';
 const main=new MediaPipePoseProvider();this.main=main;await main.initialize(this.config);if(generation!==this.generation){main.dispose();throw Error('Provider initialization cancelled');}this.executionPath='main-thread';
 }
 async infer(frame:FrameInput):Promise<PoseObservation>{if(this.busy)throw Error('INFERENCE_ALREADY_IN_FLIGHT');this.busy=true;const generation=this.generation;let bitmap:ImageBitmap|undefined;try{if(this.executionPath==='worker'){bitmap=await createImageBitmap(frame.image);if(generation!==this.generation)throw Error('INFERENCE_CANCELLED');const result=await this.request('infer',{...frame,image:bitmap},[bitmap]);return result!;}if(this.main)return await this.main.infer(frame);throw Error('Pose provider not initialized');}finally{bitmap?.close();if(generation===this.generation)this.busy=false;}}
 /** Dispose/recreate graph on reset: MediaPipe VIDEO timestamps cannot rewind safely. */
 getDiagnostics(){return {executionPath:this.executionPath,pendingRequests:this.pending.size,inferenceInFlight:this.busy,retainedObservations:0,modelVariant:this.config.modelVariant??'lite',delegate:this.config.delegate??'CPU'};}
 reset(){this.dispose();}
 private rejectPending(error:Error){for(const p of this.pending.values()){clearTimeout(p.timer);p.reject(error);}this.pending.clear();}
 private stopWorker(){this.rejectPending(Error('Pose worker disposed'));this.worker?.terminate();this.worker=undefined;}
 dispose(){this.generation++;this.stopWorker();this.main?.dispose();this.main=undefined;this.executionPath='uninitialized';this.busy=false;}
}


