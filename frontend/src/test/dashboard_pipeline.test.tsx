import type { ReactNode } from "react";
import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import type { DragEndEvent, DragStartEvent } from "@dnd-kit/core";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  api,
  type ActivityItem,
  type DashboardResponse,
  type DealItem,
  type DealsListResponse,
} from "../api/client";
import { DashboardPage } from "../pages/DashboardPage";
import { PipelinePage } from "../pages/PipelinePage";
import { getLocalToday } from "../lib/format";

const dndHandlers: {
  onDragStart?: (event: DragStartEvent) => void;
  onDragEnd?: (event: DragEndEvent) => void;
} = {};

vi.mock("@dnd-kit/core", async () => {
  const actual =
    await vi.importActual<typeof import("@dnd-kit/core")>("@dnd-kit/core");
  return {
    ...actual,
    DndContext: ({
      children,
      onDragStart,
      onDragEnd,
    }: {
      children: ReactNode;
      onDragStart?: (event: DragStartEvent) => void;
      onDragEnd?: (event: DragEndEvent) => void;
    }) => {
      dndHandlers.onDragStart = onDragStart;
      dndHandlers.onDragEnd = onDragEnd;
      return <div data-testid="dnd-context">{children}</div>;
    },
    DragOverlay: ({ children }: { children?: ReactNode }) => (
      <div data-testid="drag-overlay">{children}</div>
    ),
  };
});

vi.mock("recharts", async () => {
  const actual = await vi.importActual<typeof import("recharts")>("recharts");
  return {
    ...actual,
    ResponsiveContainer: ({ children }: { children: ReactNode }) => (
      <div style={{ width: 600, height: 220 }}>{children}</div>
    ),
  };
});

function renderWithProviders(ui: ReactNode) {
  const qc = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });
  return {
    qc,
    ...render(
      <QueryClientProvider client={qc}>
        <MemoryRouter>{ui}</MemoryRouter>
      </QueryClientProvider>,
    ),
  };
}

function makeActivity(overrides: Partial<ActivityItem> = {}): ActivityItem {
  return {
    id: 1,
    type: "call",
    contact_id: 10,
    contact_name: "Elena Vance",
    deal_id: 20,
    deal_name: "Northstar Renewal",
    organization_id: 30,
    organization_name: "Northstar Labs",
    description: "Review annual contract terms",
    occurred_at: "2026-12-01T14:30:00",
    follow_up_date: "2026-12-03",
    follow_up_done: false,
    created_at: "2026-12-01T14:30:00",
    updated_at: "2026-12-01T14:30:00",
    ...overrides,
  };
}

function makeDashboardData(
  overrides: Partial<DashboardResponse> = {},
): DashboardResponse {
  return {
    today: "2026-12-03",
    kpis: {
      open_pipeline_usd: 125000,
      expected_revenue_usd: 62500,
      won_revenue_12m_usd: 240000,
      won_deals_12m_count: 6,
      open_deals_count: 4,
      late_deals_count: 1,
    },
    monthly_won_series: [
      { month: "2026-10", label: "Oct", revenue_usd: 40000, deals_count: 2 },
      { month: "2026-11", label: "Nov", revenue_usd: 80000, deals_count: 3 },
      { month: "2026-12", label: "Dec", revenue_usd: 120000, deals_count: 1 },
    ],
    pipeline_funnel: [
      {
        stage: "New",
        default_probability: 10,
        deals_count: 1,
        total_value_usd: 25000,
        expected_value_usd: 2500,
      },
      {
        stage: "Qualified",
        default_probability: 25,
        deals_count: 0,
        total_value_usd: 0,
        expected_value_usd: 0,
      },
      {
        stage: "Proposal",
        default_probability: 50,
        deals_count: 2,
        total_value_usd: 60000,
        expected_value_usd: 30000,
      },
      {
        stage: "Negotiation",
        default_probability: 75,
        deals_count: 1,
        total_value_usd: 40000,
        expected_value_usd: 30000,
      },
    ],
    follow_ups: [
      makeActivity({
        id: 101,
        type: "call",
        follow_up_date: "2026-12-01",
        description: "Overdue follow-up call",
      }),
      makeActivity({
        id: 102,
        type: "email",
        follow_up_date: "2026-12-03",
        description: "Send pricing deck today",
        contact_id: null,
        contact_name: null,
      }),
      makeActivity({
        id: 103,
        type: "note",
        follow_up_date: "2026-12-05",
        description: "Upcoming check-in",
        deal_id: null,
        deal_name: null,
      }),
      makeActivity({
        id: 104,
        type: "stage_change",
        follow_up_date: null,
        description: "Stage moved without date",
      }),
    ],
    recent_activities: [
      makeActivity({
        id: 201,
        type: "email",
        description: "Sent proposal PDF",
      }),
      makeActivity({
        id: 202,
        type: "stage_change",
        description: "Moved deal to Proposal",
        contact_id: null,
        contact_name: null,
        deal_id: null,
        deal_name: null,
        organization_id: null,
        organization_name: null,
      }),
    ],
    ...overrides,
  };
}

