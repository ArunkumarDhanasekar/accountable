import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  api,
  type ActivityItem,
  type ContactDetail,
  type ContactItem,
  type DealDetail,
  type DealItem,
  type OrganizationDetail,
  type OrganizationSummary,
} from "../api/client";
import { OrganizationsPage } from "../pages/OrganizationsPage";
import { OrganizationDetailPage } from "../pages/OrganizationDetailPage";
import { ContactsPage } from "../pages/ContactsPage";
import { ContactDetailPage } from "../pages/ContactDetailPage";
import { DealsPage } from "../pages/DealsPage";
import { DealDetailPage } from "../pages/DealDetailPage";

vi.mock("../api/client", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../api/client")>();
  return {
    ...actual,
    api: {
      listOrganizations: vi.fn(),
      getOrganization: vi.fn(),
      createOrganization: vi.fn(),
      updateOrganization: vi.fn(),
      getOrganizationDeleteImpact: vi.fn(),
      deleteOrganization: vi.fn(),
      listContacts: vi.fn(),
      getContact: vi.fn(),
      createContact: vi.fn(),
      updateContact: vi.fn(),
      getContactDeleteImpact: vi.fn(),
      deleteContact: vi.fn(),
      listDeals: vi.fn(),
      getDeal: vi.fn(),
      createDeal: vi.fn(),
      updateDeal: vi.fn(),
      moveDeal: vi.fn(),
      getDealDeleteImpact: vi.fn(),
      deleteDeal: vi.fn(),
      createActivity: vi.fn(),
      updateActivity: vi.fn(),
      deleteActivity: vi.fn(),
      toggleFollowUp: vi.fn(),
      getDashboard: vi.fn(),
    },
  };
});

