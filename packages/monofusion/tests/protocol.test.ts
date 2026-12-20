import {describe,it,expect} from 'vitest';
import {ProtocolRuntime,demoProtocol,validateProtocol} from '../src/protocol';
import {evaluateEvidence} from '../src/confidence';
import {AdaptiveInference} from '../src/adaptive-inference';
import {syntheticPose,cycleAngles} from './fixtures';
const decision={status:'ESTIMATED' as const,passedChecks:[],failedChecks:[],qualityIndicators:{}};
describe('protocol evidence and recovery',()=>{
 it('requires complete observed phases and rejects duplicate timestamps',()=>{const p=new ProtocolRuntime();cycleAngles.forEach((a,i)=>p.process(syntheticPose(i*50,a),{elbowAngle:a},decision));expect(p.completed).toBe(1);expect(p.getReceipts()[0].observationTimestamps).toHaveLength(6);p.process(syntheticPose(550),{elbowAngle:170},decision);expect(p.interrupted).toBe(true);});
 it('preserves completed events but discards interrupted phases',()=>{const p=new ProtocolRuntime();cycleAngles.forEach((a,i)=>p.process(syntheticPose(i*50,a),{elbowAngle:a},decision));p.interrupt();p.resume();[60,60,60,170,170,170].forEach((a,i)=>p.process(syntheticPose(1000+i*50),{elbowAngle:a},decision));expect(p.completed).toBe(1);});
 it('rejects invalid configurations',()=>expect(()=>validateProtocol({...demoProtocol,initialState:'missing'})).toThrow());
 it('essential visibility cannot be averaged away',()=>{const pose=syntheticPose(0);pose.landmarks[13].visibility=0;const d=evaluateEvidence({pose,quality:{ready:true,reasonCodes:[],lighting:100,blurVariance:100,visibility:.99,viewpoint:'supported'},consistency:{valid:true,reasonCodes:[]},continuous:true,requiredLandmarks:[11,13,15]});expect(d.status).toBe('INSUFFICIENT_EVIDENCE');});
 it('manual battery and latency constraints affect sampling availability',()=>{const a=new AdaptiveInference();a.setMode('BATTERY_SAVER');expect(a.supports(20)).toBe(false);a.record(200,0);expect(a.supports(10)).toBe(false);});
});

describe('defensive runtime',()=>{
 it('rejects unsupported decision status even without reasons',()=>{const p=new ProtocolRuntime();p.process(syntheticPose(0),{elbowAngle:170},{...decision,status:'INSUFFICIENT_EVIDENCE'});expect(p.interrupted).toBe(true);});
 it('interrupts sparse standalone sampling',()=>{const p=new ProtocolRuntime();p.process(syntheticPose(0),{elbowAngle:170},decision);p.process(syntheticPose(500),{elbowAngle:170},decision);expect(p.reasonCodes).toContain('INSUFFICIENT_SAMPLING');});
 it('detaches receipts from callers',()=>{const p=new ProtocolRuntime();cycleAngles.forEach((a,i)=>{p.process(syntheticPose(i*50),{elbowAngle:a},decision);});const copies=p.getReceipts();copies[0].reasonCodes.push('mutated');expect(p.getReceipts()[0].reasonCodes).toEqual([]);});
});


it('rejects unreachable configured states',()=>{expect(()=>validateProtocol({...demoProtocol,states:[...demoProtocol.states,'ORPHAN']})).toThrow('UNREACHABLE_PROTOCOL_STATE');});
it('times out an observed partial action',()=>{const p=new ProtocolRuntime({...demoProtocol,maxActionDurationMs:120});[0,50,100,150].forEach(t=>p.process(syntheticPose(t),{elbowAngle:170},decision));expect(p.reasonCodes).toContain('ACTION_TIMEOUT');expect(p.getReceipts()[0].observationTimestamps).toContain(150);});
