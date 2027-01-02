import {
  BarChart3,
  CalendarDays,
  ChartLine,
  FolderOpen,
  House,
  IdCard,
  Lightbulb,
  Package,
  Radar,
  Settings,
  SquarePlus,
  TrendingUp,
  Users,
  type LucideIcon,
} from 'lucide-react';

export type NavLabel =
  | 'home'
  | 'products'
  | 'create'
  | 'calendar'
  | 'library'
  | 'analytics'
  | 'leads'
  | 'research'
  | 'trends'
  | 'insights'
  | 'competitors'
  | 'brandProfile'
  | 'settings';

export interface NavLinkItem {
  // Keys under `shell.nav`.
  label: NavLabel;
  href: string;
  icon: LucideIcon;
}

// A locked entry is listed so people know it is planned, but has no page to open.
export type NavChild = NavLinkItem | { label: NavLabel; icon: LucideIcon; locked: true };

export interface NavParent {
  label: NavLabel;
  icon: LucideIcon;
  // Every child page lives under this path.
  base: string;
  children: NavChild[];
}

export type NavItem = NavLinkItem | NavParent;

const home: NavLinkItem = { label: 'home', href: '/home', icon: House };
const products: NavLinkItem = { label: 'products', href: '/products', icon: Package };
const create: NavLinkItem = { label: 'create', href: '/create', icon: SquarePlus };
const calendar: NavLinkItem = { label: 'calendar', href: '/calendar', icon: CalendarDays };
const library: NavLinkItem = { label: 'library', href: '/library', icon: FolderOpen };
const analytics: NavLinkItem = { label: 'analytics', href: '/analytics', icon: BarChart3 };
const leads: NavLinkItem = { label: 'leads', href: '/leads', icon: Users };
const brand: NavLinkItem = { label: 'brandProfile', href: '/brand', icon: IdCard };
const settings: NavLinkItem = { label: 'settings', href: '/settings', icon: Settings };

const research: NavParent = {
  label: 'research',
  icon: ChartLine,
  base: '/research',
  children: [
    { label: 'trends', href: '/research/trends', icon: TrendingUp },
    { label: 'insights', icon: Lightbulb, locked: true },
    { label: 'competitors', href: '/research/competitors', icon: Radar },
  ],
};

export interface NavGroup {
  label: 'workspace' | 'grow' | 'account';
  items: NavItem[];
}

export const navGroups: NavGroup[] = [
  { label: 'workspace', items: [home, products, create, calendar, library] },
  { label: 'grow', items: [analytics, leads, research, brand] },
];

export const secondaryNav: NavLinkItem[] = [settings];

// The phone bar holds four destinations plus "More"; Create is the round button beside it.
export const mobileTabs: NavLinkItem[] = [home, calendar, library, analytics];

export const mobileMore: NavGroup[] = [
  { label: 'workspace', items: [products] },
  { label: 'grow', items: [leads, research, brand] },
  { label: 'account', items: [settings] },
];

export function isNavActive(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`);
}
