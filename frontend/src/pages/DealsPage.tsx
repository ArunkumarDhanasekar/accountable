import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import type { ColumnDef } from "@tanstack/react-table";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { api, type DealItem } from "../api/client";
import { useDeals, useInvalidateCrm } from "../api/hooks";
import { ConfirmDeleteModal } from "../components/ConfirmDeleteModal";
import { DataTable } from "../components/DataTable";
import { DealModal, type DealModalInitial } from "../components/DealModal";
import { StageBadge } from "../components/StageBadge";
import { formatUsd, isDealLate } from "../lib/format";

export function DealsPage() {
  const { data, isLoading } = useDeals("table");
  const deals = data?.deals ?? [];
  const invalidate = useInvalidateCrm();

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<DealModalInitial | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{
    deal: DealItem;
    impact: { activities_count: number };
  } | null>(null);
  const [deleting, setDeleting] = useState(false);

  const openCreate = () => {
    setEditing(null);
    setModalOpen(true);
  };

  const openEdit = (deal: DealItem) => {
    setEditing(deal);
    setModalOpen(true);
  };

  const openDelete = async (deal: DealItem) => {
    try {
      const impact = await api.getDealDeleteImpact(deal.id);
      setDeleteTarget({ deal, impact });
    } catch {
      // ignore transient error
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.deleteDeal(deleteTarget.deal.id);
      invalidate();
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  const columns = useMemo<ColumnDef<DealItem, unknown>[]>(
    () => [
      {
        accessorKey: "name",
        header: "Deal",
        cell: ({ row }) => (
          <Link to={`/deals/${row.original.id}`} className="table-link">
            {row.original.name}
          </Link>
        ),
      },
      {
        accessorKey: "organization_name",
        header: "Organization",
        cell: ({ row }) => (
          <Link
            to={`/organizations/${row.original.organization_id}`}
            className="table-link"
          >
            {row.original.organization_name}
          </Link>
        ),
      },
      {
        accessorFn: (row) => row.contact_name || "",
        id: "contact_name",
        header: "Main Contact",
        cell: ({ row }) =>
          row.original.contact_id && row.original.contact_name ? (
            <Link
              to={`/contacts/${row.original.contact_id}`}
              className="table-link"
            >
              {row.original.contact_name}
            </Link>
          ) : (
            "—"
          ),
      },
      {
        accessorKey: "stage",
        header: "Stage",
        cell: ({ row }) => <StageBadge stage={row.original.stage} />,
      },
      {
        accessorKey: "value_usd",
        header: "Value",
        cell: ({ row }) => (
          <span className="font-mono-num" style={{ fontWeight: 600 }}>
            {formatUsd(row.original.value_usd)}
          </span>
        ),
      },
      {
        accessorKey: "probability",
        header: "Prob.",
        cell: ({ row }) => (
          <span className="font-mono-num">{row.original.probability}%</span>
        ),
      },
      {
        accessorFn: (row) => row.close_date || "",
        id: "close_date",
        header: "Close date",
        cell: ({ row }) => {
          const late = isDealLate(row.original.stage, row.original.close_date);
          return (
            <span
              className="font-mono-num"
              style={{ display: "inline-flex", alignItems: "center", gap: 6 }}
            >
              {row.original.close_date || "—"}
              {late ? <span className="badge badge-late">Late</span> : null}
            </span>
          );
        },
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
          <h1 className="page-title">Deals</h1>
          <p className="page-subtitle">
            Potential sales, stages, values, and expected close dates.
          </p>
        </div>
        <button type="button" className="btn btn-primary" onClick={openCreate}>
          <Plus size={16} />
          Add deal
        </button>
      </div>

      <div className="panel">
        {isLoading ? (
          <div style={{ padding: 24, color: "var(--ink-muted)" }}>
            Loading deals...
          </div>
        ) : (
          <DataTable
            data={deals}
            columns={columns}
            searchPlaceholder="Search deals by name, organization, contact, or stage..."
            emptyTitle="No deals yet"
            emptyDescription="Create your first deal to start tracking pipeline revenue."
            emptyActionLabel="Add deal"
            onEmptyAction={openCreate}
          />
        )}
      </div>

      {modalOpen ? (
        <DealModal
          isOpen={modalOpen}
          initial={editing}
          onClose={() => setModalOpen(false)}
        />
      ) : null}

      <ConfirmDeleteModal
        isOpen={Boolean(deleteTarget)}
        title="Delete deal"
        message={
          deleteTarget
            ? `Delete "${deleteTarget.deal.name}"? This action cannot be undone.`
            : ""
        }
        impactLines={
          deleteTarget
            ? [
                `${deleteTarget.impact.activities_count} deal activity record(s) will be deleted`,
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
