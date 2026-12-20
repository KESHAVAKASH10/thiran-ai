import {it,expect} from 'vitest';
import {subjectLightingRegion} from '../src/lighting/subject-region';
import {getLightingPlan} from '../src/lighting';
import {samplePose} from '../src/sample';
it('assesses the selected visible body instead of disqualifying it solely for a dark background',()=>{
 const width=100,height=100,data=new Uint8ClampedArray(width*height*4);
 const p=samplePose(0);p.subjectLocked=true;p.landmarks=p.landmarks.map(l=>({...l,x:.4+l.x*.2,y:.2+l.y*.6}));
 for(let y=20;y<85;y++)for(let x=35;x<65;x++){const v=(x+y)%5?100:150;data.set([v,v,v,255],(y*width+x)*4);}
 const image={width,height,data} as ImageData;const region=subjectLightingRegion(image,p);
 expect(region.width).toBeLessThan(width);expect(getLightingPlan(region).status).not.toBe('insufficient');
});
it('never bypasses insufficient exposure on a dark selected body',()=>{
 const p=samplePose(0);p.subjectLocked=true;const image={width:100,height:100,data:new Uint8ClampedArray(40000)} as ImageData;
 expect(getLightingPlan(subjectLightingRegion(image,p)).status).toBe('insufficient');
});
