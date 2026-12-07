import {
  BarChart3,
  CalendarDays,
  FolderOpen,
  House,
  IdCard,
  Settings,
  Sparkles,
  type LucideIcon,
} from 'lucide-react';

export type NavLabel = 'home' | 'create' | 'calendar' | 'library' | 'analytics' | 'brandProfile' | 'settings';

export interface NavItem {
  // Keys under `shell.nav`.
  label: NavLabel;
  // A shorter label for the narrow mobile bar.
  shortLabel?: 'brandShort';
  href: string;
  icon: LucideIcon;
}

export interface NavGroup {
  label: 'workspace' | 'grow';
  items: NavItem[];
}

export const navGroups: NavGroup[] = [
  {
    label: 'workspace',
    items: [
      { label: 'home', href: '/home', icon: House },
      { label: 'create', href: '/create', icon: Sparkles },
      { label: 'calendar', href: '/calendar', icon: CalendarDays },
      { label: 'library', href: '/library', icon: FolderOpen },
    ],
  },
  {
    label: 'grow',
    items: [
      { label: 'analytics', href: '/analytics', icon: BarChart3 },
      { label: 'brandProfile', shortLabel: 'brandShort', href: '/brand', icon: IdCard },
    ],
  },
];

// The phone tab bar fits five. Brand profile stays reachable from the account menu and Home.
export const mobileNav: NavItem[] = navGroups.flatMap((group) => group.items).filter((item) => item.href !== '/brand');

export const secondaryNav: NavItem[] = [{ label: 'settings', href: '/settings', icon: Settings }];

export function isNavActive(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`);
}
