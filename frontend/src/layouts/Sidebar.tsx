import { ChevronsLeft, ChevronsRight } from 'lucide-react';
import { useState } from 'react';
import { NavLink } from 'react-router-dom';
import { Tooltip } from '../components/ui';
import { cn } from '../lib/cn';
import { NAV_ITEMS } from '../lib/navigation';

export function Sidebar() {
  // Manual override for xl+ screens. Below xl, the rail is always icon-only
  // via the responsive classes below, regardless of this state.
  const [collapsed, setCollapsed] = useState(false);

  const showLabels = collapsed ? 'hidden' : 'hidden xl:inline';
  const showLabelsBlock = collapsed ? 'hidden' : 'hidden xl:block';
  const showIconOnly = collapsed ? 'flex' : 'flex xl:hidden';

  return (
    <aside
      className={cn(
        'sticky top-0 flex h-screen shrink-0 flex-col border-r border-line bg-surface transition-[width] duration-200 ease-out',
        collapsed ? 'w-16' : 'w-16 xl:w-60',
      )}
    >
      {/* Brand */}
      <div className={cn('flex h-14 items-center gap-2 border-b border-line px-4', collapsed && 'justify-center px-0')}>
        <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-cyan/10 font-mono text-sm font-semibold text-cyan">
          R
        </div>
        <span className={cn('truncate text-sm font-semibold text-fg', showLabels)}>RecoverAI</span>
      </div>

      {/* Navigation */}
      <nav className="flex flex-1 flex-col gap-0.5 overflow-y-auto px-2 py-3">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          return (
            <Tooltip key={item.to} content={item.label} side="right">
              <NavLink
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) =>
                  cn(
                    'flex w-full items-center gap-3 rounded-md px-2.5 py-2 text-sm font-medium transition-colors',
                    collapsed && 'justify-center px-0',
                    isActive
                      ? 'bg-cyan/10 text-cyan'
                      : 'text-fg-muted hover:bg-surface-2 hover:text-fg',
                  )
                }
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className={cn('truncate', showLabels)}>{item.label}</span>
              </NavLink>
            </Tooltip>
          );
        })}
      </nav>

      {/* Collapse toggle — only meaningful at xl+, where the rail isn't already forced icon-only */}
      <button
        type="button"
        onClick={() => setCollapsed((v) => !v)}
        className="hidden items-center gap-2 border-t border-line px-4 py-2.5 text-xs font-medium text-fg-muted transition-colors hover:text-fg xl:flex"
        aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
      >
        {collapsed ? <ChevronsRight className="h-4 w-4" /> : <ChevronsLeft className="h-4 w-4" />}
        <span className={showLabels}>Collapse</span>
      </button>

      {/* Footer */}
      <div className={cn('border-t border-line px-4 py-3', collapsed && 'px-0')}>
        <div className={showLabelsBlock}>
          <p className="text-xs font-semibold text-fg">RecoverAI</p>
          <p className="text-xs text-fg-muted">Merchant Demo</p>
          <div className="mt-1.5 flex items-center gap-1.5">
            <span className="h-1.5 w-1.5 rounded-full bg-amber" aria-hidden="true" />
            <span className="text-xs font-medium text-amber">Test Mode</span>
          </div>
        </div>
        <div className={cn('justify-center', showIconOnly)}>
          <span className="h-2 w-2 rounded-full bg-amber" title="Test Mode" />
        </div>
      </div>
    </aside>
  );
}
