export interface Point {x:number;y:number;z?:number}
export const valid=(p:Point)=>Number.isFinite(p.x)&&Number.isFinite(p.y)&&(p.z===undefined||Number.isFinite(p.z));
export const distance2D=(a:Point,b:Point)=>valid(a)&&valid(b)?Math.hypot(a.x-b.x,a.y-b.y):NaN;
export const distance3D=(a:Point,b:Point)=>valid(a)&&valid(b)&&Number.isFinite(a.z)&&Number.isFinite(b.z)?Math.hypot(a.x-b.x,a.y-b.y,a.z!-b.z!):NaN;
export const midpoint=(a:Point,b:Point):Point=>({x:(a.x+b.x)/2,y:(a.y+b.y)/2,...(Number.isFinite(a.z)&&Number.isFinite(b.z)?{z:(a.z!+b.z!)/2}:{})});
export function calculateAngle2D(a:Point,b:Point,c:Point):number|null {const u=distance2D(a,b),v=distance2D(c,b);if(!Number.isFinite(u*v)||u*v===0)return null;return Math.acos(Math.max(-1,Math.min(1,((a.x-b.x)*(c.x-b.x)+(a.y-b.y)*(c.y-b.y))/(u*v))))*180/Math.PI;}
export function calculateAngle3D(a:Point,b:Point,c:Point):number|null {const u=distance3D(a,b),v=distance3D(c,b);if(!Number.isFinite(u*v)||!u||!v)return null;return Math.acos(Math.max(-1,Math.min(1,((a.x-b.x)*(c.x-b.x)+(a.y-b.y)*(c.y-b.y)+(a.z!-b.z!)*(c.z!-b.z!))/(u*v))))*180/Math.PI;}
export const toPixels=(p:Point,width:number,height:number,mirror=false):Point=>({x:(mirror?1-p.x:p.x)*width,y:p.y*height,});
export const toNormalized=(p:Point,width:number,height:number):Point=>({x:p.x/width,y:p.y/height,});
export const dotProduct=(a:number[],b:number[])=>a.reduce((s,x,i)=>s+x*b[i],0);
export const vectorMagnitude=(a:number[])=>Math.hypot(...a);
export const normalizeVector=(a:number[])=>{const m=vectorMagnitude(a);return Number.isFinite(m)&&m>0?a.map(x=>x/m):null;};

