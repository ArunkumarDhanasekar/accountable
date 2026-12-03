import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Pencil, Plus, Trash2 } from "lucide-react";
import { api, type ActivityItem } from "../api/client";
import { useDeal, useInvalidateCrm, useToggleFollowUp } from "../api/hooks";
import {
  ActivityModal,
  type ActivityModalInitial,
} from "../components/ActivityModal";
import { ConfirmDeleteModal } from "../components/ConfirmDeleteModal";
import { DealModal } from "../components/DealModal";
import { EmptyState } from "../components/EmptyState";
import { StageBadge } from "../components/StageBadge";
import { TimelineList } from "../components/TimelineList";
import {
  DEAL_STAGES,
  formatUsd,
  getLocalToday,
  isDealLate,
  type DealStage,
} from "../lib/format";

export function DealDetailPage() {
  const { id } = useParams();
  const dealId = Number(id);
  const navigate = useNavigate();
  const invalidate = useInvalidateCrm();
  const { data: deal, isLoading, error } = useDeal(dealId);
  const toggleFollowUp = useToggleFollowUp();

  const [editOpen, setEditOpen] = useState(false);
  const [activityModal, setActivityModal] =
    useState<ActivityModalInitial | null>(null);
  const [deleteImpact, setDeleteImpact] = useState<{
    activities_count: number;
  } | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [activityToDelete, setActivityToDelete] = useState<ActivityItem | null>(
    null,
  );
  const [deletingActivity, setDeletingActivity] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  if (isLoading) {
    return <div className="panel">Loading deal...</div>;
  }

  if (error || !deal) {
    return (
      <div className="panel">
        <EmptyState
          title="Deal not found"
          description="This deal may have been deleted."
          actionLabel="Back to deals"
          onAction={() => navigate("/deals")}
        />
      </div>
    );
  }

  const late = isDealLate(deal.stage, deal.close_date);

  const handleQuickStageChange = async (nextStage: DealStage) => {
    if (nextStage === deal.stage) return;
    setActionError(null);
    try {
      await api.moveDeal(deal.id, {
        stage: nextStage,
        target_index: 0,
        today: getLocalToday(),
      });
      invalidate();
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : "Unable to update stage",
      );
    }
  };

  const openDelete = async () => {
    setActionError(null);
    try {
      const impact = await api.getDealDeleteImpact(deal.id);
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
      await api.deleteDeal(deal.id);
      invalidate();
      navigate("/deals");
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
          to="/deals"
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 6,
            fontSize: 13.5,
            color: "var(--ink-muted)",
          }}
        >
          <ArrowLeft size={15} /> Back to Deals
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
            <h1 className="page-title">{deal.name}</h1>
            <StageBadge stage={deal.stage} />
            {late ? <span className="badge badge-late">Late</span> : null}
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
            <Link
              to={`/organizations/${deal.organization.id}`}
              className="table-link"
            >
              {deal.organization.name}
            </Link>
            {deal.contact ? (
              <>
                <span>•</span>
                <Link
                  to={`/contacts/${deal.contact.id}`}
                  className="table-link"
                >
                  {deal.contact.name}
                </Link>
              </>
            ) : null}
          </div>
        </div>

        <div
          style={{
            display: "flex",
            gap: 8,
            alignItems: "center",
            flexWrap: "wrap",
          }}
        >
          <select
            aria-label="Quick stage change"
            className="field-select"
            style={{ width: "auto" }}
            value={deal.stage}
            onChange={(e) =>
              void handleQuickStageChange(e.target.value as DealStage)
            }
          >
            {DEAL_STAGES.map((st) => (
              <option key={st} value={st}>
                Stage: {st}
              </option>
            ))}
          </select>

          <button
            type="button"
            className="btn btn-primary"
            onClick={() =>
              setActivityModal({
                type: "note",
                deal_id: deal.id,
                contact_id: deal.contact_id,
              })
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

      <div className="kpi-grid" style={{ marginBottom: 20 }}>
        <div className="kpi-card">
          <div className="kpi-label">Deal Value</div>
          <div className="kpi-value font-mono-num">
            {formatUsd(deal.value_usd)}
          </div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Probability</div>
          <div className="kpi-value font-mono-num">{deal.probability}%</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Expected Value</div>
          <div className="kpi-value font-mono-num">
            {formatUsd(deal.expected_value_usd)}
          </div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Close Date</div>
          <div className="kpi-value font-mono-num" style={{ fontSize: 22 }}>
            {deal.close_date || "Unset"}
          </div>
          {late ? (
            <div
              className="kpi-meta"
              style={{ color: "var(--raspberry)", fontWeight: 600 }}
            >
              Past expected close date
            </div>
          ) : null}
        </div>
      </div>

      <div className="panel">
        <div className="panel-header">
          <h2 className="panel-title">Deal timeline</h2>
        </div>
        <TimelineList
          items={deal.timeline}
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
            setActivityModal({
              type: "note",
              deal_id: deal.id,
              contact_id: deal.contact_id,
            })
          }
        />
      </div>

      {editOpen ? (
        <DealModal
          isOpen={editOpen}
          initial={deal}
          onClose={() => setEditOpen(false)}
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
        title="Delete deal"
        message={`Delete "${deal.name}"? This action cannot be undone.`}
        impactLines={
          deleteImpact
            ? [
                `${deleteImpact.activities_count} deal activity record(s) will be deleted`,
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
