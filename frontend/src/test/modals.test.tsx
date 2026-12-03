import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  ApiValidationError,
  api,
  type ContactItem,
  type DealsListResponse,
  type OrganizationSummary,
} from "../api/client";
import { OrganizationModal } from "../components/OrganizationModal";
import { ContactModal } from "../components/ContactModal";
import { DealModal } from "../components/DealModal";
import { ActivityModal } from "../components/ActivityModal";

const mockOrganizations: OrganizationSummary[] = [
  {
    id: 1,
    name: "Northstar Logistics",
    website: "https://northstar.example.com",
    industry: "Logistics",
    notes: "Key account",
    created_at: "2026-11-01T10:00:00",
    updated_at: "2026-11-01T10:00:00",
    contacts_count: 1,
    open_deals_count: 1,
    open_pipeline_usd: 25000,
  },
  {
    id: 2,
    name: "Acme Manufacturing",
    website: null,
    industry: "Manufacturing",
    notes: null,
    created_at: "2026-11-02T10:00:00",
    updated_at: "2026-11-02T10:00:00",
    contacts_count: 0,
    open_deals_count: 0,
    open_pipeline_usd: 0,
  },
];

const mockContacts: ContactItem[] = [
  {
    id: 10,
    organization_id: 1,
    organization_name: "Northstar Logistics",
    name: "Elena Vance",
    status: "qualified",
    email: "elena@northstar.example.com",
    phone: "+1-555-0100",
    job_title: "VP Operations",
    created_at: "2026-11-01T10:00:00",
    updated_at: "2026-11-01T10:00:00",
  },
  {
    id: 11,
    organization_id: null,
    organization_name: null,
    name: "Jordan Lee",
    status: "lead",
    email: "jordan@example.com",
    phone: null,
    job_title: null,
    created_at: "2026-11-02T10:00:00",
    updated_at: "2026-11-02T10:00:00",
  },
];

const mockDealsResponse: DealsListResponse = {
  deals: [
    {
      id: 100,
      organization_id: 1,
      organization_name: "Northstar Logistics",
      contact_id: 10,
      contact_name: "Elena Vance",
      name: "Annual Platform License",
      stage: "Proposal",
      value_usd: 25000,
      probability: 50,
      expected_value_usd: 12500,
      close_date: "2026-12-20",
      board_position: 0,
      created_at: "2026-11-01T10:00:00",
      updated_at: "2026-11-01T10:00:00",
    },
  ],
  summary: {
    open_pipeline_usd: 25000,
    expected_revenue_usd: 12500,
    open_deals_count: 1,
  },
};

function renderModal(ui: React.ReactElement) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  vi.restoreAllMocks();
  vi.spyOn(api, "listOrganizations").mockResolvedValue(mockOrganizations);
  vi.spyOn(api, "listContacts").mockResolvedValue(mockContacts);
  vi.spyOn(api, "listDeals").mockResolvedValue(mockDealsResponse);
});