function renderPage(ui: React.ReactElement, initialEntry = "/", path = "/") {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={[initialEntry]}>
        <Routes>
          <Route path={path} element={ui} />
          <Route
            path="/organizations"
            element={<div>Organizations Route</div>}
          />
          <Route path="/contacts" element={<div>Contacts Route</div>} />
          <Route path="/deals" element={<div>Deals Route</div>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

const sampleOrg: OrganizationSummary = {
  id: 1,
  name: "Northstar Labs",
  website: "https://northstar.example.com",
  industry: "Cloud",
  notes: "Enterprise account",
  created_at: "2026-01-01T00:00:00",
  updated_at: "2026-01-01T00:00:00",
  contacts_count: 2,
  open_deals_count: 1,
  open_pipeline_usd: 120000,
};

const sampleOrgBare: OrganizationSummary = {
  id: 2,
  name: "Bare Co",
  website: "invalid-url",
  industry: null,
  notes: null,
  created_at: "2026-01-02T00:00:00",
  updated_at: "2026-01-02T00:00:00",
  contacts_count: 0,
  open_deals_count: 0,
  open_pipeline_usd: 0,
};

const sampleContact: ContactItem = {
  id: 10,
  organization_id: 1,
  organization_name: "Northstar Labs",
  name: "Elena Vance",
  status: "qualified",
  email: "elena@northstar.example.com",
  phone: "555-0101",
  job_title: "VP Engineering",
  created_at: "2026-01-01T00:00:00",
  updated_at: "2026-01-01T00:00:00",
};

const sampleContactStandalone: ContactItem = {
  id: 11,
  organization_id: null,
  organization_name: null,
  name: "Marcus Solo",
  status: "lead",
  email: null,
  phone: null,
  job_title: null,
  created_at: "2026-01-03T00:00:00",
  updated_at: "2026-01-03T00:00:00",
};

const sampleDealLate: DealItem = {
  id: 100,
  organization_id: 1,
  organization_name: "Northstar Labs",
  contact_id: 10,
  contact_name: "Elena Vance",
  name: "Annual Platform License",
  stage: "Proposal",
  value_usd: 50000,
  probability: 50,
  expected_value_usd: 25000,
  close_date: "2020-01-15",
  board_position: 0,
  created_at: "2026-01-01T00:00:00",
  updated_at: "2026-01-01T00:00:00",
};

const sampleDealOnTime: DealItem = {
  id: 101,
  organization_id: 1,
  organization_name: "Northstar Labs",
  contact_id: null,
  contact_name: null,
  name: "Starter Pilot",
  stage: "New",
  value_usd: 15000,
  probability: 10,
  expected_value_usd: 1500,
  close_date: null,
  board_position: 1,
  created_at: "2026-01-02T00:00:00",
  updated_at: "2026-01-02T00:00:00",
};

const sampleActivity: ActivityItem = {
  id: 200,
  type: "call",
  contact_id: 10,
  contact_name: "Elena Vance",
  deal_id: 100,
  deal_name: "Annual Platform License",
  organization_id: 1,
  organization_name: "Northstar Labs",
  description: "Reviewed security questionnaire",
  occurred_at: "2026-12-01T10:00:00",
  follow_up_date: "2026-12-10",
  follow_up_done: false,
  created_at: "2026-12-01T10:00:00",
  updated_at: "2026-12-01T10:00:00",
};

const sampleOrgDetail: OrganizationDetail = {
  id: 1,
  name: "Northstar Labs",
  website: "https://northstar.example.com",
  industry: "Cloud",
  notes: "Enterprise account",
  created_at: "2026-01-01T00:00:00",
  updated_at: "2026-01-01T00:00:00",
  contacts: [sampleContact],
  deals: [sampleDealLate],
  timeline: [sampleActivity],
};

const sampleContactDetail: ContactDetail = {
  ...sampleContact,
  organization: {
    id: 1,
    name: "Northstar Labs",
    website: "https://northstar.example.com",
    industry: "Cloud",
    notes: "Enterprise account",
    created_at: "2026-01-01T00:00:00",
    updated_at: "2026-01-01T00:00:00",
  },
  deals: [sampleDealLate],
  timeline: [sampleActivity],
};

const sampleDealDetail: DealDetail = {
  ...sampleDealLate,
  organization: {
    id: 1,
    name: "Northstar Labs",
    website: "https://northstar.example.com",
    industry: "Cloud",
    notes: "Enterprise account",
    created_at: "2026-01-01T00:00:00",
    updated_at: "2026-01-01T00:00:00",
  },
  contact: sampleContact,
  timeline: [sampleActivity],
};

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(api.listOrganizations).mockResolvedValue([sampleOrg]);
  vi.mocked(api.listContacts).mockResolvedValue([sampleContact]);
  vi.mocked(api.listDeals).mockResolvedValue({
    deals: [sampleDealLate],
    summary: {
      open_pipeline_usd: 50000,
      expected_revenue_usd: 25000,
      open_deals_count: 1,
    },
  });
});

