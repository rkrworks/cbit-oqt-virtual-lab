/**
 * Zod runtime validation schemas for data/experiments.json.
 */
import { z } from 'zod';

export const ApparatusItemSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  purpose: z.string().min(1)
});

export const ParameterSpecSchema = z.object({
  key: z.string().min(1),
  label: z.string().min(1),
  unit: z.string(),
  min: z.number(),
  max: z.number(),
  step: z.number().positive(),
  defaultValue: z.number()
});

export const CheckSpecSchema = z.object({
  parameterKey: z.string().min(1),
  min: z.number(),
  max: z.number(),
  message: z.string().min(1)
});

export const FormulaRefSchema = z.object({
  label: z.string().min(1),
  expression: z.string().min(1),
  unit: z.string(),
  handbookSection: z
    .string()
    .min(1)
    .refine(
      (s) => /Experiment\s+\d+.*Section\s+\d+|Appendix\s+[A-D]/i.test(s),
      'Formula must reference a real handbook section or Appendix'
    )
});

export const VivaItemSchema = z.object({
  id: z.string().min(1),
  part: z.enum(['A', 'B']),
  number: z.number().int().positive(),
  question: z.string().min(1),
  answer: z.string().min(1)
});

export const TheorySectionSchema = z.object({
  heading: z.string().min(1),
  body: z.string().min(1)
});

export const DiscrepancySchema = z
  .object({
    title: z.string().min(1),
    body: z.string().min(1)
  })
  .nullable();

export const ExperimentRecordSchema = z.object({
  id: z.string().regex(/^exp-\d{2}$/),
  number: z.number().int().min(1).max(15),
  title: z.string().min(1),
  subtitle: z.string(),
  category: z.string().min(1),
  manualPage: z.number().int().positive(),
  status: z.enum(['planned', 'alpha', 'beta', 'stable']),
  aim: z.string().min(1),
  apparatus: z.array(ApparatusItemSchema).min(1),
  parameters: z.array(ParameterSpecSchema),
  checks: z.array(CheckSpecSchema),
  formulas: z.array(FormulaRefSchema).min(1),
  precautions: z.array(z.string().min(1)).min(1),
  viva: z.array(VivaItemSchema).min(1),
  theorySections: z.array(TheorySectionSchema),
  manualDiscrepancy: DiscrepancySchema,
  samplePeriods: z.array(z.number()),
  sampleResult: z.string()
});

export const ExperimentsCatalogSchema = z.object({
  schemaVersion: z.literal(1),
  meta: z.object({
    institution: z.string().min(1),
    department: z.string().min(1),
    courseCode: z.string().min(1),
    courseTitle: z.string().min(1),
    regulation: z.string().min(1),
    academicYear: z.string().min(1),
    handbookSource: z.string().min(1),
    totalExperiments: z.number().int().positive(),
    totalVivaQuestions: z.number().int().positive()
  }),
  experiments: z.array(ExperimentRecordSchema).length(15)
});

export type ApparatusItem = z.infer<typeof ApparatusItemSchema>;
export type ParameterSpec = z.infer<typeof ParameterSpecSchema>;
export type CheckSpec = z.infer<typeof CheckSpecSchema>;
export type FormulaRef = z.infer<typeof FormulaRefSchema>;
export type VivaItem = z.infer<typeof VivaItemSchema>;
export type ExperimentRecord = z.infer<typeof ExperimentRecordSchema>;
export type ExperimentsCatalog = z.infer<typeof ExperimentsCatalogSchema>;