describe("OrganizationModal", () => {
  it("returns null when closed", () => {
    renderModal(<OrganizationModal isOpen={false} onClose={vi.fn()} />);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("validates required name and website URL client-side", async () => {
    const user = userEvent.setup();
    renderModal(<OrganizationModal isOpen onClose={vi.fn()} />);

    await user.type(screen.getByLabelText("Website"), "not-a-valid-url");
    await user.click(
      screen.getByRole("button", { name: "Create organization" }),
    );

    expect(
      screen.getByText("Organization name is required"),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Enter a valid URL starting with http:// or https://"),
    ).toBeInTheDocument();
  });

  it("creates an organization and closes on success", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    const createSpy = vi
      .spyOn(api, "createOrganization")
      .mockResolvedValueOnce(mockOrganizations[0]);

    renderModal(<OrganizationModal isOpen onClose={onClose} />);

    await user.type(screen.getByLabelText("Name *"), "  Summit Freight  ");
    await user.type(screen.getByLabelText("Industry"), "Shipping");
    await user.type(
      screen.getByLabelText("Website"),
      "https://summit.example.com",
    );
    await user.type(screen.getByLabelText("Notes"), "Enterprise prospect");
    await user.click(
      screen.getByRole("button", { name: "Create organization" }),
    );

    await waitFor(() => {
      expect(createSpy).toHaveBeenCalledWith({
        name: "Summit Freight",
        website: "https://summit.example.com",
        industry: "Shipping",
        notes: "Enterprise prospect",
      });
    });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("edits an existing organization and calls updateOrganization", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    const updateSpy = vi
      .spyOn(api, "updateOrganization")
      .mockResolvedValueOnce(mockOrganizations[0]);

    renderModal(
      <OrganizationModal
        isOpen
        initial={{
          id: 1,
          name: "Northstar Logistics",
          website: "https://northstar.example.com",
          industry: "Logistics",
          notes: "Key account",
        }}
        onClose={onClose}
      />,
    );

    expect(screen.getByText("Edit organization")).toBeInTheDocument();
    const nameInput = screen.getByLabelText("Name *");
    await user.clear(nameInput);
    await user.type(nameInput, "Northstar Global");
    await user.click(screen.getByRole("button", { name: "Save changes" }));

    await waitFor(() => {
      expect(updateSpy).toHaveBeenCalledWith(1, {
        name: "Northstar Global",
        website: "https://northstar.example.com",
        industry: "Logistics",
        notes: "Key account",
      });
    });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("displays 422 field_errors, detail form error, and non-Error fallback", async () => {
    const user = userEvent.setup();
    const createSpy = vi
      .spyOn(api, "createOrganization")
      .mockRejectedValueOnce(
        new ApiValidationError("Validation error", {
          name: "Organization already exists",
          website: "Domain is blocked",
        }),
      )
      .mockRejectedValueOnce(
        new ApiValidationError("Server rejected payload", {}),
      )
      .mockRejectedValueOnce("unknown failure");

    renderModal(<OrganizationModal isOpen onClose={vi.fn()} />);

    await user.type(screen.getByLabelText("Name *"), "Duplicate Org");
    await user.click(
      screen.getByRole("button", { name: "Create organization" }),
    );
    expect(
      await screen.findByText("Organization already exists"),
    ).toBeInTheDocument();
    expect(screen.getByText("Domain is blocked")).toBeInTheDocument();

    await user.click(
      screen.getByRole("button", { name: "Create organization" }),
    );
    expect(
      await screen.findByText("Server rejected payload"),
    ).toBeInTheDocument();

    await user.click(
      screen.getByRole("button", { name: "Create organization" }),
    );
    expect(
      await screen.findByText("Unable to save organization"),
    ).toBeInTheDocument();
    expect(createSpy).toHaveBeenCalledTimes(3);
  });

  it("closes via Cancel and close icon button", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    renderModal(<OrganizationModal isOpen onClose={onClose} />);

    await user.click(screen.getByRole("button", { name: "Cancel" }));
    await user.click(screen.getByRole("button", { name: "Close dialog" }));
    expect(onClose).toHaveBeenCalledTimes(2);
  });
});

describe("ContactModal", () => {
  it("returns null when closed", () => {
    renderModal(<ContactModal isOpen={false} onClose={vi.fn()} />);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("validates required name and email format client-side", async () => {
    const user = userEvent.setup();
    renderModal(<ContactModal isOpen onClose={vi.fn()} />);

    await user.type(screen.getByLabelText("Email"), "invalid-email");
    await user.click(screen.getByRole("button", { name: "Create contact" }));

    expect(screen.getByText("Contact name is required")).toBeInTheDocument();
    expect(screen.getByText("Enter a valid email address")).toBeInTheDocument();
  });

  it("creates a standalone contact and an org-linked contact", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    const createSpy = vi
      .spyOn(api, "createContact")
      .mockResolvedValue(mockContacts[1]);

    renderModal(<ContactModal isOpen onClose={onClose} />);

    // Wait for organizations to populate
    await screen.findByRole("option", { name: "Northstar Logistics" });

    await user.type(screen.getByLabelText("Name *"), "Jordan Lee");
    await user.selectOptions(screen.getByLabelText("Status *"), "qualified");
    await user.type(screen.getByLabelText("Email"), "jordan@example.com");
    await user.click(screen.getByRole("button", { name: "Create contact" }));

    await waitFor(() => {
      expect(createSpy).toHaveBeenCalledWith({
        name: "Jordan Lee",
        status: "qualified",
        organization_id: null,
        job_title: null,
        email: "jordan@example.com",
        phone: null,
      });
    });

    // Now link to an organization and set status to customer
    await user.selectOptions(screen.getByLabelText("Status *"), "customer");
    await user.selectOptions(screen.getByLabelText("Organization"), "1");
    await user.type(screen.getByLabelText("Phone"), "+1-555-0199");
    await user.type(screen.getByLabelText("Job title"), "Director");
    await user.click(screen.getByRole("button", { name: "Create contact" }));

    await waitFor(() => {
      expect(createSpy).toHaveBeenLastCalledWith({
        name: "Jordan Lee",
        status: "customer",
        organization_id: 1,
        job_title: "Director",
        email: "jordan@example.com",
        phone: "+1-555-0199",
      });
    });
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it("edits an existing contact", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    const updateSpy = vi
      .spyOn(api, "updateContact")
      .mockResolvedValueOnce(mockContacts[0]);

    renderModal(
      <ContactModal
        isOpen
        initial={{
          id: 10,
          name: "Elena Vance",
          status: "qualified",
          organization_id: 1,
          email: "elena@northstar.example.com",
          phone: "+1-555-0100",
          job_title: "VP Operations",
        }}
        onClose={onClose}
      />,
    );

    await screen.findByRole("option", { name: "Northstar Logistics" });
    expect(screen.getByText("Edit contact")).toBeInTheDocument();

    const titleInput = screen.getByLabelText("Job title");
    await user.clear(titleInput);
    await user.type(titleInput, "COO");
    await user.click(screen.getByRole("button", { name: "Save changes" }));

    await waitFor(() => {
      expect(updateSpy).toHaveBeenCalledWith(10, {
        name: "Elena Vance",
        status: "qualified",
        organization_id: 1,
        job_title: "COO",
        email: "elena@northstar.example.com",
        phone: "+1-555-0100",
      });
    });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("maps 422 field errors, detail error, and fallback error", async () => {
    const user = userEvent.setup();
    vi.spyOn(api, "createContact")
      .mockRejectedValueOnce(
        new ApiValidationError("Validation error", {
          email: "Email already exists",
        }),
      )
      .mockRejectedValueOnce(new ApiValidationError("Contact rejected", {}))
      .mockRejectedValueOnce("unexpected");

    renderModal(<ContactModal isOpen onClose={vi.fn()} />);

    await user.type(screen.getByLabelText("Name *"), "Sam");
    await user.click(screen.getByRole("button", { name: "Create contact" }));
    expect(await screen.findByText("Email already exists")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Create contact" }));
    expect(await screen.findByText("Contact rejected")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Create contact" }));
    expect(
      await screen.findByText("Unable to save contact"),
    ).toBeInTheDocument();
  });
});

describe("DealModal", () => {
  it("returns null when closed", () => {
    renderModal(<DealModal isOpen={false} onClose={vi.fn()} />);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("auto-updates probability on stage change and allows manual override", async () => {
    const user = userEvent.setup();
    renderModal(<DealModal isOpen onClose={vi.fn()} />);

    const stageSelect = screen.getByLabelText("Stage *");
    const probInput = screen.getByLabelText(
      "Probability (%) *",
    ) as HTMLInputElement;

    expect(probInput.value).toBe("10");

    await user.selectOptions(stageSelect, "Proposal");
    expect(probInput.value).toBe("50");

    await user.clear(probInput);
    await user.type(probInput, "65");
    expect(probInput.value).toBe("65");
  });

  it("validates name, organization, value, and probability client-side", async () => {
    const user = userEvent.setup();
    renderModal(<DealModal isOpen onClose={vi.fn()} />);

    const probInput = screen.getByLabelText("Probability (%) *");
    await user.clear(probInput);
    await user.type(probInput, "120");
    await user.click(screen.getByRole("button", { name: "Create deal" }));

    expect(screen.getByText("Deal name is required")).toBeInTheDocument();
    expect(screen.getByText("Organization is required")).toBeInTheDocument();
    expect(screen.getByText("Deal value is required")).toBeInTheDocument();
    expect(
      screen.getByText("Probability must be between 0 and 100"),
    ).toBeInTheDocument();
  });

  it("creates a deal with manual probability override", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    const createSpy = vi
      .spyOn(api, "createDeal")
      .mockResolvedValueOnce(mockDealsResponse.deals[0]);

    renderModal(<DealModal isOpen onClose={onClose} />);

    await screen.findByRole("option", { name: "Northstar Logistics" });
    await screen.findByRole("option", {
      name: "Elena Vance (Northstar Logistics)",
    });

    await user.type(screen.getByLabelText("Deal name *"), "Fleet Expansion");
    await user.selectOptions(screen.getByLabelText("Organization *"), "1");
    await user.selectOptions(screen.getByLabelText("Main contact"), "10");
    await user.selectOptions(screen.getByLabelText("Stage *"), "Negotiation");
    await user.type(screen.getByLabelText("Value (USD) *"), "42000");

    const probInput = screen.getByLabelText("Probability (%) *");
    await user.clear(probInput);
    await user.type(probInput, "80");

    await user.type(
      screen.getByLabelText("Expected / actual close date"),
      "2026-12-31",
    );
    await user.click(screen.getByRole("button", { name: "Create deal" }));

    await waitFor(() => {
      expect(createSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          name: "Fleet Expansion",
          organization_id: 1,
          contact_id: 10,
          stage: "Negotiation",
          value_usd: 42000,
          probability: 80,
          close_date: "2026-12-31",
          today: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
        }),
      );
    });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("edits an existing deal and maps server errors", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    const updateSpy = vi
      .spyOn(api, "updateDeal")
      .mockRejectedValueOnce(
        new ApiValidationError("Validation error", {
          value_usd: "Exceeds limit",
        }),
      )
      .mockRejectedValueOnce(new ApiValidationError("Deal update failed", {}))
      .mockResolvedValueOnce(mockDealsResponse.deals[0]);

    renderModal(
      <DealModal
        isOpen
        initial={{
          id: 100,
          name: "Annual Platform License",
          organization_id: 1,
          contact_id: null,
          stage: "Proposal",
          value_usd: 25000,
          probability: 55,
          close_date: "2026-12-20",
        }}
        onClose={onClose}
      />,
    );

    await screen.findByRole("option", { name: "Northstar Logistics" });
    expect(screen.getByText("Edit deal")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Save changes" }));
    expect(await screen.findByText("Exceeds limit")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Save changes" }));
    expect(await screen.findByText("Deal update failed")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Save changes" }));
    await waitFor(() => {
      expect(updateSpy).toHaveBeenCalledTimes(3);
    });
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

describe("ActivityModal", () => {
  it("returns null when closed", () => {
    renderModal(<ActivityModal isOpen={false} onClose={vi.fn()} />);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("validates description and contact/deal linking client-side", async () => {
    const user = userEvent.setup();
    renderModal(<ActivityModal isOpen onClose={vi.fn()} />);

    await user.click(screen.getByRole("button", { name: "Log activity" }));

    expect(screen.getByText("Description is required")).toBeInTheDocument();
    expect(
      screen.getByText("Select a contact or a deal for this activity"),
    ).toBeInTheDocument();
  });

  it("creates a call activity with follow_up_date and follow_up_done", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    const createSpy = vi.spyOn(api, "createActivity").mockResolvedValueOnce({
      id: 50,
      type: "call",
      contact_id: 10,
      contact_name: "Elena Vance",
      deal_id: 100,
      deal_name: "Annual Platform License",
      organization_id: 1,
      organization_name: "Northstar Logistics",
      description: "Reviewed pricing",
      occurred_at: "2026-12-03T10:00:00",
      follow_up_date: "2026-12-10",
      follow_up_done: true,
      created_at: "2026-12-03T10:00:00",
      updated_at: "2026-12-03T10:00:00",
    });

    renderModal(<ActivityModal isOpen onClose={onClose} />);

    await screen.findByRole("option", { name: "Elena Vance" });
    await screen.findByRole("option", { name: "Annual Platform License" });

    expect(screen.queryByText("Follow-up completed")).not.toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText("Type *"), "call");
    await user.selectOptions(screen.getByLabelText("Contact"), "10");
    await user.selectOptions(screen.getByLabelText("Deal"), "100");
    await user.type(screen.getByLabelText("Description *"), "Reviewed pricing");
    await user.type(screen.getByLabelText("Follow-up date"), "2026-12-10");

    const checkbox = screen.getByLabelText("Follow-up completed");
    await user.click(checkbox);
    await user.click(screen.getByRole("button", { name: "Log activity" }));

    await waitFor(() => {
      expect(createSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          type: "call",
          contact_id: 10,
          deal_id: 100,
          description: "Reviewed pricing",
          follow_up_date: "2026-12-10",
          follow_up_done: true,
        }),
      );
    });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("edits an email activity and maps 422 server errors", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    const updateSpy = vi
      .spyOn(api, "updateActivity")
      .mockRejectedValueOnce(
        new ApiValidationError("Validation error", {
          follow_up_date: "Invalid follow-up date",
        }),
      )
      .mockRejectedValueOnce(new ApiValidationError("Activity rejected", {}))
      .mockResolvedValueOnce({
        id: 30,
        type: "email",
        contact_id: 10,
        contact_name: "Elena Vance",
        deal_id: null,
        deal_name: null,
        organization_id: 1,
        organization_name: "Northstar Logistics",
        description: "Sent updated proposal",
        occurred_at: "2026-12-01T09:30:00",
        follow_up_date: null,
        follow_up_done: false,
        created_at: "2026-12-01T09:30:00",
        updated_at: "2026-12-01T09:30:00",
      });

    renderModal(
      <ActivityModal
        isOpen
        initial={{
          id: 30,
          type: "email",
          contact_id: 10,
          deal_id: null,
          description: "Sent proposal",
          occurred_at: "2026-12-01T09:30:00",
          follow_up_date: "2026-12-08",
          follow_up_done: true,
        }}
        onClose={onClose}
      />,
    );

    await screen.findByRole("option", { name: "Elena Vance" });
    expect(screen.getByText("Edit activity")).toBeInTheDocument();

    const descInput = screen.getByLabelText("Description *");
    await user.clear(descInput);
    await user.type(descInput, "Sent updated proposal");

    await user.click(screen.getByRole("button", { name: "Save changes" }));
    expect(
      await screen.findByText("Invalid follow-up date"),
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Save changes" }));
    expect(await screen.findByText("Activity rejected")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Save changes" }));
    await waitFor(() => {
      expect(updateSpy).toHaveBeenCalledTimes(3);
    });
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
