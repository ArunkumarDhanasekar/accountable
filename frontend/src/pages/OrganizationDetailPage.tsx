import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, ExternalLink, Pencil, Plus, Trash2 } from "lucide-react";
import {
  api,
  type ActivityItem,
  type ContactItem,
  type DealItem,
} from "../api/client";
import {
  useInvalidateCrm,
  useOrganization,
  useToggleFollowUp,
} from "../api/hooks";
import {
  ActivityModal,
  type ActivityModalInitial,
} from "../components/ActivityModal";
import { ConfirmDeleteModal } from "../components/ConfirmDeleteModal";
import { ContactModal } from "../components/ContactModal";
import { DealModal } from "../components/DealModal";
import { EmptyState } from "../components/EmptyState";
import { OrganizationModal } from "../components/OrganizationModal";
import { ContactStatusBadge, StageBadge } from "../components/StageBadge";
import { TimelineList } from "../components/TimelineList";
import { formatUsd, isDealLate, isValidHttpUrl } from "../lib/format";

function OrganizationContactsPanel({
  contacts,
  onAddContact,
}: {
  contacts: ContactItem[];
  onAddContact: () => void;
}) {
  return (
    <div className="panel">
      <div className="panel-header">
        <h2 className="panel-title">Contacts ({contacts.length})</h2>
        <button
          type="button"
          className="btn btn-primary btn-sm"
          onClick={onAddContact}
        >
          <Plus size={14} /> Add contact
        </button>
      </div>
      {contacts.length === 0 ? (
        <EmptyState
          title="No contacts linked"
          description="Add a contact for this organization."
          actionLabel="Add contact"
          onAction={onAddContact}
        />
      ) : (
        <div className="data-table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Status</th>
                <th>Job title</th>
                <th>Email</th>
                <th>Phone</th>
              </tr>
            </thead>
            <tbody>
              {contacts.map((c) => (
                <tr key={c.id}>
                  <td>
                    <Link to={`/contacts/${c.id}`} className="table-link">
                      {c.name}
                    </Link>
                  </td>
                  <td>
                    <ContactStatusBadge status={c.status} />
                  </td>
                  <td>{c.job_title || "—"}</td>
                  <td>{c.email || "—"}</td>
                  <td className="font-mono-num">{c.phone || "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function OrganizationDealsPanel({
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
          title="No deals yet"
          description="Create a deal for this organization."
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
                <th>Probability</th>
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
                    <td className="font-mono-num">{d.probability}%</td>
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

function OrganizationHeader({
  name,
  industry,
  website,
  onEdit,
  onDelete,
}: {
  name: string;
  industry: string | null;
  website: string | null;
  onEdit: () => void;
  onDelete: () => void;
}) {
  return (
    <div className="page-header">
      <div>
        <h1 className="page-title">{name}</h1>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 14,
            marginTop: 6,
            flexWrap: "wrap",
            fontSize: 14,
            color: "var(--ink-muted)",
          }}
        >
          {industry ? <span>{industry}</span> : null}
          {website && isValidHttpUrl(website) ? (
            <a
              href={website}
              target="_blank"
              rel="noopener noreferrer"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 4,
                color: "var(--cerulean)",
              }}
            >
              {website}
              <ExternalLink size={13} />
            </a>
          ) : website ? (
            <span>{website}</span>
          ) : null}
        </div>
      </div>

      <div style={{ display: "flex", gap: 8 }}>
        <button type="button" className="btn btn-secondary" onClick={onEdit}>
          <Pencil size={15} /> Edit
        </button>
        <button type="button" className="btn btn-danger" onClick={onDelete}>
          <Trash2 size={15} /> Delete
        </button>
      </div>
    </div>
  );
}

export function OrganizationDetailPage() {
  const { id } = useParams();
  const orgId = Number(id);
  const navigate = useNavigate();
  const invalidate = useInvalidateCrm();
  const { data: org, isLoading, error } = useOrganization(orgId);
  const toggleFollowUp = useToggleFollowUp();

  const [editOrgOpen, setEditOrgOpen] = useState(false);
  const [contactModalOpen, setContactModalOpen] = useState(false);
  const [dealModalOpen, setDealModalOpen] = useState(false);
  const [activityModal, setActivityModal] =
    useState<ActivityModalInitial | null>(null);
  const [deleteImpact, setDeleteImpact] = useState<{
    contacts_count: number;
    deals_count: number;
    activities_count: number;
  } | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [activityToDelete, setActivityToDelete] = useState<ActivityItem | null>(
    null,
  );
  const [deletingActivity, setDeletingActivity] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  if (isLoading) {
    return <div className="panel">Loading organization...</div>;
  }

  if (error || !org) {
    return (
      <div className="panel">
        <EmptyState
          title="Organization not found"
          description="This organization may have been deleted."
          actionLabel="Back to organizations"
          onAction={() => navigate("/organizations")}
        />
      </div>
    );
  }

  const openDeleteOrg = async () => {
    setActionError(null);
    try {
      const impact = await api.getOrganizationDeleteImpact(org.id);
      setDeleteImpact(impact);
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : "Unable to load delete impact",
      );
    }
  };

  const confirmDeleteOrg = async () => {
    setDeleting(true);
    try {
      await api.deleteOrganization(org.id);
      invalidate();
      navigate("/organizations");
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
          to="/organizations"
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 6,
            fontSize: 13.5,
            color: "var(--ink-muted)",
          }}
        >
          <ArrowLeft size={15} /> Back to Organizations
        </Link>
      </div>

      <OrganizationHeader
        name={org.name}
        industry={org.industry}
        website={org.website}
        onEdit={() => setEditOrgOpen(true)}
        onDelete={() => void openDeleteOrg()}
      />

      {actionError ? (
        <div
          className="panel"
          style={{ marginBottom: 14, color: "var(--raspberry)" }}
        >
          {actionError}
        </div>
      ) : null}

      {org.notes ? (
        <div className="panel" style={{ marginBottom: 18 }}>
          <div
            style={{
              fontSize: 12.5,
              fontWeight: 600,
              color: "var(--ink-muted)",
              marginBottom: 4,
            }}
          >
            Notes
          </div>
          <div style={{ fontSize: 14 }}>{org.notes}</div>
        </div>
      ) : null}

      <div className="detail-grid">
        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          <OrganizationContactsPanel
            contacts={org.contacts}
            onAddContact={() => setContactModalOpen(true)}
          />

          <OrganizationDealsPanel
            deals={org.deals}
            onAddDeal={() => setDealModalOpen(true)}
          />
        </div>

        <div className="panel">
          <div className="panel-header">
            <h2 className="panel-title">Rolled-up activity timeline</h2>
          </div>
          <TimelineList
            items={org.timeline}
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
          />
        </div>
      </div>

      {editOrgOpen ? (
        <OrganizationModal
          isOpen={editOrgOpen}
          initial={org}
          onClose={() => setEditOrgOpen(false)}
        />
      ) : null}

      {contactModalOpen ? (
        <ContactModal
          isOpen={contactModalOpen}
          initial={{ organization_id: org.id }}
          onClose={() => setContactModalOpen(false)}
        />
      ) : null}

      {dealModalOpen ? (
        <DealModal
          isOpen={dealModalOpen}
          initial={{ organization_id: org.id }}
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
        title="Delete organization"
        message={`Delete "${org.name}"? This action cannot be undone.`}
        impactLines={
          deleteImpact
            ? [
                `${deleteImpact.contacts_count} linked contact(s) will be deleted`,
                `${deleteImpact.deals_count} linked deal(s) will be deleted`,
                `${deleteImpact.activities_count} activity record(s) will be deleted`,
              ]
            : []
        }
        isPending={deleting}
        onCancel={() => setDeleteImpact(null)}
        onConfirm={() => void confirmDeleteOrg()}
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
    </div>
  );
}
