import { currentSlotOf, ideaProgressOf } from './plan-progress';

const slots = [
  { day: '2027-01-04', time: '09:00' },
  { day: '2027-01-04', time: '13:00' },
  { day: '2027-01-05', time: '09:00' },
  { day: '2027-01-05', time: '13:00' },
];

describe('ideaProgressOf', () => {
  it('counts the slots whose day has its ideas ready', () => {
    expect(ideaProgressOf(slots, new Set(['2027-01-04']))).toEqual({ done: 2, total: 4, day: '2027-01-05', time: '09:00' });
  });

  it('starts at zero, pointing at the first slot', () => {
    expect(ideaProgressOf(slots, new Set())).toEqual({ done: 0, total: 4, day: '2027-01-04', time: '09:00' });
  });

  it('reports completion with no slot left to process', () => {
    expect(ideaProgressOf(slots, new Set(['2027-01-04', '2027-01-05']))).toEqual({ done: 4, total: 4, day: null, time: null });
  });
});

describe('currentSlotOf', () => {
  const items = [
    { day: '2027-01-04', time: '09:00', status: 'done' },
    { day: '2027-01-04', time: '13:00', status: 'making' },
    { day: '2027-01-04', time: '18:00', status: 'waiting' },
  ];

  it('is the post being made now', () => {
    expect(currentSlotOf(items)).toEqual({ day: '2027-01-04', time: '13:00' });
  });

  it('is the next waiting post when none is being made', () => {
    expect(currentSlotOf(items.filter((item) => item.status !== 'making'))).toEqual({ day: '2027-01-04', time: '18:00' });
  });

  it('is nothing once every post is finished', () => {
    expect(currentSlotOf([{ day: '2027-01-04', time: '09:00', status: 'done' }])).toBeNull();
  });
});
