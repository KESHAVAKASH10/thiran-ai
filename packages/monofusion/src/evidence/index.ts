import type {EvidenceDecision} from '../types';
export interface PhaseEvidence {ruleId:string;from:string;to:string;metric:string;value:number;firstTimestampMs:number;lastTimestampMs:number;observedFrames:number;confidence:EvidenceDecision;context?:Record<string,unknown>}
export class EvidenceTrace {private phases:PhaseEvidence[]=[];record(phase:PhaseEvidence){if(!Number.isFinite(phase.value)||phase.observedFrames<1||phase.lastTimestampMs<phase.firstTimestampMs||phase.confidence.failedChecks.length)throw Error('INVALID_PHASE_EVIDENCE');if(this.phases.length>=100)throw Error('EVIDENCE_TRACE_LIMIT');this.phases.push(structuredClone(phase));}snapshot(){return structuredClone(this.phases);}clear(){this.phases=[];}}
export {evaluateEvidence} from '../confidence';
export type {Receipt} from '../types';
