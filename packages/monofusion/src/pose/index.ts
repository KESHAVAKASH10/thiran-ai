import {FilesetResolver,PoseLandmarker} from '@mediapipe/tasks-vision';
import type {FrameInput,PoseObservation} from '../types';
export interface PoseProviderContract {initialize(config?:PoseConfig):Promise<void>;infer(frame:FrameInput):Promise<PoseObservation>;dispose():void}
export interface PoseConfig {modelVariant?:'lite'|'full';delegate?:'CPU'|'GPU'}
export class MediaPipePoseProvider {
 private generation=0;private model?:PoseLandmarker; private last=-1;private variant: "lite"|"full"="lite";
 async initialize(config:PoseConfig={}){this.dispose();const generation=this.generation;const variant=config.modelVariant??"lite";if(!['lite','full'].includes(variant))throw Error('UNSUPPORTED_MODEL_VARIANT');this.variant=variant;const files=await FilesetResolver.forVisionTasks('/wasm');if(generation!==this.generation)throw Error('POSE_INITIALIZATION_CANCELLED');const model=await PoseLandmarker.createFromOptions(files,{baseOptions:{modelAssetPath:`/models/pose_landmarker_${variant}.task`,delegate:config.delegate??'CPU'},runningMode:'VIDEO',numPoses:4,minPoseDetectionConfidence:0.5,minPosePresenceConfidence:0.5,minTrackingConfidence:0.5});if(generation!==this.generation){model.close();throw Error('POSE_INITIALIZATION_CANCELLED');}this.model=model;}

 async infer(frame:FrameInput):Promise<PoseObservation>{if(!this.model)throw Error('Pose provider not initialized');if(!Number.isFinite(frame.timestampMs)||frame.timestampMs<0||frame.timestampMs<=this.last)throw Error('NON_MONOTONIC_TIMESTAMP');this.last=frame.timestampMs;const result=this.model.detectForVideo(frame.image,frame.timestampMs+1);const map=(p:{x:number;y:number;z:number;visibility?:number;presence?:number})=>({...p,visibility:p.visibility??0,presence:p.presence??p.visibility??0});return {frameId:frame.frameId,timestampMs:frame.timestampMs,width:frame.width,height:frame.height,landmarks:(result.landmarks[0]??[]).map(map),worldLandmarks:(result.worldLandmarks[0]??[]).map(map),candidates:result.landmarks.map((landmarks,i)=>({landmarks:landmarks.map(map),worldLandmarks:(result.worldLandmarks[i]??[]).map(map)})),subjectCount:result.landmarks.length,source:'mediapipe',modelVersion:`tasks-vision@0.10.32/pose-landmarker-${this.variant}-float16-v1`};}
 reset(){this.dispose();}
 dispose(){this.generation++;this.model?.close();this.model=undefined;this.last=-1;}
}
export {MediaPipePoseProvider as PoseProvider};
export const SKELETON_CONNECTIONS=PoseLandmarker.POSE_CONNECTIONS.map(c=>[c.start,c.end] as const);


