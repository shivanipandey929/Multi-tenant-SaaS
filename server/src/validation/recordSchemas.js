const { z } = require('zod');
const mongoose = require('mongoose');
const { PROJECT_STATUSES, PROJECT_PRIORITIES, CAMPAIGN_CHANNELS } = require('../constants/project');
const { ACTIVITY_ACTIONS } = require('../models/Activity');

const isValidObjectId = (value) => mongoose.Types.ObjectId.isValid(value);

const optionalObjectIdField = z
  .union([
    z.string().trim().refine((val) => val === '' || isValidObjectId(val), {
      message: 'Must be a valid user ID',
    }),
    z.null(),
  ])
  .transform((val) => (val === '' || val === null ? null : val))
  .optional();

const optionalDateField = z
  .union([z.string().trim(), z.date(), z.null()])
  .transform((val, ctx) => {
    if (val === null || val === '') return null;
    const parsed = val instanceof Date ? val : new Date(val);
    if (Number.isNaN(parsed.getTime())) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Invalid date value',
      });
      return z.NEVER;
    }
    return parsed;
  })
  .optional();

const optionalHoursField = z
  .union([
    z.coerce.number().min(0, 'Estimated hours must be 0 or more').max(10000),
    z.literal(''),
    z.null(),
  ])
  .transform((val) => (val === '' || val === null ? null : val))
  .optional();

const optionalMoneyField = z
  .union([
    z.coerce.number().min(0, 'Amount must be 0 or more').max(100000000),
    z.literal(''),
    z.null(),
  ])
  .transform((val) => (val === '' || val === null ? 0 : val))
  .optional();

const tagsField = z
  .array(z.string().trim().min(1).max(32))
  .max(10, 'Maximum 10 tags allowed')
  .transform((arr) => [...new Set(arr.map((t) => t.trim()).filter(Boolean))])
  .optional();

const baseRecordShape = {
  title: z
    .string({ required_error: 'Title is required' })
    .trim()
    .min(2, 'Title must be at least 2 characters')
    .max(140, 'Title cannot exceed 140 characters'),
  clientName: z
    .string()
    .trim()
    .max(120, 'Client name cannot exceed 120 characters')
    .optional()
    .default(''),
  channel: z
    .enum(CAMPAIGN_CHANNELS, {
      errorMap: () => ({
        message: `Channel must be one of: ${CAMPAIGN_CHANNELS.join(', ')}`,
      }),
    })
    .optional()
    .default('Instagram'),
  budget: optionalMoneyField.default(0),
  spent: optionalMoneyField.default(0),
  goal: z
    .string()
    .trim()
    .max(500, 'Goal cannot exceed 500 characters')
    .optional()
    .default(''),
  description: z
    .string()
    .trim()
    .max(2000, 'Description cannot exceed 2000 characters')
    .optional()
    .default(''),
  status: z.enum(PROJECT_STATUSES, {
    errorMap: () => ({
      message: `Status must be one of: ${PROJECT_STATUSES.join(', ')}`,
    }),
  }),
  priority: z.enum(PROJECT_PRIORITIES, {
    errorMap: () => ({
      message: `Priority must be one of: ${PROJECT_PRIORITIES.join(', ')}`,
    }),
  }),
  tags: tagsField,
  startDate: optionalDateField,
  dueDate: optionalDateField,
  estimatedHours: optionalHoursField,
  assignedTo: optionalObjectIdField,
};

function validateDateRange(data, ctx) {
  if (data.startDate && data.dueDate && data.dueDate < data.startDate) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: 'Due date cannot be before start date',
      path: ['dueDate'],
    });
  }
}

const createRecordSchema = z
  .object({
    ...baseRecordShape,
    status: baseRecordShape.status.optional().default('Planned'),
    priority: baseRecordShape.priority.optional().default('Medium'),
    tags: tagsField.default([]),
  })
  .strip()
  .superRefine(validateDateRange);

const replaceRecordSchema = z
  .object({
    ...baseRecordShape,
    status: baseRecordShape.status.optional().default('Planned'),
    priority: baseRecordShape.priority.optional().default('Medium'),
    tags: tagsField.default([]),
  })
  .strip()
  .superRefine(validateDateRange);

