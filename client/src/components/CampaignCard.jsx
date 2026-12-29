import { Link } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import { Calendar, CheckCircle2, DollarSign, Instagram, Mail, Megaphone, Globe, Youtube, Sparkles } from 'lucide-react';
import { CHANNEL_GRADIENTS } from '../constants/project';
import { formatDate } from '../utils/format';
import { Avatar } from './Avatar';
import { DueBadge, PriorityBadge, StatusBadge } from './Badge';

export const CHANNEL_ICONS = {
  Instagram,
  YouTube: Youtube,
  Email: Mail,
  'Paid Ads': Megaphone,
  Website: Globe,
  Events: Sparkles,
};

export function CampaignCard({ campaign, index = 0 }) {
  const reduced = useReducedMotion();
  const channel = campaign.channel || 'Instagram';
  const coverGradient = CHANNEL_GRADIENTS[channel] || CHANNEL_GRADIENTS.Instagram;
  const ChannelIcon = CHANNEL_ICONS[channel] || Sparkles;
  const budget = Number(campaign.budget) || 0;
  const spent = Number(campaign.spent) || 0;
  const overBudget = budget > 0 && spent > budget;
  const progress = Math.round(campaign.progress ?? 0);

  return (
    <motion.div
      initial={reduced ? false : { opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2, delay: Math.min(index * 0.04, 0.2) }}
      whileHover={reduced ? undefined : { y: -4 }}
      className="card-interactive group flex w-[285px] shrink-0 snap-start flex-col overflow-hidden rounded-2xl border shadow-card sm:w-[305px]"
      style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
    >
      {/* Cover-style Gradient Header with Original SVG Pattern */}
      <div
        className="relative flex h-28 flex-col justify-between overflow-hidden p-4"
        style={{ background: coverGradient, color: '#FFFFFF' }}
      >
        <svg
          aria-hidden="true"
          viewBox="0 0 200 100"
          className="pointer-events-none absolute -right-4 -top-4 h-32 w-44 opacity-20"
        >
          <circle cx="150" cy="30" r="46" fill="currentColor" />
          <circle cx="110" cy="75" r="24" fill="currentColor" />
          <rect x="130" y="60" width="40" height="40" rx="12" fill="currentColor" />
        </svg>

        <div className="relative z-10 flex items-center justify-between gap-2">
          <span
            className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold backdrop-blur-sm"
            style={{ backgroundColor: 'rgba(18, 19, 22, 0.34)', color: '#FFFFFF' }}
          >
            <ChannelIcon className="h-3.5 w-3.5" />
            {channel}
          </span>

          {/* Green rating-style progress chip */}
          <span
            className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-extrabold shadow-sm"
            style={{ backgroundColor: '#1F6E38', color: '#FFFFFF' }}
          >
            <CheckCircle2 className="h-3 w-3" />
            {progress}%
          </span>
        </div>

        <p className="relative z-10 truncate text-xs font-bold tracking-wide" style={{ color: 'rgba(255,255,255,0.94)' }}>
          {campaign.clientName || 'Internal Brand'}
        </p>
      </div>

      {/* Body */}
      <div className="flex flex-1 flex-col justify-between p-4">
        <div>
          <div className="flex items-start justify-between gap-2">
            <Link
              to={`/records/${campaign._id}`}
              className="line-clamp-2 font-display text-[15px] font-semibold leading-snug hover:underline"
              style={{ color: 'var(--text-strong)' }}
            >
              {campaign.title}
            </Link>
            <PriorityBadge priority={campaign.priority} />
          </div>

          <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
            <StatusBadge status={campaign.status} />
            <DueBadge dueDate={campaign.dueDate} status={campaign.status} />
          </div>
        </div>

        <div
          className="mt-4 flex items-center justify-between border-t pt-3 text-xs"
          style={{ borderColor: 'var(--border)', color: 'var(--muted)' }}
        >
          <div className="flex min-w-0 items-center gap-2">
            {campaign.assignedTo ? (
              <Avatar
                name={campaign.assignedTo.name}
                avatarUrl={campaign.assignedTo.avatarUrl}
                size="xs"
              />
            ) : null}
            <span className="truncate font-semibold">
              {campaign.assignedTo?.name || 'Unassigned'}
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-2 font-semibold tabular-nums">
            {budget > 0 && (
              <span
                className="inline-flex items-center gap-0.5"
                style={{ color: overBudget ? 'var(--danger)' : 'var(--muted)' }}
              >
                <DollarSign className="h-3 w-3" />
                {spent.toLocaleString()}/{budget.toLocaleString()}
              </span>
            )}
            <span className="inline-flex items-center gap-1">
              <Calendar className="h-3 w-3" />
              {campaign.dueDate ? formatDate(campaign.dueDate) : 'No date'}
            </span>
          </div>
        </div>
      </div>
    </motion.div>
  );
}
