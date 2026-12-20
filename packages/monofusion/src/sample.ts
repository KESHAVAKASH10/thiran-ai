import type {PoseObservation} from './types';
/** Explicit generated observations, never presented as model inference. */
export function samplePose(i:number,missing=false):PoseObservation {
 const phase=i%150;const angle=phase<35?170:phase<60?170-(phase-35)/25*110:phase<95?60:phase<120?60+(phase-95)/25*110:170;
 const pts=[[.5,.15],[.48,.14],[.47,.14],[.46,.15],[.52,.14],[.53,.14],[.54,.15],[.44,.16],[.56,.16],[.48,.19],[.52,.19],[.38,.3],[.62,.3],[.38,.5],[.66,.5],[.4,.7],[.68,.7],[.4,.72],[.69,.72],[.39,.73],[.67,.73],[.38,.71],[.66,.71],[.43,.58],[.57,.58],[.42,.77],[.58,.77],[.4,.95],[.6,.95],[.39,.96],[.61,.96],[.44,.98],[.65,.98]];
 const radians=angle*Math.PI/180;pts[15]=[.38+Math.sin(radians)*.2,.5-Math.cos(radians)*.2];
 const landmarks=pts.map(([x,y])=>({x,y,z:0,visibility:1,presence:1}));if(missing&&phase>65&&phase<85)landmarks[15].visibility=0;
 return {frameId:`sample-${i}`,timestampMs:i*1000/15,width:640,height:640,landmarks,worldLandmarks:[],subjectCount:1,source:'synthetic',modelVersion:'generated-fixture/1'};
}
