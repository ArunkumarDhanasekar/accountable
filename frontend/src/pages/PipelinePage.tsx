import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  closestCorners,
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { useQueryClient } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { api, type DealItem, type DealsListResponse } from "../api/client";
import { useDeals, useInvalidateCrm } from "../api/hooks";
import { DealModal } from "../components/DealModal";
import {
  DEAL_STAGES,
  formatUsd,
  getLocalToday,
  isDealLate,
  OPEN_STAGES,
  STAGE_META,
  type DealStage,
} from "../lib/format";

function DealCardContent({
  deal,
  isOverlay = false,
}: {
  deal: DealItem;
  isOverlay?: boolean;
}) {
  const late = isDealLate(deal.stage, deal.close_date);
  const meta = STAGE_META[deal.stage];
  return (
    <>
      {isOverlay ? (
        <span
          style={{
            fontWeight: 600,
            fontSize: 13,
            color: "var(--ink)",
            lineHeight: 1.3,
          }}
        >
          {deal.name}
        </span>
      ) : (
        <Link
          to={`/deals/${deal.id}`}
          className="table-link"
          style={{ fontSize: 13, lineHeight: 1.3 }}
        >
          {deal.name}
        </Link>
      )}

      <div
        style={{ fontSize: 11.5, color: "var(--ink-muted)", lineHeight: 1.3 }}
      >
        {deal.organization_name}
      </div>

      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          marginTop: 2,
          fontSize: 12.5,
        }}
      >
        <span
          className="font-mono-num"
          style={{ fontWeight: 700, color: "var(--ink)" }}
        >
          {formatUsd(deal.value_usd)}
        </span>
        <span
          className="font-mono-num"
          style={{ color: "var(--ink-muted)", fontSize: 11.5 }}
        >
          {deal.probability}%
        </span>
      </div>

      <div className="pipeline-prob-track" aria-hidden="true">
        <div
          className="pipeline-prob-fill"
          style={{
            width: `${Math.max(4, deal.probability)}%`,
            background: meta.accent,
          }}
        />
      </div>

      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 6,
          marginTop: 2,
          fontSize: 11,
          color: "var(--ink-muted)",
        }}
      >
        <span
          style={{
            overflow: "hidden",
            textOverflow: "ellipsis",
            whiteSpace: "nowrap",
          }}
        >
          {deal.contact_name || "—"}
        </span>
        {late ? (
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 5,
              flexShrink: 0,
            }}
          >
            {deal.close_date ? (
              <span
                className="font-mono-num"
                style={{ color: "var(--raspberry)", fontWeight: 600 }}
              >
                {deal.close_date}
              </span>
            ) : null}
            <span
              className="badge badge-late"
              style={{ padding: "2px 7px", fontSize: 10.5 }}
            >
              Late
            </span>
          </div>
        ) : deal.close_date ? (
          <span className="font-mono-num" style={{ flexShrink: 0 }}>
            {deal.close_date}
          </span>
        ) : null}
      </div>
    </>
  );
}

function SortableDealCard({ deal }: { deal: DealItem }) {
  const late = isDealLate(deal.stage, deal.close_date);
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: `deal-${deal.id}`,
    data: { deal },
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      data-testid={`deal-card-${deal.id}`}
      className={`pipeline-card${isDragging ? " is-dragging" : ""}${late ? " is-late" : ""}`}
    >
      <DealCardContent deal={deal} />
    </div>
  );
}

