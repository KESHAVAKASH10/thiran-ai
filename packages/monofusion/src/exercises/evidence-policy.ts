/** Shared contract for exercise assessment, receipts and downstream integrations. */
export const MOVEMENT_EVIDENCE_POLICY=Object.freeze({
 anglesRole:'supporting-parameter' as const,
 angleMatchAloneEstablishesRep:false,
 requiresExerciseSequence:true,
 requiresReliableTiming:true,
 requiresVisibleRequiredJoints:true,
 requiresSelectedSubjectContinuity:true,
 missingEvidenceIsInvalidForm:false,
});
