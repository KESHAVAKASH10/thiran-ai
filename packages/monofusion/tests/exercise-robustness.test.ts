import {it,expect} from 'vitest';
import {MonoFusion} from '../src/core';
import {exerciseProtocol} from '../src/core/protocols';
import {exerciseSequence} from '../src/exercises/samples';
import type {ExerciseKind} from '../src/exercises';
// Controlled projected geometry only; these are not real-world accuracy claims.
for(const kind of ['squat','pushup','pullup','verticaljump','running'] as ExerciseKind[]){
 for(const scale of [.75,1])for(const speed of [.85,1.15]){
  it(`${kind}: translated/scaled sample at time dilation ${speed}, scale ${scale}`,()=>{
   const engine=new MonoFusion({} as HTMLVideoElement,exerciseProtocol(kind),{exercise:kind});engine.startSynthetic();
   for(const pose of exerciseSequence(kind)){const transformed={...pose,timestampMs:pose.timestampMs*speed,landmarks:pose.landmarks.map(l=>({...l,x:(l.x-.5)*scale+.52,y:(l.y-.5)*scale+.48}))};engine.processObservation(transformed);}
   expect({completed:engine.getStatus().completed,events:engine.getExerciseResults(),phase:engine.getStatus().phase,reasons:engine.getStatus().reasons}).toMatchObject({completed:kind==='running'?3:1});expect(engine.getStatus().exercise?.invalidCount).toBe(0);engine.dispose();
  });
  it(`${kind}: invalid sample cannot become valid at time dilation ${speed}, scale ${scale}`,()=>{
   const engine=new MonoFusion({} as HTMLVideoElement,exerciseProtocol(kind),{exercise:kind});engine.startSynthetic();for(const pose of exerciseSequence(kind,'invalid'))engine.processObservation({...pose,timestampMs:pose.timestampMs*speed,landmarks:pose.landmarks.map(l=>({...l,x:(l.x-.5)*scale+.52,y:(l.y-.5)*scale+.48}))});expect(engine.getStatus().completed).toBe(0);if(kind!=='running')expect(engine.getStatus().exercise?.invalidCount).toBe(1);engine.dispose();
  });
 }
 if(kind!=='running')it(`${kind}: counts three observed cycles without resetting session`,()=>{
  const engine=new MonoFusion({} as HTMLVideoElement,exerciseProtocol(kind),{exercise:kind});engine.startSynthetic();const sequence=exerciseSequence(kind);for(let cycle=0;cycle<3;cycle++)for(const pose of sequence)engine.processObservation({...pose,frameId:`${cycle}-${pose.frameId}`,timestampMs:pose.timestampMs+cycle*sequence.length*50});expect(engine.getStatus().completed).toBe(3);expect(engine.getStatus().exercise?.invalidCount).toBe(0);engine.dispose();
 });
}
for(const bottomSamples of [1,2])it(`pushup: ${bottomSamples} raw bottom samples cannot satisfy the three-frame evidence dwell`,()=>{
 const all=exerciseSequence('pushup');const brief=[...all.slice(0,16),...all.slice(16,19+bottomSamples),...all.slice(32)];const engine=new MonoFusion({} as HTMLVideoElement,exerciseProtocol('pushup'),{exercise:'pushup'});engine.startSynthetic();brief.forEach((p,i)=>engine.processObservation({...p,frameId:`brief-${i}`,timestampMs:i*50}));expect(engine.getStatus().completed).toBe(0);engine.dispose();
});



