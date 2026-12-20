import type {ExerciseKind} from './index';
import type {Landmark,PoseObservation} from '../types';
export type ExerciseScenario='valid'|'invalid';
export interface AnnotatedExercisePose extends PoseObservation {annotation:string}
const base=():Landmark[]=>Array.from({length:33},(_,i)=>({x:i%2?.48:.52,y:.1+(i/33)*.8,z:0,visibility:1,presence:1}));
function stage(kind:ExerciseKind,phase:number,invalid:boolean):Landmark[]{const l=base();const set=(i:number,x:number,y:number)=>{l[i]={x,y,z:0,visibility:1,presence:1};};const pair=(a:number,b:number,x:number,y:number)=>{set(a,x-.015,y);set(b,x+.015,y);};
 if(kind==='squat'){const deep=phase===1;pair(11,12,.45,.25);pair(23,24,deep?.3:.45,deep?.7:.5);pair(25,26,deep?.5:.45,deep?(invalid?.67:.7):.7);pair(27,28,deep&&invalid?.6:deep?.5:.45,.9);if(deep&&invalid){pair(23,24,.35,.55);pair(25,26,.5,.7);pair(27,28,.5,.9);}}
 if(kind==='pushup'){const down=phase===1;pair(11,12,.25,down?.55:.4);pair(23,24,.55,down?(invalid?.8:.55):.4);pair(27,28,.85,down?.55:.4);pair(13,14,down?.35:.25,down?.55:.6);pair(15,16,down?.35:.25,down?.75:.8);}
 if(kind==='pullup'){const up=phase===1;pair(9,10,.5,up?(invalid?.35:.22):.42);pair(11,12,up?.45:.4,up?.5:.65);pair(13,14,up?.3:.4,up?.5:.4);pair(15,16,up?.3:.4,.3);pair(23,24,.45,up?.7:.8);pair(27,28,.45,up?.85:.95);}
 if(kind==='verticaljump'){const air=phase===1;pair(11,12,.5,air?.25:.35);pair(23,24,.5,air?.45:.6);pair(25,26,.5,air?.6:.75);pair(27,28,.5,air?.75:.9);if(air&&invalid)set(28,.515,.9);}
 if(kind==='running'){pair(11,12,.5,.25);pair(23,24,.5,.5);pair(27,28,.5,.9);const alternate=phase%2===1&&!invalid;set(25,.46,alternate?.62:.75);set(26,.54,alternate?.75:.62);}
 return l;}
/**
 * Generated annotated projected-joint trajectories, not inferred or real athlete data.
 * Pullup uses mouth-midpoint above a user supplied bar as a visible proxy, not certified chin clearance.
 * Jump is bilateral projected floor-line crossing, not physical jump height.
 * Running is alternating projected knees, not speed, distance or certified gait cycles.
 * Sag/shallow/partial/one-foot cases are synthetic rule tests; they do not validate real-world exercise form.
 */
export function exerciseSequence(kind:ExerciseKind,scenario:ExerciseScenario='valid'):AnnotatedExercisePose[]{const result:AnnotatedExercisePose[]=[];const phases=kind==='running'?4:3;for(let phase=0;phase<phases;phase++){const target=stage(kind,phase,scenario==='invalid'),prior=stage(kind,Math.max(0,phase-1),scenario==='invalid');for(let f=0;f<16;f++){const a=phase===0?1:Math.min(1,(f+1)/4);const landmarks=target.map((p,i)=>({...p,x:prior[i].x+(p.x-prior[i].x)*a,y:prior[i].y+(p.y-prior[i].y)*a}));const n=result.length;result.push({frameId:`fixture-${kind}-${scenario}-${n}`,timestampMs:n*50,width:1000,height:1000,landmarks,worldLandmarks:[],subjectCount:1,source:'synthetic',modelVersion:'annotated-projected-joints-v1',annotation:kind==='running'?(scenario==='invalid'?'same-side-only':`alternating-side-${phase%2}`):phase===1?(scenario==='valid'?'observed-excursion':'observed-incomplete-or-invalid-excursion'):'observed-start-or-return'});}}return result;}


