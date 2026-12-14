import { Switch } from '@marketpilot/ui';
import { priceOf } from './review-format';
import { ReviewCard } from './review-media';
import type { RowState, ServiceCandidate } from './row-state';

export function ServicesSection({ services, rows }: { services: ServiceCandidate[]; rows: RowState }) {
  return (
    <ReviewCard title={`Services (${services.length})`} hint="Turn off any you do not offer.">
      <ul className="m-0 flex list-none flex-col p-0">
        {services.map((service) => {
          const nameId = `service-${service.id}`;
          const price = priceOf(service);
          return (
            <li key={service.id} className="flex items-center gap-4 border-t border-line py-3">
              <span className="flex min-w-0 flex-1 flex-col">
                <span id={nameId} className="text-heading">
                  {service.name}
                </span>
                {service.description ? (
                  <span className="text-body text-ink-tertiary">{service.description}</span>
                ) : null}
                {price ? <span className="text-body tabular-nums text-ink-secondary">{price}</span> : null}
              </span>
              <span className="flex min-h-touch items-center">
                <Switch
                  checked={rows.isChecked(service.id)}
                  onCheckedChange={() => rows.toggle(service.id)}
                  aria-labelledby={nameId}
                />
              </span>
            </li>
          );
        })}
      </ul>
    </ReviewCard>
  );
}
