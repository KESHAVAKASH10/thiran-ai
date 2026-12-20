import {describe,it,expect,vi} from 'vitest';
vi.mock('../src/pose',()=>({MediaPipePoseProvider:class {initialize=vi.fn();infer=vi.fn();reset=vi.fn();dispose=vi.fn();}}));
import {MonoFusion} from '../src/core';
import {samplePose} from '../src/sample';
const create=()=>new MonoFusion({} as HTMLVideoElement);
describe('integrated observation pipeline',()=>{
 it('accepts one smooth complete sample with inspectable receipt',()=>{const e=create();e.startSynthetic();for(let i=0;i<150;i++)e.processObservation(samplePose(i));expect(e.getStatus().completed).toBe(1);const accepted=e.getResult().filter(r=>r.decision==='ESTIMATED');expect(accepted).toHaveLength(1);expect(accepted[0].source).toBe('synthetic');expect(accepted[0].observationTimestamps).toHaveLength(6);e.dispose();expect(e.getResult()).toEqual([]);});
 it('abstains after missing wrist and cannot finish on returning landmarks',()=>{const e=create();e.startSynthetic();for(let i=0;i<150;i++)e.processObservation(samplePose(i,true));expect(e.getStatus().completed).toBe(0);expect(e.getStatus().phase).toBe('INTERRUPTED');expect(e.getResult().some(r=>r.decision==='INSUFFICIENT_EVIDENCE')).toBe(true);});
 it('gap discards partial action and explicit resume preserves completed observations',async()=>{const e=create();e.startSynthetic();for(let i=0;i<150;i++)e.processObservation(samplePose(i));e.pause();expect(e.getStatus().completed).toBe(1);await e.resume();for(let i=150;i<300;i++)e.processObservation(samplePose(i));expect(e.getStatus().completed).toBe(2);expect(new Set(e.getResult().map(r=>r.eventId)).size).toBe(e.getResult().length);});
 it('replayed observations cannot produce extra accepted events',()=>{const e=create();e.startSynthetic();for(let i=0;i<150;i++)e.processObservation(samplePose(i));for(let i=0;i<150;i++)e.processObservation(samplePose(i));expect(e.getStatus().completed).toBe(1);expect(e.getStatus().phase).toBe('INTERRUPTED');});
 it('returns detached state, and clears/disposes idempotently',()=>{const e=create();e.startSynthetic();e.processObservation(samplePose(0));const s=e.getStatus();s.pose!.landmarks[11].visibility=0;expect(e.getStatus().pose!.landmarks[11].visibility).toBe(1);e.clear();expect(e.getStatus().pose).toBeNull();e.dispose();e.dispose();expect(()=>e.processObservation(samplePose(1))).toThrow('ENGINE_DISPOSED');});
});
