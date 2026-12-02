import { z } from 'zod';

export const createJobSchema = z.object({
  body: z.object({
    subject: z.string().max(300, 'Subject cannot exceed 300 characters.').optional().default(''),
    body: z.string().trim().min(1, 'Body text is required.').max(50000, 'Body text cannot exceed 50,000 characters.'),
    classifier: z.string().optional().default('logistic_regression'),
  }),
});

export const listJobsSchema = z.object({
  query: z.object({
    page: z.coerce.number().int().min(1).optional().default(1),
    pageSize: z.coerce.number().int().min(1).max(100).optional().default(20),
    status: z.string().optional(),
    source: z.string().optional(),
    label: z.string().optional(),
    language: z.string().optional(),
    q: z.string().max(100).optional(),
    from: z.string().datetime({ offset: true }).or(z.string().regex(/^\d{4}-\d{2}-\d{2}/)).optional(),
    to: z.string().datetime({ offset: true }).or(z.string().regex(/^\d{4}-\d{2}-\d{2}/)).optional(),
    sort: z.string().optional().default('createdAt:desc'),
  }),
});
