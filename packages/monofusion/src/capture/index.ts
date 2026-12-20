import type {FrameInput} from '../types';
export interface FrameSource {onFrame(handler:FrameHandler):void;start():Promise<void>;pause():void;resume():Promise<void>;stop():void;dispose():void}
export interface CameraEnvironment {getUserMedia:(constraints:MediaStreamConstraints)=>Promise<MediaStream>}
export type FrameHandler=(frame:FrameInput)=>Promise<void>;
export class CameraFrameSource {
 private stream?:MediaStream;private processing=false;private running=false;private token=0;private index=0;private raf=0;private lastMedia=-1;private handler:FrameHandler=async()=>{};skippedFrames=0; minIntervalMs=0; private lastProcessed=-Infinity; private lastPresented=0;private lastPresentationTime=0;captureFps:number|null=null; private vfc?:number;
 constructor(public video:HTMLVideoElement,private onInterrupt:(reason:string)=>void=()=>{},private environment:CameraEnvironment={getUserMedia:constraints=>navigator.mediaDevices.getUserMedia(constraints)}){}
 async initialize(){}
 onFrame(handler:FrameHandler){this.handler=handler;}
 async start(existingStream?:MediaStream){this.stop();const generation=this.token;const stream=existingStream??await this.environment.getUserMedia({video:{width:{ideal:1280},height:{ideal:720}},audio:false});if(generation!==this.token){if(!existingStream)stream.getTracks().forEach(t=>t.stop());return;}this.stream=stream;this.video.srcObject=stream;this.video.muted=true;this.video.playsInline=true;try{await this.video.play();}catch(error){if(generation===this.token)this.stop();else if(!existingStream)stream.getTracks().forEach(t=>t.stop());throw error;}if(generation!==this.token){if(!existingStream)stream.getTracks().forEach(t=>t.stop());return;}this.lastMedia=-1;this.lastPresented=0;stream.getVideoTracks().forEach(t=>{t.onended=()=>{this.pause();this.onInterrupt('CAMERA_ENDED');};t.onmute=()=>{this.pause();this.onInterrupt('CAMERA_MUTED');};});this.running=true;this.tick();}
 private tick=()=>{if(!this.running)return;if(this.video.requestVideoFrameCallback){this.vfc=this.video.requestVideoFrameCallback((_now,meta)=>{if(this.lastPresented){this.skippedFrames+=Math.max(0,meta.presentedFrames-this.lastPresented-1);const dt=meta.mediaTime-this.lastPresentationTime;if(dt>0)this.captureFps=(meta.presentedFrames-this.lastPresented)/dt;}this.lastPresentationTime=meta.mediaTime;this.lastPresented=meta.presentedFrames;void this.step(meta.mediaTime);});}else this.raf=requestAnimationFrame(()=>{void this.step();});};
 private async step(mediaTime?:number){if(!this.running)return;const generation=this.token;if(this.processing){this.skippedFrames++;this.tick();return;}const time=mediaTime??this.video.currentTime;if(this.video.readyState<2||this.video.videoWidth<=0||this.video.videoHeight<=0||time===this.lastMedia){this.tick();return;}this.lastMedia=time;if(performance.now()-this.lastProcessed<this.minIntervalMs){this.skippedFrames++;this.tick();return;}this.lastProcessed=performance.now();this.processing=true;try{await this.handler({frameId:`camera-${this.index++}`,timestampMs:time*1000,width:this.video.videoWidth,height:this.video.videoHeight,image:this.video});}catch(e){if(generation!==this.token)return;this.pause();this.onInterrupt(e instanceof Error?e.message:'CAPTURE_ERROR');}finally{this.processing=false;}if(generation===this.token)this.tick();}
 pause(){this.token++;this.running=false;cancelAnimationFrame(this.raf);if(this.vfc!==undefined)this.video.cancelVideoFrameCallback?.(this.vfc);}
 async resume(){if(this.running)return;if(!this.stream?.active)throw Error('Camera unavailable');this.running=true;this.tick();}
 stop(){this.token++;this.pause();this.stream?.getTracks().forEach(t=>{t.onended=null;t.onmute=null;t.stop();});this.stream=undefined;this.video.srcObject=null;}
 dispose(){this.stop();}
}
export class VideoFileFrameSource {
 private progressHandler:()=>void=()=>{};private callbackTimingEnabled=true;private callbackTimeouts=0;private lastSeekVerified=false;private cancelDecoded?:()=>void;timingVerified=false;decodedSamplingFps:number|null=null;skippedFrames=0;private lastDecodedMs:number|null=null;
 private async seekDecoded(time:number):Promise<number|null>{
  this.lastSeekVerified=false;if(!this.video.requestVideoFrameCallback||!this.callbackTimingEnabled){this.timingVerified=false;await this.seek(time);return this.video.currentTime*1000;}
  let callbackId=0;let timer:ReturnType<typeof setTimeout>;let finish!:(value:number|null)=>void;
  const decoded=new Promise<number|null>(resolve=>{finish=resolve;callbackId=this.video.requestVideoFrameCallback((_now,metadata)=>{clearTimeout(timer);resolve(metadata.mediaTime*1000);});timer=setTimeout(()=>{this.video.cancelVideoFrameCallback(callbackId);resolve(null);},500);});
  this.cancelDecoded=()=>{clearTimeout(timer);this.video.cancelVideoFrameCallback(callbackId);finish(null);};try{await this.seek(time);const timestamp=await decoded;this.lastSeekVerified=timestamp!==null;if(timestamp===null){this.callbackTimeouts++;if(this.callbackTimeouts>=2){this.callbackTimingEnabled=false;this.timingVerified=false;return this.video.currentTime*1000;}}else this.callbackTimeouts=0;return timestamp;}catch(error){clearTimeout(timer!);this.video.cancelVideoFrameCallback(callbackId);finish(null);throw error;}finally{this.cancelDecoded=undefined;}
 }

