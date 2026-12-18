import { z } from 'zod';

const objectIdRegex = /^[a-f\d]{24}$/i;

export const updateAssignmentStatusSchema = z
  .object({
    status: z.enum(['IN_PROGRESS']),
    progressDescription: z.string().trim().min(5).max(1500).optional()
  })
  .strict();

export const workUpdateSchema = z
  .object({
    assignmentId: z.string().regex(objectIdRegex, 'Valid assignment ID is required'),
    updateType: z.enum(['PROGRESS', 'COMPLETION']),
    progressDescription: z.string().trim().max(1500).optional().default(''),
    completionNotes: z.string().trim().max(1500).optional().default('')
  })
  .strict()
  .superRefine((data, ctx) => {
    if (
      data.updateType === 'PROGRESS' &&
      (!data.progressDescription || data.progressDescription.length < 5)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['progressDescription'],
        message: 'Progress description (at least 5 characters) is required.'
      });
    }
    if (
      data.updateType === 'COMPLETION' &&
      (!data.completionNotes || data.completionNotes.length < 5)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['completionNotes'],
        message: 'Completion notes (at least 5 characters) are required.'
      });
    }
  });
