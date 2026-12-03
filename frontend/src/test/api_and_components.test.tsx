import { afterEach, describe, expect, it, vi } from "vitest";
import {
  act,
  render,
  renderHook,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ColumnDef } from "@tanstack/react-table";
import type { ReactNode } from "react";
import {
  ApiValidationError,
  api,
  extractFieldErrors,
  type ActivityItem,
} from "../api/client";
import {
  useContact,
  useContacts,
  useDashboard,
  useDeal,
  useDeals,
  useInvalidateCrm,
  useOrganization,
  useOrganizations,
  useToggleFollowUp,
} from "../api/hooks";
import { ContactStatusBadge, StageBadge } from "../components/StageBadge";
import { TimelineList } from "../components/TimelineList";
import { DataTable } from "../components/DataTable";
import {
  DEAL_STAGES,
  STAGE_META,
  getLocalToday,
  type ContactStatus,
} from "../lib/format";

function createTestQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });
}

function createWrapper(client = createTestQueryClient()) {
  return function Wrapper({ children }: { children: ReactNode }) {
    return (
      <QueryClientProvider client={client}>
        <MemoryRouter>{children}</MemoryRouter>
      </QueryClientProvider>
    );
  };
}

function renderWithProviders(ui: React.ReactElement) {
  const client = createTestQueryClient();
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>,
  );
}