function PipelineColumn({
  stage,
  deals,
  onAddDeal,
}: {
  stage: DealStage;
  deals: DealItem[];
  onAddDeal: (stage: DealStage) => void;
}) {
  const { setNodeRef, isOver } = useDroppable({
    id: `col-${stage}`,
    data: { stage },
  });

  const meta = STAGE_META[stage];
  const totalValue = deals.reduce((sum, d) => sum + d.value_usd, 0);
  const expectedValue = Math.round(
    deals.reduce((sum, d) => sum + (d.value_usd * d.probability) / 100, 0),
  );

  return (
    <div
      ref={setNodeRef}
      data-testid={`pipeline-col-${stage}`}
      className={`pipeline-column${isOver ? " is-over" : ""}`}
    >
      <div className="pipeline-col-header">
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 6,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <span
              style={{
                width: 9,
                height: 9,
                borderRadius: "50%",
                background: meta.accent,
                display: "inline-block",
              }}
            />
            <span style={{ fontWeight: 700, fontSize: 14 }}>{stage}</span>
          </div>
          <span
            className="badge font-mono-num"
            style={{ background: meta.bg, color: meta.fg, fontSize: 11.5 }}
          >
            {meta.probability}%
          </span>
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "baseline",
            justifyContent: "space-between",
            marginTop: 8,
            fontSize: 12,
            color: "var(--ink-muted)",
          }}
        >
          <span
            className="font-mono-num"
            style={{ fontWeight: 600, color: "var(--ink)" }}
          >
            {formatUsd(totalValue)}
          </span>
          <span className="font-mono-num">
            {deals.length} {deals.length === 1 ? "deal" : "deals"}
          </span>
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            marginTop: 3,
            fontSize: 11.5,
            color: "var(--ink-muted)",
          }}
        >
          <span>
            Exp{" "}
            <strong className="font-mono-num">
              {formatUsd(expectedValue)}
            </strong>
          </span>
        </div>

        <button
          type="button"
          className="btn-ghost btn-sm"
          style={{
            width: "100%",
            marginTop: 8,
            padding: "5px 8px",
            fontSize: 12,
            justifyContent: "center",
            background: "var(--bg-well)",
            whiteSpace: "nowrap",
          }}
          onClick={() => onAddDeal(stage)}
          aria-label={`Add deal to ${stage}`}
        >
          <Plus size={13} /> Add deal
        </button>
      </div>

      <SortableContext
        items={deals.map((d) => `deal-${d.id}`)}
        strategy={verticalListSortingStrategy}
      >
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: 9,
            minHeight: 120,
          }}
        >
          {deals.map((deal) => (
            <SortableDealCard key={deal.id} deal={deal} />
          ))}
        </div>
      </SortableContext>
    </div>
  );
}

function resolveDropTarget(
  overId: string,
  dealId: number,
  draggedStage: DealStage,
  deals: DealItem[],
  grouped: Record<DealStage, DealItem[]>,
): { targetStage: DealStage; targetIndex: number } | null {
  if (overId.startsWith("col-")) {
    const targetStage = overId.replace("col-", "") as DealStage;
    const colDeals = grouped[targetStage].filter((d) => d.id !== dealId);
    return { targetStage, targetIndex: colDeals.length };
  }

  if (!overId.startsWith("deal-")) {
    return null;
  }

  const overDealId = Number(overId.replace("deal-", ""));
  const overDeal = deals.find((d) => d.id === overDealId);
  if (!overDeal) {
    return null;
  }

  const targetStage = overDeal.stage;
  if (draggedStage === targetStage) {
    const oldCol = grouped[targetStage];
    const oldIndex = oldCol.findIndex((d) => d.id === dealId);
    const overIndexInOld = oldCol.findIndex((d) => d.id === overDealId);
    const targetIndex =
      overIndexInOld >= 0
        ? overIndexInOld
        : Math.max(0, oldCol.length - (oldIndex >= 0 ? 1 : 0));
    return { targetStage, targetIndex };
  }

  const colDealsWithoutActive = grouped[targetStage].filter(
    (d) => d.id !== dealId,
  );
  const overIndex = colDealsWithoutActive.findIndex((d) => d.id === overDealId);
  return {
    targetStage,
    targetIndex: overIndex >= 0 ? overIndex : colDealsWithoutActive.length,
  };
}

