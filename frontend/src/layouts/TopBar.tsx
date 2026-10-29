import { Bell, Search } from 'lucide-react';
import { useLocation } from 'react-router-dom';
import { BackendHealthIndicator } from '../components/BackendHealthIndicator';
import { Avatar, Badge } from '../components/ui';
import { NAV_ITEMS } from '../lib/navigation';

function useCurrentPageTitle(): string {
  const { pathname } = useLocation();
  const match = NAV_ITEMS.find((item) =>
    item.to === '/' ? pathname === '/' : pathname === item.to || pathname.startsWith(`${item.to}/`),
  );
  return match?.label ?? 'RecoverAI';
}

export function TopBar() {
  const title = useCurrentPageTitle();

  return (
    <header className="sticky top-0 z-10 flex h-14 shrink-0 items-center justify-between gap-4 border-b border-line bg-surface/80 px-4 backdrop-blur sm:px-6">
      <h1 className="truncate text-base font-semibold text-fg">{title}</h1>

      <div className="flex shrink-0 items-center gap-1.5 sm:gap-3">
        {import.meta.env.DEV && <BackendHealthIndicator />}

        <button
          type="button"
          aria-label="Search"
          className="flex h-8 w-8 items-center justify-center rounded-md text-fg-muted transition-colors hover:bg-surface-2 hover:text-fg"
        >
          <Search className="h-4 w-4" />
        </button>

        <button
          type="button"
          aria-label="Notifications"
          className="relative flex h-8 w-8 items-center justify-center rounded-md text-fg-muted transition-colors hover:bg-surface-2 hover:text-fg"
        >
          <Bell className="h-4 w-4" />
          <span className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-cyan" aria-hidden="true" />
        </button>

        <Badge variant="amber" className="hidden sm:inline-flex">
          Test Mode
        </Badge>

        <div className="hidden h-5 w-px bg-line sm:block" aria-hidden="true" />

        <Avatar name="Merchant Demo" size="sm" />
      </div>
    </header>
  );
}
