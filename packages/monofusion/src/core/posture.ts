import type {PoseObservation} from '../types';
import {createBuiltInMetrics} from './measurements';
/** Projected posture hints, not body-orientation or gaze identification. */
export function projectedPosture(p:PoseObservation):'standing'|'hip-down'|'horizontal'|'bent'|'unknown'{
 const torso=[11,12,23,24].map(i=>p.landmarks[i]);if(torso.some(l=>!l||l.visibility<.65||l.presence<.65))return 'unknown';
 const sx=(torso[0].x+torso[1].x)*p.width/2,sy=(torso[0].y+torso[1].y)*p.height/2;
 const hx=(torso[2].x+torso[3].x)*p.width/2,hy=(torso[2].y+torso[3].y)*p.height/2;
 if(Math.abs(sx-hx)>Math.abs(sy-hy)*1.5)return 'horizontal';
 const m=createBuiltInMetrics(),left=m.leftKneeAngle(p),right=m.rightKneeAngle(p);if(left===null||right===null)return 'unknown';
 const knee=(left+right)/2;if(knee>=155&&sy<hy&&Math.abs(sx-hx)<Math.abs(sy-hy)*.65)return 'standing';
 if(knee<=120&&((p.landmarks[23].y+p.landmarks[24].y)/2)>Math.min(p.landmarks[25].y,p.landmarks[26].y)-.05)return 'hip-down';
 return 'bent';
}
