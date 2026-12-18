import { z } from 'zod';
import { COMPLAINT_CATEGORIES } from '../utils/constants.js';

const optionalCoord = (min, max, label) =>
  z.preprocess(
    (val) => {
      if (val === '' || val === null || val === undefined) return undefined;
      const num = Number(val);
      return Number.isNaN(num) ? val : num;
    },
    z.number({ invalid_type_error: `${label} must be a number` }).min(min).max(max).optional()
  );

export const createComplaintSchema = z
  .object({
    title: z.string().trim().min(5, 'Title must be at least 5 characters').max(150),
    description: z
      .string()
      .trim()
      .min(10, 'Description must be at least 10 characters')
      .max(2000),
    category: z.enum(COMPLAINT_CATEGORIES, {
      errorMap: () => ({ message: 'Please select a valid complaint category' })
    }),
    area: z.string().trim().min(2, 'Area is required').max(120),
    city: z.string().trim().min(2, 'City is required').max(120),
    state: z.string().trim().min(2, 'State is required').max(120),
    latitude: optionalCoord(-90, 90, 'Latitude'),
    longitude: optionalCoord(-180, 180, 'Longitude')
  })
  .strict();

export const updateComplaintSchema = z
  .object({
    action: z.enum(['EDIT', 'WITHDRAW', 'REOPEN']).optional().default('EDIT'),
    title: z.string().trim().min(5).max(150).optional(),
    description: z.string().trim().min(10).max(2000).optional(),
    category: z.enum(COMPLAINT_CATEGORIES).optional(),
    area: z.string().trim().min(2).max(120).optional(),
    city: z.string().trim().min(2).max(120).optional(),
    state: z.string().trim().min(2).max(120).optional(),
    latitude: optionalCoord(-90, 90, 'Latitude'),
    longitude: optionalCoord(-180, 180, 'Longitude'),
    withdrawalReason: z.string().trim().min(5).max(500).optional(),
    reopenReason: z.string().trim().min(10).max(500).optional()
  })
  .strict();
