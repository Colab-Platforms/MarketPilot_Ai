import { Prisma } from '@prisma/client';
import { RenewalReminderScanner } from './renewal-reminder.scanner';

const now = new Date('2027-01-10T06:00:00Z');
const inHours = (hours: number) => new Date(now.getTime() + hours * 3_600_000);

function setup(planCode: string, periodEnd: Date) {
  const tx = { renewalReminder: { create: jest.fn().mockResolvedValue({ id: 'r1' }), delete: jest.fn() } };
  const prisma = {
    subscription: { findMany: jest.fn().mockResolvedValue([{ workspaceId: 'w1', planCode, periodEnd }]) },
    membership: { findFirst: jest.fn().mockResolvedValue({ user: { email: 'a@b.co', name: 'A', locale: 'en' } }) },
    withTenant: jest.fn((_id: string, work: (t: typeof tx) => unknown) => work(tx)),
  };
  const email = { send: jest.fn().mockResolvedValue(undefined) };
  const config = { get: (key: string) => (key === 'WEB_ORIGIN' ? 'https://app.example.com' : true) };
  const scanner = new RenewalReminderScanner(prisma as never, email as never, config as never);
  return { scanner, tx, email };
}

describe('RenewalReminderScanner', () => {
  it.each([
    [60, 3],
    [20, 1],
  ])('sends the right reminder %i hours before the end', async (hours, daysBefore) => {
    const { scanner, tx, email } = setup('starter', inHours(hours));
    await scanner.tick(now);
    expect(tx.renewalReminder.create).toHaveBeenCalledWith({ data: { workspaceId: 'w1', periodEnd: inHours(hours), daysBefore } });
    expect(email.send).toHaveBeenCalledTimes(1);
  });

  it('does not write to Free accounts', async () => {
    const { scanner, email } = setup('free', inHours(20));
    await scanner.tick(now);
    expect(email.send).not.toHaveBeenCalled();
  });

  it('does not send the same reminder twice', async () => {
    const { scanner, tx, email } = setup('growth', inHours(20));
    tx.renewalReminder.create.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError('duplicate', { code: 'P2002', clientVersion: 'test' }),
    );
    await scanner.tick(now);
    expect(email.send).not.toHaveBeenCalled();
  });

  it('releases the claim when the email fails', async () => {
    const { scanner, tx, email } = setup('growth', inHours(20));
    email.send.mockRejectedValue(new Error('down'));
    await scanner.tick(now);
    expect(tx.renewalReminder.delete).toHaveBeenCalledWith({ where: { id: 'r1' } });
  });
});