const patchRecordSchema = z
  .object({
    title: baseRecordShape.title.optional(),
    clientName: z.string().trim().max(120).optional(),
    channel: z.enum(CAMPAIGN_CHANNELS).optional(),
    budget: optionalMoneyField,
    spent: optionalMoneyField,
    goal: z.string().trim().max(500).optional(),
    description: z
      .string()
      .trim()
      .max(2000, 'Description cannot exceed 2000 characters')
      .optional(),
    status: baseRecordShape.status.optional(),
    priority: baseRecordShape.priority.optional(),
    tags: tagsField,
    startDate: optionalDateField,
    dueDate: optionalDateField,
    estimatedHours: optionalHoursField,
    assignedTo: optionalObjectIdField,
  })
  .strip()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one updatable field is required',
  })
  .superRefine(validateDateRange);

const updateStatusSchema = z.object({
  status: baseRecordShape.status,
});

const listRecordsQuerySchema = z.object({
  search: z.string().trim().max(120).optional().default(''),
  status: z.enum(['', ...PROJECT_STATUSES]).optional().default(''),
  priority: z.enum(['', ...PROJECT_PRIORITIES]).optional().default(''),
  channel: z.enum(['', ...CAMPAIGN_CHANNELS]).optional().default(''),
  assignedTo: z.string().trim().optional().default(''),
  tag: z.string().trim().max(32).optional().default(''),
  quickFilter: z.enum(['', 'mine', 'overdue', 'high_priority', 'over_budget']).optional().default(''),
  dueFrom: optionalDateField,
  dueTo: optionalDateField,
  archived: z.enum(['true', 'false']).optional().default('false'),
  sortBy: z
    .enum(['createdAt', 'updatedAt', 'title', 'dueDate', 'status', 'priority', 'progress', 'budget', 'spent'])
    .optional()
    .default('updatedAt'),
  sortOrder: z.enum(['asc', 'desc']).optional().default('desc'),
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(100).optional().default(10),
});

const listActivityQuerySchema = z.object({
  userId: z.string().trim().optional().default(''),
  action: z.enum(['', ...ACTIVITY_ACTIONS]).optional().default(''),
  from: optionalDateField,
  to: optionalDateField,
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(50).optional().default(20),
});

const bulkRecordsSchema = z.object({
  ids: z
    .array(z.string().trim().refine(isValidObjectId, { message: 'Invalid project ID in selection' }))
    .min(1, 'Select at least one project')
    .max(50, 'Maximum 50 projects per bulk action'),
  action: z.enum(['status', 'assign', 'archive', 'delete']),
  status: z.enum(PROJECT_STATUSES).optional(),
  assignedTo: optionalObjectIdField,
});

const createTaskSchema = z.object({
  title: z
    .string({ required_error: 'Task title is required' })
    .trim()
    .min(1, 'Task title is required')
    .max(160, 'Task title cannot exceed 160 characters'),
  assignedTo: optionalObjectIdField,
});

const updateTaskSchema = z
  .object({
    title: z.string().trim().min(1).max(160).optional(),
    completed: z.boolean().optional(),
    assignedTo: optionalObjectIdField,
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field is required',
  });

const createCommentSchema = z.object({
  body: z
    .string({ required_error: 'Comment cannot be empty' })
    .trim()
    .min(1, 'Comment cannot be empty')
    .max(2000, 'Comment cannot exceed 2000 characters'),
});

const updateCommentSchema = z.object({
  body: z
    .string({ required_error: 'Comment cannot be empty' })
    .trim()
    .min(1, 'Comment cannot be empty')
    .max(2000, 'Comment cannot exceed 2000 characters'),
});

module.exports = {
  createRecordSchema,
  replaceRecordSchema,
  patchRecordSchema,
  updateStatusSchema,
  listRecordsQuerySchema,
  listActivityQuerySchema,
  bulkRecordsSchema,
  createTaskSchema,
  updateTaskSchema,
  createCommentSchema,
  updateCommentSchema,
  isValidObjectId,
};
