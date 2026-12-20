import {it,expect} from 'vitest';
import {ExerciseRuntime,MOVEMENT_EVIDENCE_POLICY,type ExerciseKind} from '../src/exercises';
import {exerciseSequence} from '../src/exercises/samples';
const observed={status:'ESTIMATED' as const,passedChecks:[],failedChecks:[],qualityIndicators:{}};
for(const kind of ['squat','pushup','pullup','verticaljump','running'] as ExerciseKind[]){
 const make=()=>new ExerciseRuntime(kind,{angleRules:[{angle:'leftKnee',phase:'throughout',min:0,max:180}]});
 it(`${kind}: satisfied angles in a static pose never establish a rep`,()=>{const e=make(),pose=exerciseSequence(kind)[0];for(let i=0;i<60;i++){const frame={...pose,frameId:`static-${i}`,timestampMs:i*50};e.process(frame,observed,frame);}expect(e.validCount).toBe(0);});
 it(`${kind}: satisfied angles without the complete sequence never establish a rep`,()=>{const e=make();for(const pose of exerciseSequence(kind).slice(0,kind==='running'?16:32))e.process(pose,observed,pose);expect(e.validCount).toBe(0);});
 it(`${kind}: angle matches never override unreliable observations`,()=>{const e=make();for(const pose of exerciseSequence(kind))e.process(pose,{...observed,status:'INSUFFICIENT_EVIDENCE',failedChecks:['TRACKING_INTERRUPTED']},pose);expect(e.validCount).toBe(0);expect(e.invalidCount).toBe(0);});
}
it('exports an immutable shared supporting-parameter policy',()=>{expect(MOVEMENT_EVIDENCE_POLICY.angleMatchAloneEstablishesRep).toBe(false);expect(Object.isFrozen(MOVEMENT_EVIDENCE_POLICY)).toBe(true);});