function makeDeal(overrides: Partial<DealItem> = {}): DealItem {
  return {
    id: 1,
    organization_id: 10,
    organization_name: "Northstar Labs",
    contact_id: 20,
    contact_name: "Elena Vance",
    name: "Enterprise License",
    stage: "New",
    value_usd: 50000,
    probability: 10,
    expected_value_usd: 5000,
    close_date: "2099-01-15",
    board_position: 1,
    created_at: "2026-11-01T10:00:00",
    updated_at: "2026-11-01T10:00:00",
    ...overrides,
  };
}

function makeBoardResponse(deals: DealItem[]): DealsListResponse {
  return {
    deals,
    summary: {
      open_pipeline_usd: 0,
      expected_revenue_usd: 0,
      open_deals_count: 0,
    },
  };
}

describe("DashboardPage", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(api, "listContacts").mockResolvedValue([]);
    vi.spyOn(api, "listOrganizations").mockResolvedValue([]);
    vi.spyOn(api, "listDeals").mockResolvedValue(makeBoardResponse([]));
  });

  it("renders loading state while dashboard query is pending", () => {
    vi.spyOn(api, "getDashboard").mockImplementation(
      () => new Promise(() => {}),
    );

    renderWithProviders(<DashboardPage />);
    expect(screen.getByText("Loading dashboard...")).toBeInTheDocument();
  });

  it("renders error state with Error message and fallback message", async () => {
    vi.spyOn(api, "getDashboard").mockRejectedValueOnce(
      new Error("Backend unreachable"),
    );

    renderWithProviders(<DashboardPage />);
    expect(
      await screen.findByText("Unable to load dashboard"),
    ).toBeInTheDocument();
    expect(screen.getByText("Backend unreachable")).toBeInTheDocument();

    vi.spyOn(api, "getDashboard").mockRejectedValueOnce("non-error");
    renderWithProviders(<DashboardPage />);
    expect(
      await screen.findByText("Please check that the backend is running."),
    ).toBeInTheDocument();
  });

  it("renders KPI cards, funnel stages, charts, follow-ups, and recent activity", async () => {
    vi.spyOn(api, "getDashboard").mockResolvedValue(makeDashboardData());

    renderWithProviders(<DashboardPage />);

    expect(await screen.findByText("Sales Dashboard")).toBeInTheDocument();
    expect(screen.getByTestId("kpi-open-pipeline")).toHaveTextContent(
      "$125,000",
    );
    expect(screen.getByTestId("kpi-expected-revenue")).toHaveTextContent(
      "$62,500",
    );
    expect(screen.getByTestId("kpi-won-revenue")).toHaveTextContent("$240,000");
    expect(screen.getByTestId("kpi-open-deals")).toHaveTextContent("4");
    expect(screen.getByText("1 late")).toBeInTheDocument();
    expect(screen.getByText("6 won deals")).toBeInTheDocument();

    // Follow-ups queue badges (overdue, due today, upcoming)
    expect(screen.getByText("Follow-ups due (4)")).toBeInTheDocument();
    const overdueCard = screen.getByTestId("follow-up-101");
    expect(within(overdueCard).getByText("Overdue by 2 days")).toHaveClass(
      "badge-overdue",
    );
    expect(within(overdueCard).getByText("Call")).toBeInTheDocument();

    const todayCard = screen.getByTestId("follow-up-102");
    expect(within(todayCard).getByText("Due today")).toHaveClass("badge-due");
    expect(
      within(todayCard).getByText("Northstar Renewal"),
    ).toBeInTheDocument();

    const upcomingCard = screen.getByTestId("follow-up-103");
    expect(within(upcomingCard).getByText("Due in 2 days")).toHaveClass(
      "badge-upcoming",
    );
    expect(within(upcomingCard).getByText("Note")).toBeInTheDocument();

    const noDateCard = screen.getByTestId("follow-up-104");
    expect(within(noDateCard).getByText("Stage")).toBeInTheDocument();

    // Sales Pipeline Funnel
    expect(screen.getByText("Sales Pipeline Funnel")).toBeInTheDocument();
    expect(screen.getByText("New (1)")).toBeInTheDocument();
    expect(screen.getByText("Qualified (0)")).toBeInTheDocument();
    expect(screen.getByText("Proposal (2)")).toBeInTheDocument();
    expect(screen.getByText("Negotiation (1)")).toBeInTheDocument();

    // Charts
    expect(screen.getByText("Won Revenue by Month")).toBeInTheDocument();
    expect(screen.getByText("Deals Won by Month")).toBeInTheDocument();
    expect(screen.getByText("6 deals closed won")).toBeInTheDocument();

    // Recent Activity
    expect(screen.getByText("Recent Activity")).toBeInTheDocument();
    expect(screen.getByText("Sent proposal PDF")).toBeInTheDocument();
    expect(screen.getByText("Moved deal to Proposal")).toBeInTheDocument();
  });

  it("renders empty states when no follow-ups, no late deals, and no recent activity", async () => {
    vi.spyOn(api, "getDashboard").mockResolvedValue(
      makeDashboardData({
        kpis: {
          open_pipeline_usd: 0,
          expected_revenue_usd: 0,
          won_revenue_12m_usd: 0,
          won_deals_12m_count: 0,
          open_deals_count: 0,
          late_deals_count: 0,
        },
        follow_ups: [],
        recent_activities: [],
      }),
    );

    renderWithProviders(<DashboardPage />);

    expect(await screen.findByText("All on schedule")).toBeInTheDocument();
    expect(screen.getByText("All caught up")).toBeInTheDocument();
    expect(screen.getByText("No activity yet")).toBeInTheDocument();
  });

  it("supports Mark done with undo toast and handles toggle errors", async () => {
    const user = userEvent.setup();
    vi.spyOn(api, "getDashboard").mockResolvedValue(makeDashboardData());
    const toggleSpy = vi
      .spyOn(api, "toggleFollowUp")
      .mockResolvedValue(makeActivity({ id: 101, follow_up_done: true }));

    renderWithProviders(<DashboardPage />);
    const card = await screen.findByTestId("follow-up-101");
    await user.click(within(card).getByRole("button", { name: "Mark done" }));

    expect(toggleSpy).toHaveBeenCalledWith(101, true);
    const toast = await screen.findByRole("status");
    expect(toast).toHaveTextContent("Marked done: Overdue follow-up call");

    // Undo clears the toast and toggles back to false
    await user.click(within(toast).getByRole("button", { name: "Undo" }));
    expect(toggleSpy).toHaveBeenCalledWith(101, false);
    await waitFor(() => {
      expect(screen.queryByRole("status")).not.toBeInTheDocument();
    });

    // Error branch on Mark done (Error instance + non-Error)
    toggleSpy.mockRejectedValueOnce(new Error("Follow-up update failed"));
    await user.click(within(card).getByRole("button", { name: "Mark done" }));
    expect(
      await screen.findByText("Follow-up update failed"),
    ).toBeInTheDocument();

    toggleSpy.mockRejectedValueOnce("unexpected");
    await user.click(within(card).getByRole("button", { name: "Mark done" }));
    expect(
      await screen.findByText("Unable to mark follow-up done"),
    ).toBeInTheDocument();
  });

  it("opens and closes Log activity and New deal modals from header actions", async () => {
    const user = userEvent.setup();
    vi.spyOn(api, "getDashboard").mockResolvedValue(makeDashboardData());

    renderWithProviders(<DashboardPage />);
    await screen.findByText("Sales Dashboard");

    await user.click(screen.getByRole("button", { name: "Log activity" }));
    expect(
      screen.getByRole("dialog", { name: "Log activity" }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(
      screen.queryByRole("dialog", { name: "Log activity" }),
    ).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "New deal" }));
    expect(
      screen.getByRole("dialog", { name: "New deal" }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(
      screen.queryByRole("dialog", { name: "New deal" }),
    ).not.toBeInTheDocument();
  });
});

