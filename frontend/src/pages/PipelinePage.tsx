import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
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
} from '@dnd-kit/core';
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { useQueryClient } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import { api, type DealItem, type DealsListResponse } from '../api/client';
import { useDeals, useInvalidateCrm } from '../api/hooks';
import { DealModal } from '../components/DealModal';
import {
  DEAL_STAGES,
  formatUsd,
  getLocalToday,
  isDealLate,
  OPEN_STAGES,
  STAGE_META,
  type DealStage,
} from '../lib/format';

function DealCardContent({ deal, isOverlay = false }: { deal: DealItem; isOverlay?: boolean }) {
  const late = isDealLate(deal.stage, deal.close_date);
  return (
    <>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
        {isOverlay ? (
          <span style={{ fontWeight: 600, fontSize: 14, color: 'var(--ink)' }}>{deal.name}</span>
        ) : (
          <Link
            to={`/deals/${deal.id}`}
            className="table-link"
            style={{ fontSize: 14, lineHeight: 1.3 }}
          >
            {deal.name}
          </Link>
        )}
        {late ? <span className="badge badge-late">Late</span> : null}
      </div>

      <div style={{ fontSize: 12.5, color: 'var(--ink-muted)' }}>
        {deal.organization_name}
        {deal.contact_name ? ` • ${deal.contact_name}` : ''}
      </div>

      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginTop: 4,
          fontSize: 13,
        }}
      >
        <span className="font-mono-num" style={{ fontWeight: 700, color: 'var(--ink)' }}>
          {formatUsd(deal.value_usd)}
        </span>
        <span className="font-mono-num" style={{ color: 'var(--ink-muted)', fontSize: 12 }}>
          {deal.probability}%
        </span>
      </div>

      {deal.close_date ? (
        <div
          className="font-mono-num"
          style={{
            fontSize: 11.5,
            color: late ? 'var(--raspberry)' : 'var(--ink-muted)',
            fontWeight: late ? 600 : 400,
          }}
        >
          Close: {deal.close_date}
        </div>
      ) : null}
    </>
  );
}

function SortableDealCard({ deal }: { deal: DealItem }) {
  const late = isDealLate(deal.stage, deal.close_date);
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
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
      className={`pipeline-card${isDragging ? ' is-dragging' : ''}${late ? ' is-late' : ''}`}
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
      className={`pipeline-column${isOver ? ' is-over' : ''}`}
    >
      <div className="pipeline-col-header">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <span
              style={{
                width: 9,
                height: 9,
                borderRadius: '50%',
                background: meta.accent,
                display: 'inline-block',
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
            display: 'flex',
            alignItems: 'baseline',
            justifyContent: 'space-between',
            marginTop: 8,
            fontSize: 12,
            color: 'var(--ink-muted)',
          }}
        >
          <span className="font-mono-num" style={{ fontWeight: 600, color: 'var(--ink)' }}>
            {formatUsd(totalValue)}
          </span>
          <span className="font-mono-num">
            {deals.length} {deals.length === 1 ? 'deal' : 'deals'}
          </span>
        </div>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginTop: 4,
            fontSize: 11.5,
            color: 'var(--ink-muted)',
          }}
        >
          <span>Exp: <strong className="font-mono-num">{formatUsd(expectedValue)}</strong></span>
          <button
            type="button"
            className="btn-ghost btn-sm"
            style={{ padding: '3px 7px', fontSize: 12 }}
            onClick={() => onAddDeal(stage)}
            aria-label={`Add deal to ${stage}`}
          >
            <Plus size={13} /> Add deal
          </button>
        </div>
      </div>

      <SortableContext
        items={deals.map((d) => `deal-${d.id}`)}
        strategy={verticalListSortingStrategy}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 9, minHeight: 120 }}>
          {deals.map((deal) => (
            <SortableDealCard key={deal.id} deal={deal} />
          ))}
        </div>
      </SortableContext>
    </div>
  );
}