function buildOptimisticBoard(
  draggedDeal: DealItem,
  targetStage: DealStage,
  targetIndex: number,
  grouped: Record<DealStage, DealItem[]>,
  today: string,
): DealsListResponse {
  const stageChanged = draggedDeal.stage !== targetStage;
  const nextProb = stageChanged
    ? STAGE_META[targetStage].probability
    : draggedDeal.probability;
  const isClosingStage = targetStage === "Won" || targetStage === "Lost";
  const shouldSetCloseDate =
    stageChanged &&
    isClosingStage &&
    (!draggedDeal.close_date || draggedDeal.close_date > today);
  const nextClose = shouldSetCloseDate ? today : draggedDeal.close_date;

  const updatedDeal: DealItem = {
    ...draggedDeal,
    stage: targetStage,
    probability: nextProb,
    expected_value_usd: Math.round((draggedDeal.value_usd * nextProb) / 100),
    close_date: nextClose,
  };

  const nextDeals: DealItem[] = [];
  for (const st of DEAL_STAGES) {
    const col = grouped[st].filter((d) => d.id !== draggedDeal.id);
    if (st === targetStage) {
      const clamped = Math.max(0, Math.min(targetIndex, col.length));
      col.splice(clamped, 0, updatedDeal);
    }
    col.forEach((d, idx) => {
      nextDeals.push({ ...d, board_position: idx + 1 });
    });
  }

  const openDeals = nextDeals.filter((d) => OPEN_STAGES.includes(d.stage));
  return {
    deals: nextDeals,
    summary: {
      open_pipeline_usd: openDeals.reduce((s, d) => s + d.value_usd, 0),
      expected_revenue_usd: Math.round(
        openDeals.reduce((s, d) => s + (d.value_usd * d.probability) / 100, 0),
      ),
      open_deals_count: openDeals.length,
    },
  };
}

