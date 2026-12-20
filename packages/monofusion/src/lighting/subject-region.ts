import type {PoseObservation} from '../types';
/** Crops original pixels around a visible selected pose; does not brighten or reconstruct them. */
export function subjectLightingRegion(image:ImageData,pose:PoseObservation|undefined):ImageData{
 if(!pose?.subjectLocked)return image;
 const points=pose.landmarks.filter(l=>l.visibility>=.5&&l.presence>=.5&&Number.isFinite(l.x)&&Number.isFinite(l.y)&&l.x>=0&&l.x<=1&&l.y>=0&&l.y<=1);
 if(points.length<6)return image;
 const x0=Math.max(0,Math.floor((Math.min(...points.map(p=>p.x))-.05)*image.width));
 const y0=Math.max(0,Math.floor((Math.min(...points.map(p=>p.y))-.05)*image.height));
 const x1=Math.min(image.width,Math.ceil((Math.max(...points.map(p=>p.x))+.05)*image.width));
 const y1=Math.min(image.height,Math.ceil((Math.max(...points.map(p=>p.y))+.05)*image.height));
 const width=x1-x0,height=y1-y0;if(width<10||height<10)return image;
 const data=new Uint8ClampedArray(width*height*4);
 for(let y=0;y<height;y++)data.set(image.data.subarray(((y+y0)*image.width+x0)*4,((y+y0)*image.width+x1)*4),y*width*4);
 return {width,height,data,colorSpace:image.colorSpace} as ImageData;
}
