import {
  AlertTriangle,
  BarChart3,
  Bot,
  LayoutDashboard,
  ListChecks,
  Receipt,
  ScrollText,
  Settings,
  ShieldCheck,
  Users,
  type LucideIcon,
} from 'lucide-react';

export interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
}

/** Primary sidebar navigation, in display order. */
export const NAV_ITEMS: NavItem[] = [
  { to: '/', label: 'Overview', icon: LayoutDashboard },
  { to: '/revenue-at-risk', label: 'Revenue at Risk', icon: AlertTriangle },
  { to: '/recovery-queue', label: 'Recovery Queue', icon: ListChecks },
  { to: '/ai-agent', label: 'AI Agent', icon: Bot },
  { to: '/customers', label: 'Customers', icon: Users },
  { to: '/transactions', label: 'Transactions', icon: Receipt },
  { to: '/analytics', label: 'Analytics', icon: BarChart3 },
  { to: '/audit-trail', label: 'Audit Trail', icon: ScrollText },
  { to: '/agent-policies', label: 'Agent Policies', icon: ShieldCheck },
  { to: '/settings', label: 'Settings', icon: Settings },
];