export function PipelinePage() {
  const { data, isLoading } = useDeals("board");
  const queryClient = useQueryClient();
  const invalidate = useInvalidateCrm();

  const [activeDeal, setActiveDeal] = useState<DealItem | null>(null);
  const [addStage, setAddStage] = useState<DealStage | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );

  const deals = useMemo(() => data?.deals ?? [], [data?.deals]);

  const grouped = useMemo(() => {
    const map: Record<DealStage, DealItem[]> = {
      New: [],
      Qualified: [],
      Proposal: [],
      Negotiation: [],
      Won: [],
      Lost: [],
    };
    for (const deal of deals) {
      map[deal.stage].push(deal);
    }
    return map;
  }, [deals]);

  const summary = useMemo(() => {
    const openDeals = deals.filter((d) => OPEN_STAGES.includes(d.stage));
    const lateDealsCount = openDeals.filter((d) =>
      isDealLate(d.stage, d.close_date),
    ).length;
    return {
      open_pipeline_usd: openDeals.reduce((sum, d) => sum + d.value_usd, 0),
      expected_revenue_usd: Math.round(
        openDeals.reduce(
          (sum, d) => sum + (d.value_usd * d.probability) / 100,
          0,
        ),
      ),
      open_deals_count: openDeals.length,
      late_deals_count: lateDealsCount,
    };
  }, [deals]);

  const handleDragStart = (event: DragStartEvent) => {
    const deal = event.active.data.current?.deal as DealItem | undefined;
    setActiveDeal(deal ?? null);
  };

  const handleDragEnd = async (event: DragEndEvent) => {
    setActiveDeal(null);
    const { active, over } = event;
    if (!over) return;

    const activeId = String(active.id);
    const overId = String(over.id);
    if (activeId === overId) return;

    const dealId = Number(activeId.replace("deal-", ""));
    const draggedDeal = deals.find((d) => d.id === dealId);
    if (!draggedDeal) return;

    const target = resolveDropTarget(
      overId,
      dealId,
      draggedDeal.stage,
      deals,
      grouped,
    );
    if (!target) return;

    const today = getLocalToday();
    // Optimistic update
    const previous = queryClient.getQueryData<DealsListResponse>([
      "deals",
      "board",
    ]);
    if (previous) {
      queryClient.setQueryData<DealsListResponse>(
        ["deals", "board"],
        buildOptimisticBoard(
          draggedDeal,
          target.targetStage,
          target.targetIndex,
          grouped,
          today,
        ),
      );
    }

    try {
      await api.moveDeal(dealId, {
        stage: target.targetStage,
        target_index: target.targetIndex,
        today,
      });
      invalidate();
    } catch {
      if (previous) {
        queryClient.setQueryData(["deals", "board"], previous);
      }
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Pipeline</h1>
          <p className="page-subtitle">
            Six fixed stages with probability indicators and late close alerts.
          </p>
        </div>

        <button
          type="button"
          className="btn btn-primary"
          onClick={() => setAddStage("New")}
        >
          <Plus size={15} />
          New deal
        </button>
      </div>

      <div className="panel pipeline-summary-strip">
        <div>
          <div
            style={{
              fontSize: 12,
              fontWeight: 600,
              color: "var(--ink-muted)",
              marginBottom: 4,
            }}
          >
            Open pipeline
          </div>
          <div
            data-testid="pipeline-open-total"
            className="font-mono-num"
            style={{ fontSize: 20, fontWeight: 700 }}
          >
            {formatUsd(summary.open_pipeline_usd)}
          </div>
        </div>
        <div>
          <div
            style={{
              fontSize: 12,
              fontWeight: 600,
              color: "var(--ink-muted)",
              marginBottom: 4,
            }}
          >
            Expected revenue
          </div>
          <div
            data-testid="pipeline-expected-total"
            className="font-mono-num"
            style={{ fontSize: 20, fontWeight: 700 }}
          >
            {formatUsd(summary.expected_revenue_usd)}
          </div>
        </div>
        <div>
          <div
            style={{
              fontSize: 12,
              fontWeight: 600,
              color: "var(--ink-muted)",
              marginBottom: 4,
            }}
          >
            Open deals
          </div>
          <div
            data-testid="pipeline-open-count"
            className="font-mono-num"
            style={{ fontSize: 20, fontWeight: 700 }}
          >
            {summary.open_deals_count} deals
          </div>
        </div>
        <div>
          <div
            style={{
              fontSize: 12,
              fontWeight: 600,
              color: "var(--ink-muted)",
              marginBottom: 6,
            }}
          >
            Past expected close
          </div>
          {summary.late_deals_count > 0 ? (
            <span className="badge badge-late font-mono-num">
              {summary.late_deals_count} late deals
            </span>
          ) : (
            <span className="badge badge-customer">All on schedule</span>
          )}
        </div>
      </div>

      {isLoading ? (
        <div className="panel">Loading pipeline...</div>
      ) : (
        <DndContext
          sensors={sensors}
          collisionDetection={closestCorners}
          onDragStart={handleDragStart}
          onDragEnd={(e) => void handleDragEnd(e)}
        >
          <div className="pipeline-board">
            {DEAL_STAGES.map((stage) => (
              <PipelineColumn
                key={stage}
                stage={stage}
                deals={grouped[stage]}
                onAddDeal={(st) => setAddStage(st)}
              />
            ))}
          </div>

          <DragOverlay>
            {activeDeal ? (
              <div
                className="pipeline-card"
                style={{ boxShadow: "var(--shadow-modal)" }}
              >
                <DealCardContent deal={activeDeal} isOverlay />
              </div>
            ) : null}
          </DragOverlay>
        </DndContext>
      )}

      {addStage ? (
        <DealModal
          isOpen={Boolean(addStage)}
          initial={{
            stage: addStage,
            probability: STAGE_META[addStage].probability,
          }}
          onClose={() => setAddStage(null)}
        />
      ) : null}
    </div>
  );
}
