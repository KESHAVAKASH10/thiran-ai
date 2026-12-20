import {it,expect} from 'vitest';
import {measureJointAngles,validateAngleConstraints,describeAngleReason} from '../src/exercises/angles';
import {ExerciseRuntime} from '../src/exercises';
import {exerciseSequence} from '../src/exercises/samples';
import {MonoFusion} from '../src/core';
import {exerciseProtocol} from '../src/core/protocols';
const decision={status:'ESTIMATED' as const,passedChecks:[],failedChecks:[],qualityIndicators:{}};
it('measures bilateral joints using image aspect ratio, with null for hidden or collapsed geometry',()=>{
 const pose=exerciseSequence('squat')[0];expect(measureJointAngles(pose).leftKnee).toBeCloseTo(180);expect(measureJointAngles(pose).leftHip).toBeCloseTo(180);
 pose.width=200;pose.height=100;pose.landmarks[13]={x:.5,y:.5,z:0,visibility:1,presence:1};pose.landmarks[11]={x:.5,y:.7,z:0,visibility:1,presence:1};pose.landmarks[23]={x:.7,y:.7,z:0,visibility:1,presence:1};expect(measureJointAngles(pose).leftShoulder).toBeCloseTo(90);pose.landmarks[13].visibility=.2;expect(measureJointAngles(pose).leftShoulder).toBeNull();pose.landmarks[25]={...pose.landmarks[23]};expect(measureJointAngles(pose).leftHip).toBeNull();
});
it('validates selected joint/phase ranges and rejects malformed configurations',()=>{for(const rules of [[{angle:'leftKnee',phase:'start',min:190}],[{angle:'leftKnee',phase:'start',min:100,max:80}],[{angle:'unknown',phase:'start',min:0}],[{angle:'leftKnee',phase:'start'}]])expect(()=>validateAngleConstraints(rules as never)).toThrow();expect(describeAngleReason('JOINT_ANGLE:leftShoulder:100:180')).toContain('Left shoulder');});
it('uses hip angle as an additional squat depth parameter and stores observed extrema',()=>{
 const allowed=new ExerciseRuntime('squat',{angleRules:[{angle:'leftHip',phase:'excursion',max:100}]});const rejected=new ExerciseRuntime('squat',{angleRules:[{angle:'leftHip',phase:'excursion',min:110}]});for(const pose of exerciseSequence('squat')){allowed.process(pose,decision,pose);rejected.process(pose,decision,pose);}expect(allowed.validCount).toBe(1);expect(rejected.validCount).toBe(0);expect(rejected.invalidCount).toBe(1);expect(rejected.getEvents()[0].reasonCodes).toContain('JOINT_ANGLE:leftHip:110:180');expect(allowed.getEvents()[0].metrics.min_leftHip).toBeLessThan(100);
});
it('enforces shoulder angles during pull-up start and excursion',()=>{
 const e=new ExerciseRuntime('pullup',{angleRules:[{angle:'leftShoulder',phase:'start',min:140},{angle:'leftShoulder',phase:'excursion',max:120}]});for(const pose of exerciseSequence('pullup'))e.process(pose,decision,pose);expect(e.validCount).toBe(1);expect(e.getEvents()[0].metrics.leftShoulder).not.toBeNull();
 const blocked=new ExerciseRuntime('pullup',{angleRules:[{angle:'leftShoulder',phase:'start',max:100}]});for(const pose of exerciseSequence('pullup'))blocked.process(pose,decision,pose);expect(blocked.validCount).toBe(0);
});
it('flags a sustained optional angle violation during the active movement',()=>{
 const e=new ExerciseRuntime('squat',{angleRules:[{angle:'leftHip',phase:'throughout',min:150}]});for(const pose of exerciseSequence('squat'))e.process(pose,decision,pose);expect(e.invalidCount).toBe(1);expect(e.getEvents()[0].reasonCodes).toContain('JOINT_ANGLE:leftHip:150:180');
});
it('missing optional angle evidence interrupts a partial rep without labeling it invalid',()=>{
 const e=new ExerciseRuntime('squat',{angleRules:[{angle:'leftShoulder',phase:'throughout',min:0,max:180}]});for(const [i,pose]of exerciseSequence('squat').entries()){if(i>=23)pose.landmarks[13].visibility=0;e.process(pose,decision,pose);}expect(e.validCount).toBe(0);expect(e.invalidCount).toBe(0);expect(e.unassessableCount).toBe(1);expect(e.getEvents()[0].reasonCodes).toContain('ANGLE_MEASUREMENT_UNAVAILABLE');
});
it('adds selected angle joints to pipeline visibility requirements and prevents incompatible checkpoint restore',()=>{
 const e=new MonoFusion({} as HTMLVideoElement,exerciseProtocol('squat'),{exercise:'squat',exerciseOptions:{angleRules:[{angle:'leftShoulder',phase:'throughout',min:0}]}});expect(e.protocol.definition.requiredLandmarks).toContain(13);e.startSynthetic();for(const pose of exerciseSequence('squat'))e.processObservation(pose);expect(e.getStatus().measurements?.leftKnee).toBeGreaterThan(170);const other=new ExerciseRuntime('squat');expect(()=>other.restore(e.exercise!.snapshot())).toThrow();e.dispose();
});