 private url?:string;private running=false;private generation=0;private nextMs=0;private inFlight:Promise<void>=Promise.resolve();private cancelPending?:()=>void;private handler:FrameHandler=async()=>{};
 constructor(public video:HTMLVideoElement,public sampleFps=15,private onEnd:()=>void=()=>{}){}
 onProgress(handler:()=>void){this.progressHandler=handler;}
 getProgress(){const durationMs=Number.isFinite(this.video.duration)?this.video.duration*1000:0;return {positionMs:Math.min(this.nextMs,durationMs),durationMs};}
 onFrame(handler:FrameHandler){this.handler=handler;}
 async initialize(file:File){this.stop();const generation=this.generation;try{this.url=URL.createObjectURL(file);this.video.preload='auto';this.video.src=this.url;this.video.muted=true;this.video.playsInline=true;await this.waitMetadata();if(this.video.duration===Infinity){await new Promise<void>((resolve,reject)=>{const cleanup=()=>{clearTimeout(timer);this.video.removeEventListener('durationchange',changed);this.cancelPending=undefined;};const timer=setTimeout(()=>{cleanup();reject(Error('VIDEO_DURATION_UNAVAILABLE'));},5000);this.cancelPending=()=>{cleanup();reject(Error('CAPTURE_CANCELLED'));};const changed=()=>{if(Number.isFinite(this.video.duration)&&this.video.duration>0){cleanup();resolve();}};this.video.addEventListener('durationchange',changed);this.video.currentTime=1e10;});await this.seek(0);}if(!Number.isFinite(this.video.duration)||this.video.duration<=0){this.stop();throw Error('Invalid video duration');}this.nextMs=0;this.callbackTimingEnabled=true;this.callbackTimeouts=0;this.lastSeekVerified=false;this.lastDecodedMs=null;this.timingVerified=false;this.decodedSamplingFps=null;this.skippedFrames=0;this.progressHandler();}catch(error){if(generation===this.generation)this.stop();throw error;}}
 async start(){if(this.running)return;if(!Number.isFinite(this.sampleFps)||this.sampleFps<=0)throw Error('INVALID_SAMPLE_FPS');const waitingGeneration=this.generation;await this.inFlight;if(waitingGeneration!==this.generation)return;this.running=true;const generation=++this.generation;try{while(this.running&&generation===this.generation&&this.nextMs<this.video.duration*1000){const t=this.nextMs;const decodedMs=await this.seekDecoded(t===0?0.000001:t/1000);if(!this.running||generation!==this.generation)return;this.nextMs+=1000/this.sampleFps;this.progressHandler();if(decodedMs===null){this.skippedFrames++;continue;}this.timingVerified=this.lastSeekVerified;if(this.lastDecodedMs!==null&&decodedMs<=this.lastDecodedMs){this.skippedFrames++;continue;}this.decodedSamplingFps=this.lastSeekVerified&&this.lastDecodedMs!==null?1000/(decodedMs-this.lastDecodedMs):null;this.lastDecodedMs=decodedMs;this.inFlight=this.handler({frameId:`video-${decodedMs}`,timestampMs:decodedMs,width:this.video.videoWidth,height:this.video.videoHeight,image:this.video});await this.inFlight;}if(this.running&&generation===this.generation){this.running=false;this.onEnd();}}catch(error){if(generation!==this.generation)return;this.stop();throw error;}}

