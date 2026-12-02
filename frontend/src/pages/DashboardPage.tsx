import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Check, Plus } from 'lucide-react';
import { useDashboard, useToggleFollowUp } from '../api/hooks';
import { ActivityModal } from '../components/ActivityModal';
import { DealModal } from '../components/DealModal';
import { EmptyState } from '../components/EmptyState';
import {
  formatDateTimeLabel,
  formatFollowUpDue,
  formatUsd,
  STAGE_META,
} from '../lib/format';

function activityTypeLabel(type: string) {
  if (type === 'call') return 'Call';
  if (type === 'email') return 'Email';
  if (type === 'stage_change') return 'Stage';
  return 'Note';
}

export function DashboardPage() {
  const { data, isLoading } = useDashboard();
  const toggleFollowUp = useToggleFollowUp();
  const [showActivityModal, setShowActivityModal] = useState(false);
  const [showDealModal, setShowDealModal] = useState(false);

  if (isLoading || !data) {
    return <div className="panel">Loading dashboard...</div>;
  }

  const { kpis, monthly_won_series, pipeline_funnel, follow_ups, recent_activities } = data;
  const maxFunnelValue = Math.max(
    1,
    ...pipeline_funnel.map((stage) => stage.total_value_usd),
  );

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Sales Dashboard</h1>
          <p className="page-subtitle">
            Today&apos;s follow-ups, active funnel, and trailing 12-month closed revenue.
          </p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <button
            type="button"
            className="btn btn-secondary"
            style={{ background: 'var(--bg-panel)', border: '1px solid #DCE5E8' }}
            onClick={() => setShowActivityModal(true)}
          >
            Log activity
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => setShowDealModal(true)}
          >
            <Plus size={15} />
            New deal
          </button>
        </div>
      </div>

      {/* Row 1: KPI Cards */}
      <div className="kpi-grid">
        <div className="kpi-card">
          <div className="kpi-card-top">
            <div className="kpi-label">Open pipeline</div>
            <span className="kpi-dot" style={{ background: 'var(--cerulean)' }} />
          </div>
          <div data-testid="kpi-open-pipeline" className="kpi-value font-mono-num">
            {formatUsd(kpis.open_pipeline_usd)}
          </div>
          <div className="kpi-meta">{kpis.open_deals_count} active deals across 4 stages</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-card-top">
            <div className="kpi-label">Expected revenue</div>
            <span className="kpi-dot" style={{ background: 'var(--marigold)' }} />
          </div>
          <div data-testid="kpi-expected-revenue" className="kpi-value font-mono-num">
            {formatUsd(kpis.expected_revenue_usd)}
          </div>
          <div className="kpi-meta">Weighted by deal probability</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-card-top">
            <div className="kpi-label">Won revenue (12 mo)</div>
            <span className="kpi-dot" style={{ background: 'var(--sea-green)' }} />
          </div>
          <div data-testid="kpi-won-revenue" className="kpi-value font-mono-num">
            {formatUsd(kpis.won_revenue_12m_usd)}
          </div>
          <div className="kpi-meta">
            <span className="badge badge-customer font-mono-num">
              {kpis.won_deals_12m_count} won deals
            </span>
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-card-top">
            <div className="kpi-label">Open deals</div>
            <span
              className="kpi-dot"
              style={{
                background: kpis.late_deals_count > 0 ? 'var(--raspberry)' : 'var(--sea-green)',
              }}
            />
          </div>
          <div data-testid="kpi-open-deals" className="kpi-value font-mono-num">
            {kpis.open_deals_count}
          </div>
          <div className="kpi-meta">
            {kpis.late_deals_count > 0 ? (
              <span className="badge badge-late font-mono-num">
                {kpis.late_deals_count} late
              </span>
            ) : (
              <span className="badge badge-customer">All on schedule</span>
            )}
          </div>
        </div>
      </div>

      {/* Row 2: Action-First Command (Follow-ups Due + Sales Funnel) */}
      <div className="dashboard-command-grid">
        <div className="panel">
          <div className="panel-header">
            <h2 className="panel-title">Follow-ups due ({follow_ups.length})</h2>
            <span style={{ fontSize: 12.5, color: 'var(--ink-muted)' }}>
              Overdue and next 7 days
            </span>
          </div>

          {follow_ups.length === 0 ? (
            <EmptyState
              title="All caught up"
              description="No overdue or upcoming follow-ups in the next 7 days."
            />
          ) : (
            <div className="timeline-list">
              {follow_ups.map((item) => {
                const due = item.follow_up_date
                  ? formatFollowUpDue(item.follow_up_date, data.today)
                  : null;
                const dueClass = due?.isOverdue
                  ? 'badge-overdue'
                  : due?.label === 'Due today'
                    ? 'badge-due'
                    : 'badge-upcoming';
                return (
                  <div
                    key={item.id}
                    data-testid={`follow-up-${item.id}`}
                    className="followup-card"
                  >
                    <div style={{ minWidth: 0, display: 'flex', flexDirection: 'column', gap: 4 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                        {due ? <span className={`badge ${dueClass}`}>{due.label}</span> : null}
                        <span style={{ fontWeight: 700, fontSize: 12.5, color: 'var(--ink)' }}>
                          {activityTypeLabel(item.type)}
                        </span>
                        {item.follow_up_date ? (
                          <span
                            className="font-mono-num"
                            style={{ fontSize: 12, color: 'var(--ink-muted)' }}
                          >
                            {item.follow_up_date}
                          </span>
                        ) : null}
                      </div>

                      <div style={{ fontSize: 13.5, fontWeight: 600, color: 'var(--ink)' }}>
                        {item.description}
                      </div>

                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: 8,
                          fontSize: 12.5,
                          color: 'var(--ink-muted)',
                          flexWrap: 'wrap',
                        }}
                      >
                        {item.contact_id && item.contact_name ? (
                          <Link to={`/contacts/${item.contact_id}`} className="table-link">
                            {item.contact_name}
                          </Link>
                        ) : null}
                        {item.deal_id && item.deal_name ? (
                          <Link to={`/deals/${item.deal_id}`} className="table-link">
                            {item.contact_name ? `(${item.deal_name})` : item.deal_name}
                          </Link>
                        ) : null}
                      </div>
                    </div>

                    <button
                      type="button"
                      className="btn-mark-done"
                      disabled={toggleFollowUp.isPending}
                      onClick={() =>
                        toggleFollowUp.mutate({ id: item.id, followUpDone: true })
                      }
                    >
                      <Check size={13} />
                      Mark done
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="panel">
          <div className="panel-header">
            <h2 className="panel-title">Sales Pipeline Funnel</h2>
            <span style={{ fontSize: 12.5, color: 'var(--ink-muted)' }}>
              Deals &amp; value by stage
            </span>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 18, paddingTop: 4 }}>
            {pipeline_funnel.map((row) => {
              const meta = STAGE_META[row.stage];
              const widthPct = Math.max(8, Math.round((row.total_value_usd / maxFunnelValue) * 100));
              const label =
                row.stage === 'Won' ? `Won 12m (${row.deals_count})` : `${row.stage} (${row.deals_count})`;
              return (
                <div
                  key={row.stage}
                  style={{
                    display: 'grid',
                    gridTemplateColumns: '118px 1fr 82px',
                    alignItems: 'center',
                    gap: 12,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                    <span
                      style={{
                        width: 7,
                        height: 7,
                        borderRadius: '50%',
                        background: meta.accent,
                        flexShrink: 0,
                      }}
                    />
                    <span style={{ fontWeight: 600, fontSize: 12.5, color: 'var(--ink)' }}>
                      {label}
                    </span>
                  </div>

                  <div
                    style={{
                      background: '#E8EFF1',
                      borderRadius: 999,
                      height: 9,
                      overflow: 'hidden',
                    }}
                  >
                    <div
                      style={{
                        width: `${row.total_value_usd === 0 ? 0 : widthPct}%`,
                        height: '100%',
                        background: meta.accent,
                        borderRadius: 999,
                        transition: 'width 0.25s ease',
                      }}
                    />
                  </div>

                  <div
                    className="font-mono-num"
                    style={{ textAlign: 'right', fontSize: 12.5, fontWeight: 600, color: 'var(--ink)' }}
                  >
                    {formatUsd(row.total_value_usd)}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Row 3: Charts (Line + Bar) */}
      <div className="dashboard-charts-grid">
        <div className="panel">
          <div className="panel-header">
            <h2 className="panel-title">Won Revenue by Month</h2>
            <span style={{ fontSize: 12.5, color: 'var(--ink-muted)' }}>Last 12 months</span>
          </div>
          <div style={{ width: '100%', height: 220 }}>
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={monthly_won_series} margin={{ top: 8, right: 20, left: 4, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E4ECEE" vertical={false} />
                <XAxis
                  dataKey="label"
                  interval={0}
                  tick={{ fill: '#4D6F7A', fontSize: 10 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: '#4D6F7A', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v: number) => `$${Math.round(v / 1000)}k`}
                />
                <Tooltip
                  formatter={(value: number) => [formatUsd(value), 'Won Revenue']}
                  contentStyle={{
                    borderRadius: 10,
                    border: 'none',
                    boxShadow: 'var(--shadow-modal)',
                    fontSize: 13,
                  }}
                />
                <Line
                  type="monotone"
                  dataKey="revenue_usd"
                  stroke="#048A67"
                  strokeWidth={2.5}
                  dot={{ r: 4, fill: '#06D6A0', stroke: '#048A67', strokeWidth: 1.5 }}
                  activeDot={{ r: 6 }}
                  isAnimationActive={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="panel">
          <div className="panel-header">
            <h2 className="panel-title">Deals Won by Month</h2>
            <span style={{ fontSize: 12.5, color: 'var(--ink-muted)' }}>
              {kpis.won_deals_12m_count} deals closed won
            </span>
          </div>
          <div style={{ width: '100%', height: 220 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthly_won_series} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E4ECEE" vertical={false} />
                <XAxis
                  dataKey="label"
                  interval={0}
                  tick={{ fill: '#4D6F7A', fontSize: 10 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fill: '#4D6F7A', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  formatter={(value: number) => [value, 'Deals Won']}
                  contentStyle={{
                    borderRadius: 10,
                    border: 'none',
                    boxShadow: 'var(--shadow-modal)',
                    fontSize: 13,
                  }}
                />
                <Bar dataKey="deals_count" radius={[6, 6, 0, 0]} isAnimationActive={false}>
                  {monthly_won_series.map((entry, idx) => (
                    <Cell
                      key={entry.month}
                      fill={idx % 3 === 1 ? '#F78C6B' : '#FFC145'}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Row 4: Recent Activity (Full-width 2-col grid) */}
      <div className="panel">
        <div className="panel-header">
          <h2 className="panel-title">Recent Activity</h2>
          <span style={{ fontSize: 12.5, color: 'var(--ink-muted)' }}>
            Newest first across contacts and deals
          </span>
        </div>

        {recent_activities.length === 0 ? (
          <EmptyState
            title="No activity yet"
            description="Logged notes, calls, emails, and deal stage moves will appear here."
          />
        ) : (
          <div className="recent-activity-grid">
            {recent_activities.map((item) => (
              <div key={item.id} className="timeline-item">
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'flex-start',
                    justifyContent: 'space-between',
                    gap: 10,
                  }}
                >
                  <div style={{ fontSize: 13.5, fontWeight: 600, color: 'var(--ink)' }}>
                    {item.type !== 'stage_change' ? `${activityTypeLabel(item.type)}: ` : ''}
                    {item.description}
                  </div>
                  <span
                    className="font-mono-num"
                    style={{ fontSize: 11.5, color: 'var(--ink-muted)', flexShrink: 0 }}
                  >
                    {formatDateTimeLabel(item.occurred_at)}
                  </span>
                </div>
                <div
                  style={{
                    display: 'flex',
                    gap: 10,
                    fontSize: 12,
                    color: 'var(--ink-muted)',
                    flexWrap: 'wrap',
                  }}
                >
                  {item.deal_id && item.deal_name ? (
                    <Link to={`/deals/${item.deal_id}`} className="table-link">
                      {item.deal_name}
                    </Link>
                  ) : null}
                  {item.contact_id && item.contact_name ? (
                    <Link to={`/contacts/${item.contact_id}`} className="table-link">
                      {item.contact_name}
                    </Link>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {showActivityModal ? (
        <ActivityModal isOpen={showActivityModal} onClose={() => setShowActivityModal(false)} />
      ) : null}
      {showDealModal ? (
        <DealModal isOpen={showDealModal} onClose={() => setShowDealModal(false)} />
      ) : null}
    </div>
  );
}