export function PipelinePage() {
  const { data, isLoading } = useDeals('board');
  const queryClient = useQueryClient();
  const invalidate = useInvalidateCrm();

  const [activeDeal, setActiveDeal] = useState<DealItem | null>(null);
  const [addStage, setAddStage] = useState<DealStage | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const deals = data?.deals ?? [];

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
    return {
      open_pipeline_usd: openDeals.reduce((sum, d) => sum + d.value_usd, 0),
      expected_revenue_usd: Math.round(
        openDeals.reduce((sum, d) => sum + (d.value_usd * d.probability) / 100, 0),
      ),
      open_deals_count: openDeals.length,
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

    const dealId = Number(activeId.replace('deal-', ''));
    const draggedDeal = deals.find((d) => d.id === dealId);
    if (!draggedDeal) return;

    let targetStage: DealStage;
    let targetIndex: number;

    if (overId.startsWith('col-')) {
      targetStage = overId.replace('col-', '') as DealStage;
      const colDeals = grouped[targetStage].filter((d) => d.id !== dealId);
      targetIndex = colDeals.length;
    } else if (overId.startsWith('deal-')) {
      const overDealId = Number(overId.replace('deal-', ''));
      const overDeal = deals.find((d) => d.id === overDealId);
      if (!overDeal) return;
      targetStage = overDeal.stage;
      const colDealsWithoutActive = grouped[targetStage].filter((d) => d.id !== dealId);
      const overIndex = colDealsWithoutActive.findIndex((d) => d.id === overDealId);
      targetIndex = overIndex >= 0 ? overIndex : colDealsWithoutActive.length;
    } else {
      return;
    }

    // Optimistic update
    const previous = queryClient.getQueryData<DealsListResponse>(['deals', 'board']);
    if (previous) {
      const today = getLocalToday();
      const stageChanged = draggedDeal.stage !== targetStage;
      const nextProb = stageChanged ? STAGE_META[targetStage].probability : draggedDeal.probability;
      const nextClose =
        stageChanged &&
        (targetStage === 'Won' || targetStage === 'Lost') &&
        (!draggedDeal.close_date || draggedDeal.close_date > today)
          ? today
          : draggedDeal.close_date;

      const updatedDeal: DealItem = {
        ...draggedDeal,
        stage: targetStage,
        probability: nextProb,
        expected_value_usd: Math.round((draggedDeal.value_usd * nextProb) / 100),
        close_date: nextClose,
      };

      const nextDeals: DealItem[] = [];
      for (const st of DEAL_STAGES) {
        const col = grouped[st].filter((d) => d.id !== dealId);
        if (st === targetStage) {
          const clamped = Math.max(0, Math.min(targetIndex, col.length));
          col.splice(clamped, 0, updatedDeal);
        }
        col.forEach((d, idx) => {
          nextDeals.push({ ...d, board_position: idx + 1 });
        });
      }

      queryClient.setQueryData<DealsListResponse>(['deals', 'board'], {
        deals: nextDeals,
        summary: {
          open_pipeline_usd: nextDeals
            .filter((d) => OPEN_STAGES.includes(d.stage))
            .reduce((s, d) => s + d.value_usd, 0),
          expected_revenue_usd: Math.round(
            nextDeals
              .filter((d) => OPEN_STAGES.includes(d.stage))
              .reduce((s, d) => s + (d.value_usd * d.probability) / 100, 0),
          ),
          open_deals_count: nextDeals.filter((d) => OPEN_STAGES.includes(d.stage)).length,
        },
      });
    }

    try {
      await api.moveDeal(dealId, {
        stage: targetStage,
        target_index: targetIndex,
        today: getLocalToday(),
      });
      invalidate();
    } catch {
      if (previous) {
        queryClient.setQueryData(['deals', 'board'], previous);
      }
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Pipeline</h1>
          <p className="page-subtitle">Drag deals across stages or reorder within a column.</p>
        </div>

        <div className="panel pipeline-summary" style={{ padding: '12px 18px' }}>
          <div>
            <div style={{ fontSize: 11.5, fontWeight: 600, color: 'var(--ink-muted)' }}>
              OPEN PIPELINE
            </div>
            <div
              data-testid="pipeline-open-total"
              className="font-mono-num"
              style={{ fontSize: 18, fontWeight: 700 }}
            >
              {formatUsd(summary.open_pipeline_usd)}
            </div>
          </div>
          <div>
            <div style={{ fontSize: 11.5, fontWeight: 600, color: 'var(--ink-muted)' }}>
              EXPECTED REVENUE
            </div>
            <div
              data-testid="pipeline-expected-total"
              className="font-mono-num"
              style={{ fontSize: 18, fontWeight: 700, color: 'var(--sea-green-dark)' }}
            >
              {formatUsd(summary.expected_revenue_usd)}
            </div>
          </div>
          <div>
            <div style={{ fontSize: 11.5, fontWeight: 600, color: 'var(--ink-muted)' }}>
              OPEN DEALS
            </div>
            <div
              data-testid="pipeline-open-count"
              className="font-mono-num"
              style={{ fontSize: 18, fontWeight: 700 }}
            >
              {summary.open_deals_count}
            </div>
          </div>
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
              <div className="pipeline-card" style={{ boxShadow: 'var(--shadow-modal)' }}>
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