 private waitMetadata(){return new Promise<void>((resolve,reject)=>{
  let settled=false;const timer=setTimeout(()=>finish(Error('VIDEO_METADATA_TIMEOUT')),15000);
  const finish=(error?:Error)=>{if(settled)return;settled=true;clearTimeout(timer);this.cancelPending=undefined;this.video.onloadedmetadata=null;this.video.onerror=null;error?reject(error):resolve();};
  this.cancelPending=()=>finish(Error('CAPTURE_CANCELLED'));this.video.onloadedmetadata=()=>finish();this.video.onerror=()=>finish(Error('Unsupported or corrupt video: '+this.video.error?.code+' '+this.video.error?.message));
 });}
 private async seek(time:number){
  if(this.video.currentTime===time&&this.video.readyState>=2&&!this.video.seeking)return;
  await new Promise<void>((resolve,reject)=>{
   let settled=false;const cleanup=()=>{clearTimeout(timer);this.cancelPending=undefined;this.video.onseeked=null;this.video.onloadeddata=null;this.video.oncanplay=null;this.video.onerror=null;};
   const finish=(error?:Error)=>{if(settled)return;settled=true;cleanup();error?reject(error):resolve();};
   const check=()=>{if(this.video.readyState>=2&&!this.video.seeking&&Math.abs(this.video.currentTime-time)<.05)finish();};
   const timer=setTimeout(()=>finish(Error('VIDEO_SEEK_TIMEOUT')),10000);
   this.cancelPending=()=>finish(Error('CAPTURE_CANCELLED'));this.video.onseeked=check;this.video.onloadeddata=check;this.video.oncanplay=check;this.video.onerror=()=>finish(Error('VIDEO_DECODE_FAILED'));
   try{this.video.currentTime=time;queueMicrotask(check);}catch(error){finish(error instanceof Error?error:Error('VIDEO_DECODE_FAILED'));}
  });
 }

 pause(){this.running=false;this.generation++;this.cancelDecoded?.();this.cancelDecoded=undefined;this.cancelPending?.();this.cancelPending=undefined;}
 async resume(){await this.start();}
 stop(){this.pause();this.cancelPending?.();this.cancelPending=undefined;this.video.onloadeddata=null;this.video.oncanplay=null;this.video.onseeked=null;this.video.onloadedmetadata=null;this.video.onerror=null;this.video.pause();this.video.removeAttribute('src');this.video.load();if(this.url)URL.revokeObjectURL(this.url);this.url=undefined;}
 dispose(){this.stop();this.video.onseeked=null;this.video.onloadedmetadata=null;this.video.onerror=null;}
}








