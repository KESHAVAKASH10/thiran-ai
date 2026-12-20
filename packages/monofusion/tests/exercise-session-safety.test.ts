import {it,expect} from 'vitest';
import {ExerciseRuntime} from '../src/exercises';
import {exerciseSequence} from '../src/exercises/samples';
const d={status:'ESTIMATED' as const,passedChecks:[],failedChecks:[],qualityIndicators:{}};
it('reset clears the serial as well as counters so deletion cannot recreate a nonzero snapshot',()=>{const e=new ExerciseRuntime('squat');for(const p of exerciseSequence('squat'))e.process(p,d,p);expect(e.snapshot().serial).toBe(1);e.reset();expect(e.snapshot()).toMatchObject({serial:0,validCount:0,invalidCount:0,events:[]});const restored=new ExerciseRuntime('squat');expect(()=>restored.restore(e.snapshot())).not.toThrow();});
it('a pull-up face crossing with hands away from the marked bar does not count',()=>{const e=new ExerciseRuntime('pullup',{barLine:.3});for(const p of exerciseSequence('pullup')){p.landmarks[15].y-=.15;p.landmarks[16].y-=.15;e.process(p,d,p);}expect(e.validCount).toBe(0);expect(e.getState().setupReason).toBe('BAR_REFERENCE_NOT_ALIGNED');});
it('restored counters cannot be inconsistent with event serials',()=>{const e=new ExerciseRuntime('squat');expect(()=>e.restore({...e.snapshot(),serial:1})).toThrow('INVALID_EXERCISE_CHECKPOINT');});
it('a saved count cannot silently migrate to a different rule configuration',()=>{const a=new ExerciseRuntime('squat');const b=new ExerciseRuntime('squat',{flexionAngle:80});expect(()=>b.restore(a.snapshot())).toThrow('INVALID_EXERCISE_CHECKPOINT');});
