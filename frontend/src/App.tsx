import { Route, Routes } from 'react-router-dom';
import { AppShellLayout } from './layouts/AppShellLayout';
import { NAV_ITEMS } from './lib/navigation';
import { AgentPoliciesPage } from './pages/AgentPoliciesPage';
import { AiAgentPage } from './pages/AiAgentPage';
import { AuditTrailPage } from './pages/AuditTrailPage';
import { ComponentShowcasePage } from './pages/ComponentShowcasePage';
import { OverviewPage } from './pages/OverviewPage';
import { PlaceholderPage } from './pages/PlaceholderPage';
import { RevenueAtRiskPage } from './pages/RevenueAtRiskPage';
import { RevenueCaseDetailPage } from './pages/RevenueCaseDetailPage';

const BUILT_ROUTES = new Set(['/', '/revenue-at-risk', '/agent-policies', '/audit-trail', '/ai-agent']);

function App() {
  return (
    <Routes>
      <Route element={<AppShellLayout />}>
        <Route path="/" element={<OverviewPage />} />
        <Route path="/revenue-at-risk" element={<RevenueAtRiskPage />} />
        <Route path="/revenue-at-risk/:caseId" element={<RevenueCaseDetailPage />} />
        <Route path="/recovery-cases/:caseId" element={<RevenueCaseDetailPage />} />
        <Route path="/agent-policies" element={<AgentPoliciesPage />} />
        <Route path="/audit-trail" element={<AuditTrailPage />} />
        <Route path="/ai-agent" element={<AiAgentPage />} />
        {NAV_ITEMS.filter((item) => !BUILT_ROUTES.has(item.to)).map((item) => (
          <Route key={item.to} path={item.to} element={<PlaceholderPage title={item.label} icon={item.icon} />} />
        ))}
        <Route path="/showcase" element={<ComponentShowcasePage />} />
      </Route>
    </Routes>
  );
}

export default App;
