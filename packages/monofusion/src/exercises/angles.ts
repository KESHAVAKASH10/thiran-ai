import {calculateAngle2D,toPixels} from '../geometry';
import type {PoseObservation} from '../types';

export const BODY_ANGLE_JOINTS={
 leftElbow:[11,13,15],rightElbow:[12,14,16],
 leftShoulder:[13,11,23],rightShoulder:[14,12,24],
 leftHip:[11,23,25],rightHip:[12,24,26],
 leftKnee:[23,25,27],rightKnee:[24,26,28],
 leftAnkle:[25,27,31],rightAnkle:[26,28,32],
 leftBodyLine:[11,23,27],rightBodyLine:[12,24,28],
} as const;
export type BodyAngle=keyof typeof BODY_ANGLE_JOINTS;
export type JointAngles=Record<BodyAngle,number|null>;
export const BODY_ANGLE_LABELS:Record<BodyAngle,string>={leftElbow:'Left elbow',rightElbow:'Right elbow',leftShoulder:'Left shoulder',rightShoulder:'Right shoulder',leftHip:'Left hip',rightHip:'Right hip',leftKnee:'Left knee',rightKnee:'Right knee',leftAnkle:'Left ankle',rightAnkle:'Right ankle',leftBodyLine:'Left shoulder–hip–ankle line',rightBodyLine:'Right shoulder–hip–ankle line'};
/** Projected angles in degrees, aspect-corrected. Missing evidence stays null. */
export function measureJointAngles(pose:PoseObservation,minVisibility=.65):JointAngles{
 return Object.fromEntries(Object.entries(BODY_ANGLE_JOINTS).map(([name,ids])=>{
  const points=ids.map(id=>pose.landmarks[id]);
  const visible=Number.isFinite(pose.width)&&pose.width>0&&Number.isFinite(pose.height)&&pose.height>0&&points.every(p=>p&&[p.x,p.y,p.visibility,p.presence].every(Number.isFinite)&&p.x>=0&&p.x<=1&&p.y>=0&&p.y<=1&&p.visibility>=minVisibility&&p.presence>=minVisibility);
  return [name,visible?calculateAngle2D(toPixels(points[0],pose.width,pose.height),toPixels(points[1],pose.width,pose.height),toPixels(points[2],pose.width,pose.height)):null];
 })) as JointAngles;
}
export interface AngleConstraint{angle:BodyAngle;phase:'start'|'excursion'|'throughout';min?:number;max?:number}
export function validateAngleConstraints(rules:readonly AngleConstraint[]){
 if(!Array.isArray(rules)||rules.length>12)throw Error('INVALID_ANGLE_RULES');const keys=new Set<string>();
 for(const rule of rules){if(!rule||!Object.hasOwn(BODY_ANGLE_JOINTS,rule.angle)||!['start','excursion','throughout'].includes(rule.phase)||rule.min===undefined&&rule.max===undefined||[rule.min,rule.max].some(n=>n!==undefined&&(!Number.isFinite(n)||n<0||n>180))||(rule.min??0)>(rule.max??180)||keys.has(rule.angle+rule.phase))throw Error('INVALID_ANGLE_RULES');keys.add(rule.angle+rule.phase);}
}
export function angleRuleSatisfied(rule:AngleConstraint,angles:JointAngles){const value=angles[rule.angle];return value!==null&&value>=(rule.min??0)&&value<=(rule.max??180);}
export function angleReason(rule:AngleConstraint){return `JOINT_ANGLE:${rule.angle}:${rule.min??0}:${rule.max??180}`;}
export function describeAngleReason(code:string){const [prefix,name,min,max]=code.split(':');return prefix==='JOINT_ANGLE'&&Object.hasOwn(BODY_ANGLE_LABELS,name)?`${BODY_ANGLE_LABELS[name as BodyAngle]} did not stay within your selected ${min}°–${max}° range.`:null;}