function mockFetchJson(body: unknown, status = 200) {
  const fetchMock = vi.fn().mockResolvedValue({
    ok: status >= 200 && status < 300,
    status,
    json: vi.fn().mockResolvedValue(body),
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

function shiftLocalDate(daysOffset: number): string {
  const d = new Date();
  d.setDate(d.getDate() + daysOffset);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function makeActivity(overrides: Partial<ActivityItem> = {}): ActivityItem {
  return {
    id: 1,
    type: "note",
    contact_id: null,
    contact_name: null,
    deal_id: null,
    deal_name: null,
    organization_id: null,
    organization_name: null,
    description: "Default activity",
    occurred_at: "2026-12-01T10:00:00Z",
    follow_up_date: null,
    follow_up_done: false,
    created_at: "2026-12-01T10:00:00Z",
    updated_at: "2026-12-01T10:00:00Z",
    ...overrides,
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("api/client.ts", () => {
  it("constructs ApiValidationError and extracts field errors", () => {
    const errWithFields = new ApiValidationError("Invalid", {
      email: "Bad email",
    });
    expect(errWithFields.name).toBe("ApiValidationError");
    expect(errWithFields.message).toBe("Invalid");
    expect(extractFieldErrors(errWithFields)).toEqual({ email: "Bad email" });

    const defaultErr = new ApiValidationError("Empty");
    expect(extractFieldErrors(defaultErr)).toEqual({});
    expect(extractFieldErrors(new Error("Generic"))).toEqual({});
    expect(extractFieldErrors("string-error")).toEqual({});
  });

  it("throws ApiValidationError on 422 with detail and field_errors", async () => {
    mockFetchJson(
      { detail: "Validation failed", field_errors: { name: "Required" } },
      422,
    );

    await expect(api.createOrganization({ name: "" })).rejects.toMatchObject({
      name: "ApiValidationError",
      message: "Validation failed",
      fieldErrors: { name: "Required" },
    });
  });

  it("throws Error with detail on non-422 error responses", async () => {
    mockFetchJson({ detail: "Organization not found" }, 404);
    await expect(api.getOrganization(999)).rejects.toThrow(
      "Organization not found",
    );
  });

  it("falls back to status message when error body is missing detail or non-JSON", async () => {
    mockFetchJson({}, 400);
    await expect(api.listOrganizations()).rejects.toThrow(
      "Request failed (400)",
    );

    const badJsonFetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 500,
      json: vi.fn().mockRejectedValue(new Error("Unexpected token")),
    });
    vi.stubGlobal("fetch", badJsonFetch);
    await expect(api.listOrganizations()).rejects.toThrow(
      "Request failed (500)",
    );
  });

  it("calls dashboard and organization endpoints with expected URLs and methods", async () => {
    const fetchMock = mockFetchJson({ ok: true });

    await api.getDashboard("2026-12-03");
    await api.listOrganizations();
    await api.getOrganization(7);
    await api.createOrganization({ name: "Acme", industry: "SaaS" });
    await api.updateOrganization(7, { name: "Acme Updated" });
    await api.getOrganizationDeleteImpact(7);
    await api.deleteOrganization(7);

    expect(fetchMock).toHaveBeenNthCalledWith(
      1,
      "/api/dashboard?today=2026-12-03",
      expect.objectContaining({
        headers: { "Content-Type": "application/json" },
      }),
    );
    expect(fetchMock).toHaveBeenNthCalledWith(
      2,
      "/api/organizations",
      expect.any(Object),
    );
    expect(fetchMock).toHaveBeenNthCalledWith(
      3,
      "/api/organizations/7",
      expect.any(Object),
    );
    expect(fetchMock).toHaveBeenNthCalledWith(
      4,
      "/api/organizations",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({ name: "Acme", industry: "SaaS" }),
      }),
    );
    expect(fetchMock).toHaveBeenNthCalledWith(
      5,
      "/api/organizations/7",
      expect.objectContaining({
        method: "PUT",
        body: JSON.stringify({ name: "Acme Updated" }),
      }),
    );
    expect(fetchMock).toHaveBeenNthCalledWith(
      6,
      "/api/organizations/7/delete-impact",
      expect.any(Object),
    );
    expect(fetchMock).toHaveBeenNthCalledWith(
      7,
      "/api/organizations/7",
      expect.objectContaining({ method: "DELETE" }),
    );
  });

  it("calls contact endpoints including status query param handling", async () => {
    const fetchMock = mockFetchJson([]);

    await api.listContacts();
    await api.listContacts("all");
    await api.listContacts("lead");
    await api.getContact(12);
    await api.createContact({ name: "Ada", status: "lead" });
    await api.updateContact(12, { name: "Ada", status: "customer" });
    await api.getContactDeleteImpact(12);
    await api.deleteContact(12);

    expect(fetchMock).toHaveBeenNthCalledWith(
      1,
      "/api/contacts",
      expect.any(Object),
    );
    expect(fetchMock).toHaveBeenNthCalledWith(
      2,
      "/api/contacts",
      expect.any(Object),
    );
    expect(fetchMock).toHaveBeenNthCalledWith(
      3,
      "/api/contacts?status=lead",
      expect.any(Object),
    );
    expect(fetchMock).toHaveBeenNthCalledWith(
      4,
      "/api/contacts/12",
      expect.any(Object),
    );
    expect(fetchMock).toHaveBeenNthCalledWith(
      5,
      "/api/contacts",
      expect.objectContaining({ method: "POST" }),
    );
    expect(fetchMock).toHaveBeenNthCalledWith(
      6,
      "/api/contacts/12",
      expect.objectContaining({ method: "PUT" }),
    );
    expect(fetchMock).toHaveBeenNthCalledWith(
      7,
      "/api/contacts/12/delete-impact",
      expect.any(Object),
    );
    expect(fetchMock).toHaveBeenNthCalledWith(
      8,
      "/api/contacts/12",
      expect.objectContaining({ method: "DELETE" }),
    );
  });

  it("calls deal and activity endpoints including PATCH follow-up", async () => {
    const fetchMock = mockFetchJson({});

    await api.listDeals();
    await api.listDeals("board");
    await api.getDeal(5);
    await api.createDeal({
      name: "Big Deal",
      organization_id: 1,
      stage: "New",
      value_usd: 5000,
    });
    await api.updateDeal(5, {
      name: "Big Deal",
      organization_id: 1,
      stage: "Proposal",
      value_usd: 6000,
      probability: 50,
    });
    await api.moveDeal(5, { stage: "Won", target_index: 0 });
    await api.getDealDeleteImpact(5);
    await api.deleteDeal(5);
    await api.createActivity({ type: "call", description: "Intro call" });
    await api.updateActivity(9, { type: "email", description: "Sent deck" });
    await api.toggleFollowUp(9, true);
    await api.deleteActivity(9);

    expect(fetchMock).toHaveBeenNthCalledWith(
      1,
      "/api/deals?view=table",
      expect.any(Object),
    );
    expect(fetchMock).toHaveBeenNthCalledWith(
      2,
      "/api/deals?view=board",
      expect.any(Object),
    );
    expect(fetchMock).toHaveBeenNthCalledWith(
      3,
      "/api/deals/5",
      expect.any(Object),
    );
    expect(fetchMock).toHaveBeenNthCalledWith(
      6,
      "/api/deals/5/move",
      expect.objectContaining({ method: "POST" }),
    );
    expect(fetchMock).toHaveBeenNthCalledWith(
      7,
      "/api/deals/5/delete-impact",
      expect.any(Object),
    );
    expect(fetchMock).toHaveBeenNthCalledWith(
      8,
      "/api/deals/5",
      expect.objectContaining({ method: "DELETE" }),
    );
    expect(fetchMock).toHaveBeenNthCalledWith(
      9,
      "/api/activities",
      expect.objectContaining({ method: "POST" }),
    );
    expect(fetchMock).toHaveBeenNthCalledWith(
      10,
      "/api/activities/9",
      expect.objectContaining({ method: "PUT" }),
    );
    expect(fetchMock).toHaveBeenNthCalledWith(
      11,
      "/api/activities/9/follow-up",
      expect.objectContaining({
        method: "PATCH",
        body: JSON.stringify({ follow_up_done: true }),
      }),
    );
    expect(fetchMock).toHaveBeenNthCalledWith(
      12,
      "/api/activities/9",
      expect.objectContaining({ method: "DELETE" }),
    );
  });
});

describe("api/hooks.ts", () => {
  it("fetches dashboard, organizations, contacts, and deals via query hooks", async () => {
    const today = getLocalToday();
    const dashSpy = vi
      .spyOn(api, "getDashboard")
      .mockResolvedValue({ today } as never);
    const orgsSpy = vi
      .spyOn(api, "listOrganizations")
      .mockResolvedValue([] as never);
    const contactsSpy = vi
      .spyOn(api, "listContacts")
      .mockResolvedValue([] as never);
    const dealsSpy = vi
      .spyOn(api, "listDeals")
      .mockResolvedValue({ deals: [], summary: {} } as never);

    const wrapper = createWrapper();
    const { result: dash } = renderHook(() => useDashboard(), { wrapper });
    const { result: orgs } = renderHook(() => useOrganizations(), { wrapper });
    const { result: contacts } = renderHook(() => useContacts("qualified"), {
      wrapper,
    });
    const { result: deals } = renderHook(() => useDeals("board"), { wrapper });

    await waitFor(() => expect(dash.current.isSuccess).toBe(true));
    await waitFor(() => expect(orgs.current.isSuccess).toBe(true));
    await waitFor(() => expect(contacts.current.isSuccess).toBe(true));
    await waitFor(() => expect(deals.current.isSuccess).toBe(true));

    expect(dashSpy).toHaveBeenCalledWith(today);
    expect(orgsSpy).toHaveBeenCalledTimes(1);
    expect(contactsSpy).toHaveBeenCalledWith("qualified");
    expect(dealsSpy).toHaveBeenCalledWith("board");
  });

  it("handles detail query hooks when id is finite vs NaN", async () => {
    const orgSpy = vi
      .spyOn(api, "getOrganization")
      .mockResolvedValue({ id: 1 } as never);
    const contactSpy = vi
      .spyOn(api, "getContact")
      .mockResolvedValue({ id: 2 } as never);
    const dealSpy = vi
      .spyOn(api, "getDeal")
      .mockResolvedValue({ id: 3 } as never);

    const wrapper = createWrapper();
    const { result: org } = renderHook(() => useOrganization(1), { wrapper });
    const { result: contact } = renderHook(() => useContact(2), { wrapper });
    const { result: deal } = renderHook(() => useDeal(3), { wrapper });
    const { result: disabledOrg } = renderHook(() => useOrganization(NaN), {
      wrapper,
    });

    await waitFor(() => expect(org.current.isSuccess).toBe(true));
    await waitFor(() => expect(contact.current.isSuccess).toBe(true));
    await waitFor(() => expect(deal.current.isSuccess).toBe(true));

    expect(orgSpy).toHaveBeenCalledWith(1);
    expect(contactSpy).toHaveBeenCalledWith(2);
    expect(dealSpy).toHaveBeenCalledWith(3);
    expect(disabledOrg.current.fetchStatus).toBe("idle");
  });

  it("toggles follow-up and invalidates all CRM queries", async () => {
    const client = createTestQueryClient();
    const invalidateSpy = vi.spyOn(client, "invalidateQueries");
    const toggleSpy = vi
      .spyOn(api, "toggleFollowUp")
      .mockResolvedValue(makeActivity({ id: 10, follow_up_done: true }));

    const wrapper = createWrapper(client);
    const { result: mut } = renderHook(() => useToggleFollowUp(), { wrapper });
    const { result: inv } = renderHook(() => useInvalidateCrm(), { wrapper });

    await act(async () => {
      await mut.current.mutateAsync({ id: 10, followUpDone: true });
    });

    expect(toggleSpy).toHaveBeenCalledWith(10, true);
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ["dashboard"] });
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ["organizations"] });
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ["contacts"] });
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ["deals"] });

    invalidateSpy.mockClear();
    inv.current();
    expect(invalidateSpy).toHaveBeenCalledTimes(4);
  });
});

