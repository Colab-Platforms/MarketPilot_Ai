import type en from '../en';
import analytics from './analytics.json';
import auth from './auth.json';
import billing from './billing.json';
import brand from './brand.json';
import calendar from './calendar.json';
import canva from './canva.json';
import common from './common.json';
import copilot from './copilot.json';
import create from './create.json';
import dashboard from './dashboard.json';
import leads from './leads.json';
import library from './library.json';
import onboarding from './onboarding.json';
import reels from './reels.json';
import research from './research.json';
import settings from './settings.json';
import shell from './shell.json';
import strategy from './strategy.json';
import support from './support.json';

// Typed as English: a missing or extra key is a compile error.
const messages: typeof en = { analytics, auth, billing, brand, calendar, canva, common, copilot, create, dashboard, leads, library, onboarding, reels, research, settings, shell, strategy, support };
export default messages;
