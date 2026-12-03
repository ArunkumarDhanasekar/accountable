import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import type { ColumnDef } from "@tanstack/react-table";
import { ExternalLink, Pencil, Plus, Trash2 } from "lucide-react";
import { api, type OrganizationSummary } from "../api/client";
import { useInvalidateCrm, useOrganizations } from "../api/hooks";
import { ConfirmDeleteModal } from "../components/ConfirmDeleteModal";
import { DataTable } from "../components/DataTable";
import {
  OrganizationModal,
  type OrganizationModalInitial,
} from "../components/OrganizationModal";
import { formatUsd, isValidHttpUrl } from "../lib/format";

export function OrganizationsPage() {
  const { data: organizations = [], isLoading } = useOrganizations();
  const invalidate = useInvalidateCrm();

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<OrganizationModalInitial | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{
    org: OrganizationSummary;
    impact: {
      contacts_count: number;
      deals_count: number;
      activities_count: number;
    };
  } | null>(null);
  const [deleting, setDeleting] = useState(false);

  const openCreate = () => {
    setEditing(null);
    setModalOpen(true);
  };

  const openEdit = (org: OrganizationSummary) => {
    setEditing(org);
    setModalOpen(true);
  };

  const openDelete = async (org: OrganizationSummary) => {
    try {
      const impact = await api.getOrganizationDeleteImpact(org.id);
      setDeleteTarget({ org, impact });
    } catch {
      // ignore transient error
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.deleteOrganization(deleteTarget.org.id);
      invalidate();
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  const columns = useMemo<ColumnDef<OrganizationSummary, unknown>[]>(
    () => [
      {
        accessorKey: "name",
        header: "Organization",
        cell: ({ row }) => (
          <Link to={`/organizations/${row.original.id}`} className="table-link">
            {row.original.name}
          </Link>
        ),
      },
      {
        accessorKey: "industry",
        header: "Industry",
        cell: ({ row }) => row.original.industry || "—",
      },
      {
        accessorKey: "website",
        header: "Website",
        cell: ({ row }) =>
          row.original.website && isValidHttpUrl(row.original.website) ? (
            <a
              href={row.original.website}
              target="_blank"
              rel="noopener noreferrer"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 4,
                color: "var(--cerulean)",
              }}
            >
              {row.original.website.replace(/^https?:\/\//, "")}
              <ExternalLink size={12} />
            </a>
          ) : row.original.website ? (
            <span>{row.original.website}</span>
          ) : (
            "—"
          ),
      },
      {
        accessorKey: "contacts_count",
        header: "Contacts",
        cell: ({ row }) => (
          <span className="font-mono-num">{row.original.contacts_count}</span>
        ),
      },
      {
        accessorKey: "open_deals_count",
        header: "Open Deals",
        cell: ({ row }) => (
          <span className="font-mono-num">{row.original.open_deals_count}</span>
        ),
      },
      {
        accessorKey: "open_pipeline_usd",
        header: "Open Pipeline",
        cell: ({ row }) => (
          <span className="font-mono-num" style={{ fontWeight: 600 }}>
            {formatUsd(row.original.open_pipeline_usd)}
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
          <h1 className="page-title">Organizations</h1>
          <p className="page-subtitle">
            Companies you do business with and their active pipeline.
          </p>
        </div>
        <button type="button" className="btn btn-primary" onClick={openCreate}>
          <Plus size={16} />
          Add organization
        </button>
      </div>

      <div className="panel">
        {isLoading ? (
          <div style={{ padding: 24, color: "var(--ink-muted)" }}>
            Loading organizations...
          </div>
        ) : (
          <DataTable
            data={organizations}
            columns={columns}
            searchPlaceholder="Search organizations by name, industry, or website..."
            initialSorting={[{ id: "name", desc: false }]}
            emptyTitle="No organizations yet"
            emptyDescription="Add your first customer or prospect company to start tracking contacts and deals."
            emptyActionLabel="Add organization"
            onEmptyAction={openCreate}
          />
        )}
      </div>

      {modalOpen ? (
        <OrganizationModal
          isOpen={modalOpen}
          initial={editing}
          onClose={() => setModalOpen(false)}
        />
      ) : null}

      <ConfirmDeleteModal
        isOpen={Boolean(deleteTarget)}
        title="Delete organization"
        message={
          deleteTarget
            ? `Delete "${deleteTarget.org.name}"? This action cannot be undone.`
            : ""
        }
        impactLines={
          deleteTarget
            ? [
                `${deleteTarget.impact.contacts_count} linked contact(s) will be deleted`,
                `${deleteTarget.impact.deals_count} linked deal(s) will be deleted`,
                `${deleteTarget.impact.activities_count} activity record(s) will be deleted`,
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
