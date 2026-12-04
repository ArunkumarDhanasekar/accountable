import { useState } from "react";
import { Link } from "react-router-dom";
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
} from "recharts";
import { Check, Plus } from "lucide-react";
import { useDashboard, useToggleFollowUp } from "../api/hooks";
import { ActivityModal } from "../components/ActivityModal";
import { DealModal } from "../components/DealModal";
import { EmptyState } from "../components/EmptyState";
import {
  formatDateTimeLabel,
  formatFollowUpDue,
  formatUsd,
  STAGE_META,
} from "../lib/format";

function activityTypeLabel(type: string) {
  if (type === "call") return "Call";
  if (type === "email") return "Email";
  if (type === "stage_change") return "Stage";
  return "Note";
}

export function DashboardPage() {
  const { data, isLoading, error } = useDashboard();
  const toggleFollowUp = useToggleFollowUp();
  const [showActivityModal, setShowActivityModal] = useState(false);
  const [showDealModal, setShowDealModal] = useState(false);
  const [markDoneFeedback, setMarkDoneFeedback] = useState<{
    id: number;
    description: string;
  } | null>(null);
  const [followUpError, setFollowUpError] = useState<string | null>(null);

  if (isLoading) {
    return <div className="panel">Loading dashboard...</div>;
  }

  if (error || !data) {
    return (
      <div className="panel">
        <EmptyState
          title="Unable to load dashboard"
          description={
            error instanceof Error
              ? error.message
              : "Please check that the backend is running."
          }
        />
      </div>
    );
  }

  const {
    kpis,
    monthly_won_series,
    pipeline_funnel,
    follow_ups,
    recent_activities,
  } = data;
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
            Today&apos;s follow-ups, active funnel, and trailing 12-month closed
            revenue.
          </p>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <button
            type="button"
            className="btn btn-secondary"
            style={{
              background: "var(--bg-panel)",
              border: "1px solid var(--border-subtle)",
            }}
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
            <span
              className="kpi-dot"
              style={{ background: "var(--cerulean)" }}
            />
          </div>
          <div
            data-testid="kpi-open-pipeline"
            className="kpi-value font-mono-num"
          >
            {formatUsd(kpis.open_pipeline_usd)}
          </div>
          <div className="kpi-meta">
            {kpis.open_deals_count} active deals across 4 stages
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-card-top">
            <div className="kpi-label">Expected revenue</div>
            <span
              className="kpi-dot"
              style={{ background: "var(--marigold)" }}
            />
          </div>
          <div
            data-testid="kpi-expected-revenue"
            className="kpi-value font-mono-num"
          >
            {formatUsd(kpis.expected_revenue_usd)}
          </div>
          <div className="kpi-meta">Weighted by deal probability</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-card-top">
            <div className="kpi-label">Won revenue (12 mo)</div>
            <span
              className="kpi-dot"
              style={{ background: "var(--sea-green)" }}
            />
          </div>
          <div
            data-testid="kpi-won-revenue"
            className="kpi-value font-mono-num"
          >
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
                background:
                  kpis.late_deals_count > 0
                    ? "var(--raspberry)"
                    : "var(--sea-green)",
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
            <h2 className="panel-title">
              Follow-ups due ({follow_ups.length})
            </h2>
            <span style={{ fontSize: 12.5, color: "var(--ink-muted)" }}>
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
                  ? "badge-overdue"
                  : due?.label === "Due today"
                    ? "badge-due"
                    : "badge-upcoming";
                return (
                  <div
                    key={item.id}
                    data-testid={`follow-up-${item.id}`}
                    className="followup-card"
                  >
                    <div
                      style={{
                        minWidth: 0,
                        display: "flex",
                        flexDirection: "column",
                        gap: 4,
                      }}
                    >
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: 8,
                          flexWrap: "wrap",
                        }}
                      >
                        {due ? (
                          <span className={`badge ${dueClass}`}>
                            {due.label}
                          </span>
                        ) : null}
                        <span
                          style={{
                            fontWeight: 700,
                            fontSize: 12.5,
                            color: "var(--ink)",
                          }}
                        >
                          {activityTypeLabel(item.type)}
                        </span>
                        {item.follow_up_date ? (
                          <span
                            className="font-mono-num"
                            style={{ fontSize: 12, color: "var(--ink-muted)" }}
                          >
                            {item.follow_up_date}
                          </span>
                        ) : null}
                      </div>

                      <div
                        style={{
                          fontSize: 13.5,
                          fontWeight: 600,
                          color: "var(--ink)",
                        }}
                      >
                        {item.description}
                      </div>

                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: 8,
                          fontSize: 12.5,
                          color: "var(--ink-muted)",
                          flexWrap: "wrap",
                        }}
                      >
                        {item.contact_id && item.contact_name ? (
                          <Link
                            to={`/contacts/${item.contact_id}`}
                            className="table-link"
                          >
                            {item.contact_name}
                          </Link>
                        ) : null}
                        {item.deal_id && item.deal_name ? (
                          <Link
                            to={`/deals/${item.deal_id}`}
                            className="table-link"
                          >
                            {item.contact_name
                              ? `(${item.deal_name})`
                              : item.deal_name}
                          </Link>
                        ) : null}
                      </div>
                    </div>

                    <button
                      type="button"
                      className="btn-mark-done"
                      disabled={toggleFollowUp.isPending}
                      onClick={() => {
                        setFollowUpError(null);
                        toggleFollowUp.mutate(
                          { id: item.id, followUpDone: true },
                          {
                            onSuccess: () =>
                              setMarkDoneFeedback({
                                id: item.id,
                                description: item.description,
                              }),
                            onError: (err) =>
                              setFollowUpError(
                                err instanceof Error
                                  ? err.message
                                  : "Unable to mark follow-up done",
                              ),
                          },
                        );
                      }}
                    >
                      <Check size={13} />
                      Mark done
                    </button>
                  </div>
                );
              })}
            </div>
          )}
          {markDoneFeedback ? (
            <div
              role="status"
              style={{
                marginTop: 12,
                padding: "8px 12px",
                borderRadius: 10,
                background: "var(--well)",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 10,
                fontSize: 12.5,
                color: "var(--ink)",
              }}
            >
              <span>Marked done: {markDoneFeedback.description}</span>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                disabled={toggleFollowUp.isPending}
                onClick={() => {
                  const id = markDoneFeedback.id;
                  toggleFollowUp.mutate(
                    { id, followUpDone: false },
                    { onSuccess: () => setMarkDoneFeedback(null) },
                  );
                }}
              >
                Undo
              </button>
            </div>
          ) : null}
          {followUpError ? (
            <div className="field-error" style={{ marginTop: 8 }}>
              {followUpError}
            </div>
          ) : null}
        </div>

        <div className="panel">
          <div className="panel-header">
            <h2 className="panel-title">Sales Pipeline Funnel</h2>
            <span style={{ fontSize: 12.5, color: "var(--ink-muted)" }}>
              Deals, total &amp; weighted value by stage
            </span>
          </div>

          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: 18,
              paddingTop: 4,
            }}
          >
            {pipeline_funnel.map((row) => {
              const meta = STAGE_META[row.stage];
              const widthPct = Math.max(
                8,
                Math.round((row.total_value_usd / maxFunnelValue) * 100),
              );
              const label = `${row.stage} (${row.deals_count})`;
              return (
                <div
                  key={row.stage}
                  style={{
                    display: "grid",
                    gridTemplateColumns: "148px 1fr 120px",
                    alignItems: "center",
                    gap: 12,
                  }}
                >
                  <div
                    style={{ display: "flex", alignItems: "center", gap: 7 }}
                  >
                    <span
                      style={{
                        width: 7,
                        height: 7,
                        borderRadius: "50%",
                        background: meta.accent,
                        flexShrink: 0,
                      }}
                    />
                    <span
                      style={{
                        fontWeight: 600,
                        fontSize: 12.5,
                        color: "var(--ink)",
                      }}
                    >
                      {label}
                    </span>
                    <span
                      className="font-mono-num"
                      style={{ fontSize: 11, color: "var(--ink-muted)" }}
                    >
                      {row.default_probability}%
                    </span>
                  </div>

                  <div
                    style={{
                      background: "var(--slate-tint)",
                      borderRadius: 999,
                      height: 9,
                      overflow: "hidden",
                    }}
                  >
                    <div
                      style={{
                        width: `${row.total_value_usd === 0 ? 0 : widthPct}%`,
                        height: "100%",
                        background: meta.accent,
                        borderRadius: 999,
                        transition: "width 0.25s ease",
                      }}
                    />
                  </div>

                  <div style={{ textAlign: "right" }}>
                    <div
                      className="font-mono-num"
                      style={{
                        fontSize: 12.5,
                        fontWeight: 600,
                        color: "var(--ink)",
                      }}
                    >
                      {formatUsd(row.total_value_usd)}
                    </div>
                    <div
                      className="font-mono-num"
                      style={{ fontSize: 11, color: "var(--ink-muted)" }}
                    >
                      {formatUsd(row.expected_value_usd)} exp.
                    </div>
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
            <span style={{ fontSize: 12.5, color: "var(--ink-muted)" }}>
              Last 12 months
            </span>
          </div>
          <div style={{ width: "100%", height: 220 }}>
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={monthly_won_series}
                margin={{ top: 8, right: 20, left: 4, bottom: 0 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="var(--chart-grid)"
                  vertical={false}
                />
                <XAxis
                  dataKey="label"
                  interval={0}
                  tick={{ fill: "var(--ink-muted)", fontSize: 10 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: "var(--ink-muted)", fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v: number) => `$${Math.round(v / 1000)}k`}
                />
                <Tooltip
                  formatter={(value: number) => [
                    formatUsd(value),
                    "Won Revenue",
                  ]}
                  contentStyle={{
                    backgroundColor: "var(--bg-panel)",
                    color: "var(--ink)",
                    borderRadius: 10,
                    border: "none",
                    boxShadow: "var(--shadow-modal)",
                    fontSize: 13,
                  }}
                />
                <Line
                  type="monotone"
                  dataKey="revenue_usd"
                  stroke="var(--sea-green-dark)"
                  strokeWidth={2.5}
                  dot={{
                    r: 4,
                    fill: "var(--sea-green)",
                    stroke: "var(--sea-green-dark)",
                    strokeWidth: 1.5,
                  }}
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
            <span style={{ fontSize: 12.5, color: "var(--ink-muted)" }}>
              {kpis.won_deals_12m_count} deals closed won
            </span>
          </div>
          <div style={{ width: "100%", height: 220 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={monthly_won_series}
                margin={{ top: 8, right: 12, left: 0, bottom: 0 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="var(--chart-grid)"
                  vertical={false}
                />
                <XAxis
                  dataKey="label"
                  interval={0}
                  tick={{ fill: "var(--ink-muted)", fontSize: 10 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fill: "var(--ink-muted)", fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  formatter={(value: number) => [value, "Deals Won"]}
                  contentStyle={{
                    backgroundColor: "var(--bg-panel)",
                    color: "var(--ink)",
                    borderRadius: 10,
                    border: "none",
                    boxShadow: "var(--shadow-modal)",
                    fontSize: 13,
                  }}
                />
                <Bar
                  dataKey="deals_count"
                  radius={[6, 6, 0, 0]}
                  isAnimationActive={false}
                >
                  {monthly_won_series.map((entry, idx) => (
                    <Cell
                      key={entry.month}
                      fill={idx % 3 === 1 ? "var(--coral)" : "var(--marigold)"}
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
          <span style={{ fontSize: 12.5, color: "var(--ink-muted)" }}>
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
                    display: "flex",
                    alignItems: "flex-start",
                    justifyContent: "space-between",
                    gap: 10,
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 8,
                      flexWrap: "wrap",
                    }}
                  >
                    <span className={`badge badge-type-${item.type}`}>
                      {activityTypeLabel(item.type)}
                    </span>
                    <span
                      style={{
                        fontSize: 13.5,
                        fontWeight: 600,
                        color: "var(--ink)",
                      }}
                    >
                      {item.description}
                    </span>
                  </div>
                  <span
                    className="font-mono-num"
                    style={{
                      fontSize: 11.5,
                      color: "var(--ink-muted)",
                      flexShrink: 0,
                    }}
                  >
                    {formatDateTimeLabel(item.occurred_at)}
                  </span>
                </div>
                <div
                  style={{
                    display: "flex",
                    gap: 10,
                    fontSize: 12,
                    color: "var(--ink-muted)",
                    flexWrap: "wrap",
                  }}
                >
                  {item.deal_id && item.deal_name ? (
                    <Link to={`/deals/${item.deal_id}`} className="table-link">
                      {item.deal_name}
                    </Link>
                  ) : null}
                  {item.contact_id && item.contact_name ? (
                    <Link
                      to={`/contacts/${item.contact_id}`}
                      className="table-link"
                    >
                      {item.contact_name}
                    </Link>
                  ) : null}
                  {item.organization_id && item.organization_name ? (
                    <Link
                      to={`/organizations/${item.organization_id}`}
                      className="table-link"
                    >
                      {item.organization_name}
                    </Link>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {showActivityModal ? (
        <ActivityModal
          isOpen={showActivityModal}
          onClose={() => setShowActivityModal(false)}
        />
      ) : null}
      {showDealModal ? (
        <DealModal
          isOpen={showDealModal}
          onClose={() => setShowDealModal(false)}
        />
      ) : null}
    </div>
  );
}
