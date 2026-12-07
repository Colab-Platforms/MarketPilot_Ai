import { buildUserTurn } from './prompts';

const now = new Date('2026-12-07T10:00:00Z');

describe('buildUserTurn', () => {
  it('tells the model which language the app is in', () => {
    expect(buildUserTurn('ok', { route: '/home', locale: 'hi' }, now)).toContain('ui_language="Hindi"');
    expect(buildUserTurn('ok', { route: '/home', locale: 'en' }, now)).toContain('ui_language="English"');
  });

  it('leaves the language out when the page did not send one', () => {
    expect(buildUserTurn('ok', { route: '/home' }, now)).not.toContain('ui_language');
    expect(buildUserTurn('ok', null, now)).not.toContain('ui_language');
  });
});
