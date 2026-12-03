import { describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ColumnDef } from "@tanstack/react-table";
import { EmptyState } from "../components/EmptyState";
import { ConfirmDeleteModal } from "../components/ConfirmDeleteModal";
import { DataTable } from "../components/DataTable";
import { OrganizationModal } from "../components/OrganizationModal";
import { TimelineList } from "../components/TimelineList";
import { ApiValidationError, api, type ActivityItem } from "../api/client";

function renderWithProviders(ui: React.ReactElement) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("UI components", () => {
  it("renders EmptyState with quick-add action", async () => {
    const user = userEvent.setup();
    const onAction = vi.fn();
    render(
      <EmptyState
        title="No organizations"
        description="Add one to begin"
        actionLabel="Add organization"
        onAction={onAction}
      />,
    );
    await user.click(screen.getByRole("button", { name: "Add organization" }));
    expect(onAction).toHaveBeenCalledTimes(1);
  });

  it("renders ConfirmDeleteModal with exact impact counts", async () => {
    const user = userEvent.setup();
    const onConfirm = vi.fn();
    render(
      <ConfirmDeleteModal
        isOpen
        title="Delete organization"
        message='Delete "Northstar"?'
        impactLines={[
          "2 linked contact(s) will be deleted",
          "3 linked deal(s) will be deleted",
        ]}
        onCancel={vi.fn()}
        onConfirm={onConfirm}
      />,
    );
    expect(
      screen.getByText("2 linked contact(s) will be deleted"),
    ).toBeInTheDocument();
    expect(
      screen.getByText("3 linked deal(s) will be deleted"),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Delete" }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it("filters and sorts DataTable rows", async () => {
    const user = userEvent.setup();
    type Row = { name: string; value: number };
    const data: Row[] = [
      { name: "Beta Corp", value: 100 },
      { name: "Alpha Inc", value: 300 },
    ];
    const columns: ColumnDef<Row, unknown>[] = [
      { accessorKey: "name", header: "Name" },
      { accessorKey: "value", header: "Value" },
    ];

    render(
      <DataTable
        data={data}
        columns={columns}
        searchPlaceholder="Search rows..."
      />,
    );

    await user.click(screen.getByRole("button", { name: "Name" }));
    const tbody = document.querySelector("tbody")!;
    const rowsAfterSort = within(tbody).getAllByRole("row");
    expect(rowsAfterSort[0]).toHaveTextContent("Alpha Inc");

    await user.type(screen.getByPlaceholderText("Search rows..."), "Beta");
    const filteredRows = within(tbody).getAllByRole("row");
    expect(filteredRows).toHaveLength(1);
    expect(filteredRows[0]).toHaveTextContent("Beta Corp");
  });

  it("shows inline validation and maps 422 server field errors on OrganizationModal", async () => {
    const user = userEvent.setup();
    vi.spyOn(api, "createOrganization").mockRejectedValueOnce(
      new ApiValidationError("Validation error", {
        website: "Server says invalid website URL",
      }),
    );

    renderWithProviders(<OrganizationModal isOpen onClose={vi.fn()} />);

    // Client-side empty name validation
    await user.click(
      screen.getByRole("button", { name: "Create organization" }),
    );
    expect(
      screen.getByText("Organization name is required"),
    ).toBeInTheDocument();

    // Server-side 422 mapping
    await user.type(screen.getByLabelText("Name *"), "Valid Org");
    await user.type(
      screen.getByLabelText("Website"),
      "https://valid.example.com",
    );
    await user.click(
      screen.getByRole("button", { name: "Create organization" }),
    );
    expect(
      await screen.findByText("Server says invalid website URL"),
    ).toBeInTheDocument();
  });

  it("triggers Mark done callback on TimelineList follow-up", async () => {
    const user = userEvent.setup();
    const onMarkDone = vi.fn();
    const items: ActivityItem[] = [
      {
        id: 7,
        type: "call",
        contact_id: 1,
        contact_name: "Elena Vance",
        deal_id: null,
        deal_name: null,
        organization_id: 1,
        organization_name: "Northstar",
        description: "Follow up on quote",
        occurred_at: "2026-12-01T10:00:00",
        follow_up_date: "2026-12-02",
        follow_up_done: false,
        created_at: "2026-12-01T10:00:00",
        updated_at: "2026-12-01T10:00:00",
      },
    ];

    renderWithProviders(<TimelineList items={items} onMarkDone={onMarkDone} />);
    await user.click(screen.getByRole("button", { name: "Mark done" }));
    expect(onMarkDone).toHaveBeenCalledWith(items[0]);
  });
});
