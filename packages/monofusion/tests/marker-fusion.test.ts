import {it,expect} from 'vitest';
import {MonoFusion} from '../src/core';
import {markerCycleProtocol,sampleMarkerImage} from '../src/core/protocols';
import {samplePose} from '../src/sample';
it('synchronizes real pixel segmentation with synthetic pose and includes object evidence',()=>{
 const e=new MonoFusion({} as HTMLVideoElement,markerCycleProtocol);e.startSynthetic();
 for(let i=0;i<150;i++)e.processObservation(samplePose(i),sampleMarkerImage());
 expect(e.getStatus().completed).toBe(1);
 const receipt=e.getResult().find(r=>r.decision==='ESTIMATED')!;
 expect(receipt.evidence.phaseEvidence).toHaveLength(3);
 expect((receipt.evidence.observationContext as {objects:unknown[]}).objects).toHaveLength(1);
 expect(receipt.source).toBe('synthetic');e.dispose();
});
it('cannot complete when the required marker disappears during movement',()=>{
 const e=new MonoFusion({} as HTMLVideoElement,markerCycleProtocol);e.startSynthetic();
 for(let i=0;i<150;i++)e.processObservation(samplePose(i),i>=65&&i<=85?null:sampleMarkerImage());
 expect(e.getStatus().completed).toBe(0);expect(e.getResult().some(r=>r.reasonCodes.includes('REQUIRED_OBJECT_MISSING'))).toBe(true);e.dispose();
});
