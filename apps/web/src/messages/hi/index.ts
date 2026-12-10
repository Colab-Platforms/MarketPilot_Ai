import type en from '../en';
import analytics from './analytics.json';
import auth from './auth.json';
import brand from './brand.json';
import calendar from './calendar.json';
import common from './common.json';
import copilot from './copilot.json';
import create from './create.json';
import dashboard from './dashboard.json';
import library from './library.json';
import onboarding from './onboarding.json';
import reels from './reels.json';
import settings from './settings.json';
import shell from './shell.json';

// Typed as English: a missing or extra key is a compile error.
const messages: typeof en = { analytics, auth, brand, calendar, common, copilot, create, dashboard, library, onboarding, reels, settings, shell };
export default messages;
