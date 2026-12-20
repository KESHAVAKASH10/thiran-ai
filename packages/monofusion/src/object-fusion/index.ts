import type {ObjectObservation} from '../types';
export interface ObjectProvider {infer(image:ImageData,timestampMs:number):ObjectObservation[];dispose():void}
/** Connected red reference marker tracking; identity refers only to a contiguous visual track. */
export class ColorObjectProvider implements ObjectProvider {
 private last?:ObjectObservation;private sequence=0;private time=-1;
 reset(){this.last=undefined;this.time=-1;}
 infer(image:ImageData,timestampMs:number):ObjectObservation[]{if(!Number.isFinite(timestampMs)||timestampMs<=this.time||!Number.isInteger(image.width)||!Number.isInteger(image.height)||image.width<=0||image.height<=0||image.data.length!==image.width*image.height*4)return this.lost(timestampMs);this.time=timestampMs;
 const {width:w,height:h,data}=image;const mask=new Uint8Array(w*h);for(let i=0;i<mask.length;i++){const r=data[i*4],g=data[i*4+1],b=data[i*4+2];mask[i]=r>140&&r>g*1.6&&r>b*1.6?1:0;}
 const components:{x:number;y:number;width:number;height:number;density:number}[]=[];
 for(let seed=0;seed<mask.length;seed++){if(!mask[seed])continue;mask[seed]=0;const queue=[seed];let left=w,right=-1,top=h,bottom=-1;for(let q=0;q<queue.length;q++){const i=queue[q],x=i%w,y=Math.floor(i/w);left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);const neighbors=[...(x>0?[i-1]:[]),...(x<w-1?[i+1]:[]),...(y>0?[i-w]:[]),...(y<h-1?[i+w]:[])];for(const n of neighbors)if(mask[n]){mask[n]=0;queue.push(n);}}
 const width=right-left+1,height=bottom-top+1,density=queue.length/(width*height);if(queue.length>=20&&density>=.55)components.push({x:left/w,y:top/h,width:width/w,height:height/h,density});}
 if(components.length!==1)return this.lost(timestampMs);const c=components[0];const last=this.last;const continuous=last&&timestampMs-last.timestampMs<=250&&Math.hypot(c.x+c.width/2-last.boundingBox.x-last.boundingBox.width/2,c.y+c.height/2-last.boundingBox.y-last.boundingBox.height/2)<=.2;
 const current:ObjectObservation={id:continuous?last.id:`red-marker-${++this.sequence}`,className:'red-test-marker',timestampMs,boundingBox:{x:c.x,y:c.y,width:c.width,height:c.height},confidence:c.density,status:'observed',sourceModel:'rgb-connected-components-v2'};this.last=current;return [current];
 }
 private lost(timestampMs:number):ObjectObservation[]{const last=this.last;this.last=undefined;return last?[{...last,timestampMs:Number.isFinite(timestampMs)?timestampMs:last.timestampMs,status:'lost',confidence:0}]:[];}
 dispose(){this.reset();}
}
export function synchronizeObjects(objects:ObjectObservation[],timestampMs:number,maxDeltaMs=50){if(!Number.isFinite(timestampMs)||!Number.isFinite(maxDeltaMs)||maxDeltaMs<0)return [];return objects.filter(o=>o.status==='observed'&&Number.isFinite(o.timestampMs)&&Math.abs(o.timestampMs-timestampMs)<=maxDeltaMs);}
