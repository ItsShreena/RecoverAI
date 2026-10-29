import type { LucideIcon } from 'lucide-react';
import { EmptyState, SectionHeader } from '../components/ui';

export interface PlaceholderPageProps {
  title: string;
  icon?: LucideIcon;
}

export function PlaceholderPage({ title, icon: Icon }: PlaceholderPageProps) {
  return (
    <div className="flex flex-col gap-6">
      <SectionHeader eyebrow="RecoverAI" title={title} />
      <EmptyState
        icon={Icon ? <Icon className="h-6 w-6" /> : undefined}
        title="Coming in next implementation phase."
      />
    </div>
  );
}
