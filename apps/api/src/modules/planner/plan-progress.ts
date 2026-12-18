export interface SlotRef {
  day: string;
  time: string;
}

export interface IdeaProgress {
  // Posts whose day already has its ideas.
  done: number;
  total: number;
  // The next post waiting for its ideas; null once they are all ready.
  day: string | null;
  time: string | null;
}

// The slots are in day order, so the first one whose day is not ready is the one being worked on now.
export function ideaProgressOf(slots: readonly SlotRef[], readyDays: ReadonlySet<string>): IdeaProgress {
  const next = slots.find((slot) => !readyDays.has(slot.day));
  return {
    done: slots.filter((slot) => readyDays.has(slot.day)).length,
    total: slots.length,
    day: next?.day ?? null,
    time: next?.time ?? null,
  };
}

// The post being made right now, or the next one to be made. Nothing once every post is finished.
export function currentSlotOf(items: readonly (SlotRef & { status: string })[]): SlotRef | null {
  const current = items.find((item) => item.status === 'making') ?? items.find((item) => item.status === 'waiting');
  return current ? { day: current.day, time: current.time } : null;
}
