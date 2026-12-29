import { useEffect, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Plus, X } from 'lucide-react';
import {
  CAMPAIGN_CHANNELS,
  PROJECT_PRIORITIES,
  PROJECT_STATUSES,
  PRESET_TAGS,
} from '../constants/project';
import { toDateInputValue } from '../utils/format';

const projectFormSchema = z.object({
  title: z
    .string()
    .trim()
    .min(2, 'Campaign name is required (at least 2 characters)')
    .max(140, 'Campaign name cannot exceed 140 characters'),
  clientName: z
    .string()
    .trim()
    .max(120, 'Client name cannot exceed 120 characters')
    .optional()
    .default(''),
  channel: z.enum(CAMPAIGN_CHANNELS),
  budget: z
    .string()
    .optional()
    .default('0')
    .refine((val) => !val || (!Number.isNaN(Number(val)) && Number(val) >= 0), {
      message: 'Budget must be 0 or greater',
    }),
  spent: z
    .string()
    .optional()
    .default('0')
    .refine((val) => !val || (!Number.isNaN(Number(val)) && Number(val) >= 0), {
      message: 'Spent amount must be 0 or greater',
    }),
  goal: z
    .string()
    .max(500, 'Goal cannot exceed 500 characters')
    .optional()
    .default(''),
  description: z
    .string()
    .max(2000, 'Description cannot exceed 2000 characters')
    .optional()
    .default(''),
  status: z.enum(PROJECT_STATUSES),
  priority: z.enum(PROJECT_PRIORITIES),
  assignedTo: z.string().optional().default(''),
  startDate: z
    .string()
    .optional()
    .default('')
    .refine((val) => !val || !Number.isNaN(new Date(val).getTime()), {
      message: 'Enter a valid start date',
    }),
  dueDate: z
    .string()
    .optional()
    .default('')
    .refine((val) => !val || !Number.isNaN(new Date(val).getTime()), {
      message: 'Enter a valid due date',
    }),
  estimatedHours: z
    .string()
    .optional()
    .default('')
    .refine((val) => !val || (!Number.isNaN(Number(val)) && Number(val) >= 0), {
      message: 'Estimated hours must be 0 or greater',
    }),
}).refine(
  (data) => !data.startDate || !data.dueDate || new Date(data.dueDate) >= new Date(data.startDate),
  {
    message: 'Due date must be on or after start date',
    path: ['dueDate'],
  }
);

