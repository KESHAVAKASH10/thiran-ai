import {demoProtocol,type ProtocolDefinition} from '../protocol';
/** Engineering demonstrations, not validated sports-specific assessments. */
export const markerCycleProtocol:ProtocolDefinition={
 ...structuredClone(demoProtocol),id:'demo-elbow-marker-cycle',name:'Arm cycle with visible red test marker',
 requiredObjects:['red-test-marker']
};
export function sampleMarkerImage():ImageData{
 const width=160,height=160,data=new Uint8ClampedArray(width*height*4);
 for(let i=0;i<width*height;i++){const v=i%7===0?100:180;data.set([v,v,v,255],i*4);}
 for(let y=12;y<28;y++)for(let x=12;x<28;x++)data.set([230,30,20,255],(y*width+x)*4);
 return {width,height,data} as ImageData;
}

import {exerciseRequirements,EXERCISE_RULES_VERSION,type ExerciseKind} from '../exercises';
export function exerciseProtocol(kind:ExerciseKind,options?:{simpleMode?:boolean}):ProtocolDefinition {
  const r=exerciseRequirements(kind);
  const simple=Boolean(options?.simpleMode);
  return {
    ...structuredClone(demoProtocol),
    id:'exercise-'+kind,
    version:EXERCISE_RULES_VERSION,
    name:kind,
    requiredLandmarks:simple?[]:r.landmarks,
    minFps:simple?3:r.minFps,
    evidenceRequirements:simple?{minVisibility:0.25,minPresence:0.25}:undefined,
  };
}
