export interface PoseCandidate {landmarks:Landmark[];worldLandmarks:Landmark[]}
export interface Landmark { x:number; y:number; z:number; visibility:number; presence:number }
export interface PoseObservation {candidates?:PoseCandidate[];subjectLocked?:boolean;selectedSubjectId?:string; frameId:string; timestampMs:number; width:number; height:number; landmarks:Landmark[]; worldLandmarks:Landmark[]; subjectCount:number; source:'mediapipe'|'synthetic'; modelVersion:string }
export interface FrameInput { frameId:string; timestampMs:number; width:number; height:number; image:HTMLVideoElement|HTMLCanvasElement|ImageBitmap }
export interface QualityResult { ready:boolean; reasonCodes:string[]; lighting:number; blurVariance:number; visibility:number; viewpoint:'supported'|'uncertain' }
export interface ConsistencyResult { valid:boolean; reasonCodes:string[] }
export interface TemporalResult { raw:PoseObservation; filtered:PoseObservation; continuous:boolean; reasonCodes:string[]; velocities:(number|null)[] }
export interface ObjectObservation { id:string; className:string; timestampMs:number; boundingBox:{x:number;y:number;width:number;height:number}; confidence:number; status:'observed'|'lost'; sourceModel:string }
export type PerformanceMode='PERFORMANCE'|'BALANCED'|'BATTERY_SAVER';
export interface CalibrationInfo { available:boolean; method:'none'|'planar-reference'; referenceId?:string; validFor:string[]; limitations:string[] }
export interface EvidenceDecision { status:'OBSERVED'|'ESTIMATED'|'INSUFFICIENT_EVIDENCE'|'REVIEW_REQUIRED'; passedChecks:string[]; failedChecks:string[]; qualityIndicators:Record<string,number> }
export interface Receipt { eventId:string; protocolId:string; protocolVersion:string; modelVersion:string; source:'mediapipe'|'synthetic'; observationTimestamps:number[]; decision:EvidenceDecision['status']; appliedRuleId:string; measurementType:string; confidence:EvidenceDecision; reasonCodes:string[]; evidence:Record<string,unknown>; calibration:CalibrationInfo; limitations:string[] }
