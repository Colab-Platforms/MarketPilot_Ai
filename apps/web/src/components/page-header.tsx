interface PageHeaderProps {
  title: string;
  description?: string;
  actions?: React.ReactNode;
  size?: 'default' | 'large';
}

export function PageHeader({ title, description, actions, size = 'default' }: PageHeaderProps) {
  return (
    <div className={`flex flex-wrap items-start justify-between gap-4${size === 'large' ? '' : ' mb-8'}`}>
      <div>
        <h1 className={size === 'large' ? 'font-display text-display font-bold md:text-stat' : 'font-display text-title font-bold'}>{title}</h1>
        {description ? <p className={`mt-1 max-w-[68ch] text-ink-secondary${size === 'large' ? ' md:text-lead' : ''}`}>{description}</p> : null}
      </div>
      {actions}
    </div>
  );
}
