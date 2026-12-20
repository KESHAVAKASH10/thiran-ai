export * from './shared';
export * from './coach-verification-portal';
export * from './coach-to-ai-knowledge-transfer';
export * from './visual-protocol-builder';
export * from './assessment-reliability-report';
export * from './unified-activity-timeline';
export * from './community-sports-bridge';
export * from './institutional-sports-workspace';
import {ConsentRegistry,GuestTrustProvider,type TrustProvider} from './shared';
import {CoachVerificationPortal} from './coach-verification-portal';
import {CoachToAIKnowledgeTransfer} from './coach-to-ai-knowledge-transfer';
import {VisualProtocolBuilder} from './visual-protocol-builder';
import {AssessmentReliabilityReport} from './assessment-reliability-report';
import {UnifiedActivityTimeline} from './unified-activity-timeline';
import {CommunitySportsBridge} from './community-sports-bridge';
import {InstitutionalSportsWorkspace} from './institutional-sports-workspace';
export function createCollaborationWorkspace(trust:TrustProvider=new GuestTrustProvider(),now:()=>number=Date.now){const consent=new ConsentRegistry(trust,now),portal=new CoachVerificationPortal(consent);return {consent,portal,transfer:new CoachToAIKnowledgeTransfer(consent,portal),builder:new VisualProtocolBuilder(),reports:new AssessmentReliabilityReport(consent),timeline:new UnifiedActivityTimeline(consent),community:new CommunitySportsBridge(trust,now),institutions:new InstitutionalSportsWorkspace(consent)};}
