import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import type { ColumnDef } from "@tanstack/react-table";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { api, type ContactItem } from "../api/client";
import { useContacts, useInvalidateCrm } from "../api/hooks";
import { ConfirmDeleteModal } from "../components/ConfirmDeleteModal";
import {
  ContactModal,
  type ContactModalInitial,
} from "../components/ContactModal";
import { DataTable } from "../components/DataTable";
import { ContactStatusBadge } from "../components/StageBadge";
import type { ContactStatus } from "../lib/format";

const STATUS_TABS: Array<{ value: ContactStatus | "all"; label: string }> = [
  { value: "all", label: "All" },
  { value: "lead", label: "Lead" },
  { value: "qualified", label: "Qualified" },
  { value: "customer", label: "Customer" },
];

export function ContactsPage() {
  const [statusFilter, setStatusFilter] = useState<ContactStatus | "all">(
    "all",
  );
  const { data: contacts = [], isLoading } = useContacts(statusFilter);
  const invalidate = useInvalidateCrm();

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ContactModalInitial | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{
    contact: ContactItem;
    impact: { deals_unlinked_count: number; activities_count: number };
  } | null>(null);
  const [deleting, setDeleting] = useState(false);

  const openCreate = () => {
    setEditing({
      status: statusFilter === "all" ? "lead" : statusFilter,
    });
    setModalOpen(true);
  };

  const openEdit = (contact: ContactItem) => {
    setEditing(contact);
    setModalOpen(true);
  };

  const openDelete = async (contact: ContactItem) => {
    try {
      const impact = await api.getContactDeleteImpact(contact.id);
      setDeleteTarget({ contact, impact });
    } catch {
      // ignore transient error
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.deleteContact(deleteTarget.contact.id);
      invalidate();
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  const columns = useMemo<ColumnDef<ContactItem, unknown>[]>(
    () => [
      {
        accessorKey: "name",
        header: "Name",
        cell: ({ row }) => (
          <Link to={`/contacts/${row.original.id}`} className="table-link">
            {row.original.name}
          </Link>
        ),
      },
      {
        accessorKey: "status",
        header: "Status",
        cell: ({ row }) => <ContactStatusBadge status={row.original.status} />,
      },
      {
        accessorFn: (row) => row.organization_name || "Standalone",
        id: "organization_name",
        header: "Organization",
        cell: ({ row }) =>
          row.original.organization_id && row.original.organization_name ? (
            <Link
              to={`/organizations/${row.original.organization_id}`}
              className="table-link"
            >
              {row.original.organization_name}
            </Link>
          ) : (
            <span style={{ color: "var(--ink-muted)" }}>Standalone</span>
          ),
      },
      {
        accessorKey: "job_title",
        header: "Job title",
        cell: ({ row }) => row.original.job_title || "—",
      },
      {
        accessorKey: "email",
        header: "Email",
        cell: ({ row }) => row.original.email || "—",
      },
      {
        accessorKey: "phone",
        header: "Phone",
        cell: ({ row }) => (
          <span className="font-mono-num" style={{ fontSize: 12.5 }}>
            {row.original.phone || "—"}
          </span>
        ),
      },
      {
        id: "actions",
        header: "",
        enableSorting: false,
        cell: ({ row }) => (
          <div style={{ display: "flex", justifyContent: "flex-end", gap: 4 }}>
            <button
              type="button"
              className="btn-ghost"
              aria-label={`Edit ${row.original.name}`}
              onClick={() => openEdit(row.original)}
            >
              <Pencil size={15} />
            </button>
            <button
              type="button"
              className="btn-ghost"
              aria-label={`Delete ${row.original.name}`}
              onClick={() => void openDelete(row.original)}
            >
              <Trash2 size={15} />
            </button>
          </div>
        ),
      },
    ],
    [],
  );

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Contacts</h1>
          <p className="page-subtitle">
            Leads, qualified prospects, and customers.
          </p>
        </div>
        <button type="button" className="btn btn-primary" onClick={openCreate}>
          <Plus size={16} />
          Add contact
        </button>
      </div>

      <div className="panel">
        {isLoading ? (
          <div style={{ padding: 24, color: "var(--ink-muted)" }}>
            Loading contacts...
          </div>
        ) : (
          <DataTable
            data={contacts}
            columns={columns}
            searchPlaceholder="Search contacts by name, email, title, or company..."
            initialSorting={[{ id: "name", desc: false }]}
            emptyTitle="No contacts in this view"
            emptyDescription="Add a new lead or customer, or switch status filters."
            emptyActionLabel="Add contact"
            onEmptyAction={openCreate}
            toolbarExtra={
              <div
                className="filter-tabs"
                role="tablist"
                aria-label="Filter contacts by status"
              >
                {STATUS_TABS.map((tab) => (
                  <button
                    key={tab.value}
                    type="button"
                    role="tab"
                    aria-selected={statusFilter === tab.value}
                    className={`filter-tab${statusFilter === tab.value ? " active" : ""}`}
                    onClick={() => setStatusFilter(tab.value)}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            }
          />
        )}
      </div>

      {modalOpen ? (
        <ContactModal
          isOpen={modalOpen}
          initial={editing}
          onClose={() => setModalOpen(false)}
        />
      ) : null}

      <ConfirmDeleteModal
        isOpen={Boolean(deleteTarget)}
        title="Delete contact"
        message={
          deleteTarget
            ? `Delete "${deleteTarget.contact.name}"? Linked deals will remain intact.`
            : ""
        }
        impactLines={
          deleteTarget
            ? [
                `${deleteTarget.impact.deals_unlinked_count} linked deal(s) will be unlinked (kept intact)`,
                `${deleteTarget.impact.activities_count} contact activity record(s) will be deleted`,
              ]
            : []
        }
        isPending={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void handleDelete()}
      />
    </div>
  );
}
