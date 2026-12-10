import { PLAN_DAYS } from '@marketpilot/contracts';

// Evening, until the brand's own numbers say otherwise.
export const PLAN_TIME = '18:00';
// Which of the next seven days to fill first, so posts are spread over the week.
const PREFERRED_OFFSETS = [1, 3, 5, 2, 4, 6, 7];

export function addDays(day: string, days: number): string {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

interface Candidate {
  id: string;
  occasionDate: string | null;
}

export interface Slot<T> {
  idea: T;
  day: string;
}

// Puts up to `count` ideas on free days of the coming week. An occasion idea goes on its day, or
// the closest free day before it, because a greeting posted afterwards is worse than none.
export function planSlots<T extends Candidate>(input: {
  today: string;
  takenDays: ReadonlySet<string>;
  ideas: readonly T[];
  count: number;
}): Slot<T>[] {
  const { today, takenDays, ideas, count } = input;
  const free = new Set(
    Array.from({ length: PLAN_DAYS }, (_, i) => addDays(today, i + 1)).filter((day) => !takenDays.has(day)),
  );
  const last = addDays(today, PLAN_DAYS);
  const dated = (idea: T) => idea.occasionDate !== null && idea.occasionDate <= last;
  // An occasion that is today or has passed leaves no day to post it on.
  const usable = ideas.filter((idea) => idea.occasionDate === null || idea.occasionDate > today);

  const slots: Slot<T>[] = [];
  const place = (idea: T, day: string | undefined) => {
    if (!day || slots.length >= count) return;
    free.delete(day);
    slots.push({ idea, day });
  };
  for (const idea of usable.filter(dated).sort((a, b) => a.occasionDate!.localeCompare(b.occasionDate!))) {
    place(idea, [...free].filter((day) => day <= idea.occasionDate!).sort().at(-1));
  }
  for (const idea of usable.filter((i) => !dated(i))) {
    place(idea, PREFERRED_OFFSETS.map((offset) => addDays(today, offset)).find((day) => free.has(day)));
  }
  return slots.sort((a, b) => a.day.localeCompare(b.day));
}
