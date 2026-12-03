import { CopilotPanel } from '@/features/copilot/copilot-panel';
import { entryFontVariables } from '@/features/marketing/fonts';
import { MobileNav } from './mobile-nav';
import { Sidebar } from './sidebar';
import { Topbar } from './topbar';

// The app uses the same faces as sign-in and setup: Anek Latin headings on Noto Sans.
export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <div data-surface="marketing" className={`${entryFontVariables} flex min-h-screen bg-canvas font-sans text-ink`}>
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar />
        <main className="flex-1 px-4 pb-24 pt-4 md:px-8 md:pb-16 md:pt-8 xl:px-12">{children}</main>
      </div>
      <MobileNav />
      <CopilotPanel />
    </div>
  );
}
