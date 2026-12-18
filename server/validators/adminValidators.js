import { z } from 'zod';
import { COMPLAINT_CATEGORIES, COMPLAINT_PRIORITIES } from '../utils/constants.js';

const objectIdRegex = /^[a-f\d]{24}$/i;

export const reviewComplaintSchema = z
  .object({
    decision: z.enum(['APPROVE', 'REJECT', 'DUPLICATE', 'APPROVE_REOPEN', 'REJECT_REOPEN']),
    category: z.enum(COMPLAINT_CATEGORIES).optional(),
    rejectionReason: z.string().trim().max(500).optional(),
    duplicateOf: z.string().regex(objectIdRegex, 'Invalid duplicate complaint ID').optional(),
    duplicateReason: z.string().trim().max(500).optional()
  })
  .strict()
  .superRefine((data, ctx) => {
    if (data.decision === 'REJECT' && (!data.rejectionReason || data.rejectionReason.length < 5)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['rejectionReason'],
        message: 'A rejection reason (at least 5 characters) is required when rejecting.'
      });
    }
    if (
      data.decision === 'DUPLICATE' &&
      (!data.duplicateReason || data.duplicateReason.length < 5)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['duplicateReason'],
        message: 'Please explain why this complaint is flagged as a duplicate.'
      });
    }
    if (
      data.decision === 'REJECT_REOPEN' &&
      (!data.rejectionReason || data.rejectionReason.length < 5)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['rejectionReason'],
        message: 'Please provide a reason when rejecting a reopen request.'
      });
    }
  });

export const assignComplaintSchema = z
  .object({
    teamId: z.string().regex(objectIdRegex, 'Valid maintenance team member ID is required'),
    priority: z.enum(COMPLAINT_PRIORITIES, {
      errorMap: () => ({ message: 'Priority must be LOW, MEDIUM, HIGH, or URGENT' })
    }),
    notes: z.string().trim().max(500).optional().default('')
  })
  .strict();

export const verifyCompletionSchema = z
  .object({
    decision: z.enum(['APPROVE', 'REJECT']),
    remarks: z.string().trim().max(1000).optional().default('')
  })
  .strict()
  .superRefine((data, ctx) => {
    if (data.decision === 'REJECT' && (!data.remarks || data.remarks.length < 5)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['remarks'],
        message: 'Revision remarks (at least 5 characters) are required when requesting additional work.'
      });
    }
  });
