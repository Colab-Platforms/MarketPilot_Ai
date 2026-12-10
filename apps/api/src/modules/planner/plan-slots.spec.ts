import { planSlots } from './plan-slots';

const idea = (id: string, occasionDate: string | null = null) => ({ id, occasionDate });
const days = (slots: { idea: { id: string }; day: string }[]) => slots.map((s) => `${s.idea.id}:${s.day.slice(8)}`);

describe('planSlots', () => {
  const today = '2026-12-10';

  it('spreads three posts over the week', () => {
    const slots = planSlots({ today, takenDays: new Set(), ideas: [idea('a'), idea('b'), idea('c'), idea('d')], count: 3 });
    expect(days(slots)).toEqual(['a:11', 'b:13', 'c:15']);
  });

  it('skips days that already have a post', () => {
    const slots = planSlots({ today, takenDays: new Set(['2026-12-11']), ideas: [idea('a')], count: 3 });
    expect(days(slots)).toEqual(['a:13']);
  });

  it('puts an occasion idea on its day, or the free day before', () => {
    const ideas = [idea('plain'), idea('xmas', '2026-12-16')];
    expect(days(planSlots({ today, takenDays: new Set(), ideas, count: 3 }))).toEqual(['plain:11', 'xmas:16']);
    expect(days(planSlots({ today, takenDays: new Set(['2026-12-16']), ideas, count: 3 }))).toEqual(['plain:11', 'xmas:15']);
  });

  it('drops an occasion that leaves no day to post', () => {
    expect(planSlots({ today, takenDays: new Set(), ideas: [idea('a', today)], count: 3 })).toEqual([]);
  });
});
