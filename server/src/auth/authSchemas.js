const { z } = require('zod');
const { ROLES } = require('../constants/roles');

const registerOrganizationSchema = z.object({
  organizationName: z
    .string({ required_error: 'Organization name is required' })
    .trim()
    .min(2, 'Organization name must be at least 2 characters')
    .max(100, 'Organization name cannot exceed 100 characters'),
  adminName: z
    .string({ required_error: 'Admin name is required' })
    .trim()
    .min(2, 'Your name must be at least 2 characters')
    .max(80, 'Name cannot exceed 80 characters'),
  email: z
    .string({ required_error: 'Email is required' })
    .trim()
    .email('Enter a valid email address')
    .toLowerCase(),
  password: z
    .string({ required_error: 'Password is required' })
    .min(6, 'Password must be at least 6 characters')
    .max(128, 'Password cannot exceed 128 characters'),
});

const loginSchema = z.object({
  email: z
    .string({ required_error: 'Email is required' })
    .trim()
    .email('Enter a valid email address')
    .toLowerCase(),
  password: z
    .string({ required_error: 'Password is required' })
    .min(1, 'Password is required'),
  rememberMe: z.boolean().optional().default(true),
});

const forgotPasswordSchema = z.object({
  email: z
    .string({ required_error: 'Email is required' })
    .trim()
    .email('Enter a valid email address')
    .toLowerCase(),
});

const resetPasswordSchema = z.object({
  token: z.string({ required_error: 'Reset token is required' }).trim().min(10, 'Invalid reset token'),
  password: z
    .string({ required_error: 'Password is required' })
    .min(6, 'Password must be at least 6 characters')
    .max(128, 'Password cannot exceed 128 characters'),
});

const addTeamMemberSchema = z.object({
  name: z
    .string({ required_error: 'Member name is required' })
    .trim()
    .min(2, 'Name must be at least 2 characters')
    .max(80, 'Name cannot exceed 80 characters'),
  email: z
    .string({ required_error: 'Email is required' })
    .trim()
    .email('Enter a valid email address')
    .toLowerCase(),
  password: z
    .string({ required_error: 'Temporary password is required' })
    .min(6, 'Temporary password must be at least 6 characters')
    .max(128, 'Password cannot exceed 128 characters'),
  role: z.enum([ROLES.TENANT_ADMIN, ROLES.TENANT_USER], {
    errorMap: () => ({ message: 'Role must be Tenant Admin or Tenant User' }),
  }),
});

const updateTeamMemberSchema = z
  .object({
    role: z.enum([ROLES.TENANT_ADMIN, ROLES.TENANT_USER]).optional(),
    isActive: z.boolean().optional(),
  })
  .refine((data) => data.role !== undefined || data.isActive !== undefined, {
    message: 'Provide role or isActive to update',
  });

const updateProfileSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, 'Name must be at least 2 characters')
      .max(80, 'Name cannot exceed 80 characters')
      .optional(),
    themePreference: z.enum(['light', 'dark']).optional(),
    currentPassword: z.string().optional(),
    newPassword: z
      .string()
      .min(6, 'New password must be at least 6 characters')
      .max(128, 'Password cannot exceed 128 characters')
      .optional(),
  })
  .refine(
    (data) => {
      if (data.newPassword && !data.currentPassword) return false;
      return true;
    },
    {
      message: 'Current password is required to set a new password',
      path: ['currentPassword'],
    }
  );

const updateOrganizationSchema = z.object({
  name: z
    .string({ required_error: 'Organization name is required' })
    .trim()
    .min(2, 'Organization name must be at least 2 characters')
    .max(100, 'Organization name cannot exceed 100 characters'),
});

module.exports = {
  registerOrganizationSchema,
  loginSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  addTeamMemberSchema,
  updateTeamMemberSchema,
  updateProfileSchema,
  updateOrganizationSchema,
};
