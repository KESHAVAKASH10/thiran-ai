export interface PerformanceSample {latencyMs:number;sourceTimestampMs:number;processedAtMs:number}
/** Bounded wall-clock throughput and source-cadence telemetry; neither is capture FPS. */
export class RollingPerformanceMonitor {
 private samples:PerformanceSample[]=[];
 constructor(readonly capacity=120){if(!Number.isInteger(capacity)||capacity<2)throw Error('INVALID_PERFORMANCE_WINDOW');}
 record(latencyMs:number,sourceTimestampMs:number,processedAtMs=performance.now()){
  if(![latencyMs,sourceTimestampMs,processedAtMs].every(Number.isFinite)||latencyMs<0||sourceTimestampMs<0||processedAtMs<0)throw Error('INVALID_PERFORMANCE_SAMPLE');
  const last=this.samples.at(-1);if(last&&processedAtMs<last.processedAtMs)throw Error('NON_MONOTONIC_PROCESSING_TIME');
  this.samples.push({latencyMs,sourceTimestampMs,processedAtMs});if(this.samples.length>this.capacity)this.samples.shift();
 }
 beginSegment(){this.samples=[];}
 getMetrics(){const n=this.samples.length;const first=this.samples[0],last=this.samples.at(-1);const sorted=this.samples.map(s=>s.latencyMs).sort((a,b)=>a-b);const elapsed=n>1?last!.processedAtMs-first.processedAtMs:0;const mediaElapsed=n>1?last!.sourceTimestampMs-first.sourceTimestampMs:0;return {sampleCount:n,windowCapacity:this.capacity,effectiveFps:elapsed>0?(n-1)*1000/elapsed:0,mediaSamplingFps:mediaElapsed>0?(n-1)*1000/mediaElapsed:0,latencyMeanMs:n?sorted.reduce((a,b)=>a+b,0)/n:0,latencyP95Ms:n?sorted[Math.ceil(.95*n)-1]:0,latencyMinMs:n?sorted[0]:0,latencyMaxMs:n?sorted[n-1]:0};}
}
