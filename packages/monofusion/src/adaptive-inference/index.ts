import type {PerformanceMode} from '../types';
import {RollingPerformanceMonitor} from '../performance';
export class AdaptiveInference {
 mode:PerformanceMode='BALANCED';modelVariant:'lite'|'full'='lite';skippedFrames=0; private latency=0;private count=0;private monitor=new RollingPerformanceMonitor();
 setModel(variant:'lite'|'full'){if(!['lite','full'].includes(variant))throw Error('UNSUPPORTED_MODEL_VARIANT');this.modelVariant=variant;}
 getInputSize(width:number,height:number){if(!Number.isFinite(width)||!Number.isFinite(height)||width<=0||height<=0)throw Error('INVALID_FRAME_DIMENSIONS');const target=this.mode==='PERFORMANCE'?1280:this.mode==='BALANCED'?960:640;const cap=this.latency>100?Math.min(target,640):target;const scale=Math.min(1,cap/width);return {width:Math.max(1,Math.round(width*scale)),height:Math.max(1,Math.round(height*scale))};}
 setMode(mode:PerformanceMode){if(!['PERFORMANCE','BALANCED','BATTERY_SAVER'].includes(mode))throw Error('UNSUPPORTED_PERFORMANCE_MODE');this.mode=mode;}
 record(latencyMs:number,sourceTimestampMs:number,processedAtMs=performance.now()){this.monitor.record(latencyMs,sourceTimestampMs,processedAtMs);this.latency=this.count?this.latency*.8+latencyMs*.2:latencyMs;this.count++;}
 beginSegment(){this.monitor.beginSegment();}

 get intervalMs(){return Math.max(this.mode==='PERFORMANCE'?33:this.mode==='BALANCED'?66:100,this.latency*1.15);}
 supports(minFps:number){return 1000/this.intervalMs>=minFps;}
 getMetrics(){return {inferenceLatencyMs:this.latency,...this.monitor.getMetrics(),skippedFrames:this.skippedFrames,activeModel:`pose_landmarker_${this.modelVariant}/1`,performanceMode:this.mode,targetFps:1000/this.intervalMs};}
 reset(){this.count=0;this.latency=0;this.monitor.beginSegment();this.skippedFrames=0;}
}
