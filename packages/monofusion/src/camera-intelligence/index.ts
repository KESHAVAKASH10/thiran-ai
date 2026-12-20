import type {PoseObservation,QualityResult} from '../types';
export function analyzeCamera(image:ImageData|null,p:PoseObservation,required:number[],options:{viewpointSupported?:boolean;minLight?:number;minBlur?:number}={}):QualityResult {let lighting=0,blurVariance=0;const r:string[]=[];if(image&&Number.isInteger(image.width)&&Number.isInteger(image.height)&&image.width>2&&image.height>2&&image.data.length===image.width*image.height*4){const {data,width:w,height:h}=image;const gray=new Float32Array(w*h);for(let i=0;i<gray.length;i++){gray[i]=.2126*data[4*i]+.7152*data[4*i+1]+.0722*data[4*i+2];lighting+=gray[i];}lighting/=gray.length;let sum=0,sq=0,n=0;for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){const i=y*w+x,v=gray[i-1]+gray[i+1]+gray[i-w]+gray[i+w]-4*gray[i];sum+=v;sq+=v*v;n++;}blurVariance=n?sq/n-(sum/n)**2:0;if(lighting<(options.minLight??35))r.push('LOW_LIGHT');if(blurVariance<(options.minBlur??8))r.push('FRAME_BLUR');}else if(image||p.source!=='synthetic')r.push('IMAGE_QUALITY_UNAVAILABLE');const visible=required.filter(i=>p.landmarks[i]?.visibility>=.5&&p.landmarks[i]?.presence>=.5&&[p.landmarks[i]?.x,p.landmarks[i]?.y,p.landmarks[i]?.z].every(Number.isFinite)).length;const visibility=required.length?visible/required.length:1;if(visibility<1)r.push('REQUIRED_LANDMARK_MISSING');if(p.subjectCount>1&&!p.subjectLocked)r.push('AMBIGUOUS_SUBJECT');if(!p.subjectCount)r.push('TRACKING_LOST');if(options.viewpointSupported!==true)r.push('UNSUPPORTED_VIEWPOINT');return {ready:r.length===0,reasonCodes:r,lighting,blurVariance,visibility,viewpoint:options.viewpointSupported!==true?'uncertain':'supported'};}