export function ProjectForm({
  initialValues,
  members = [],
  isSubmitting,
  submitLabel = 'Save Project',
  serverError = '',
  onSubmit,
  onCancel,
}) {
  const [selectedTags, setSelectedTags] = useState(initialValues?.tags || []);
  const [customTag, setCustomTag] = useState('');
  const [tagError, setTagError] = useState('');
  const [tagsDirty, setTagsDirty] = useState(false);
  const customTagInputRef = useRef(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isDirty },
  } = useForm({
    resolver: zodResolver(projectFormSchema),
    defaultValues: {
      title: initialValues?.title || '',
      clientName: initialValues?.clientName || '',
      channel: initialValues?.channel || 'Instagram',
      budget:
        initialValues?.budget !== null && initialValues?.budget !== undefined
          ? String(initialValues.budget)
          : '0',
      spent:
        initialValues?.spent !== null && initialValues?.spent !== undefined
          ? String(initialValues.spent)
          : '0',
      goal: initialValues?.goal || '',
      description: initialValues?.description || '',
      status: initialValues?.status || 'Planned',
      priority: initialValues?.priority || 'Medium',
      assignedTo: initialValues?.assignedTo?._id || initialValues?.assignedTo || '',
      startDate: toDateInputValue(initialValues?.startDate),
      dueDate: toDateInputValue(initialValues?.dueDate),
      estimatedHours:
        initialValues?.estimatedHours !== null && initialValues?.estimatedHours !== undefined
          ? String(initialValues.estimatedHours)
          : '',
    },
  });

  useEffect(() => {
    if (initialValues) {
      setSelectedTags(initialValues.tags || []);
      setTagsDirty(false);
      reset({
        title: initialValues.title || '',
        clientName: initialValues.clientName || '',
        channel: initialValues.channel || 'Instagram',
        budget:
          initialValues.budget !== null && initialValues.budget !== undefined
            ? String(initialValues.budget)
            : '0',
        spent:
          initialValues.spent !== null && initialValues.spent !== undefined
            ? String(initialValues.spent)
            : '0',
        goal: initialValues.goal || '',
        description: initialValues.description || '',
        status: initialValues.status || 'Planned',
        priority: initialValues.priority || 'Medium',
        assignedTo: initialValues.assignedTo?._id || initialValues.assignedTo || '',
        startDate: toDateInputValue(initialValues.startDate),
        dueDate: toDateInputValue(initialValues.dueDate),
        estimatedHours:
          initialValues.estimatedHours !== null && initialValues.estimatedHours !== undefined
            ? String(initialValues.estimatedHours)
            : '',
      });
    }
  }, [initialValues, reset]);

  const hasUnsavedChanges = isDirty || tagsDirty;

  useEffect(() => {
    if (!hasUnsavedChanges || isSubmitting) return undefined;
    const handleBeforeUnload = (e) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [hasUnsavedChanges, isSubmitting]);

  const toggleTag = (tag) => {
    setTagError('');
    setTagsDirty(true);
    setSelectedTags((prev) => {
      if (prev.includes(tag)) return prev.filter((t) => t !== tag);
      if (prev.length >= 10) {
        setTagError('Maximum 10 tags allowed.');
        return prev;
      }
      return [...prev, tag];
    });
  };

  const handleAddCustomTag = () => {
    const clean = customTag.trim().slice(0, 32);
    if (!clean) {
      setTagError('Enter a tag name first, then click Add.');
      customTagInputRef.current?.focus();
      return;
    }

    const matchedPreset = PRESET_TAGS.find((t) => t.toLowerCase() === clean.toLowerCase());
    const finalTag = matchedPreset || clean;

    if (selectedTags.some((t) => t.toLowerCase() === finalTag.toLowerCase())) {
      setTagError(`"${finalTag}" is already selected.`);
      return;
    }
    if (selectedTags.length >= 10) {
      setTagError('Maximum 10 tags allowed.');
      return;
    }

    setTagError('');
    setTagsDirty(true);
    setSelectedTags((prev) => [...prev, finalTag]);
    setCustomTag('');
  };

  const handleValidSubmit = (values) => {
    setTagsDirty(false);
    onSubmit({
      title: values.title.trim(),
      clientName: values.clientName?.trim() || '',
      channel: values.channel,
      budget: values.budget === '' ? 0 : Number(values.budget),
      spent: values.spent === '' ? 0 : Number(values.spent),
      goal: values.goal?.trim() || '',
      description: values.description?.trim() || '',
      status: values.status,
      priority: values.priority,
      tags: selectedTags,
      assignedTo: values.assignedTo || null,
      startDate: values.startDate || null,
      dueDate: values.dueDate || null,
      estimatedHours: values.estimatedHours === '' ? null : Number(values.estimatedHours),
    });
  };

  const inputBase =
    'mt-1.5 block min-h-[44px] w-full rounded-xl border px-3.5 py-2.5 text-base shadow-sm transition-colors focus:outline-none focus:ring-2 focus:ring-[var(--ring-focus)] sm:text-sm';

  const inputStyle = {
    backgroundColor: 'var(--surface)',
    borderColor: 'var(--border-strong)',
    color: 'var(--text)',
  };

  return (
    <form onSubmit={handleSubmit(handleValidSubmit)} className="space-y-5" noValidate>
      {serverError && (
        <div
          role="alert"
          className="rounded-xl border px-4 py-3 text-sm font-medium"
          style={{
            backgroundColor: 'var(--danger-soft)',
            borderColor: 'var(--danger)',
            color: 'var(--danger)',
          }}
        >
          {serverError}
        </div>
      )}

      <div>
        <label htmlFor="title" className="block text-sm font-semibold">
          Campaign Name <span style={{ color: 'var(--accent)' }}>*</span>
        </label>
        <input
          id="title"
          type="text"
          placeholder="e.g., Q4 Creator Reels Launch"
          className={inputBase}
          style={{
            ...inputStyle,
            borderColor: errors.title ? 'var(--danger)' : 'var(--border-strong)',
          }}
          {...register('title')}
        />
        {errors.title && (
          <p className="mt-1.5 text-xs font-semibold" style={{ color: 'var(--danger)' }}>
            {errors.title.message}
          </p>
        )}
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="clientName" className="block text-sm font-semibold">
            Client Name
          </label>
          <input
            id="clientName"
            type="text"
            placeholder="e.g., Lumina Skincare"
            className={inputBase}
            style={inputStyle}
            {...register('clientName')}
          />
        </div>

        <div>
          <label htmlFor="channel" className="block text-sm font-semibold">
            Channel
          </label>
          <select id="channel" className={inputBase} style={inputStyle} {...register('channel')}>
            {CAMPAIGN_CHANNELS.map((ch) => (
              <option key={ch} value={ch}>
                {ch}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="budget" className="block text-sm font-semibold">
            Budget ($)
          </label>
          <input
            id="budget"
            type="number"
            inputMode="decimal"
            min="0"
            step="100"
            placeholder="e.g., 15000"
            className={inputBase}
            style={inputStyle}
            {...register('budget')}
          />
          {errors.budget && (
            <p className="mt-1.5 text-xs font-semibold" style={{ color: 'var(--danger)' }}>
              {errors.budget.message}
            </p>
          )}
        </div>

        <div>
          <label htmlFor="spent" className="block text-sm font-semibold">
            Spent ($)
          </label>
          <input
            id="spent"
            type="number"
            inputMode="decimal"
            min="0"
            step="100"
            placeholder="e.g., 6400"
            className={inputBase}
            style={inputStyle}
            {...register('spent')}
          />
          {errors.spent && (
            <p className="mt-1.5 text-xs font-semibold" style={{ color: 'var(--danger)' }}>
              {errors.spent.message}
            </p>
          )}
        </div>
      </div>

      <div>
        <label htmlFor="goal" className="block text-sm font-semibold">
          Campaign Goal / KPI Target
        </label>
        <input
          id="goal"
          type="text"
          placeholder="e.g., 50k reel saves and 3.2x ROAS"
          className={inputBase}
          style={inputStyle}
          {...register('goal')}
        />
      </div>

      <div>
        <label htmlFor="description" className="block text-sm font-semibold">
          Campaign Brief &amp; Notes
        </label>
        <textarea
          id="description"
          rows={3}
          placeholder="Describe deliverables, creative direction, or key milestones..."
          className={inputBase}
          style={inputStyle}
          {...register('description')}
        />
        {errors.description && (
          <p className="mt-1.5 text-xs font-semibold" style={{ color: 'var(--danger)' }}>
            {errors.description.message}
          </p>
        )}
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="status" className="block text-sm font-semibold">
            Status
          </label>
          <select id="status" className={inputBase} style={inputStyle} {...register('status')}>
            {PROJECT_STATUSES.map((status) => (
              <option key={status} value={status}>
                {status}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="priority" className="block text-sm font-semibold">
            Priority
          </label>
          <select id="priority" className={inputBase} style={inputStyle} {...register('priority')}>
            {PROJECT_PRIORITIES.map((priority) => (
              <option key={priority} value={priority}>
                {priority}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="assignedTo" className="block text-sm font-semibold">
            Assignee
          </label>
          <select id="assignedTo" className={inputBase} style={inputStyle} {...register('assignedTo')}>
            <option value="">Unassigned</option>
            {members.map((member) => (
              <option key={member._id} value={member._id}>
                {member.name} ({member.email})
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="estimatedHours" className="block text-sm font-semibold">
            Estimated Hours
          </label>
          <input
            id="estimatedHours"
            type="number"
            inputMode="decimal"
            min="0"
            step="0.5"
            placeholder="e.g., 24"
            className={inputBase}
            style={inputStyle}
            {...register('estimatedHours')}
          />
          {errors.estimatedHours && (
            <p className="mt-1.5 text-xs font-semibold" style={{ color: 'var(--danger)' }}>
              {errors.estimatedHours.message}
            </p>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="startDate" className="block text-sm font-semibold">
            Start Date
          </label>
          <input id="startDate" type="date" className={inputBase} style={inputStyle} {...register('startDate')} />
          {errors.startDate && (
            <p className="mt-1.5 text-xs font-semibold" style={{ color: 'var(--danger)' }}>
              {errors.startDate.message}
            </p>
          )}
        </div>

        <div>
          <label htmlFor="dueDate" className="block text-sm font-semibold">
            Due Date
          </label>
          <input id="dueDate" type="date" className={inputBase} style={inputStyle} {...register('dueDate')} />
          {errors.dueDate && (
            <p className="mt-1.5 text-xs font-semibold" style={{ color: 'var(--danger)' }}>
              {errors.dueDate.message}
            </p>
          )}
        </div>
      </div>

      {/* Tags / Labels multi-select */}
      <div>
        <span className="block text-sm font-semibold">Tags / Labels</span>
        <div className="mt-2 flex flex-wrap gap-2">
          {PRESET_TAGS.map((tag) => {
            const active = selectedTags.includes(tag);
            return (
              <button
                key={tag}
                type="button"
                onClick={() => toggleTag(tag)}
                className="min-h-[36px] rounded-xl border px-3 py-1.5 text-xs font-semibold transition-all"
                style={{
                  backgroundColor: active ? 'var(--primary)' : 'var(--surface-2)',
                  color: active ? 'var(--primary-contrast)' : 'var(--text)',
                  borderColor: active ? 'var(--primary)' : 'var(--border)',
                }}
              >
                {tag}
              </button>
            );
          })}
          {selectedTags
            .filter((t) => !PRESET_TAGS.includes(t))
            .map((tag) => (
              <button
                key={tag}
                type="button"
                onClick={() => toggleTag(tag)}
                className="inline-flex min-h-[36px] items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-semibold text-white"
                style={{ backgroundColor: 'var(--accent)' }}
              >
                {tag}
                <X className="h-3 w-3" />
              </button>
            ))}
        </div>

        <div className="mt-2.5 flex gap-2">
          <input
            ref={customTagInputRef}
            type="text"
            value={customTag}
            onChange={(e) => {
              setCustomTag(e.target.value);
              if (tagError) setTagError('');
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleAddCustomTag();
              }
            }}
            placeholder="Add custom tag..."
            aria-label="Add custom tag"
            className="block min-h-[44px] w-full max-w-xs rounded-xl border px-3 py-1.5 text-base focus:outline-none focus:ring-2 focus:ring-[var(--ring-focus)] sm:text-xs"
            style={{
              ...inputStyle,
              borderColor: tagError ? 'var(--danger)' : 'var(--border-strong)',
            }}
          />
          <button
            type="button"
            onClick={handleAddCustomTag}
            className="inline-flex min-h-[44px] items-center gap-1 rounded-xl border px-3.5 py-1.5 text-xs font-bold hover:bg-[var(--surface-2)] active:scale-[0.98]"
            style={{
              backgroundColor: 'var(--surface)',
              borderColor: 'var(--border-strong)',
              color: 'var(--text-strong)',
            }}
          >
            <Plus className="h-3.5 w-3.5" />
            Add
          </button>
        </div>
        {tagError ? (
          <p className="mt-1.5 text-xs font-semibold" style={{ color: 'var(--danger)' }}>
            {tagError}
          </p>
        ) : (
          <p className="mt-1.5 text-[11px]" style={{ color: 'var(--muted)' }}>
            {selectedTags.length}/10 tags selected
          </p>
        )}
      </div>

      <div
        className="flex flex-col-reverse gap-3 border-t pt-5 sm:flex-row sm:justify-end"
        style={{ borderColor: 'var(--border)' }}
      >
        <button
          type="button"
          onClick={onCancel}
          disabled={isSubmitting}
          className="min-h-[44px] rounded-xl border px-5 py-2.5 text-sm font-semibold transition-all hover:bg-[var(--surface-2)] active:scale-[0.98] disabled:opacity-50"
          style={{
            backgroundColor: 'var(--surface)',
            borderColor: 'var(--border-strong)',
            color: 'var(--text)',
          }}
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={isSubmitting}
          className="min-h-[44px] rounded-xl px-6 py-2.5 text-sm font-bold text-white shadow-sm transition-all active:scale-[0.98] disabled:opacity-50"
          style={{ backgroundColor: 'var(--accent)' }}
        >
          {isSubmitting ? 'Saving...' : submitLabel}
        </button>
      </div>
    </form>
  );
}
