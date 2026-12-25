import { splitGst } from './gst';
import { financialYearOf, formatInvoiceNumber } from './invoice-number';

describe('splitGst', () => {
  it('halves the tax within the state and keeps every paisa', () => {
    expect(splitGst(26_983, '27', '27')).toEqual({ cgstPaise: 13_491, sgstPaise: 13_492, igstPaise: 0 });
  });

  it('charges integrated tax across states', () => {
    expect(splitGst(26_982, '27', '29')).toEqual({ cgstPaise: 0, sgstPaise: 0, igstPaise: 26_982 });
  });
});

describe('invoice numbers', () => {
  it('turns over the financial year at midnight on 1 April, Indian time', () => {
    expect(financialYearOf(new Date('2027-03-31T18:29:00Z'))).toBe(2026);
    expect(financialYearOf(new Date('2027-03-31T18:30:00Z'))).toBe(2027);
  });

  it('pads the sequence and stays within 16 characters', () => {
    const number = formatInvoiceNumber('TEST-2026', 42);
    expect(number).toBe('TEST-2026-0042');
    expect(number.length).toBeLessThanOrEqual(16);
  });
});
