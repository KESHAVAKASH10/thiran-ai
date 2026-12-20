import {it,expect} from 'vitest';
import {MonoFusion} from '../src/core';
import {exerciseProtocol} from '../src/core/protocols';
import {ExerciseRuntime,type ExerciseKind} from '../src/exercises';
import {AutomaticReference} from '../src/exercises/auto-reference';
import {exerciseSequence} from '../src/exercises/samples';
const decision={status:'ESTIMATED' as const,passedChecks:[],failedChecks:[],qualityIndicators:{}};
for(const kind of ['pullup','verticaljump'] as ExerciseKind[]){
 it(`${kind} estimates the reference and counts without manual or preset lines`,()=>{const e=new MonoFusion({} as HTMLVideoElement,exerciseProtocol(kind),{exercise:kind});e.startSynthetic();expect(e.exercise!.getReference()?.status).toBe('LEARNING');for(const p of exerciseSequence(kind))e.processObservation(p);expect(e.getStatus().completed).toBe(1);expect(e.exercise!.getReference()).toMatchObject({status:'READY',source:'AUTO_POSE'});expect(e.exercise!.getReference()?.value).toBeCloseTo(kind==='pullup'?.3:.9);e.dispose();});
 it(`${kind} keeps the first complete rep when the starting hold is brief`,()=>{const e=new MonoFusion({} as HTMLVideoElement,exerciseProtocol(kind),{exercise:kind});e.startSynthetic();const all=exerciseSequence(kind),short=[...all.slice(0,4),...all.slice(16)];short.forEach((p,i)=>e.processObservation({...p,frameId:`short-${kind}-${i}`,timestampMs:i*50}));expect(e.getStatus().completed).toBe(1);e.dispose();});
}
it('freezes the foot reference while the subject rises instead of following feet into the air',()=>{const r=new ExerciseRuntime('verticaljump');const sequence=exerciseSequence('verticaljump');for(const p of sequence.slice(0,16))r.process(p,decision,p);const baseline=r.getReference()?.value;for(const p of sequence.slice(16,30))r.process(p,decision,p);expect(baseline).toBeCloseTo(.9);expect(r.getReference()?.value).toBe(baseline);});
it('does not estimate a reference from insufficient evidence or duplicate timestamps',()=>{const estimator=new AutomaticReference('floorLine'),p=exerciseSequence('verticaljump')[0];for(let i=0;i<10;i++)estimator.update({...p,timestampMs:i*50},{...decision,status:'INSUFFICIENT_EVIDENCE',failedChecks:['LOW_LIGHT']});expect(estimator.getState().status).toBe('LEARNING');estimator.reset();for(let i=0;i<10;i++)estimator.update(p,decision);expect(estimator.getState().status).toBe('LEARNING');});
it('does not call a steadily moving foot position a stable floor baseline',()=>{const estimator=new AutomaticReference('floorLine'),p=exerciseSequence('verticaljump')[0];for(let i=0;i<10;i++)estimator.update({...p,timestampMs:i*50,landmarks:p.landmarks.map(l=>({...l,y:l.y-i*.02}))},decision);expect(estimator.getState().status).toBe('LEARNING');});
it('keeps an explicit manual correction',()=>{const r=new ExerciseRuntime('pullup',{barLine:.32});for(const p of exerciseSequence('pullup'))r.process(p,decision,p);expect(r.getReference()).toMatchObject({source:'MANUAL',value:.32});});
