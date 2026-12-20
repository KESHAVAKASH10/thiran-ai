export interface LightingPlan {enhancementApplied?:boolean;scope?:'frame'|'selected-person';status:'good'|'enhance'|'insufficient';gamma:number;gain:number;mean:number;p10:number;p90:number;darkFraction:number;clippedFraction:number;noiseIndicator:number;reasonCodes:string[]}
/** Provisional capture indicators, not a calibrated camera noise estimator. */
export function getLightingPlan(image:ImageData):LightingPlan {
 const histogram=new Uint32Array(256);let sum=0,dark=0,clipped=0,difference=0,pairs=0;const n=image.width*image.height;
 if(!n||image.data.length!==n*4)throw Error('INVALID_LIGHTING_IMAGE');
 for(let i=0;i<n;i++){const j=i*4;const v=Math.round(.2126*image.data[j]+.7152*image.data[j+1]+.0722*image.data[j+2]);histogram[v]++;sum+=v;if(v<20)dark++;if(v>=250)clipped++;if(i%image.width){const prev=j-4;const pv=.2126*image.data[prev]+.7152*image.data[prev+1]+.0722*image.data[prev+2];difference+=Math.abs(v-pv);pairs++;}}
 const percentile=(q:number)=>{let count=0;for(let v=0;v<256;v++){count+=histogram[v];if(count>=n*q)return v;}return 255;};const mean=sum/n,p10=percentile(.1),p90=percentile(.9),detail=p90-p10;const insufficient=mean<18||dark/n>.85||(mean<65&&detail<10);const enhance=!insufficient&&mean<85;return {status:insufficient?'insufficient':enhance?'enhance':'good',gamma:enhance?.65:1,gain:enhance?1.05:1,mean,p10,p90,darkFraction:dark/n,clippedFraction:clipped/n,noiseIndicator:pairs?difference/pairs:0,reasonCodes:insufficient?['LOW_LIGHT']:enhance?['LOW_LIGHT_ENHANCEMENT_APPLIED']:[]};
}
/** Deterministic bounded tone mapping; never reconstructs missing image detail. Returns a fresh buffer. */
export function enhanceLighting(image:ImageData,plan:LightingPlan):ImageData {
 const output=new Uint8ClampedArray(image.data);if(plan.status==='enhance'){const lut=new Uint8ClampedArray(256);const gamma=Math.max(.6,Math.min(1,plan.gamma)),gain=Math.max(1,Math.min(1.1,plan.gain));for(let i=0;i<256;i++)lut[i]=255*Math.pow(i/255,gamma)*gain;for(let i=0;i<output.length;i+=4){output[i]=lut[output[i]];output[i+1]=lut[output[i+1]];output[i+2]=lut[output[i+2]];}}return {data:output,width:image.width,height:image.height,colorSpace:image.colorSpace} as ImageData;
}
export function applyLighting(context:CanvasRenderingContext2D,plan:LightingPlan){if(plan.status!=='enhance')return;const image=context.getImageData(0,0,context.canvas.width,context.canvas.height);const enhanced=enhanceLighting(image,plan);context.putImageData(new ImageData(enhanced.data as Uint8ClampedArray<ArrayBuffer>,enhanced.width,enhanced.height),0,0);}
