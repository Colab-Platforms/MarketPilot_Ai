import { useTranslations } from 'next-intl';
import { dayOffsetFrom, useFormatters } from './format';

// "Today, 6:00 pm", "Tomorrow, 11:00 am" or "Fri, 12 Dec, 7:00 pm", in the screen language.
export function useFormatWhen(): (date: Date, now?: Date) => string {
  const t = useTranslations('dashboard.when');
  const format = useFormatters();
  return (date, now = new Date()) => {
    const time = format.time(date);
    const offset = dayOffsetFrom(date, now);
    if (offset === 0) return t('today', { time });
    if (offset === 1) return t('tomorrow', { time });
    return `${format.weekdayDayMonth(date)}, ${time}`;
  };
}