export interface StabilityResult {status:'stable'|'moved'|'uncertain';reasonCodes:string[];displacementPixels:number|null;matchedPatches:number;limitations:string[]}
/** Sparse background patch translation estimates. Does not prove camera pose or reference-plane stability. */
export class BackgroundStability {
 private offsetX=0;private offsetY=0;private baseline?:{gray:Float32Array;width:number;height:number;timestamp:number};
 constructor(private searchRadius=5,private movementThresholdPixels=1.5){}
 reset(){this.baseline=undefined;this.offsetX=0;this.offsetY=0;}
 evaluate(image:ImageData,pose:PoseObservation):StabilityResult {
 const limitations=['Translation-only background indicator; moving backgrounds, zoom, rotation, lighting and occlusion can invalidate matching.','Stable background does not prove an unchanged calibration plane.'];
 const uncertain=(reason:string,n=0):StabilityResult=>({status:'uncertain',reasonCodes:[reason],displacementPixels:null,matchedPatches:n,limitations});
 const w=image.width,h=image.height;if(w<32||h<32||image.data.length!==w*h*4||!Number.isFinite(pose.timestampMs))return uncertain('STABILITY_INVALID_INPUT');
 const gray=new Float32Array(w*h);for(let i=0;i<gray.length;i++)gray[i]=.2126*image.data[4*i]+.7152*image.data[4*i+1]+.0722*image.data[4*i+2];
 const old=this.baseline;this.baseline={gray,width:w,height:h,timestamp:pose.timestampMs};
 if(!old)return uncertain('STABILITY_WARMUP');
 if(old.width!==w||old.height!==h||pose.timestampMs<=old.timestamp||pose.timestampMs-old.timestamp>500)return uncertain('STABILITY_DISCONTINUITY');
 const visible=pose.landmarks.filter(l=>l.visibility>=.5&&l.presence>=.5&&Number.isFinite(l.x)&&Number.isFinite(l.y));
 let bounds:{left:number;right:number;top:number;bottom:number}|undefined;
 if(visible.length){bounds={left:Math.min(...visible.map(l=>l.x))*w-.12*w,right:Math.max(...visible.map(l=>l.x))*w+.12*w,top:Math.min(...visible.map(l=>l.y))*h-.12*h,bottom:Math.max(...visible.map(l=>l.y))*h+.12*h};}
 const radius=3,margin=radius+this.searchRadius+1;const shifts:{x:number;y:number}[]=[];
 for(let cy=margin;cy<h-margin;cy+=Math.max(10,Math.floor(h/6)))for(let cx=margin;cx<w-margin;cx+=Math.max(10,Math.floor(w/6))){
 if(bounds&&cx>=bounds.left-margin&&cx<=bounds.right+margin&&cy>=bounds.top-margin&&cy<=bounds.bottom+margin)continue;
 let sum=0,sq=0;for(let y=-radius;y<=radius;y++)for(let x=-radius;x<=radius;x++){const v=old.gray[(cy+y)*w+cx+x];sum+=v;sq+=v*v;}if(sq/49-(sum/49)**2<100)continue;
 const candidates:{score:number;x:number;y:number}[]=[];
 for(let dy=-this.searchRadius;dy<=this.searchRadius;dy++)for(let dx=-this.searchRadius;dx<=this.searchRadius;dx++){let err=0;for(let y=-radius;y<=radius;y++)for(let x=-radius;x<=radius;x++)err+=Math.abs(old.gray[(cy+y)*w+cx+x]-gray[(cy+y+dy)*w+cx+x+dx]);candidates.push({score:err/49,x:dx,y:dy});}
 candidates.sort((a,b)=>a.score-b.score);const best=candidates[0];const second=candidates.find(c=>Math.hypot(c.x-best.x,c.y-best.y)>1);
 if(best.score>25||!second||second.score-best.score<3||Math.abs(best.x)===this.searchRadius||Math.abs(best.y)===this.searchRadius)continue;shifts.push(best);
 }
 if(shifts.length<4)return uncertain('STABILITY_INSUFFICIENT_BACKGROUND',shifts.length);
 const median=(v:number[])=>v.sort((a,b)=>a-b)[Math.floor(v.length/2)];const x=median(shifts.map(v=>v.x)),y=median(shifts.map(v=>v.y));const agreeing=shifts.filter(v=>Math.hypot(v.x-x,v.y-y)<=1).length;
 if(agreeing/shifts.length<.7)return uncertain('STABILITY_AMBIGUOUS_MOTION',shifts.length);
 this.offsetX+=x;this.offsetY+=y;const displacementPixels=Math.hypot(this.offsetX,this.offsetY);const moved=displacementPixels>=this.movementThresholdPixels;return {status:moved?'moved':'stable',reasonCodes:moved?['CAMERA_UNSTABLE']:[],displacementPixels,matchedPatches:shifts.length,limitations};
 }
}



/** Observability check, not automatic recovery of the camera's real-world viewing angle. */
export function evaluateViewpoint(pose:PoseObservation,required:number[],measurement:'image-plane-angle'|'relative-motion'|'planar-distance'|'absolute-3d',operatorConfirmed=false):{supported:boolean;reasonCodes:string[];limitations:string[]} {
 const reasons:string[]=[];if(measurement==='absolute-3d')reasons.push('UNSUPPORTED_MEASUREMENT');
 const points=required.map(i=>pose.landmarks[i]);if(points.some(l=>!l||l.visibility<.5||l.presence<.5||![l.x,l.y,l.z].every(Number.isFinite)))reasons.push('REQUIRED_LANDMARK_MISSING');
 if(!operatorConfirmed)reasons.push('VIEWPOINT_UNVERIFIED');
 if(points.length>1&&points.every(Boolean)){const width=Math.max(...points.map(l=>l.x))-Math.min(...points.map(l=>l.x)),height=Math.max(...points.map(l=>l.y))-Math.min(...points.map(l=>l.y));if(Math.hypot(width*pose.width,height*pose.height)<10)reasons.push('PROJECTED_GEOMETRY_TOO_SMALL');}
 return {supported:reasons.length===0,reasonCodes:reasons,limitations:['Single-camera landmarks cannot independently establish anatomical plane alignment.','Planar distances additionally require valid reference calibration and same-plane assertion.']};
}