describe("PipelinePage", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    dndHandlers.onDragStart = undefined;
    dndHandlers.onDragEnd = undefined;
    vi.spyOn(api, "listContacts").mockResolvedValue([]);
    vi.spyOn(api, "listOrganizations").mockResolvedValue([]);
  });

  it("renders loading state while deals are loading", () => {
    vi.spyOn(api, "listDeals").mockImplementation(() => new Promise(() => {}));

    renderWithProviders(<PipelinePage />);
    expect(screen.getByText("Loading pipeline...")).toBeInTheDocument();
    expect(screen.getByText("All on schedule")).toBeInTheDocument();
  });

  it("renders summary bar, 6 stage columns, deal cards, and late badges", async () => {
    const deals: DealItem[] = [
      makeDeal({
        id: 1,
        name: "Late Deal",
        stage: "New",
        value_usd: 20000,
        probability: 10,
        close_date: "2020-01-01",
      }),
      makeDeal({
        id: 2,
        name: "On-Track Proposal",
        stage: "Proposal",
        value_usd: 40000,
        probability: 50,
        close_date: "2099-05-01",
        contact_name: null,
      }),
      makeDeal({
        id: 3,
        name: "No Close Date",
        stage: "Proposal",
        value_usd: 10000,
        probability: 50,
        close_date: null,
      }),
      makeDeal({
        id: 4,
        name: "Closed Won Deal",
        stage: "Won",
        value_usd: 100000,
        probability: 100,
        close_date: "2020-01-01",
      }),
    ];
    vi.spyOn(api, "listDeals").mockResolvedValue(makeBoardResponse(deals));

    renderWithProviders(<PipelinePage />);

    expect(await screen.findByTestId("pipeline-col-New")).toBeInTheDocument();
    for (const stage of [
      "New",
      "Qualified",
      "Proposal",
      "Negotiation",
      "Won",
      "Lost",
    ]) {
      expect(screen.getByTestId(`pipeline-col-${stage}`)).toBeInTheDocument();
    }

    // Summary bar excludes Won/Lost from open totals
    expect(screen.getByTestId("pipeline-open-total")).toHaveTextContent(
      "$70,000",
    );
    expect(screen.getByTestId("pipeline-expected-total")).toHaveTextContent(
      "$27,000",
    );
    expect(screen.getByTestId("pipeline-open-count")).toHaveTextContent(
      "3 deals",
    );
    expect(screen.getByText("1 late deals")).toBeInTheDocument();

    // Column counts (singular vs plural)
    expect(
      within(screen.getByTestId("pipeline-col-New")).getByText("1 deal"),
    ).toBeInTheDocument();
    expect(
      within(screen.getByTestId("pipeline-col-Proposal")).getByText("2 deals"),
    ).toBeInTheDocument();

    // Late deal card has is-late class and Late badge; Won deal is not late
    const lateCard = screen.getByTestId("deal-card-1");
    expect(lateCard).toHaveClass("is-late");
    expect(within(lateCard).getByText("Late")).toBeInTheDocument();

    const proposalNoContact = screen.getByTestId("deal-card-2");
    expect(within(proposalNoContact).getByText("—")).toBeInTheDocument();
    expect(
      within(proposalNoContact).queryByText("Late"),
    ).not.toBeInTheDocument();

    const wonCard = screen.getByTestId("deal-card-4");
    expect(wonCard).not.toHaveClass("is-late");
    expect(within(wonCard).queryByText("Late")).not.toBeInTheDocument();
  });

  it("opens DealModal from column quick-add and header New deal button", async () => {
    const user = userEvent.setup();
    vi.spyOn(api, "listDeals").mockResolvedValue(makeBoardResponse([]));

    renderWithProviders(<PipelinePage />);
    await screen.findByTestId("pipeline-col-Proposal");

    await user.click(
      screen.getByRole("button", { name: "Add deal to Proposal" }),
    );
    const dialog = screen.getByRole("dialog", { name: "New deal" });
    expect(dialog).toBeInTheDocument();
    expect(within(dialog).getByLabelText("Stage *")).toHaveValue("Proposal");
    await user.click(within(dialog).getByRole("button", { name: "Cancel" }));

    await user.click(screen.getByRole("button", { name: "New deal" }));
    const newDialog = screen.getByRole("dialog", { name: "New deal" });
    expect(within(newDialog).getByLabelText("Stage *")).toHaveValue("New");
  });

  it("handles drag-and-drop moves, overlay, cross-column, same-column, and rollback on error", async () => {
    const deal1 = makeDeal({
      id: 1,
      name: "Deal One",
      stage: "New",
      value_usd: 20000,
      probability: 10,
      close_date: "2099-05-01",
      board_position: 1,
    });
    const deal2 = makeDeal({
      id: 2,
      name: "Deal Two",
      stage: "Proposal",
      value_usd: 40000,
      probability: 50,
      close_date: "2099-06-01",
      board_position: 1,
    });
    const deal3 = makeDeal({
      id: 3,
      name: "Deal Three",
      stage: "Proposal",
      value_usd: 30000,
      probability: 50,
      close_date: null,
      board_position: 2,
    });

    vi.spyOn(api, "listDeals").mockResolvedValue(
      makeBoardResponse([deal1, deal2, deal3]),
    );
    const moveSpy = vi.spyOn(api, "moveDeal").mockResolvedValue({
      deal: { ...deal1, stage: "Proposal" },
      board: makeBoardResponse([deal1, deal2, deal3]),
    });

    renderWithProviders(<PipelinePage />);
    await screen.findByTestId("deal-card-1");

    // DragStart renders DragOverlay with deal content
    act(() => {
      dndHandlers.onDragStart?.({
        active: {
          id: "deal-1",
          data: { current: { deal: deal1 } },
        },
      } as unknown as DragStartEvent);
    });
    expect(
      within(screen.getByTestId("drag-overlay")).getByText("Deal One"),
    ).toBeInTheDocument();

    // Drop with no over target -> no-op
    await act(async () => {
      await dndHandlers.onDragEnd?.({
        active: { id: "deal-1", data: { current: {} } },
        over: null,
      } as unknown as DragEndEvent);
    });
    expect(moveSpy).not.toHaveBeenCalled();

    // Drop onto self -> no-op
    await act(async () => {
      await dndHandlers.onDragEnd?.({
        active: { id: "deal-1", data: { current: {} } },
        over: { id: "deal-1", data: { current: {} } },
      } as unknown as DragEndEvent);
    });
    expect(moveSpy).not.toHaveBeenCalled();

    // Drop deal-1 onto col-Won -> moves to Won with today's close_date
    const today = getLocalToday();
    await act(async () => {
      await dndHandlers.onDragEnd?.({
        active: { id: "deal-1", data: { current: {} } },
        over: { id: "col-Won", data: { current: {} } },
      } as unknown as DragEndEvent);
    });
    expect(moveSpy).toHaveBeenCalledWith(1, {
      stage: "Won",
      target_index: 0,
      today,
    });

    // Drop deal-2 onto deal-3 (same column reorder)
    await act(async () => {
      await dndHandlers.onDragEnd?.({
        active: { id: "deal-2", data: { current: {} } },
        over: { id: "deal-3", data: { current: {} } },
      } as unknown as DragEndEvent);
    });
    expect(moveSpy).toHaveBeenCalledWith(2, {
      stage: "Proposal",
      target_index: 1,
      today,
    });

    // Drop deal-3 onto deal-2 when moveDeal fails -> rolls back optimistic state
    moveSpy.mockRejectedValueOnce(new Error("Move failed"));
    await act(async () => {
      await dndHandlers.onDragEnd?.({
        active: { id: "deal-3", data: { current: {} } },
        over: { id: "deal-2", data: { current: {} } },
      } as unknown as DragEndEvent);
    });
    expect(
      within(screen.getByTestId("pipeline-col-Proposal")).getByText(
        "Deal Three",
      ),
    ).toBeInTheDocument();
  });
});
