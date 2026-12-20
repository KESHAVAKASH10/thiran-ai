import {it,expect} from 'vitest';
import {IntegrityEngine} from '../src/integrity';
import {ColorObjectProvider} from '../src/object-fusion';
import {TemporalEngine} from '../src/temporal';
import type {PoseObservation} from '../src/types';
const frame=(timestampMs:number,frameId=String(timestampMs))=>({frameId,timestampMs,width:64,height:64});
it('timestamps reasons and detects repeated fingerprints without claiming manipulation',()=>{const e=new IntegrityEngine();e.inspect({...frame(0),fingerprint:'abc'});const r=e.inspect({...frame(33),fingerprint:'abc'});expect(r.continuous).toBe(false);expect(r.reasons).toContainEqual({code:'REPEATED_IMAGE',timestampMs:33,previousTimestampMs:0});});
it('rejects replayed events, invalid dimensions and timestamps',()=>{const e=new IntegrityEngine();expect(e.acceptEvent('event')).toBe(true);expect(e.acceptEvent('event')).toBe(false);expect(e.inspect({...frame(0),width:Infinity}).accepted).toBe(false);expect(e.inspect(frame(NaN)).reasons[0].timestampMs).toBeNull();});
it('temporal integrates standalone integrity and rejects nonfinite landmarks',()=>{const e=new TemporalEngine();const p={...frame(0),landmarks:[{x:NaN,y:0,z:0,visibility:1,presence:1}],worldLandmarks:[],subjectCount:1,source:'synthetic',modelVersion:'test'} as PoseObservation;expect(e.process(p).reasonCodes).toContain('INVALID_COORDINATE');e.process({...p,timestampMs:33,frameId:"33",landmarks:[]});expect(e.lastIntegrityReasons).toEqual([]);});
const marker=(left:number,second=false):ImageData=>{const data=new Uint8ClampedArray(64*64*4);for(let y=10;y<18;y++)for(let x=left;x<left+8;x++)data[(y*64+x)*4]=255;if(second)for(let y=40;y<48;y++)for(let x=40;x<48;x++)data[(y*64+x)*4]=255;return {data,width:64,height:64} as ImageData;};
it('continues only locally associated marker tracks and emits lost upon ambiguity',()=>{const e=new ColorObjectProvider();const first=e.infer(marker(10),0)[0];const next=e.infer(marker(12),33)[0];expect(next.id).toBe(first.id);expect(e.infer(marker(12,true),66)[0].status).toBe('lost');expect(e.infer(marker(12),99)[0].id).not.toBe(first.id);});
it('reacquisition after a long gap creates a new visual track',()=>{const e=new ColorObjectProvider();const first=e.infer(marker(10),0)[0];expect(e.infer(marker(10),1000)[0].id).not.toBe(first.id);});

import {distance3D,calculateAngle3D,toPixels,midpoint} from '../src/geometry';
import {evaluateViewpoint} from '../src/camera-intelligence';
it('never creates missing depth or mixes normalized depth into pixels',()=>{expect(distance3D({x:0,y:0},{x:1,y:1})).toBeNaN();expect(calculateAngle3D({x:0,y:0},{x:1,y:0},{x:1,y:1})).toBeNull();expect(toPixels({x:.5,y:.5,z:.3},64,64)).not.toHaveProperty('z');expect(midpoint({x:0,y:0},{x:1,y:1})).not.toHaveProperty('z');});
it('viewpoint checks abstain for unverified geometry and unsupported3D',()=>{const p={...frame(0),landmarks:[],worldLandmarks:[],subjectCount:0,source:'synthetic',modelVersion:'test'} as PoseObservation;expect(evaluateViewpoint(p,[],'relative-motion').reasonCodes).toContain('VIEWPOINT_UNVERIFIED');expect(evaluateViewpoint(p,[],'absolute-3d',true).supported).toBe(false);});
