import {describe,it,expect} from 'vitest';
import {ExerciseRuntime,type ExerciseKind} from '../src/exercises';
import {exerciseSequence} from './exercise-fixtures';
import type {EvidenceDecision} from '../src/types';
const decision:EvidenceDecision={status:'ESTIMATED',passedChecks:['synthetic-test-evidence'],failedChecks:[],qualityIndicators:{}};
const kinds:ExerciseKind[]=['squat','pushup','pullup','verticaljump','running'];
describe('annotated projected exercise trajectories (not real athlete validation)',()=>{for(const kind of kinds){it(`${kind} valid phase trajectory`,()=>{const e=new ExerciseRuntime(kind,{barLine:.3,floorLine:.9});for(const p of exerciseSequence(kind))e.process(p,decision,p);expect(e.validCount).toBe(kind==='running'?3:1);expect(e.invalidCount).toBe(0);});it(`${kind} invalid or incomplete phase trajectory`,()=>{const e=new ExerciseRuntime(kind,{barLine:.3,floorLine:.9});for(const p of exerciseSequence(kind,'invalid'))e.process(p,decision,p);expect(e.validCount).toBe(0);if(kind!=='running')expect(e.invalidCount).toBe(1);else expect(e.invalidCount).toBe(0);});}});