describe("StageBadge and ContactStatusBadge", () => {
  it("renders all 6 deal stages with matching metadata colors", () => {
    render(
      <div>
        {DEAL_STAGES.map((stage) => (
          <StageBadge key={stage} stage={stage} />
        ))}
      </div>,
    );

    for (const stage of DEAL_STAGES) {
      const badge = screen.getByText(stage);
      expect(badge).toHaveClass("badge");
      expect(badge).toHaveStyle({
        background: STAGE_META[stage].bg,
        color: STAGE_META[stage].fg,
      });
    }
  });

  it("renders all 3 contact statuses", () => {
    const statuses: ContactStatus[] = ["lead", "qualified", "customer"];
    render(
      <div>
        {statuses.map((status) => (
          <ContactStatusBadge key={status} status={status} />
        ))}
      </div>,
    );

    expect(screen.getByText("Lead")).toHaveClass("badge", "badge-lead");
    expect(screen.getByText("Qualified")).toHaveClass(
      "badge",
      "badge-qualified",
    );
    expect(screen.getByText("Customer")).toHaveClass("badge", "badge-customer");
  });
});

describe("TimelineList", () => {
  it("renders empty state with and without add activity action", async () => {
    const user = userEvent.setup();
    const onAddActivity = vi.fn();

    const { rerender } = renderWithProviders(<TimelineList items={[]} />);
    expect(screen.getByText("No activity logged yet")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Log activity" }),
    ).not.toBeInTheDocument();

    rerender(
      <QueryClientProvider client={createTestQueryClient()}>
        <MemoryRouter>
          <TimelineList items={[]} onAddActivity={onAddActivity} />
        </MemoryRouter>
      </QueryClientProvider>,
    );
    await user.click(screen.getByRole("button", { name: "Log activity" }));
    expect(onAddActivity).toHaveBeenCalledTimes(1);
  });

  it("renders user activities vs stage_change and wires edit/delete/mark-done actions", async () => {
    const user = userEvent.setup();
    const onMarkDone = vi.fn();
    const onEdit = vi.fn();
    const onDelete = vi.fn();

    const items: ActivityItem[] = [
      makeActivity({
        id: 1,
        type: "call",
        description: "Overdue call",
        follow_up_date: shiftLocalDate(-2),
        follow_up_done: false,
        deal_id: 10,
        deal_name: "Northstar Deal",
        contact_id: 20,
        contact_name: "Ada Lovelace",
      }),
      makeActivity({
        id: 2,
        type: "email",
        description: "Check-in email",
        follow_up_date: shiftLocalDate(0),
        follow_up_done: false,
      }),
      makeActivity({
        id: 3,
        type: "note",
        description: "Upcoming note",
        follow_up_date: shiftLocalDate(3),
        follow_up_done: false,
      }),
      makeActivity({
        id: 4,
        type: "note",
        description: "Completed follow-up",
        follow_up_date: shiftLocalDate(-1),
        follow_up_done: true,
      }),
      makeActivity({
        id: 5,
        type: "stage_change",
        description: "Moved to Proposal",
      }),
    ];

    renderWithProviders(
      <TimelineList
        items={items}
        onMarkDone={onMarkDone}
        onEdit={onEdit}
        onDelete={onDelete}
      />,
    );

    expect(screen.getByText("Call")).toBeInTheDocument();
    expect(screen.getByText("Email")).toBeInTheDocument();
    expect(screen.getAllByText("Note")).toHaveLength(2);
    expect(screen.getByText("Stage change")).toBeInTheDocument();

    expect(
      screen.getByRole("link", { name: "Deal: Northstar Deal" }),
    ).toHaveAttribute("href", "/deals/10");
    expect(
      screen.getByRole("link", { name: "Contact: Ada Lovelace" }),
    ).toHaveAttribute("href", "/contacts/20");

    expect(screen.getByText(/Overdue by 2 days/)).toHaveClass("badge-overdue");
    expect(screen.getByText(/Due today/)).toHaveClass("badge-due");
    expect(screen.getByText(/Due in 3 days/)).toHaveClass("badge-due");
    expect(screen.getByText(/Follow-up done/)).toHaveClass("badge-customer");

    expect(
      screen.queryByRole("button", { name: "Edit activity 5" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Delete activity 5" }),
    ).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Edit activity 1" }));
    expect(onEdit).toHaveBeenCalledWith(items[0]);

    await user.click(screen.getByRole("button", { name: "Delete activity 2" }));
    expect(onDelete).toHaveBeenCalledWith(items[1]);

    const markDoneButtons = screen.getAllByRole("button", {
      name: "Mark done",
    });
    expect(markDoneButtons).toHaveLength(3);
    await user.click(markDoneButtons[0]);
    expect(onMarkDone).toHaveBeenCalledWith(items[0]);
  });
});

describe("DataTable", () => {
  type Row = { name: string; amount: number; tag: string };
  const columns: ColumnDef<Row, unknown>[] = [
    { accessorKey: "name", header: "Name" },
    { accessorKey: "amount", header: "Amount" },
    { accessorKey: "tag", header: "Tag", enableSorting: false },
  ];

  it("renders empty state when data is empty and triggers empty action", async () => {
    const user = userEvent.setup();
    const onEmptyAction = vi.fn();

    render(
      <DataTable
        data={[]}
        columns={columns}
        emptyTitle="No deals"
        emptyDescription="Create a deal first."
        emptyActionLabel="New deal"
        onEmptyAction={onEmptyAction}
        toolbarExtra={<span>Toolbar Extra</span>}
      />,
    );

    expect(screen.getByText("Toolbar Extra")).toBeInTheDocument();
    expect(screen.getByText("No deals")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "New deal" }));
    expect(onEmptyAction).toHaveBeenCalledTimes(1);
  });

  it("supports sorting, search filtering, and clearing search", async () => {
    const user = userEvent.setup();
    const data: Row[] = [
      { name: "Charlie", amount: 200, tag: "t1" },
      { name: "Alice", amount: 500, tag: "t2" },
      { name: "Bob", amount: 100, tag: "t3" },
    ];

    render(
      <DataTable
        data={data}
        columns={columns}
        searchPlaceholder="Filter rows..."
        initialSorting={[{ id: "amount", desc: false }]}
      />,
    );

    expect(screen.getByText("Tag")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Tag" }),
    ).not.toBeInTheDocument();

    const tbody = document.querySelector("tbody")!;
    expect(within(tbody).getAllByRole("row")[0]).toHaveTextContent("Bob");

    await user.click(screen.getByRole("button", { name: "Name" }));
    expect(within(tbody).getAllByRole("row")[0]).toHaveTextContent("Alice");

    await user.click(screen.getByRole("button", { name: "Name" }));
    expect(within(tbody).getAllByRole("row")[0]).toHaveTextContent("Charlie");

    const searchInput = screen.getByPlaceholderText("Filter rows...");
    await user.type(searchInput, "Alice");
    expect(within(tbody).getAllByRole("row")).toHaveLength(1);

    await user.clear(searchInput);
    await user.type(searchInput, "DoesNotExist");
    expect(screen.getByText("No matching records")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Clear search" }));
    expect(
      within(document.querySelector("tbody")!).getAllByRole("row"),
    ).toHaveLength(3);
  });
});
