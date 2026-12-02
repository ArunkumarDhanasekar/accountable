import { Link } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Check, Mail, NotebookPen, Phone, Repeat } from 'lucide-react';
import { useDashboard, useToggleFollowUp } from '../api/hooks';
import { EmptyState } from '../components/EmptyState';
import {
  formatDateTimeLabel,
  formatFollowUpDue,
  formatUsd,
  STAGE_META,
} from '../lib/format';

function activityBadge(type: string) {
  if (type === 'call') return { label: 'Call', icon: Phone, bg: '#E5F4F9', fg: '#118AB2' };
  if (type === 'email') return { label: 'Email', icon: Mail, bg: '#FFF6E0', fg: '#9A6B00' };
  if (type === 'stage_change') {
    return { label: 'Stage', icon: Repeat, bg: '#E8EFF1', fg: '#073B4C' };
  }
  return { label: 'Note', icon: NotebookPen, bg: '#E6FBF5', fg: '#048A67' };
}

export function DashboardPage() {
  const { data, isLoading } = useDashboard();
  const toggleFollowUp = useToggleFollowUp();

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
          <p className="page-subtitle font-serif-accent" style={{ fontSize: 17 }}>
            Pipeline health, monthly wins, and next actions at a glance.
          </p>
        </div>
        <Link to="/pipeline" className="btn btn-primary">
          Open pipeline
        </Link>
      </div>

      {/* KPI Row */}
      <div className="kpi-grid">
        <div className="kpi-card">
          <div className="kpi-label">Open Pipeline</div>
          <div data-testid="kpi-open-pipeline" className="kpi-value font-mono-num">
            {formatUsd(kpis.open_pipeline_usd)}
          </div>
          <div className="kpi-meta">Across active open stages</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-label">Expected Revenue</div>
          <div
            data-testid="kpi-expected-revenue"
            className="kpi-value font-mono-num"
            style={{ color: 'var(--sea-green-dark)' }}
          >
            {formatUsd(kpis.expected_revenue_usd)}
          </div>
          <div className="kpi-meta">Probability-weighted open value</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-label">Won Revenue (12 Months)</div>
          <div data-testid="kpi-won-revenue" className="kpi-value font-mono-num">
            {formatUsd(kpis.won_revenue_12m_usd)}
          </div>
          <div className="kpi-meta">
            <span className="font-mono-num">{kpis.won_deals_12m_count}</span> deals closed won
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-label">Open Deals</div>
          <div data-testid="kpi-open-deals" className="kpi-value font-mono-num">
            {kpis.open_deals_count}
          </div>
          <div className="kpi-meta">
            {kpis.late_deals_count > 0 ? (
              <span className="badge badge-late font-mono-num">
                {kpis.late_deals_count} late
              </span>
            ) : (
              <span>All on schedule</span>
            )}
          </div>
        </div>
      </div>

      {/* Charts Row: Line + Bar */}
      <div className="dashboard-charts-grid">
        <div className="panel">
          <div className="panel-header">
            <h2 className="panel-title">Won Revenue by Month</h2>
            <span style={{ fontSize: 12.5, color: 'var(--ink-muted)' }}>Last 12 months</span>
          </div>
          <div style={{ width: '100%', height: 240 }}>
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={monthly_won_series} margin={{ top: 8, right: 12, left: 4, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E4ECEE" vertical={false} />
                <XAxis dataKey="label" tick={{ fill: '#4D6F7A', fontSize: 11 }} axisLine={false} tickLine={false} />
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
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="panel">
          <div className="panel-header">
            <h2 className="panel-title">Deals Won by Month</h2>
            <span style={{ fontSize: 12.5, color: 'var(--ink-muted)' }}>Last 12 months</span>
          </div>
          <div style={{ width: '100%', height: 240 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthly_won_series} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E4ECEE" vertical={false} />
                <XAxis dataKey="label" tick={{ fill: '#4D6F7A', fontSize: 11 }} axisLine={false} tickLine={false} />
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
                <Bar dataKey="deals_count" fill="#118AB2" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Pipeline Funnel */}
      <div className="panel" style={{ marginBottom: 20 }}>
        <div className="panel-header">
          <h2 className="panel-title">Sales Pipeline Funnel</h2>
          <span style={{ fontSize: 12.5, color: 'var(--ink-muted)' }}>
            Total and probability-weighted value by stage
          </span>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {pipeline_funnel.map((row) => {
            const meta = STAGE_META[row.stage];
            const widthPct = Math.max(8, Math.round((row.total_value_usd / maxFunnelValue) * 100));
            return (
              <div
                key={row.stage}
                style={{
                  display: 'grid',
                  gridTemplateColumns: '150px 1fr 190px',
                  alignItems: 'center',
                  gap: 14,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span style={{ fontWeight: 600, fontSize: 13.5 }}>{row.stage}</span>
                  <span
                    className="badge font-mono-num"
                    style={{ background: meta.bg, color: meta.fg, fontSize: 11 }}
                  >
                    {row.default_probability}%
                  </span>
                </div>

                <div
                  style={{
                    background: 'var(--bg-well)',
                    borderRadius: 8,
                    height: 24,
                    overflow: 'hidden',
                    display: 'flex',
                    alignItems: 'center',
                  }}
                >
                  <div
                    style={{
                      width: `${row.total_value_usd === 0 ? 0 : widthPct}%`,
                      height: '100%',
                      background: meta.accent,
                      borderRadius: 8,
                      transition: 'width 0.25s ease',
                    }}
                  />
                </div>

                <div
                  className="font-mono-num"
                  style={{ textAlign: 'right', fontSize: 13, color: 'var(--ink)' }}
                >
                  <strong>{formatUsd(row.total_value_usd)}</strong>{' '}
                  <span style={{ color: 'var(--ink-muted)', fontSize: 12 }}>
                    ({row.deals_count})
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Follow-ups & Recent Activity */}
      <div className="dashboard-bottom-grid">
        <div className="panel">
          <div className="panel-header">
            <h2 className="panel-title">Follow-ups Due & Overdue ({follow_ups.length})</h2>
            <span style={{ fontSize: 12.5, color: 'var(--ink-muted)' }}>Next 7 days</span>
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
                const badge = activityBadge(item.type);
                const Icon = badge.icon;
                return (
                  <div
                    key={item.id}
                    data-testid={`follow-up-${item.id}`}
                    className="timeline-item"
                  >
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 8,
                        flexWrap: 'wrap',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span className="badge" style={{ background: badge.bg, color: badge.fg }}>
                          <Icon size={12} />
                          {badge.label}
                        </span>
                        {due ? (
                          <span className={`badge ${due.isOverdue ? 'badge-overdue' : 'badge-due'}`}>
                            {due.label}
                          </span>
                        ) : null}
                      </div>

                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        disabled={toggleFollowUp.isPending}
                        onClick={() =>
                          toggleFollowUp.mutate({ id: item.id, followUpDone: true })
                        }
                      >
                        <Check size={13} />
                        Mark done
                      </button>
                    </div>

                    <div style={{ fontSize: 14 }}>{item.description}</div>

                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 10,
                        fontSize: 12.5,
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
                      {item.follow_up_date ? (
                        <span className="font-mono-num">{item.follow_up_date}</span>
                      ) : null}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="panel">
          <div className="panel-header">
            <h2 className="panel-title">Recent Activity</h2>
            <span style={{ fontSize: 12.5, color: 'var(--ink-muted)' }}>Latest 12</span>
          </div>

          {recent_activities.length === 0 ? (
            <EmptyState
              title="No activity yet"
              description="Logged notes, calls, emails, and deal stage moves will appear here."
            />
          ) : (
            <div className="timeline-list">
              {recent_activities.map((item) => {
                const badge = activityBadge(item.type);
                const Icon = badge.icon;
                return (
                  <div key={item.id} className="timeline-item">
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 8,
                      }}
                    >
                      <span className="badge" style={{ background: badge.bg, color: badge.fg }}>
                        <Icon size={12} />
                        {badge.label}
                      </span>
                      <span className="font-mono-num" style={{ fontSize: 11.5, color: 'var(--ink-muted)' }}>
                        {formatDateTimeLabel(item.occurred_at)}
                      </span>
                    </div>
                    <div style={{ fontSize: 13.5 }}>{item.description}</div>
                    <div style={{ display: 'flex', gap: 10, fontSize: 12, color: 'var(--ink-muted)', flexWrap: 'wrap' }}>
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
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
