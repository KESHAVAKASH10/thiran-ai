import {describe,it,expect} from 'vitest';
import {MonoFusion} from '../src/core';
import {exerciseProtocol} from '../src/core/protocols';
import {exerciseSequence} from '../src/exercises/samples';
import type {ExerciseKind} from '../src/exercises';
const kinds:ExerciseKind[]=['squat','pushup','pullup','verticaljump','running'];
const make=(kind:ExerciseKind)=>new MonoFusion({} as HTMLVideoElement,exerciseProtocol(kind),{exercise:kind});
describe('full exercise pipeline including smoothing, subject selection and evidence gates',()=>{
 for(const kind of kinds){
  it(`${kind}: valid sample survives the actual temporal pipeline`,()=>{const e=make(kind);e.startSynthetic();for(const p of exerciseSequence(kind))e.processObservation(p);expect(e.getStatus().completed).toBe(kind==='running'?3:1);expect(e.getStatus().exercise?.invalidCount).toBe(0);e.dispose();});
  it(`${kind}: an invalid/shallow sample cannot increment valid reps`,()=>{const e=make(kind);e.startSynthetic();for(const p of exerciseSequence(kind,'invalid'))e.processObservation(p);expect(e.getStatus().completed).toBe(0);if(kind!=='running')expect(e.getStatus().exercise?.invalidCount).toBe(1);e.dispose();});
 }
 it('keeps the original subject when a newcomer becomes candidate zero',()=>{const e=make('squat');e.startSynthetic();for(const [i,p] of exerciseSequence('squat').entries()){if(i>8){const other=p.landmarks.map(l=>({...l,x:l.x+.35}));p.candidates=[{landmarks:other,worldLandmarks:[]},{landmarks:p.landmarks,worldLandmarks:[]}];p.landmarks=other;p.subjectCount=2;}e.processObservation(p);}expect(e.getStatus().completed).toBe(1);expect(e.getStatus().pose?.subjectCount).toBe(2);expect(e.getStatus().subject?.status).toBe('locked');expect(e.getStatus().pose?.candidates).toBeUndefined();e.dispose();});
 it('does not replace a hidden original with an unrelated newcomer',()=>{const e=make('squat');e.startSynthetic();for(const [i,p] of exerciseSequence('squat').entries()){if(i>20){p.landmarks=p.landmarks.map(l=>({...l,x:l.x+.4}));p.candidates=[{landmarks:p.landmarks,worldLandmarks:[]}];}e.processObservation(p);}expect(e.getStatus().completed).toBe(0);expect(e.getStatus().exercise?.invalidCount).toBe(0);expect(e.getStatus().subject?.status).toBe('lost');e.dispose();});
 it('severe darkness blocks even high-confidence generated poses',()=>{const e=make('squat');e.startSynthetic();const image={width:32,height:32,data:new Uint8ClampedArray(32*32*4)} as ImageData;for(const p of exerciseSequence('squat'))e.processObservation(p,image);expect(e.getStatus().completed).toBe(0);expect(e.getStatus().reasons).toContain('LOW_LIGHT');expect(e.getStatus().exercise?.invalidCount).toBe(0);e.dispose();});
});
