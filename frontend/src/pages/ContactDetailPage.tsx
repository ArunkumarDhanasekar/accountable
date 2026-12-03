import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Pencil, Plus, Trash2 } from "lucide-react";
import { api, type ActivityItem, type DealItem } from "../api/client";
import { useContact, useInvalidateCrm, useToggleFollowUp } from "../api/hooks";
import {
  ActivityModal,
  type ActivityModalInitial,
} from "../components/ActivityModal";
import { ConfirmDeleteModal } from "../components/ConfirmDeleteModal";
import { ContactModal } from "../components/ContactModal";
import { DealModal } from "../components/DealModal";
import { EmptyState } from "../components/EmptyState";
import { ContactStatusBadge, StageBadge } from "../components/StageBadge";
import { TimelineList } from "../components/TimelineList";
import { formatUsd, isDealLate } from "../lib/format";

function ContactDealsPanel({
  deals,
  onAddDeal,
}: {
  deals: DealItem[];
  onAddDeal: () => void;
}) {
  return (
    <div className="panel">
      <div className="panel-header">
        <h2 className="panel-title">Deals ({deals.length})</h2>
        <button
          type="button"
          className="btn btn-primary btn-sm"
          onClick={onAddDeal}
        >
          <Plus size={14} /> Add deal
        </button>
      </div>
      {deals.length === 0 ? (
        <EmptyState
          title="No deals linked"
          description="Create a deal with this contact as the main point of contact."
          actionLabel="Add deal"
          onAction={onAddDeal}
        />
      ) : (
        <div className="data-table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Deal</th>
                <th>Stage</th>
                <th>Value</th>
                <th>Close date</th>
              </tr>
            </thead>
            <tbody>
              {deals.map((d) => {
                const late = isDealLate(d.stage, d.close_date);
                return (
                  <tr key={d.id}>
                    <td>
                      <Link to={`/deals/${d.id}`} className="table-link">
                        {d.name}
                      </Link>
                    </td>
                    <td>
                      <StageBadge stage={d.stage} />
                    </td>
                    <td className="font-mono-num" style={{ fontWeight: 600 }}>
                      {formatUsd(d.value_usd)}
                    </td>
                    <td className="font-mono-num">
                      <span
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: 6,
                        }}
                      >
                        {d.close_date || "—"}
                        {late ? (
                          <span className="badge badge-late">Late</span>
                        ) : null}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export function ContactDetailPage() {
  const { id } = useParams();
  const contactId = Number(id);
  const navigate = useNavigate();
  const invalidate = useInvalidateCrm();
  const { data: contact, isLoading, error } = useContact(contactId);
  const toggleFollowUp = useToggleFollowUp();

  const [editOpen, setEditOpen] = useState(false);
  const [dealModalOpen, setDealModalOpen] = useState(false);
  const [activityModal, setActivityModal] =
    useState<ActivityModalInitial | null>(null);
  const [deleteImpact, setDeleteImpact] = useState<{
    deals_unlinked_count: number;
    activities_count: number;
  } | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [activityToDelete, setActivityToDelete] = useState<ActivityItem | null>(
    null,
  );
  const [deletingActivity, setDeletingActivity] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  if (isLoading) {
    return <div className="panel">Loading contact...</div>;
  }

  if (error || !contact) {
    return (
      <div className="panel">
        <EmptyState
          title="Contact not found"
          description="This contact may have been deleted."
          actionLabel="Back to contacts"
          onAction={() => navigate("/contacts")}
        />
      </div>
    );
  }

  const openDelete = async () => {
    setActionError(null);
    try {
      const impact = await api.getContactDeleteImpact(contact.id);
      setDeleteImpact(impact);
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : "Unable to load delete impact",
      );
    }
  };

  const confirmDelete = async () => {
    setDeleting(true);
    try {
      await api.deleteContact(contact.id);
      invalidate();
      navigate("/contacts");
    } finally {
      setDeleting(false);
    }
  };

  const confirmDeleteActivity = async () => {
    if (!activityToDelete) return;
    setDeletingActivity(true);
    setActionError(null);
    try {
      await api.deleteActivity(activityToDelete.id);
      invalidate();
      setActivityToDelete(null);
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : "Unable to delete activity",
      );
    } finally {
      setDeletingActivity(false);
    }
  };

  return (
    <div>
      <div style={{ marginBottom: 14 }}>
        <Link
          to="/contacts"
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 6,
            fontSize: 13.5,
            color: "var(--ink-muted)",
          }}
        >
          <ArrowLeft size={15} /> Back to Contacts
        </Link>
      </div>

      <div className="page-header">
        <div>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 10,
              flexWrap: "wrap",
            }}
          >
            <h1 className="page-title">{contact.name}</h1>
            <ContactStatusBadge status={contact.status} />
          </div>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 12,
              marginTop: 6,
              flexWrap: "wrap",
              fontSize: 14,
              color: "var(--ink-muted)",
            }}
          >
            {contact.job_title ? <span>{contact.job_title}</span> : null}
            {contact.organization ? (
              <Link
                to={`/organizations/${contact.organization.id}`}
                className="table-link"
              >
                {contact.organization.name}
              </Link>
            ) : (
              <span>No organization (standalone)</span>
            )}
            {contact.email ? <span>{contact.email}</span> : null}
            {contact.phone ? (
              <span className="font-mono-num">{contact.phone}</span>
            ) : null}
          </div>
        </div>

        <div style={{ display: "flex", gap: 8 }}>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() =>
              setActivityModal({ type: "note", contact_id: contact.id })
            }
          >
            <Plus size={15} /> Log activity
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => setEditOpen(true)}
          >
            <Pencil size={15} /> Edit
          </button>
          <button
            type="button"
            className="btn btn-danger"
            onClick={() => void openDelete()}
          >
            <Trash2 size={15} /> Delete
          </button>
        </div>
      </div>

      <div className="detail-grid">
        <ContactDealsPanel
          deals={contact.deals}
          onAddDeal={() => setDealModalOpen(true)}
        />

        <div className="panel">
          <div className="panel-header">
            <h2 className="panel-title">Activity timeline</h2>
          </div>
          <TimelineList
            items={contact.timeline}
            onMarkDone={(act) =>
              toggleFollowUp.mutate({
                id: act.id,
                followUpDone: !act.follow_up_done,
              })
            }
            onEdit={(act) =>
              setActivityModal({
                id: act.id,
                type: act.type === "stage_change" ? "note" : act.type,
                contact_id: act.contact_id,
                deal_id: act.deal_id,
                description: act.description,
                occurred_at: act.occurred_at,
                follow_up_date: act.follow_up_date,
                follow_up_done: act.follow_up_done,
              })
            }
            onDelete={(act) => setActivityToDelete(act)}
            onAddActivity={() =>
              setActivityModal({ type: "note", contact_id: contact.id })
            }
          />
        </div>
      </div>

      {editOpen ? (
        <ContactModal
          isOpen={editOpen}
          initial={contact}
          onClose={() => setEditOpen(false)}
        />
      ) : null}

      {dealModalOpen ? (
        <DealModal
          isOpen={dealModalOpen}
          initial={{
            organization_id: contact.organization_id ?? undefined,
            contact_id: contact.id,
          }}
          onClose={() => setDealModalOpen(false)}
        />
      ) : null}

      {activityModal ? (
        <ActivityModal
          isOpen={Boolean(activityModal)}
          initial={activityModal}
          onClose={() => setActivityModal(null)}
        />
      ) : null}

      <ConfirmDeleteModal
        isOpen={Boolean(deleteImpact)}
        title="Delete contact"
        message={`Delete "${contact.name}"? Linked deals will remain intact.`}
        impactLines={
          deleteImpact
            ? [
                `${deleteImpact.deals_unlinked_count} linked deal(s) will be unlinked (kept intact)`,
                `${deleteImpact.activities_count} contact activity record(s) will be deleted`,
              ]
            : []
        }
        isPending={deleting}
        onCancel={() => setDeleteImpact(null)}
        onConfirm={() => void confirmDelete()}
      />

      <ConfirmDeleteModal
        isOpen={Boolean(activityToDelete)}
        title="Delete activity"
        message="Delete this activity record? This action cannot be undone."
        impactLines={activityToDelete ? [activityToDelete.description] : []}
        isPending={deletingActivity}
        onCancel={() => setActivityToDelete(null)}
        onConfirm={() => void confirmDeleteActivity()}
      />
      {actionError ? (
        <div
          className="panel"
          style={{ marginTop: 14, color: "var(--raspberry)" }}
        >
          {actionError}
        </div>
      ) : null}
    </div>
  );
}
