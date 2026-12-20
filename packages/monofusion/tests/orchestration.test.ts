import {describe,it,expect,vi} from 'vitest';
vi.mock('../src/capture',()=>{
 class Source {timingVerified=true;captureFps=null;skippedFrames=0;minIntervalMs=0;initialize=vi.fn(async()=>{});start=vi.fn(async()=>{});resume=vi.fn(async()=>{});pause=vi.fn();dispose=vi.fn();onFrame=vi.fn();}
 return {CameraFrameSource:Source,VideoFileFrameSource:class extends Source {}};
});
import {MonoFusion} from '../src/core';
import {samplePose} from '../src/sample';
import {exerciseProtocol} from '../src/core/protocols';
const provider=()=>({initialize:vi.fn(async()=>{}),dispose:vi.fn(),infer:vi.fn()});
function texturedImage(){const width=64,height=64,data=new Uint8ClampedArray(width*height*4);for(let i=0;i<width*height;i++){const v=i%7?180:80;data.set([v,v,v,255],i*4);}return {width,height,data} as ImageData;}
function runCycle(engine:MonoFusion){for(let i=0;i<150;i++)engine.processObservation({...samplePose(i),source:'mediapipe',modelVersion:'unit-test-observation'},texturedImage());}
describe('source-specific orchestration and lifecycle',()=>{
 it('loads the video preview before model initialization and never forces a reference pause',async()=>{const p=provider();const e=new MonoFusion({} as HTMLVideoElement,exerciseProtocol('verticaljump'),{poseProvider:p,exercise:'verticaljump'});const processing=vi.spyOn(e,'processFrame').mockResolvedValue();await e.loadVideo({} as File);const source=(e as unknown as {source:{initialize:ReturnType<typeof vi.fn>;onFrame:ReturnType<typeof vi.fn>}}).source;expect(source.initialize.mock.invocationCallOrder[0]).toBeLessThan(p.initialize.mock.invocationCallOrder[0]);const callback=source.onFrame.mock.calls[0][0];await callback({frameId:'first',timestampMs:0,width:640,height:480,image:{}});expect(processing).toHaveBeenCalled();expect(e.getStatus().status).toBe('ASSESSING');expect(e.getStatus().completed).toBe(0);e.dispose();});
 it('slow offline inference does not discard available source-time evidence',async()=>{const e=new MonoFusion({} as HTMLVideoElement,undefined,{poseProvider:provider()});e.setViewpointConfirmed(true);await e.loadVideo({} as File);e.performance.record(500,0);runCycle(e);expect(e.getStatus().completed).toBe(1);e.dispose();});
 it('slow live sampling abstains instead of claiming equivalent cadence',async()=>{const e=new MonoFusion({} as HTMLVideoElement,undefined,{poseProvider:provider()});e.setViewpointConfirmed(true);await e.startCamera();e.performance.record(500,0);runCycle(e);expect(e.getStatus().completed).toBe(0);expect(e.getStatus().confidence?.failedChecks).toContain('INSUFFICIENT_SAMPLING');e.dispose();});
 it('diagnostics are opt-in, detached and cleared on stop',()=>{const e=new MonoFusion({} as HTMLVideoElement);e.startSynthetic();e.processObservation(samplePose(0));expect(e.getDiagnostics()).toBeNull();e.setDiagnosticsEnabled(true);e.processObservation(samplePose(1));expect(e.getDiagnostics()).toHaveProperty('raw');e.stop();expect(e.getDiagnostics()).toBeNull();});
 it('invalid lifecycle calls cannot fabricate observations or restart disposed models',async()=>{const p=provider();const e=new MonoFusion({} as HTMLVideoElement,undefined,{poseProvider:p});expect(()=>e.processObservation(samplePose(0))).toThrow('SESSION_NOT_ACTIVE');await expect(e.resume()).rejects.toThrow('INPUT_REQUIRED');e.dispose();await expect(e.startCamera()).rejects.toThrow('ENGINE_DISPOSED');expect(p.initialize).not.toHaveBeenCalled();});
 it('resuming during old inference permits new frames and discards the late old result',async()=>{
  const image=texturedImage();
  vi.stubGlobal('createImageBitmap',vi.fn(async()=>({close:vi.fn()})));
  vi.stubGlobal('document',{createElement:()=>({width:0,height:0,getContext:()=>({drawImage:vi.fn(),getImageData:()=>image})})});
  let release!:(p:ReturnType<typeof samplePose>)=>void;
  const old=new Promise<ReturnType<typeof samplePose>>(resolve=>{release=resolve;});const p=provider();
  p.infer.mockImplementationOnce(()=>old).mockResolvedValue({...samplePose(2),frameId:'new',timestampMs:100});
  const e=new MonoFusion({currentTime:0} as HTMLVideoElement,undefined,{poseProvider:p});
  try{await e.startCamera();const first=e.processFrame({frameId:'old',timestampMs:0,width:640,height:640,image:{} as HTMLCanvasElement});await Promise.resolve();await Promise.resolve();e.pause();await e.resume();await e.processFrame({frameId:'new',timestampMs:100,width:640,height:640,image:{} as HTMLCanvasElement});release(samplePose(0));await first;expect(e.getStatus().pose?.timestampMs).toBe(100);}finally{e.dispose();vi.unstubAllGlobals();}
 });
});
