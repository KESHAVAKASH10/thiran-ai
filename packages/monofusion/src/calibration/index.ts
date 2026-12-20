import type {CalibrationInfo} from '../types';
import type {Point} from '../geometry';
export interface CalibrationQuality {fitRmsReferenceUnits:number;checkRmsReferenceUnits:number|null;imageAreaFraction:number;independentCheckCount:number}
export class PlanarCalibration {
 private h?:number[]; private dimensions='';private units='reference-units';
 quality:CalibrationQuality|null=null;
 info:CalibrationInfo={available:false,method:'none',validFor:[],limitations:['Only measurements on the reference plane are supported.']};
 calibrate(image:Point[],plane:Point[],width:number,height:number,referenceId:string,options:{units?:'cm'|'m'|'reference-units';checks?:{image:Point;plane:Point}[];maxCheckError?:number}={}){
 this.invalidate();if(![width,height].every(v=>Number.isFinite(v)&&v>0)||[...image,...plane].some(p=>![p.x,p.y].every(Number.isFinite)))throw Error('Invalid calibration coordinates or dimensions');if(image.length!==4||plane.length!==4)throw Error('Four reference correspondences required');
 if(image.some(p=>p.x<0||p.y<0||p.x>width||p.y>height))throw Error('Reference outside image');
 const polygonArea=(points:Point[])=>Math.abs(points.reduce((s,p,i)=>{const q=points[(i+1)%points.length];return s+p.x*q.y-q.x*p.y;},0))/2;
 const imageAreaFraction=polygonArea(image)/(width*height);if(imageAreaFraction<.001||polygonArea(plane)<1e-10)throw Error('Reference area too small or degenerate');
 const a:number[][]=[];for(let i=0;i<4;i++){const {x,y}=image[i],u=plane[i].x,v=plane[i].y;a.push([x,y,1,0,0,0,-u*x,-u*y,u],[0,0,0,x,y,1,-v*x,-v*y,v]);}
 for(let i=0;i<8;i++){let k=i;for(let j=i+1;j<8;j++)if(Math.abs(a[j][i])>Math.abs(a[k][i]))k=j;[a[i],a[k]]=[a[k],a[i]];const d=a[i][i];if(!Number.isFinite(d)||Math.abs(d)<1e-10)throw Error('Degenerate reference');for(let j=i;j<9;j++)a[i][j]/=d;for(let row=0;row<8;row++)if(row!==i){const f=a[row][i];for(let col=i;col<9;col++)a[row][col]-=f*a[i][col];}}
 this.h=a.map(row=>row[8]);this.dimensions=`${width}x${height}`;this.units=options.units??'reference-units';
 const error=(pairs:{image:Point;plane:Point}[])=>{let sum=0;for(const pair of pairs){const p=this.project(pair.image);if(!p||![pair.plane.x,pair.plane.y].every(Number.isFinite))return Infinity;sum+=(p.x-pair.plane.x)**2+(p.y-pair.plane.y)**2;}return Math.sqrt(sum/pairs.length);};
 const fit=error(image.map((p,i)=>({image:p,plane:plane[i]})));const checks=options.checks??[];const check=checks.length?error(checks):null;
 if(!Number.isFinite(fit)||(check!==null&&(!Number.isFinite(check)||check>(options.maxCheckError??.5)))){this.invalidate();throw Error('Calibration reprojection validation failed');}
 this.quality={fitRmsReferenceUnits:fit,checkRmsReferenceUnits:check,imageAreaFraction,independentCheckCount:checks.length};
 this.info={available:true,method:'planar-reference',referenceId,validFor:['reference-plane-distance'],limitations:['Requires unchanged camera and reference plane; coordinates use supplied reference units.','Four fitting points do not independently establish measurement accuracy.',...(checks.length?[]:['No independent check points supplied.'])]};
 }
 invalidate(){this.h=undefined;this.quality=null;this.info={...this.info,available:false,validFor:[]};}
 validate(width:number,height:number,cameraMoved=false){if(cameraMoved||this.dimensions!==`${width}x${height}`)this.invalidate();return this.info.available;}
 applyStability(stability:{status:'stable'|'moved'|'uncertain'}){if(stability.status!=='stable')this.invalidate();return this.info.available;}
 project(p:Point):Point|null {const h=this.h;if(!h||![p.x,p.y].every(Number.isFinite))return null;const d=h[6]*p.x+h[7]*p.y+1;if(!Number.isFinite(d)||Math.abs(d)<1e-10)return null;const result={x:(h[0]*p.x+h[1]*p.y+h[2])/d,y:(h[3]*p.x+h[4]*p.y+h[5])/d};return [result.x,result.y].every(Number.isFinite)?result:null;}
 distanceOnPlane(a:Point,b:Point,assertSameReferencePlane:boolean):{value:number;units:string;status:'ESTIMATED'}|null {if(!assertSameReferencePlane||!this.info.available)return null;const p=this.project(a),q=this.project(b);return p&&q?{value:Math.hypot(p.x-q.x,p.y-q.y),units:this.units,status:'ESTIMATED'}:null;}
}
