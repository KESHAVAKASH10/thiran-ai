import { z } from 'zod';
import { LocalizedTextSchema, ReferenceSchema } from './protocolEngine';

export const KnowledgeCheckSchema = z.object({
  id: z.string().min(1),
  prompt: LocalizedTextSchema,
  options: z
    .array(
      z.object({
        id: z.string().min(1),
        label: LocalizedTextSchema,
      })
    )
    .min(2),
  correctOptionId: z.string().min(1),
  explanation: LocalizedTextSchema,
});
export type KnowledgeCheck = z.infer<typeof KnowledgeCheckSchema>;

export const LessonStageSchema = z.enum(['see', 'understand', 'explore', 'remember']);
export type LessonStage = z.infer<typeof LessonStageSchema>;

export const LessonStepSchema = z.object({
  id: z.string().min(1),
  stage: LessonStageSchema,
  title: LocalizedTextSchema,
  explanation: LocalizedTextSchema,
  narration: LocalizedTextSchema,
  visualType: z.enum(['illustration', 'skeleton', '3d-model', 'timeline', 'interactive-card']),
  visualAssetId: z.string().optional(),
  audioAssets: z
    .object({
      'en-IN': z.string().optional(),
      'ta-IN': z.string().optional(),
    })
    .optional(),
  knowledgeCheck: KnowledgeCheckSchema.optional(),
});
export type LessonStep = z.infer<typeof LessonStepSchema>;

export const LessonSchema = z.object({
  id: z.string().regex(/^L\d{3}$/),
  version: z.string().regex(/^\d+\.\d+\.\d+$/),
  title: LocalizedTextSchema,
  description: LocalizedTextSchema,
  category: z.string().min(1),
  estimatedMinutes: z.number().int().positive().max(60),
  reviewStatus: z.enum(['draft', 'sample', 'coach-reviewed']),
  audioStatus: z.enum(['studio-pending', 'studio-available']),
  steps: z.array(LessonStepSchema).min(4),
  references: z.array(ReferenceSchema).default([]),
  offlineAvailable: z.boolean(),
});
export type Lesson = z.infer<typeof LessonSchema>;

export function validateLesson(raw: unknown): Lesson {
  const parsed = LessonSchema.parse(raw);
  // Ensure every knowledgeCheck references an existing option ID
  for (const step of parsed.steps) {
    if (step.knowledgeCheck) {
      const validIds = new Set(step.knowledgeCheck.options.map((o) => o.id));
      if (!validIds.has(step.knowledgeCheck.correctOptionId)) {
        throw new Error(`INVALID_CORRECT_OPTION:${parsed.id}:${step.id}`);
      }
    }
  }
  return parsed;
}
