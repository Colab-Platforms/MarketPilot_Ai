import { editSignals } from './edit-signals';

const long = 'Fresh kaju katli made every morning in our Pune kitchen, packed the same day for you.';

describe('editSignals', () => {
  it('finds nothing when the text is unchanged or empty', () => {
    expect(editSignals(long, long)).toEqual([]);
    expect(editSignals(long, '  ')).toEqual([]);
  });

  it('reads a clear cut or extension as a length signal', () => {
    expect(editSignals(long, 'Fresh kaju katli, made daily.')).toEqual(['shortened']);
    expect(editSignals(long, `${long} Order on WhatsApp before noon and we deliver across Pune by evening.`)).toEqual([
      'lengthened',
    ]);
  });

  it('ignores length changes on short text', () => {
    expect(editSignals('Diwali boxes are here', 'Boxes here')).toEqual([]);
  });

  it('reads removing or adding emoji and hashtags', () => {
    expect(editSignals(`${long} 🎉✨🪔`, `${long}`)).toEqual(['removed_emoji']);
    expect(editSignals(long, `${long} 🪔`)).toEqual(['added_emoji']);
    expect(editSignals(`${long} #mithai #pune #diwali #sweets`, `${long} #mithai`)).toEqual(['removed_hashtags']);
    expect(editSignals(`${long} #mithai`, `${long} #mithai #pune #diwali`)).toEqual(['added_hashtags']);
  });

  it('does not read swapping one emoji for another as a preference', () => {
    expect(editSignals(`${long} 🎉`, `${long} ✨`)).toEqual([]);
  });
});
