import { useMemo, useState } from 'react';
import { Calendar, GripVertical, Plus } from 'lucide-react';
import { DemoMarker } from '../components/ui/Badge';
import { PageHeader } from '../components/ui/StatCard';
import { useAuth } from '../context/AuthContext';
import { useCrmData } from '../context/CrmDataContext';
import { useToast } from '../context/ToastContext';
import { canWriteCRM, formatCompactCurrency, formatCurrency } from '../lib/utils';
import { DEAL_STAGES, STAGE_PROBABILITY, type Deal, type DealStage, type PageRoute } from '../types/crm';

export function PipelinePage({ onNavigate }: { onNavigate: (r: PageRoute) => void }) {
  const { account } = useAuth();
  const { deals, members, currency, patchItem, refreshAll, runAutomations } = useCrmData();
  const toast = useToast();
  const canWrite = canWriteCRM(account?.role);

  const [ownerFilter, setOwnerFilter] = useState('All');
  const [dragDealId, setDragDealId] = useState<string | null>(null);
  const [dragOverStage, setDragOverStage] = useState<DealStage | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const filteredDeals = useMemo(() => {
    if (ownerFilter === 'All') return deals;
    return deals.filter((d) => d.ownerId === ownerFilter || d.ownerName === ownerFilter);
  }, [deals, ownerFilter]);

  const totalOpen = useMemo(
    () => filteredDeals.filter((d) => d.status === 'Open').reduce((s, d) => s + Number(d.value || 0), 0),
    [filteredDeals]
  );

  const moveDeal = async (deal: Deal, targetStage: DealStage) => {
    if (!canWrite || deal.stage === targetStage) return;
    setUpdatingId(deal.id);
    try {
      const nextStatus =
        targetStage === 'Closed Won' ? 'Won' : targetStage === 'Closed Lost' ? 'Lost' : 'Open';
      await patchItem('deals', deal.id, {
        stage: targetStage,
        status: nextStatus,
        probability: STAGE_PROBABILITY[targetStage],
      });
      if (deal.stage !== 'Closed Won' && targetStage === 'Closed Won') {
        await runAutomations('deal.won', deal.title, deal.id);
      }
      toast.success(`Moved "${deal.title}" to ${targetStage}.`);
      await refreshAll();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to move deal.');
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <div>
      <PageHeader
        title="Sales Pipeline"
        description={`Drag deals across stages to update Firestore instantly. Open pipeline: ${formatCurrency(totalOpen, currency)}.`}
        actions={
          <>
            <select
              value={ownerFilter}
              onChange={(e) => setOwnerFilter(e.target.value)}
              className="px-3 py-2 text-xs font-medium rounded-lg bg-white dark:bg-[#131A2E] border border-[#E8EAF0] dark:border-[#232C46]"
            >
              <option value="All">All sales executives</option>
              {members.map((m) => (
                <option key={m.uid} value={m.uid}>{m.displayName}</option>
              ))}
            </select>
            {canWrite && (
              <button
                type="button"
                onClick={() => onNavigate('deals')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg bg-[#635BFF] hover:bg-[#5248E6] text-white whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                Manage Deals
              </button>
            )}
          </>
        }
      />

      <div className="overflow-x-auto pb-4">
        <div className="flex gap-4 min-w-[1200px]">
          {DEAL_STAGES.map((stage) => {
            const stageDeals = filteredDeals.filter((d) => d.stage === stage);
            const stageTotal = stageDeals.reduce((s, d) => s + Number(d.value || 0), 0);
            const isOver = dragOverStage === stage;

            return (
              <div
                key={stage}
                onDragOver={(e) => {
                  if (!canWrite) return;
                  e.preventDefault();
                  setDragOverStage(stage);
                }}
                onDragLeave={() => setDragOverStage(null)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragOverStage(null);
                  const id = e.dataTransfer.getData('text/plain') || dragDealId;
                  const deal = deals.find((d) => d.id === id);
                  if (deal) void moveDeal(deal, stage);
                  setDragDealId(null);
                }}
                className={`flex-1 min-w-[220px] rounded-xl p-3 border transition-colors ${
                  isOver
                    ? 'bg-[#635BFF]/5 border-[#635BFF] dark:bg-[#635BFF]/10'
                    : 'bg-slate-100/70 dark:bg-[#0F1629] border-[#E8EAF0] dark:border-[#232C46]'
                }`}
              >
                <div className="px-1.5 pb-3 mb-2 border-b border-[#E8EAF0] dark:border-[#232C46]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#172033] dark:text-white truncate">
                      {stage}
                    </span>
                    <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                      {stageDeals.length}
                    </span>
                  </div>
                  <div className="font-mono text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                    {formatCompactCurrency(stageTotal, currency)}
                  </div>
                </div>

                <div className="space-y-2.5 min-h-[160px]">
                  {stageDeals.length === 0 ? (
                    <div className="py-8 text-center text-[11px] text-slate-400">
                      Drop deal here
                    </div>
                  ) : (
                    stageDeals.map((deal) => (
                      <div
                        key={deal.id}
                        draggable={canWrite && updatingId !== deal.id}
                        onDragStart={(e) => {
                          setDragDealId(deal.id);
                          e.dataTransfer.setData('text/plain', deal.id);
                        }}
                        className={`bg-white dark:bg-[#131A2E] border border-[#E8EAF0] dark:border-[#232C46] rounded-lg p-3.5 transition-all ${
                          canWrite ? 'cursor-grab active:cursor-grabbing hover:border-[#635BFF]/50' : ''
                        } ${updatingId === deal.id ? 'opacity-50' : ''}`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="text-xs font-semibold text-[#172033] dark:text-white leading-snug">
                            {deal.title}
                            <DemoMarker isDemo={deal.isDemo} />
                          </div>
                          {canWrite && (
                            <GripVertical className="w-3.5 h-3.5 text-slate-300 shrink-0 mt-0.5" />
                          )}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 truncate">
                          {deal.companyName || deal.contactName || 'Unlinked account'}
                        </div>
                        <div className="mt-2.5 flex items-center justify-between gap-2">
                          <span className="font-mono text-xs font-semibold text-[#172033] dark:text-white tabular-nums">
                            {formatCurrency(deal.value, currency)}
                          </span>
                          <span className="text-[11px] text-slate-400 truncate">
                            {deal.ownerName?.split(' ')[0] || '—'}
                          </span>
                        </div>
                        {deal.expectedCloseDate && (
                          <div className="mt-2 flex items-center gap-1 font-mono text-[10px] text-slate-400 tabular-nums">
                            <Calendar className="w-3 h-3" />
                            {deal.expectedCloseDate}
                          </div>
                        )}
                        {canWrite && (
                          <select
                            value={deal.stage}
                            onChange={(e) => void moveDeal(deal, e.target.value as DealStage)}
                            aria-label={`Move ${deal.title} to stage`}
                            className="mt-2.5 w-full px-2 py-1 text-[11px] rounded bg-slate-50 dark:bg-[#0F172A] border border-[#E8EAF0] dark:border-[#232C46] text-slate-600 dark:text-slate-300"
                          >
                            {DEAL_STAGES.map((st) => (
                              <option key={st} value={st}>{st}</option>
                            ))}
                          </select>
                        )}
                      </div>
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