describe("OrganizationsPage", () => {
  it("renders loading state and error/empty fallback", async () => {
    vi.mocked(api.listOrganizations).mockReturnValueOnce(new Promise(() => {}));
    renderPage(<OrganizationsPage />);
    expect(screen.getByText("Loading organizations...")).toBeInTheDocument();

    vi.mocked(api.listOrganizations).mockRejectedValueOnce(new Error("Boom"));
    renderPage(<OrganizationsPage />);
    expect(await screen.findByText("No organizations yet")).toBeInTheDocument();
  });

  it("lists organizations and supports create, edit, and delete with impact", async () => {
    const user = userEvent.setup();
    vi.mocked(api.listOrganizations).mockResolvedValue([
      sampleOrg,
      sampleOrgBare,
    ]);
    vi.mocked(api.getOrganizationDeleteImpact).mockResolvedValue({
      contacts_count: 2,
      deals_count: 3,
      activities_count: 4,
    });
    vi.mocked(api.deleteOrganization).mockResolvedValue({ deleted: true });

    renderPage(<OrganizationsPage />);

    expect(await screen.findByText("Northstar Labs")).toBeInTheDocument();
    expect(screen.getByText("northstar.example.com")).toBeInTheDocument();
    expect(screen.getByText("invalid-url")).toBeInTheDocument();
    expect(screen.getByText("$120,000")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Add organization" }));
    expect(
      screen.getByRole("heading", { name: "New organization" }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Cancel" }));

    await user.click(
      screen.getByRole("button", { name: "Edit Northstar Labs" }),
    );
    expect(
      screen.getByRole("heading", { name: "Edit organization" }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Cancel" }));

    await user.click(
      screen.getByRole("button", { name: "Delete Northstar Labs" }),
    );
    expect(
      await screen.findByText("2 linked contact(s) will be deleted"),
    ).toBeInTheDocument();
    expect(
      screen.getByText("3 linked deal(s) will be deleted"),
    ).toBeInTheDocument();
    expect(
      screen.getByText("4 activity record(s) will be deleted"),
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Cancel" }));
    await user.click(
      screen.getByRole("button", { name: "Delete Northstar Labs" }),
    );
    await user.click(await screen.findByRole("button", { name: "Delete" }));
    await waitFor(() => {
      expect(api.deleteOrganization).toHaveBeenCalledWith(1);
    });
  });

  it("ignores delete-impact failure on OrganizationsPage", async () => {
    const user = userEvent.setup();
    vi.mocked(api.getOrganizationDeleteImpact).mockRejectedValueOnce(
      new Error("Network error"),
    );

    renderPage(<OrganizationsPage />);
    await screen.findByText("Northstar Labs");
    await user.click(
      screen.getByRole("button", { name: "Delete Northstar Labs" }),
    );
    await waitFor(() => {
      expect(api.getOrganizationDeleteImpact).toHaveBeenCalledWith(1);
    });
    expect(
      screen.queryByRole("heading", { name: "Delete organization" }),
    ).not.toBeInTheDocument();
  });
});

describe("OrganizationDetailPage", () => {
  it("renders loading and not-found error state", async () => {
    const user = userEvent.setup();
    vi.mocked(api.getOrganization).mockReturnValueOnce(new Promise(() => {}));
    renderPage(
      <OrganizationDetailPage />,
      "/organizations/1",
      "/organizations/:id",
    );
    expect(screen.getByText("Loading organization...")).toBeInTheDocument();

    vi.mocked(api.getOrganization).mockRejectedValueOnce(new Error("Missing"));
    renderPage(
      <OrganizationDetailPage />,
      "/organizations/99",
      "/organizations/:id",
    );
    expect(
      await screen.findByText("Organization not found"),
    ).toBeInTheDocument();
    await user.click(
      screen.getByRole("button", { name: "Back to organizations" }),
    );
    expect(screen.getByText("Organizations Route")).toBeInTheDocument();
  });

  it("renders org details, quick-add modals, timeline actions, and edit", async () => {
    const user = userEvent.setup();
    vi.mocked(api.getOrganization).mockResolvedValue(sampleOrgDetail);
    vi.mocked(api.toggleFollowUp).mockResolvedValue({
      ...sampleActivity,
      follow_up_done: true,
    });
    vi.mocked(api.deleteActivity).mockResolvedValue({ deleted: true });

    renderPage(
      <OrganizationDetailPage />,
      "/organizations/1",
      "/organizations/:id",
    );

    expect(await screen.findByText("Northstar Labs")).toBeInTheDocument();
    expect(screen.getByText("Enterprise account")).toBeInTheDocument();
    expect(screen.getByText("Contacts (1)")).toBeInTheDocument();
    expect(screen.getByText("Deals (1)")).toBeInTheDocument();
    expect(screen.getByText("Late")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Add contact" }));
    expect(
      screen.getByRole("heading", { name: "New contact" }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Cancel" }));

    await user.click(screen.getByRole("button", { name: "Add deal" }));
    expect(
      screen.getByRole("heading", { name: "New deal" }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Cancel" }));

    await user.click(screen.getByRole("button", { name: "Edit" }));
    expect(
      screen.getByRole("heading", { name: "Edit organization" }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Cancel" }));

    await user.click(screen.getByRole("button", { name: "Mark done" }));
    expect(api.toggleFollowUp).toHaveBeenCalledWith(200, true);

    await user.click(screen.getByRole("button", { name: "Edit activity 200" }));
    expect(
      screen.getByRole("heading", { name: "Edit activity" }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Cancel" }));

    await user.click(
      screen.getByRole("button", { name: "Delete activity 200" }),
    );
    const dialog = screen.getByRole("dialog");
    await user.click(within(dialog).getByRole("button", { name: "Delete" }));
    await waitFor(() => {
      expect(api.deleteActivity).toHaveBeenCalledWith(200);
    });
  });

  it("handles delete organization, empty panels, and action errors", async () => {
    const user = userEvent.setup();
    vi.mocked(api.getOrganization).mockResolvedValue({
      ...sampleOrgDetail,
      website: "plain-site",
      notes: null,
      contacts: [],
      deals: [],
      timeline: [sampleActivity],
    });
    vi.mocked(api.getOrganizationDeleteImpact).mockRejectedValueOnce(
      new Error("Impact failed"),
    );
    vi.mocked(api.deleteActivity).mockRejectedValueOnce(
      new Error("Activity delete failed"),
    );

    renderPage(
      <OrganizationDetailPage />,
      "/organizations/1",
      "/organizations/:id",
    );

    expect(await screen.findByText("No contacts linked")).toBeInTheDocument();
    expect(screen.getByText("No deals yet")).toBeInTheDocument();
    expect(screen.getByText("plain-site")).toBeInTheDocument();

    await user.click(
      screen.getByRole("button", { name: "Delete activity 200" }),
    );
    await user.click(
      within(screen.getByRole("dialog")).getByRole("button", {
        name: "Delete",
      }),
    );
    expect(
      await screen.findByText("Activity delete failed"),
    ).toBeInTheDocument();
    await user.click(
      within(screen.getByRole("dialog")).getByRole("button", {
        name: "Cancel",
      }),
    );

    await user.click(screen.getByRole("button", { name: "Delete" }));
    expect(await screen.findByText("Impact failed")).toBeInTheDocument();

    vi.mocked(api.getOrganizationDeleteImpact).mockResolvedValueOnce({
      contacts_count: 0,
      deals_count: 0,
      activities_count: 1,
    });
    vi.mocked(api.deleteOrganization).mockResolvedValueOnce({ deleted: true });

    await user.click(screen.getByRole("button", { name: "Delete" }));
    const confirmBtn = await within(screen.getByRole("dialog")).findByRole(
      "button",
      { name: "Delete" },
    );
    await user.click(confirmBtn);
    expect(await screen.findByText("Organizations Route")).toBeInTheDocument();
  });
});

describe("ContactsPage", () => {
  it("renders loading and error/empty fallback", async () => {
    vi.mocked(api.listContacts).mockReturnValueOnce(new Promise(() => {}));
    renderPage(<ContactsPage />);
    expect(screen.getByText("Loading contacts...")).toBeInTheDocument();

    vi.mocked(api.listContacts).mockRejectedValueOnce(new Error("Failed"));
    renderPage(<ContactsPage />);
    expect(
      await screen.findByText("No contacts in this view"),
    ).toBeInTheDocument();
  });

  it("filters by status tabs, searches, and supports create/edit/delete", async () => {
    const user = userEvent.setup();
    vi.mocked(api.listContacts).mockImplementation(async (status) => {
      if (status === "qualified") return [sampleContact];
      return [sampleContact, sampleContactStandalone];
    });
    vi.mocked(api.getContactDeleteImpact).mockResolvedValue({
      deals_unlinked_count: 1,
      activities_count: 2,
    });
    vi.mocked(api.deleteContact).mockResolvedValue({ deleted: true });

    renderPage(<ContactsPage />);
    expect(await screen.findByText("Elena Vance")).toBeInTheDocument();
    expect(screen.getByText("Standalone")).toBeInTheDocument();

    await user.type(
      screen.getByPlaceholderText(
        "Search contacts by name, email, title, or company...",
      ),
      "Elena",
    );
    expect(screen.queryByText("Marcus Solo")).not.toBeInTheDocument();

    await user.click(screen.getByRole("tab", { name: "Qualified" }));
    await waitFor(() => {
      expect(api.listContacts).toHaveBeenCalledWith("qualified");
    });

    await user.click(screen.getByRole("button", { name: "Add contact" }));
    expect(
      screen.getByRole("heading", { name: "New contact" }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Cancel" }));

    await user.click(screen.getByRole("button", { name: "Edit Elena Vance" }));
    expect(
      screen.getByRole("heading", { name: "Edit contact" }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Cancel" }));

    await user.click(
      screen.getByRole("button", { name: "Delete Elena Vance" }),
    );
    expect(
      await screen.findByText(
        "1 linked deal(s) will be unlinked (kept intact)",
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByText("2 contact activity record(s) will be deleted"),
    ).toBeInTheDocument();

    await user.click(await screen.findByRole("button", { name: "Delete" }));
    await waitFor(() => {
      expect(api.deleteContact).toHaveBeenCalledWith(10);
    });
  });
});

describe("ContactDetailPage", () => {
  it("renders loading and not-found error state", async () => {
    const user = userEvent.setup();
    vi.mocked(api.getContact).mockReturnValueOnce(new Promise(() => {}));
    renderPage(<ContactDetailPage />, "/contacts/10", "/contacts/:id");
    expect(screen.getByText("Loading contact...")).toBeInTheDocument();

    vi.mocked(api.getContact).mockRejectedValueOnce(new Error("Not found"));
    renderPage(<ContactDetailPage />, "/contacts/99", "/contacts/:id");
    expect(await screen.findByText("Contact not found")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Back to contacts" }));
    expect(screen.getByText("Contacts Route")).toBeInTheDocument();
  });

  it("renders contact details, quick-add deal, log activity, timeline, edit, and delete", async () => {
    const user = userEvent.setup();
    vi.mocked(api.getContact).mockResolvedValue(sampleContactDetail);
    vi.mocked(api.toggleFollowUp).mockResolvedValue({
      ...sampleActivity,
      follow_up_done: true,
    });
    vi.mocked(api.deleteActivity).mockResolvedValue({ deleted: true });
    vi.mocked(api.getContactDeleteImpact).mockResolvedValue({
      deals_unlinked_count: 1,
      activities_count: 1,
    });
    vi.mocked(api.deleteContact).mockResolvedValue({ deleted: true });

    renderPage(<ContactDetailPage />, "/contacts/10", "/contacts/:id");
    expect(await screen.findByText("Elena Vance")).toBeInTheDocument();
    expect(screen.getByText("VP Engineering")).toBeInTheDocument();
    expect(screen.getByText("Deals (1)")).toBeInTheDocument();
    expect(screen.getByText("Late")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Add deal" }));
    expect(
      screen.getByRole("heading", { name: "New deal" }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Cancel" }));

    await user.click(screen.getByRole("button", { name: "Log activity" }));
    expect(
      screen.getByRole("heading", { name: "Log activity" }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Cancel" }));

    await user.click(screen.getByRole("button", { name: "Edit" }));
    expect(
      screen.getByRole("heading", { name: "Edit contact" }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Cancel" }));

    await user.click(screen.getByRole("button", { name: "Mark done" }));
    expect(api.toggleFollowUp).toHaveBeenCalledWith(200, true);

    await user.click(screen.getByRole("button", { name: "Edit activity 200" }));
    expect(
      screen.getByRole("heading", { name: "Edit activity" }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Cancel" }));

    await user.click(
      screen.getByRole("button", { name: "Delete activity 200" }),
    );
    await user.click(
      within(screen.getByRole("dialog")).getByRole("button", {
        name: "Delete",
      }),
    );
    await waitFor(() => {
      expect(api.deleteActivity).toHaveBeenCalledWith(200);
    });

    await user.click(screen.getByRole("button", { name: "Delete" }));
    const confirmBtn = await within(screen.getByRole("dialog")).findByRole(
      "button",
      { name: "Delete" },
    );
    await user.click(confirmBtn);
    expect(await screen.findByText("Contacts Route")).toBeInTheDocument();
  });

  it("handles standalone contact empty deals and action errors", async () => {
    const user = userEvent.setup();
    vi.mocked(api.getContact).mockResolvedValue({
      ...sampleContactStandalone,
      organization: null,
      deals: [],
      timeline: [],
    });
    vi.mocked(api.getContactDeleteImpact).mockRejectedValueOnce(
      new Error("Cannot load impact"),
    );

    renderPage(<ContactDetailPage />, "/contacts/11", "/contacts/:id");
    expect(
      await screen.findByText("No organization (standalone)"),
    ).toBeInTheDocument();
    expect(screen.getByText("No deals linked")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Delete" }));
    expect(await screen.findByText("Cannot load impact")).toBeInTheDocument();
  });
});

describe("DealsPage", () => {
  it("renders loading and error/empty fallback", async () => {
    vi.mocked(api.listDeals).mockReturnValueOnce(new Promise(() => {}));
    renderPage(<DealsPage />);
    expect(screen.getByText("Loading deals...")).toBeInTheDocument();

    vi.mocked(api.listDeals).mockRejectedValueOnce(new Error("Failed"));
    renderPage(<DealsPage />);
    expect(await screen.findByText("No deals yet")).toBeInTheDocument();
  });

  it("lists deals with late badge and supports create, edit, and delete", async () => {
    const user = userEvent.setup();
    vi.mocked(api.listDeals).mockResolvedValue({
      deals: [sampleDealLate, sampleDealOnTime],
      summary: {
        open_pipeline_usd: 65000,
        expected_revenue_usd: 26500,
        open_deals_count: 2,
      },
    });
    vi.mocked(api.getDealDeleteImpact).mockResolvedValue({
      activities_count: 5,
    });
    vi.mocked(api.deleteDeal).mockResolvedValue({ deleted: true });

    renderPage(<DealsPage />);
    expect(
      await screen.findByText("Annual Platform License"),
    ).toBeInTheDocument();
    expect(screen.getByText("Starter Pilot")).toBeInTheDocument();
    expect(screen.getByText("Late")).toBeInTheDocument();
    expect(screen.getByText("$50,000")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Add deal" }));
    expect(
      screen.getByRole("heading", { name: "New deal" }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Cancel" }));

    await user.click(
      screen.getByRole("button", { name: "Edit Annual Platform License" }),
    );
    expect(
      screen.getByRole("heading", { name: "Edit deal" }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Cancel" }));

    await user.click(
      screen.getByRole("button", { name: "Delete Annual Platform License" }),
    );
    expect(
      await screen.findByText("5 deal activity record(s) will be deleted"),
    ).toBeInTheDocument();
    await user.click(await screen.findByRole("button", { name: "Delete" }));
    await waitFor(() => {
      expect(api.deleteDeal).toHaveBeenCalledWith(100);
    });
  });
});

describe("DealDetailPage", () => {
  it("renders loading and not-found error state", async () => {
    const user = userEvent.setup();
    vi.mocked(api.getDeal).mockReturnValueOnce(new Promise(() => {}));
    renderPage(<DealDetailPage />, "/deals/100", "/deals/:id");
    expect(screen.getByText("Loading deal...")).toBeInTheDocument();

    vi.mocked(api.getDeal).mockRejectedValueOnce(new Error("Missing"));
    renderPage(<DealDetailPage />, "/deals/999", "/deals/:id");
    expect(await screen.findByText("Deal not found")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Back to deals" }));
    expect(screen.getByText("Deals Route")).toBeInTheDocument();
  });

  it("renders deal details, quick stage selector, log activity, timeline, edit, and delete", async () => {
    const user = userEvent.setup();
    vi.mocked(api.getDeal).mockResolvedValue(sampleDealDetail);
    vi.mocked(api.moveDeal).mockResolvedValue({
      deal: { ...sampleDealLate, stage: "Negotiation" },
      board: {
        deals: [],
        summary: {
          open_pipeline_usd: 50000,
          expected_revenue_usd: 37500,
          open_deals_count: 1,
        },
      },
    });
    vi.mocked(api.toggleFollowUp).mockResolvedValue({
      ...sampleActivity,
      follow_up_done: true,
    });
    vi.mocked(api.deleteActivity).mockResolvedValue({ deleted: true });
    vi.mocked(api.getDealDeleteImpact).mockResolvedValue({
      activities_count: 3,
    });
    vi.mocked(api.deleteDeal).mockResolvedValue({ deleted: true });

    renderPage(<DealDetailPage />, "/deals/100", "/deals/:id");
    expect(
      await screen.findByText("Annual Platform License"),
    ).toBeInTheDocument();
    expect(screen.getByText("Past expected close date")).toBeInTheDocument();
    expect(screen.getByText("$50,000")).toBeInTheDocument();
    expect(screen.getByText("$25,000")).toBeInTheDocument();

    await user.selectOptions(
      screen.getByLabelText("Quick stage change"),
      "Negotiation",
    );
    await waitFor(() => {
      expect(api.moveDeal).toHaveBeenCalledWith(
        100,
        expect.objectContaining({ stage: "Negotiation", target_index: 0 }),
      );
    });

    await user.click(screen.getByRole("button", { name: "Log activity" }));
    expect(
      screen.getByRole("heading", { name: "Log activity" }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Cancel" }));

    await user.click(screen.getByRole("button", { name: "Edit" }));
    expect(
      screen.getByRole("heading", { name: "Edit deal" }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Cancel" }));

    await user.click(screen.getByRole("button", { name: "Mark done" }));
    expect(api.toggleFollowUp).toHaveBeenCalledWith(200, true);

    await user.click(screen.getByRole("button", { name: "Edit activity 200" }));
    expect(
      screen.getByRole("heading", { name: "Edit activity" }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Cancel" }));

    await user.click(
      screen.getByRole("button", { name: "Delete activity 200" }),
    );
    await user.click(
      within(screen.getByRole("dialog")).getByRole("button", {
        name: "Delete",
      }),
    );
    await waitFor(() => {
      expect(api.deleteActivity).toHaveBeenCalledWith(200);
    });

    await user.click(screen.getByRole("button", { name: "Delete" }));
    const confirmBtn = await within(screen.getByRole("dialog")).findByRole(
      "button",
      { name: "Delete" },
    );
    await user.click(confirmBtn);
    expect(await screen.findByText("Deals Route")).toBeInTheDocument();
  });

  it("handles quick stage error and delete impact error on DealDetailPage", async () => {
    const user = userEvent.setup();
    vi.mocked(api.getDeal).mockResolvedValue({
      ...sampleDealDetail,
      contact: null,
      close_date: null,
      timeline: [],
    });
    vi.mocked(api.moveDeal).mockRejectedValueOnce(new Error("Move failed"));
    vi.mocked(api.getDealDeleteImpact).mockRejectedValueOnce(
      new Error("Impact failed"),
    );

    renderPage(<DealDetailPage />, "/deals/100", "/deals/:id");
    expect(await screen.findByText("Unset")).toBeInTheDocument();

    await user.selectOptions(
      screen.getByLabelText("Quick stage change"),
      "Won",
    );
    expect(await screen.findByText("Move failed")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Delete" }));
    expect(await screen.findByText("Impact failed")).toBeInTheDocument();
  });
});
