import {measureJointAngles,validateAngleConstraints,angleRuleSatisfied,angleReason,type AngleConstraint} from './angles';
export * from './angles';
export * from './evidence-policy';
import {AutomaticReference,type ReferenceEstimate,type ReferenceKind} from './auto-reference';
import {calculateAngle2D,toPixels} from '../geometry';
import type{PoseObservation,EvidenceDecision}from'../types';
export const EXERCISE_RULES_VERSION='1.2.0-provisional';
export type ExerciseKind='running'|'squat'|'pushup'|'pullup'|'verticaljump';
export interface ExerciseOptions {simpleMode?:boolean;strictMode?:boolean;angleRules?:AngleConstraint[];floorLine?:number;barLine?:number;dwellFrames?:number;minDurationMs?:number;maxDurationMs?:number;flexionAngle?:number;extensionAngle?:number}
export interface ExerciseEvent{id:string;kind:ExerciseKind;status:'VALID'|'INVALID'|'UNASSESSABLE';reasonCodes:string[];timestampMs:number;metrics:Record<string,number|null>}
export const exerciseLandmarks:Record<ExerciseKind,number[]>={squat:[23,25,27,24,26,28],pushup:[11,13,15,23,27],pullup:[9,10,11,13,15,12,14,16],verticaljump:[23,24,27,28],running:[23,24,25,26,27,28]};
export class ExerciseRuntime {
 phase='SEEK_START';validCount=0;invalidCount=0;unassessableCount=0;private events:ExerciseEvent[]=[];private angleBadCounts=new Map<string,number>();private angleFailure:string|null=null;private angleDepthFailure:string|null=null;private angleExtrema:Record<string,number>={};private repMinElbow=Infinity;private repMinBody=Infinity;private repMinKnee=Infinity;private serial=0;private last=-Infinity;private started=0;private candidate='';private dwell=0;private qualified=false;private side='';private baseHip=0;private failureReason='OBSERVED_RANGE_INCOMPLETE';private alignmentBadCount=0;private alignmentLost=false;private setupReason:string|null=null;private autoReference?:AutomaticReference;private automaticValue?:number;private referenceSource:'AUTO_POSE'|'MANUAL'|null=null;private referenceTrack?:string;private referenceDimensions='';
 constructor(public kind:ExerciseKind,public options:ExerciseOptions={}){if(!exerciseLandmarks[kind])throw Error('UNKNOWN_EXERCISE');validateAngleConstraints(options.angleRules??[]);this.options=structuredClone(options);for(const key of ['dwellFrames','minDurationMs','maxDurationMs','flexionAngle','extensionAngle']as const){const n=options[key];if(n!==undefined&&(!Number.isFinite(n)||n<=0||(key==='dwellFrames'&&(!Number.isInteger(n)||n>1000))||((key==='flexionAngle'||key==='extensionAngle')&&n>180)))throw Error('INVALID_EXERCISE_OPTION');}for(const n of [options.floorLine,options.barLine])if(n!==undefined&&(!Number.isFinite(n)||n<0||n>1))throw Error('INVALID_REFERENCE');}
 private referenceKind():ReferenceKind|null{return this.kind==='pullup'?'barLine':this.kind==='verticaljump'?'floorLine':null;}
 getReference():ReferenceEstimate|undefined{const kind=this.referenceKind();if(!kind)return;const value=this.options[kind];return value===undefined?(this.autoReference??new AutomaticReference(kind)).getState():{status:'READY',kind,value,source:this.referenceSource??'MANUAL',samples:this.referenceSource==='AUTO_POSE'?this.autoReference?.getState().samples??0:0,reason:'AUTO_REFERENCE_READY'};}
 observeReference(p:PoseObservation,d:EvidenceDecision){const kind=this.referenceKind();if(!kind)return;
  const dimensions=p.width+'x'+p.height,changed=this.referenceDimensions&&this.referenceDimensions!==dimensions||this.referenceTrack&&p.selectedSubjectId&&this.referenceTrack!==p.selectedSubjectId;
  if(changed&&this.referenceSource==='AUTO_POSE')this.invalidateReference();
  this.referenceDimensions=dimensions;this.referenceTrack=p.selectedSubjectId;
  if(this.options[kind]!==undefined){
   this.referenceSource=this.options[kind]===this.automaticValue?'AUTO_POSE':'MANUAL';
   const a=p.landmarks[kind==='floorLine'?27:15],b=p.landmarks[kind==='floorLine'?28:16];
   const lowerFloor=kind==='floorLine'&&a&&b&&(a.y+b.y)/2>this.options[kind]!+.05;
   if(this.referenceSource==='AUTO_POSE'&&this.phase!=='ACTIVE'&&!d.failedChecks.length&&lowerFloor){this.invalidateReference();this.interrupt('AUTO_REFERENCE_REACQUIRING');}else return;
  }
  if(this.automaticValue!==undefined){this.autoReference?.reset();this.automaticValue=undefined;}
  this.autoReference??=new AutomaticReference(kind);const estimate=this.autoReference.update(p,d);
  if(estimate.status==='READY'){this.options[kind]=estimate.value;this.automaticValue=estimate.value;this.referenceSource='AUTO_POSE';}
 }
 setReference(kind:ReferenceKind,y:number){if(!Number.isFinite(y)||y<0||y>1)throw Error('INVALID_REFERENCE');this.options[kind]=y;this.referenceSource='MANUAL';this.automaticValue=undefined;this.autoReference?.reset();}
 invalidateReference(){this.setupReason=null;const kind=this.referenceKind();if(kind)this.options[kind]=undefined;this.autoReference?.reset();this.automaticValue=undefined;this.referenceSource=null;this.referenceTrack=undefined;this.referenceDimensions='';}
 private emit(status:ExerciseEvent['status'],reasonCodes:string[],timestampMs:number,metrics:ExerciseEvent['metrics']){const e={id:`${this.kind}-${++this.serial}`,kind:this.kind,status,reasonCodes,timestampMs,metrics};this.events.push(e);if(this.events.length>100)this.events.shift();if(status==='VALID')this.validCount++;else if(status==='INVALID')this.invalidCount++;else this.unassessableCount++;return structuredClone(e);}
 private settle(value:string){if(this.candidate!==value){this.candidate=value;this.dwell=0;}return ++this.dwell>=(this.options.dwellFrames??3);}
 process(p:PoseObservation,d:EvidenceDecision,rawPose?:PoseObservation):ExerciseEvent|null {
  if(this.options.simpleMode){return this.processSimple(p,d);}
  this.observeReference(rawPose??p,d);
 if(rawPose&&exerciseLandmarks[this.kind].some(i=>{const l=rawPose.landmarks[i];return !l||![l.x,l.y,l.visibility,l.presence].every(Number.isFinite)||l.visibility<.65||l.presence<.65;}))return this.interrupt('REQUIRED_LANDMARK_MISSING');
 const ids=exerciseLandmarks[this.kind],bad=ids.some(i=>{const l=p.landmarks[i];return !l||![l.x,l.y,l.visibility,l.presence].every(Number.isFinite)||l.x<0||l.x>1||l.y<0||l.y>1||l.visibility<.65||l.presence<.65;});
 const gap=!Number.isFinite(p.timestampMs)||p.timestampMs<=this.last||(Number.isFinite(this.last)&&p.timestampMs-this.last>250);this.last=p.timestampMs;
 if(bad||gap||!['OBSERVED','ESTIMATED'].includes(d.status)||d.failedChecks.length){const active=this.phase==='ACTIVE';this.phase='SEEK_START';this.side='';this.dwell=0;return active?this.emit('UNASSESSABLE',[gap?'TRACKING_INTERRUPTED':bad?'REQUIRED_LANDMARK_MISSING':d.failedChecks[0]??'INSUFFICIENT_EVIDENCE'],p.timestampMs,{}):null;}
 const point=(i:number)=>({x:p.landmarks[i].x*p.width,y:p.landmarks[i].y*p.height});const angle=(a:number,b:number,c:number)=>{if(!p.landmarks[a]||!p.landmarks[b]||!p.landmarks[c])return NaN;const A=point(a),B=point(b),C=point(c),u=[A.x-B.x,A.y-B.y],v=[C.x-B.x,C.y-B.y],n=Math.hypot(...u)*Math.hypot(...v);return n?Math.acos(Math.max(-1,Math.min(1,(u[0]*v[0]+u[1]*v[1])/n)))*180/Math.PI:NaN;};
 const knee=(angle(23,25,27)+angle(24,26,28))/2,elbow=angle(11,13,15),hip=((p.landmarks[23]?.y??NaN)+(p.landmarks[24]?.y??NaN))/2,feet=((p.landmarks[27]?.y??NaN)+(p.landmarks[28]?.y??NaN))/2;const jointAngles=measureJointAngles(p),observedAngles=measureJointAngles(rawPose??p);if(this.phase==='ACTIVE'){if(Number.isFinite(elbow))this.repMinElbow=Math.min(this.repMinElbow,elbow);if(Number.isFinite(knee))this.repMinKnee=Math.min(this.repMinKnee,knee);}const metrics:Record<string,number|null>={...jointAngles,kneeAngle:Number.isFinite(knee)?knee:null,elbowAngle:Number.isFinite(elbow)?elbow:null,hipY:Number.isFinite(hip)?hip:null,feetY:Number.isFinite(feet)?feet:null,minElbowAngle:Number.isFinite(this.repMinElbow)?Math.round(this.repMinElbow):null,minBodyAngle:Number.isFinite(this.repMinBody)?Math.round(this.repMinBody):null,minKneeAngle:Number.isFinite(this.repMinKnee)?Math.round(this.repMinKnee):null};let start=false,move=false,qualify=false;
 const strict=Boolean(this.options.strictMode);
 const extension=this.options.extensionAngle??(strict?160:155);
 const bodyFloor=strict?158:150;
 const pushupFlex=this.options.flexionAngle??(strict?90:95);
 const squatFlex=this.options.flexionAngle??(strict?95:100);
 if(this.kind==='squat'){if(!Number.isFinite(knee))return this.interrupt('DEGENERATE_GEOMETRY');this.failureReason='SQUAT_DEPTH_NOT_REACHED';start=knee>=extension;move=knee<145;qualify=knee<=squatFlex&&hip>=Math.min(p.landmarks[25].y,p.landmarks[26].y)-(strict?.015:.03);}
 if(this.kind==='pushup'){if(!Number.isFinite(elbow)||!Number.isFinite(angle(11,23,27)))return this.interrupt('DEGENERATE_GEOMETRY');const body=angle(11,23,27);const rawBody=rawPose?calculateAngle2D(toPixels(rawPose.landmarks[11],p.width,p.height),toPixels(rawPose.landmarks[23],p.width,p.height),toPixels(rawPose.landmarks[27],p.width,p.height)):body;if(this.phase==='ACTIVE'){if(Number.isFinite(body))this.repMinBody=Math.min(this.repMinBody,body);this.alignmentBadCount=body<bodyFloor&&rawBody!==null&&rawBody<bodyFloor?this.alignmentBadCount+1:0;if(this.alignmentBadCount>=(this.options.dwellFrames??3))this.alignmentLost=true;}this.failureReason=this.alignmentLost?'HIP_ALIGNMENT_LOST':'PUSHUP_DEPTH_NOT_REACHED';start=elbow>=extension;move=elbow<145;const observedElbow=rawPose?calculateAngle2D(toPixels(rawPose.landmarks[11],p.width,p.height),toPixels(rawPose.landmarks[13],p.width,p.height),toPixels(rawPose.landmarks[15],p.width,p.height)):elbow;if(this.phase==='ACTIVE'&&observedElbow!==null)this.repMinElbow=Math.min(this.repMinElbow,observedElbow);qualify=observedElbow!==null&&observedElbow<=pushupFlex&&body>=bodyFloor&&rawBody!==null&&rawBody>=bodyFloor;}
 if(this.kind==='pullup'){const rightElbow=angle(12,14,16);if(!Number.isFinite(rightElbow))return this.interrupt('DEGENERATE_GEOMETRY');if(!Number.isFinite(elbow))return this.interrupt('DEGENERATE_GEOMETRY');this.failureReason='FACE_REFERENCE_NOT_ABOVE_BAR';if(this.options.barLine===undefined)return null;const grip=Math.abs(p.landmarks[15].y-this.options.barLine)<.05&&Math.abs(p.landmarks[16].y-this.options.barLine)<.05;this.setupReason=!grip?'BAR_REFERENCE_NOT_ALIGNED':this.phase==='SEEK_START'&&(elbow<extension||rightElbow<extension)?'PULLUP_START_EXTENSION_REQUIRED':null;start=grip&&((p.landmarks[9].y+p.landmarks[10].y)/2)>this.options.barLine&&elbow>=extension&&rightElbow>=extension;move=grip&&(elbow<145||rightElbow<145);qualify=grip&&((p.landmarks[9].y+p.landmarks[10].y)/2)<this.options.barLine&&elbow<110&&rightElbow<110;}
 if(this.kind==='verticaljump'){this.failureReason='BILATERAL_LIFTOFF_NOT_OBSERVED';if(this.options.floorLine===undefined)return null;start=Math.abs(feet-this.options.floorLine)<.025;move=feet<this.options.floorLine-.035;qualify=p.landmarks[27].y<this.options.floorLine-.035&&p.landmarks[28].y<this.options.floorLine-.035&&hip<this.baseHip-.025;}
 if(this.kind==='running'&&(this.options.angleRules??[]).length){const failed=this.options.angleRules!.find(r=>!angleRuleSatisfied(r,observedAngles));if(failed){if(observedAngles[failed.angle]===null){this.setupReason='ANGLE_MEASUREMENT_UNAVAILABLE';return this.interrupt('ANGLE_MEASUREMENT_UNAVAILABLE');}this.setupReason=angleReason(failed);this.side='';this.phase='SEEK_START';this.candidate='';this.dwell=0;return null;}this.setupReason=null;}
 if(this.kind==='running'){if(rawPose){const rd=rawPose.landmarks[25].y-rawPose.landmarks[26].y;const fd=p.landmarks[25].y-p.landmarks[26].y;if(Math.sign(rd)!==Math.sign(fd)||Math.abs(rd)<=.035){this.dwell=0;return null;}}const delta=p.landmarks[25].y-p.landmarks[26].y;const side=delta>.035?'left':delta<-.035?'right':'';if(!side){this.dwell=0;return null;}if(this.settle(side)&&side!==this.side){const prior=this.side;this.side=side;this.phase='RUNNING';if(prior)return this.emit('VALID',['PROJECTED_ALTERNATING_STEP'],p.timestampMs,metrics);}return null;}
 if(rawPose){const rawAngle=(a:number,b:number,c:number)=>{const A=rawPose.landmarks[a],B=rawPose.landmarks[b],C=rawPose.landmarks[c];if(!A||!B||!C)return NaN;const ux=(A.x-B.x)*p.width,uy=(A.y-B.y)*p.height,vx=(C.x-B.x)*p.width,vy=(C.y-B.y)*p.height,n=Math.hypot(ux,uy)*Math.hypot(vx,vy);return n?Math.acos(Math.max(-1,Math.min(1,(ux*vx+uy*vy)/n)))*180/Math.PI:NaN;};const ra=this.kind==='squat'?(rawAngle(23,25,27)+rawAngle(24,26,28))/2:rawAngle(11,13,15);if(this.kind==='squat'||this.kind==='pushup'){start=start&&ra>=extension;move=move&&ra<145;qualify=qualify&&ra<=(this.options.flexionAngle??(this.kind==='squat'?100:95));if(this.kind==='squat')qualify=qualify&&(rawPose.landmarks[23].y+rawPose.landmarks[24].y)/2>=Math.min(rawPose.landmarks[25].y,rawPose.landmarks[26].y)-.03;else qualify=qualify&&rawAngle(11,23,27)>=150;}if(this.kind==='pullup'){const face=(rawPose.landmarks[9].y+rawPose.landmarks[10].y)/2;const right=rawAngle(12,14,16),grip=Math.abs(rawPose.landmarks[15].y-this.options.barLine!)<.05&&Math.abs(rawPose.landmarks[16].y-this.options.barLine!)<.05;start=start&&grip&&face>this.options.barLine!&&ra>=extension&&right>=extension;move=move&&grip&&(ra<145||right<145);qualify=qualify&&grip&&face<this.options.barLine!&&ra<110&&right<110;}if(this.kind==='verticaljump'){const f=(rawPose.landmarks[27].y+rawPose.landmarks[28].y)/2,h=(rawPose.landmarks[23].y+rawPose.landmarks[24].y)/2;start=start&&Math.abs(f-this.options.floorLine!)<.025;move=move&&f<this.options.floorLine!-.035;qualify=qualify&&rawPose.landmarks[27].y<this.options.floorLine!-.035&&rawPose.landmarks[28].y<this.options.floorLine!-.035&&h<this.baseHip-.025;}}
 const extraRules=this.options.angleRules??[];
 for(const rule of extraRules){if(observedAngles[rule.angle]===null||jointAngles[rule.angle]===null){this.setupReason='ANGLE_MEASUREMENT_UNAVAILABLE';return this.interrupt('ANGLE_MEASUREMENT_UNAVAILABLE');}}
 const startFailure=extraRules.find(r=>r.phase==='start'&&!angleRuleSatisfied(r,observedAngles));
 if(start&&startFailure){start=false;this.setupReason=angleReason(startFailure);}else if(this.setupReason?.startsWith('JOINT_ANGLE:')||this.setupReason==='ANGLE_MEASUREMENT_UNAVAILABLE')this.setupReason=null;
 const depthFailure=extraRules.find(r=>r.phase==='excursion'&&!angleRuleSatisfied(r,observedAngles));
 for(const key of this.angleBadCounts.keys())if(key.startsWith('depth:')&&(!qualify||!depthFailure||key!=='depth:'+angleReason(depthFailure)))this.angleBadCounts.set(key,0);
 if(qualify&&depthFailure){qualify=false;const key=angleReason(depthFailure),n=(this.angleBadCounts.get('depth:'+key)??0)+1;this.angleBadCounts.set('depth:'+key,n);if(n>=(this.options.dwellFrames??3))this.angleDepthFailure=key;}
 if(this.phase==='ACTIVE'){
  for(const [name,value]of Object.entries(observedAngles))if(value!==null){this.angleExtrema[`min_${name}`]=Math.min(this.angleExtrema[`min_${name}`]??value,value);this.angleExtrema[`max_${name}`]=Math.max(this.angleExtrema[`max_${name}`]??value,value);}
  for(const rule of extraRules.filter(r=>r.phase==='throughout')){const key=angleReason(rule);const bad=!angleRuleSatisfied(rule,observedAngles)&&!angleRuleSatisfied(rule,jointAngles);const n=bad?(this.angleBadCounts.get(key)??0)+1:0;this.angleBadCounts.set(key,n);if(n>=(this.options.dwellFrames??3))this.angleFailure=key;}
 }
 Object.assign(metrics,this.angleExtrema);
 if(!start&&!move&&!qualify){this.candidate='';this.dwell=0;}
 if(this.phase==='SEEK_START'){if(!start){this.candidate='';this.dwell=0;}if(start&&this.settle('start')){this.phase='READY';this.baseHip=hip;}return null;}
 if(this.phase==='READY'){if(!move){this.candidate='';this.dwell=0;}if(move&&this.settle('move')){this.phase='ACTIVE';this.started=p.timestampMs;this.qualified=false;this.alignmentLost=false;this.alignmentBadCount=0;this.angleBadCounts.clear();this.angleFailure=null;this.angleDepthFailure=null;this.angleExtrema={};this.repMinElbow=Number.isFinite(elbow)?elbow:Infinity;this.repMinBody=Infinity;this.repMinKnee=Number.isFinite(knee)?knee:Infinity;}return null;}
 if(qualify){if(this.settle('qualified'))this.qualified=true;}else if(this.candidate==='qualified'){this.candidate='';this.dwell=0;}
 if(!start&&this.candidate==='return'){this.candidate='';this.dwell=0;}if(start&&this.settle('return')){const duration=p.timestampMs-this.started;const minDur=this.options.minDurationMs??(strict?450:200);const valid=this.qualified&&!this.alignmentLost&&!this.angleFailure&&duration>=minDur;this.phase='READY';const repMetrics={...metrics,repDurationMs:Math.round(duration)};return this.emit(valid?'VALID':'INVALID',valid?[]:[this.angleFailure??(this.alignmentLost?'HIP_ALIGNMENT_LOST':this.qualified?'MOVEMENT_TOO_BRIEF':this.angleDepthFailure??this.failureReason)],p.timestampMs,repMetrics);}
 if(p.timestampMs-this.started>(this.options.maxDurationMs??15000)){this.phase='SEEK_START';return this.emit('INVALID',['OBSERVED_RETURN_INCOMPLETE'],p.timestampMs,metrics);}return null;
 }
 private processSimple(p:PoseObservation,d:EvidenceDecision):ExerciseEvent|null {
  const gap=!Number.isFinite(p.timestampMs)||p.timestampMs<=this.last||(Number.isFinite(this.last)&&p.timestampMs-this.last>900);
  this.last=p.timestampMs;
  if(gap||d.failedChecks.includes('LOW_LIGHT')||d.failedChecks.includes('SUBJECT_LOST')){
    const active=this.phase==='ACTIVE';
    this.phase='SEEK_START';this.side='';this.dwell=0;
    return active?this.emit('UNASSESSABLE',[gap?'TRACKING_INTERRUPTED':d.failedChecks[0]??'INSUFFICIENT_EVIDENCE'],p.timestampMs,{}):null;
  }
  const lm=(i:number)=>p.landmarks[i];
  const vis=(i:number)=>{const pt=lm(i);return Boolean(pt&&Number.isFinite(pt.x)&&Number.isFinite(pt.y)&&(pt.visibility??1)>=0.25);};
  const angle=(a:number,b:number,c:number)=>{if(!vis(a)||!vis(b)||!vis(c))return NaN;const A=lm(a),B=lm(b),C=lm(c),ux=(A.x-B.x)*p.width,uy=(A.y-B.y)*p.height,vx=(C.x-B.x)*p.width,vy=(C.y-B.y)*p.height,n=Math.hypot(ux,uy)*Math.hypot(vx,vy);return n?Math.acos(Math.max(-1,Math.min(1,(ux*vx+uy*vy)/n)))*180/Math.PI:NaN;};
  const bestAngle=(l:[number,number,number],r:[number,number,number])=>{const la=angle(...l),ra=angle(...r);if(Number.isFinite(la)&&Number.isFinite(ra))return (la+ra)/2;return Number.isFinite(la)?la:ra;};
  const knee=bestAngle([23,25,27],[24,26,28]);
  const elbow=bestAngle([11,13,15],[12,14,16]);
  const hip=vis(23)&&vis(24)?(lm(23).y+lm(24).y)/2:vis(23)?lm(23).y:vis(24)?lm(24).y:NaN;
  const feet=vis(27)&&vis(28)?(lm(27).y+lm(28).y)/2:vis(27)?lm(27).y:vis(28)?lm(28).y:NaN;
  const metrics={kneeAngle:Number.isFinite(knee)?knee:null,elbowAngle:Number.isFinite(elbow)?elbow:null,hipY:Number.isFinite(hip)?hip:null,feetY:Number.isFinite(feet)?feet:null};

  if(this.kind==='running'){
    if(!vis(25)||!vis(26))return null;
    const delta=lm(25).y-lm(26).y;
    const side=delta>0.02?'left':delta<-0.02?'right':'';
    if(!side)return null;
    if(side!==this.side){const prior=this.side;this.side=side;this.phase='RUNNING';if(prior)return this.emit('VALID',['PROJECTED_ALTERNATING_STEP'],p.timestampMs,metrics);}
    return null;
  }

  let start=false,move=false,qualify=false;
  if(this.kind==='squat'){
    if(!Number.isFinite(knee))return null;
    if(this.phase==='ACTIVE')this.repMinKnee=Math.min(this.repMinKnee,knee);
    this.failureReason='SQUAT_DEPTH_NOT_REACHED';
    start=knee>=140;move=knee<134;qualify=knee<=124||(Number.isFinite(hip)&&this.baseHip>0&&hip>this.baseHip+0.05);
  }else if(this.kind==='pushup'){
    if(!Number.isFinite(elbow))return null;
    const body=bestAngle([11,23,27],[12,24,28]);
    if(this.phase==='ACTIVE'){
      this.repMinElbow=Math.min(this.repMinElbow,elbow);
      if(Number.isFinite(body))this.repMinBody=Math.min(this.repMinBody,body);
      if(Number.isFinite(body)&&body<142){this.alignmentLost=true;}
    }
    this.failureReason=this.alignmentLost?'HIP_ALIGNMENT_LOST':'PUSHUP_DEPTH_NOT_REACHED';
    start=elbow>=138;move=elbow<132;qualify=elbow<=118&&(!Number.isFinite(body)||body>=142);
  }else if(this.kind==='pullup'){
    if(!Number.isFinite(elbow))return null;
    if(this.phase==='ACTIVE')this.repMinElbow=Math.min(this.repMinElbow,elbow);
    this.failureReason='FACE_REFERENCE_NOT_ABOVE_BAR';
    start=elbow>=132;move=elbow<126;qualify=elbow<=112;
  }else if(this.kind==='verticaljump'){
    if(!Number.isFinite(hip)&&!Number.isFinite(feet))return null;
    this.failureReason='BILATERAL_LIFTOFF_NOT_OBSERVED';
    const refY=Number.isFinite(hip)?hip:feet;
    if(this.phase==='SEEK_START'){this.baseHip=refY;this.phase='READY';return null;}
    start=Math.abs(refY-this.baseHip)<0.025;
    move=refY<this.baseHip-0.018;
    qualify=refY<this.baseHip-0.028;
  }

  if(this.phase==='SEEK_START'){if(start){this.phase='READY';this.alignmentLost=false;if(Number.isFinite(hip))this.baseHip=hip;}return null;}
  if(this.phase==='READY'){if(move){this.phase='ACTIVE';this.started=p.timestampMs;this.qualified=qualify;this.alignmentLost=false;this.repMinElbow=Number.isFinite(elbow)?elbow:Infinity;this.repMinBody=Infinity;this.repMinKnee=Number.isFinite(knee)?knee:Infinity;}return null;}
  if(qualify)this.qualified=true;
  if(start){
    const dur=p.timestampMs-this.started;
    const valid=this.qualified&&!this.alignmentLost&&dur>=100;
    this.phase='READY';
    const failCode=this.alignmentLost?'HIP_ALIGNMENT_LOST':this.qualified?'MOVEMENT_TOO_BRIEF':this.failureReason;
    this.alignmentLost=false;
    return this.emit(valid?'VALID':'INVALID',valid?[]:[failCode],p.timestampMs,{
      ...metrics,
      minElbowAngle:Number.isFinite(this.repMinElbow)?Math.round(this.repMinElbow):null,
      minBodyAngle:Number.isFinite(this.repMinBody)?Math.round(this.repMinBody):null,
      minKneeAngle:Number.isFinite(this.repMinKnee)?Math.round(this.repMinKnee):null,
      repDurationMs:Math.round(dur),
    });
  }
  if(p.timestampMs-this.started>15000){this.phase='SEEK_START';this.alignmentLost=false;return this.emit('INVALID',['OBSERVED_RETURN_INCOMPLETE'],p.timestampMs,metrics);}
  return null;
 }
 interrupt(reason='TRACKING_INTERRUPTED'){const active=this.phase==='ACTIVE';this.phase='SEEK_START';this.side='';this.dwell=0;const timestamp=Number.isFinite(this.last)?this.last:0;this.last=-Infinity;return active?this.emit('UNASSESSABLE',[reason],timestamp,{}):null;}
 getState(){return {reference:this.getReference(),setupReason:this.setupReason,phase:this.phase,validCount:this.validCount,invalidCount:this.invalidCount,unassessableCount:this.unassessableCount,posture:this.phase==='ACTIVE'?'moving':'awaiting_observed_start'};}
 finish(){const active=this.phase==='ACTIVE';this.phase='SEEK_START';return active?this.emit('INVALID',['OBSERVED_RETURN_INCOMPLETE'],Number.isFinite(this.last)?this.last:0,{}):null;}
 private ruleSignature(){return [EXERCISE_RULES_VERSION,this.options.dwellFrames??3,this.options.minDurationMs??200,this.options.maxDurationMs??15000,this.options.flexionAngle??(this.kind==='squat'?100:95),this.options.extensionAngle??155,JSON.stringify(this.options.angleRules??[])].join(':');}
 snapshot(){return {ruleSignature:this.ruleSignature(),kind:this.kind,validCount:this.validCount,invalidCount:this.invalidCount,unassessableCount:this.unassessableCount,serial:this.serial,events:this.getEvents()};}
 restore(value:ReturnType<ExerciseRuntime['snapshot']>){if(!value||value.ruleSignature!==this.ruleSignature()||value.kind!==this.kind||![value.validCount,value.invalidCount,value.unassessableCount,value.serial].every(n=>Number.isInteger(n)&&n>=0)||!Array.isArray(value.events)||value.events.length>100||value.serial!==value.validCount+value.invalidCount+value.unassessableCount||value.events.length>value.serial||value.events.filter(e=>e.status==='VALID').length>value.validCount||value.events.filter(e=>e.status==='INVALID').length>value.invalidCount||value.events.filter(e=>e.status==='UNASSESSABLE').length>value.unassessableCount||new Set(value.events.map(e=>e.id)).size!==value.events.length||value.events.some(e=>e.kind!==this.kind||!['VALID','INVALID','UNASSESSABLE'].includes(e.status)||!Number.isFinite(e.timestampMs)||e.timestampMs<0||!Array.isArray(e.reasonCodes)||typeof e.id!=='string'||!e.id.startsWith(this.kind+'-')||!Number.isInteger(Number(e.id.slice(this.kind.length+1)))||Number(e.id.slice(this.kind.length+1))<1||Number(e.id.slice(this.kind.length+1))>value.serial))throw Error('INVALID_EXERCISE_CHECKPOINT');this.reset();this.validCount=value.validCount;this.invalidCount=value.invalidCount;this.unassessableCount=value.unassessableCount;this.serial=value.serial;this.events=structuredClone(value.events);}
 getEvents(){return structuredClone(this.events);}
 restoreCounts(validCount:number,invalidCount:number,unassessableCount:number){this.validCount=Math.max(0,Math.trunc(validCount));this.invalidCount=Math.max(0,Math.trunc(invalidCount));this.unassessableCount=Math.max(0,Math.trunc(unassessableCount));this.serial=Math.max(this.serial,this.validCount+this.invalidCount+this.unassessableCount);}
 reset(){this.angleBadCounts.clear();this.angleFailure=null;this.angleDepthFailure=null;this.angleExtrema={};if(this.referenceSource==='AUTO_POSE')this.invalidateReference();else this.autoReference?.reset();this.referenceTrack=undefined;this.referenceDimensions='';this.serial=0;this.candidate='';this.started=0;this.baseHip=0;this.qualified=false;this.alignmentLost=false;this.alignmentBadCount=0;this.failureReason='OBSERVED_RANGE_INCOMPLETE';this.setupReason=null;this.phase='SEEK_START';this.validCount=0;this.invalidCount=0;this.unassessableCount=0;this.events=[];this.last=-Infinity;this.side='';this.dwell=0;}
}

export function exerciseRequirements(kind:ExerciseKind){return {landmarks:exerciseLandmarks[kind],minFps:kind==='verticaljump'||kind==='running'?15:10,referenceRequired:kind==='pullup'?'barLine':kind==='verticaljump'?'floorLine':null};}
