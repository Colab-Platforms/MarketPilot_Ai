'use client';

import { useTranslations } from 'next-intl';
import { Select, cn } from '@marketpilot/ui';
import type { LeadStatus } from '@marketpilot/contracts';
import { STATUS_CLASS, STATUS_ORDER } from './status';

interface StatusSelectProps {
  value: LeadStatus;
  label: string;
  disabled?: boolean;
  onChange: (status: LeadStatus) => void;
  className?: string;
}

export function StatusSelect({ value, label, disabled, onChange, className }: StatusSelectProps) {
  const t = useTranslations('leads.status');
  return (
    <Select
      aria-label={label}
      value={value}
      disabled={disabled}
      onChange={(event) => onChange(event.target.value as LeadStatus)}
      className={cn('font-semibold', STATUS_CLASS[value], className)}
    >
      {STATUS_ORDER.map((status) => (
        <option key={status} value={status}>
          {t(status)}
        </option>
      ))}
    </Select>
  );
}
