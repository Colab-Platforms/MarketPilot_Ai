import { Sparkle } from 'lucide-react';
import { cn } from '@marketpilot/ui';

const learnt = ['Tone: warm', 'Hindi + English', 'Best at 6 pm', '12 products'];

export function LearntCard({ className }: { className?: string }) {
  return (
    <div className={cn('rounded-xl border border-line bg-surface p-4 text-left shadow-card', className)}>
      <span className="mb-3 flex items-center gap-2 text-label font-bold">
        <Sparkle className="size-4 text-accent" strokeWidth={2} />
        Learnt your shop
      </span>
      <div className="flex flex-wrap gap-2 text-caption">
        {learnt.map((fact) => (
          <span key={fact} className="rounded-sm bg-subtle px-2 py-1">
            {fact}
          </span>
        ))}
      </div>
    </div>
  );
}
