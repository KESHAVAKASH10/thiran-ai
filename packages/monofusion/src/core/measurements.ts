import type {PoseObservation} from '../types';
import {calculateAngle2D,toPixels,distance2D} from '../geometry';

export type ImageMetric=(pose:PoseObservation)=>number|null;
function points(p:PoseObservation,indices:number[],minVisibility=.65,minPresence=.65){
 const landmarks=indices.map(i=>p.landmarks[i]);
 if(landmarks.some(l=>!l||l.visibility<minVisibility||l.presence<minPresence||![l.x,l.y].every(Number.isFinite)))return null;
 return landmarks.map(l=>toPixels(l,p.width,p.height));
}
export function jointAngle(indices:readonly [number,number,number],minVisibility=.65,minPresence=.65):ImageMetric{
 return pose=>{const p=points(pose,[...indices],minVisibility,minPresence);return p?calculateAngle2D(p[0],p[1],p[2]):null;};
}
/** Reusable projected measurements. No world-depth or physical-unit inference. */
export function imageDistance(indices:readonly [number,number],minVisibility=.65,minPresence=.65):ImageMetric{
 return pose=>{const p=points(pose,[...indices],minVisibility,minPresence);return p?distance2D(p[0],p[1]):null;};
}
export function createBuiltInMetrics(minVisibility=.65,minPresence=.65):Record<string,ImageMetric>{return {
 elbowAngle:jointAngle([11,13,15],minVisibility,minPresence),leftElbowAngle:jointAngle([11,13,15],minVisibility,minPresence),
 rightElbowAngle:jointAngle([12,14,16],minVisibility,minPresence),leftKneeAngle:jointAngle([23,25,27],minVisibility,minPresence),
 rightKneeAngle:jointAngle([24,26,28],minVisibility,minPresence),shoulderWidthPixels:imageDistance([11,12],minVisibility,minPresence)
};}
export const builtInMetrics=createBuiltInMetrics();
