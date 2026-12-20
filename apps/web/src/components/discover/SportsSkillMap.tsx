import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import type { TFunction } from 'i18next';
import { useTranslation } from 'react-i18next';
import {
  Activity,
  ArrowRight,
  BookOpen,
  Compass,
  Info,
  List,
  Network,
  Sparkles,
  X,
} from 'lucide-react';
import { contentCatalogAdapter } from '@/adapters/contentCatalogAdapter';
import { cn } from '@/lib/cn';
import {
  buildSkillMapGraph,
  resolveSkillNodeById,
  type SkillMapEdge,
  type SkillMapNode,
  type SkillNodeKind,
} from '@/lib/skillMap';
import { TabsContent, TabsList, TabsRoot, TabsTrigger } from '@/components/ui/Tabs';

export interface SportsSkillMapProps {
  className?: string;
  initialView?: 'graph' | 'list';
}

type SkillMapViewMode = 'graph' | 'list';

interface NodeKindMeta {
  kindKey: string;
  kindFallback: string;
  groupKey: string;
  groupFallback: string;
  badgeClass: string;
  icon: typeof Compass;
}

const NODE_KIND_META: Record<SkillNodeKind, NodeKindMeta> = {
  skill: {
    kindKey: 'viz.skillMap.kindSkill',
    kindFallback: 'Skill',
    groupKey: 'discover.filterInterests',
    groupFallback: 'Skills',
    badgeClass: 'border-[var(--border)] bg-[var(--surface)] text-[var(--accent)]',
    icon: Sparkles,
  },
  sport: {
    kindKey: 'viz.skillMap.kindSport',
    kindFallback: 'Sport',
    groupKey: 'viz.discoverTabs.catalog',
    groupFallback: 'Sports',
    badgeClass: 'border-[var(--border)] bg-[var(--surface)] text-[var(--text)]',
    icon: Activity,
  },
  lesson: {
    kindKey: 'viz.skillMap.kindLesson',
    kindFallback: 'Lesson',
    groupKey: 'nav.learn',
    groupFallback: 'Lessons',
    badgeClass: 'border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)]',
    icon: BookOpen,
  },
};

const COLUMN_X: Record<SkillNodeKind, { leftX: number; rightX: number }> = {
  skill: { leftX: 0, rightX: 260 },
  sport: { leftX: 360, rightX: 640 },
  lesson: { leftX: 740, rightX: 1000 },
};

function resolveTranslatedText(t: TFunction, key: string, fallback: string): string {
  const translated = t(key, { defaultValue: fallback });
  if (!translated || translated === key) {
    return fallback;
  }
  return translated;
}

function resolveOptionalSummary(t: TFunction, summaryKey?: string): string | null {
  if (!summaryKey) {
    return null;
  }
  const translated = t(summaryKey, { defaultValue: '' });
  if (!translated || translated === summaryKey) {
    return null;
  }
  return translated;
}

function getNodeLabel(t: TFunction, node: SkillMapNode): string {
  return resolveTranslatedText(t, node.labelKey, node.fallbackLabel);
}

function getEdgeRelationLabel(t: TFunction, edge: SkillMapEdge): string {
  return resolveTranslatedText(t, edge.relationKey, edge.fallbackRelation);
}

function getNodeKindLabel(t: TFunction, kind: SkillNodeKind): string {
  const meta = NODE_KIND_META[kind];
  return resolveTranslatedText(t, meta.kindKey, meta.kindFallback);
}

function getGroupHeadingLabel(t: TFunction, kind: SkillNodeKind): string {
  const meta = NODE_KIND_META[kind];
  return resolveTranslatedText(t, meta.groupKey, meta.groupFallback);
}

export function SportsSkillMap({ className, initialView = 'graph' }: SportsSkillMapProps) {
  const { t } = useTranslation();
  const [viewMode, setViewMode] = useState<SkillMapViewMode>(initialView);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [hoveredNodeId, setHoveredNodeId] = useState<string | null>(null);

  const graph = useMemo(() => buildSkillMapGraph(contentCatalogAdapter), []);

  const nodesByKind = useMemo(() => {
    const grouped: Record<SkillNodeKind, SkillMapNode[]> = {
      skill: [],
      sport: [],
      lesson: [],
    };
    for (const node of graph.nodes) {
      grouped[node.kind].push(node);
    }
    return grouped;
  }, [graph.nodes]);

  const edgesByNodeId = useMemo(() => {
    const map = new Map<string, { outgoing: SkillMapEdge[]; incoming: SkillMapEdge[] }>();
    for (const node of graph.nodes) {
      map.set(node.id, { outgoing: [], incoming: [] });
    }
    for (const edge of graph.edges) {
      map.get(edge.fromId)?.outgoing.push(edge);
      map.get(edge.toId)?.incoming.push(edge);
    }
    return map;
  }, [graph.edges, graph.nodes]);

  const selectedNode = useMemo(
    () => (selectedNodeId ? resolveSkillNodeById(graph, selectedNodeId) : null),
    [graph, selectedNodeId]
  );

  const activeHighlightNodeId = selectedNode?.id ?? hoveredNodeId;

  const connectedNodeIds = useMemo(() => {
    const connected = new Set<string>();
    if (!activeHighlightNodeId) {
      return connected;
    }
    connected.add(activeHighlightNodeId);
    const nodeEdges = edgesByNodeId.get(activeHighlightNodeId);
    if (nodeEdges) {
      for (const edge of nodeEdges.outgoing) {
        connected.add(edge.toId);
      }
      for (const edge of nodeEdges.incoming) {
        connected.add(edge.fromId);
      }
    }
    return connected;
  }, [activeHighlightNodeId, edgesByNodeId]);

  const maxColumnCount = Math.max(
    nodesByKind.skill.length,
    nodesByKind.sport.length,
    nodesByKind.lesson.length,
    1
  );
  const canvasHeight = Math.max(540, maxColumnCount * 66);

  const nodePositions = useMemo(() => {
    const positions = new Map<string, { kind: SkillNodeKind; y: number }>();
    const kinds: SkillNodeKind[] = ['skill', 'sport', 'lesson'];
    for (const kind of kinds) {
      const list = nodesByKind[kind];
      const count = Math.max(list.length, 1);
      list.forEach((node, index) => {
        positions.set(node.id, {
          kind,
          y: ((index + 0.5) / count) * canvasHeight,
        });
      });
    }
    return positions;
  }, [canvasHeight, nodesByKind]);

  const selectedEdges = selectedNode
    ? edgesByNodeId.get(selectedNode.id) ?? { outgoing: [], incoming: [] }
    : { outgoing: [], incoming: [] };
  const selectedSummary = selectedNode ? resolveOptionalSummary(t, selectedNode.summaryKey) : null;

  const handleSelectNode = (nodeId: string) => {
    const resolved = resolveSkillNodeById(graph, nodeId);
    if (resolved) {
      setSelectedNodeId(resolved.id);
    }
  };

  const renderGraphColumn = (kind: SkillNodeKind) => {
    const columnNodes = nodesByKind[kind];
    const meta = NODE_KIND_META[kind];
    const KindIcon = meta.icon;

    return (
      <div
        key={kind}
        className="flex h-full min-w-0 flex-col justify-around px-1"
        role="group"
        aria-label={getGroupHeadingLabel(t, kind)}
      >
        {columnNodes.map((node) => {
          const isSelected = selectedNode?.id === node.id;
          const isConnected = connectedNodeIds.has(node.id);
          const isDimmed = Boolean(activeHighlightNodeId && !isConnected);
          const label = getNodeLabel(t, node);

          return (
            <button
              key={node.id}
              type="button"
              aria-pressed={isSelected}
              onClick={() => handleSelectNode(node.id)}
              onMouseEnter={() => setHoveredNodeId(node.id)}
              onMouseLeave={() => setHoveredNodeId(null)}
              className={cn(
                'flex h-[52px] w-full items-center gap-2 rounded-xl border px-3 py-1.5 text-left transition-all cursor-pointer',
                isSelected
                  ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--on-accent)] shadow-md'
                  : isConnected && activeHighlightNodeId
                    ? 'border-[var(--accent)] bg-[var(--surface-elevated)] text-[var(--text)] shadow-sm'
                    : 'border-[var(--border)] bg-[var(--surface-elevated)] text-[var(--text)] hover:border-[var(--accent)]',
                isDimmed && 'opacity-50 hover:opacity-100'
              )}
            >
              <KindIcon className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="line-clamp-2 min-w-0 text-xs font-semibold leading-tight">
                {label}
              </span>
            </button>
          );
        })}
      </div>
    );
  };

  return (
    <section
      aria-labelledby="skill-map-heading"
      className={cn(
        'rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-4 text-[var(--text)] sm:p-6',
        className
      )}
    >
      <TabsRoot
        value={viewMode}
        onValueChange={(value) => setViewMode(value as SkillMapViewMode)}
      >
        {/* Header & Mode Switcher */}
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="max-w-2xl">
            <div className="flex flex-wrap items-center gap-2">
              <p className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--surface-elevated)] px-3 py-1 text-xs font-bold uppercase tracking-wider text-[var(--accent)]">
                <Compass className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t('viz.skillMap.eyebrow')}</span>
              </p>
              {graph.isSampleCatalog && (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--bg)] px-3 py-1 text-xs font-semibold text-[var(--text-muted)]">
                  <Info className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden="true" />
                  <span>{t('viz.skillMap.sampleBadge')}</span>
                </span>
              )}
            </div>
            <h2
              id="skill-map-heading"
              className="font-display-heading mt-3 text-xl font-bold leading-tight text-[var(--text)] sm:text-2xl"
            >
              {t('viz.skillMap.title')}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[var(--text-muted)]">
              {t('viz.skillMap.subtitle')}
            </p>
          </div>

          <TabsList aria-label={t('viz.skillMap.eyebrow')} className="self-start bg-[var(--bg)]">
            <TabsTrigger value="graph">
              <Network className="h-4 w-4" aria-hidden="true" />
              <span>{t('viz.skillMap.graphView')}</span>
            </TabsTrigger>
            <TabsTrigger value="list">
              <List className="h-4 w-4" aria-hidden="true" />
              <span>{t('viz.skillMap.listView')}</span>
            </TabsTrigger>
          </TabsList>
        </div>

        {/* Main Views */}
        <div className="mt-5">
        {/* Interactive Relationship Map */}
        <TabsContent value="graph" className="focus-visible:outline-none">
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-3 sm:p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
              <div className="flex flex-wrap items-center gap-4">
                <span className="inline-flex items-center gap-2 font-medium">
                  <span
                    className="inline-block h-0.5 w-6 bg-[var(--accent)]"
                    aria-hidden="true"
                  />
                  <span>{t('viz.skillMap.usesSkill')}</span>
                </span>
                <span className="inline-flex items-center gap-2 font-medium">
                  <span
                    className="inline-block h-0.5 w-6 border-t-2 border-dashed border-[var(--accent)]"
                    aria-hidden="true"
                  />
                  <span>{t('viz.skillMap.exploreLesson')}</span>
                </span>
              </div>
            </div>

            <div className="overflow-x-auto pb-2">
              <div className="min-w-[680px]">
                {/* Column & Connection Labels */}
                <div className="mb-2 grid grid-cols-[26%_10%_28%_10%_26%] items-center gap-0 text-center text-xs font-bold">
                  <div className="rounded-lg bg-[var(--surface)] px-2 py-1.5 text-[var(--accent)]">
                    {getGroupHeadingLabel(t, 'skill')}
                  </div>
                  <div className="px-1 text-[11px] font-semibold text-[var(--text-muted)]">
                    ← {t('viz.skillMap.usesSkill')}
                  </div>
                  <div className="rounded-lg bg-[var(--surface)] px-2 py-1.5 text-[var(--text)]">
                    {getGroupHeadingLabel(t, 'sport')}
                  </div>
                  <div className="px-1 text-[11px] font-semibold text-[var(--text-muted)]">
                    {t('viz.skillMap.exploreLesson')} →
                  </div>
                  <div className="rounded-lg bg-[var(--surface)] px-2 py-1.5 text-[var(--text-muted)]">
                    {getGroupHeadingLabel(t, 'lesson')}
                  </div>
                </div>

                {/* SVG Edges + Node Cards */}
                <div className="relative" style={{ height: `${canvasHeight}px` }}>
                  <svg
                    viewBox={`0 0 1000 ${canvasHeight}`}
                    preserveAspectRatio="none"
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 h-full w-full"
                  >
                    {graph.edges.map((edge) => {
                      const fromPos = nodePositions.get(edge.fromId);
                      const toPos = nodePositions.get(edge.toId);
                      if (!fromPos || !toPos) {
                        return null;
                      }

                      const fromNode = resolveSkillNodeById(graph, edge.fromId);
                      const toNode = resolveSkillNodeById(graph, edge.toId);
                      const isLessonEdge = toPos.kind === 'lesson' || fromPos.kind === 'lesson';

                      const x1 =
                        fromPos.kind === 'sport' && toPos.kind === 'skill'
                          ? COLUMN_X.sport.leftX
                          : COLUMN_X[fromPos.kind].rightX;
                      const x2 =
                        fromPos.kind === 'sport' && toPos.kind === 'skill'
                          ? COLUMN_X.skill.rightX
                          : COLUMN_X[toPos.kind].leftX;
                      const midX = (x1 + x2) / 2;
                      const pathD = `M ${x1} ${fromPos.y} C ${midX} ${fromPos.y}, ${midX} ${toPos.y}, ${x2} ${toPos.y}`;

                      const isHighlighted = Boolean(
                        activeHighlightNodeId &&
                          (edge.fromId === activeHighlightNodeId ||
                            edge.toId === activeHighlightNodeId)
                      );
                      const strokeOpacity = activeHighlightNodeId
                        ? isHighlighted
                          ? 0.95
                          : 0.16
                        : 0.62;

                      const edgeTitle =
                        fromNode && toNode
                          ? `${getNodeLabel(t, fromNode)} — ${getEdgeRelationLabel(t, edge)} — ${getNodeLabel(t, toNode)}`
                          : getEdgeRelationLabel(t, edge);

                      return (
                        <path
                          key={edge.id}
                          d={pathD}
                          fill="none"
                          stroke={isHighlighted ? 'var(--accent)' : 'var(--border)'}
                          strokeWidth={isHighlighted ? 2.8 : 1.5}
                          strokeOpacity={strokeOpacity}
                          strokeDasharray={isLessonEdge ? '6 4' : undefined}
                        >
                          <title>{edgeTitle}</title>
                        </path>
                      );
                    })}
                  </svg>

                  <div className="relative z-10 grid h-full grid-cols-[26%_10%_28%_10%_26%]">
                    {renderGraphColumn('skill')}
                    <div aria-hidden="true" />
                    {renderGraphColumn('sport')}
                    <div aria-hidden="true" />
                    {renderGraphColumn('lesson')}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </TabsContent>

        {/* Browseable List (Mobile-friendly 360px+) */}
        <TabsContent value="list" className="focus-visible:outline-none">
          <div className="space-y-5">
            {(['skill', 'sport', 'lesson'] as SkillNodeKind[]).map((kind) => {
              const groupNodes = nodesByKind[kind];
              const meta = NODE_KIND_META[kind];
              const KindIcon = meta.icon;

              return (
                <div key={kind} className="space-y-2.5">
                  <h3 className="flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-[var(--text-muted)]">
                    <KindIcon className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
                    <span>{getGroupHeadingLabel(t, kind)}</span>
                  </h3>
                  <ul className="grid grid-cols-1 gap-3 md:grid-cols-2">
                    {groupNodes.map((node) => {
                      const isSelected = selectedNode?.id === node.id;
                      const label = getNodeLabel(t, node);
                      const summary = resolveOptionalSummary(t, node.summaryKey);
                      const nodeEdges = edgesByNodeId.get(node.id) ?? {
                        outgoing: [],
                        incoming: [],
                      };

                      return (
                        <li
                          key={node.id}
                          className={cn(
                            'min-w-0 rounded-2xl border p-3.5 transition-colors',
                            isSelected
                              ? 'border-[var(--accent)] bg-[var(--surface-elevated)] shadow-sm'
                              : 'border-[var(--border)] bg-[var(--bg)]'
                          )}
                        >
                          <button
                            type="button"
                            aria-pressed={isSelected}
                            onClick={() => handleSelectNode(node.id)}
                            className="flex w-full items-start justify-between gap-2 rounded-lg text-left cursor-pointer"
                          >
                            <div className="min-w-0 flex-1">
                              <span
                                className={cn(
                                  'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-bold',
                                  meta.badgeClass
                                )}
                              >
                                {getNodeKindLabel(t, node.kind)}
                              </span>
                              <p className="mt-1.5 text-sm font-bold leading-snug text-[var(--text)] break-words">
                                {label}
                              </p>
                              {summary && (
                                <p className="mt-1 text-xs leading-relaxed text-[var(--text-muted)] break-words">
                                  {summary}
                                </p>
                              )}
                            </div>
                          </button>

                          {(nodeEdges.outgoing.length > 0 || nodeEdges.incoming.length > 0) && (
                            <ul className="mt-3 flex flex-wrap gap-1.5 border-t border-[var(--border)] pt-2.5">
                              {nodeEdges.outgoing.map((edge) => {
                                const target = resolveSkillNodeById(graph, edge.toId);
                                if (!target) return null;
                                return (
                                  <li
                                    key={edge.id}
                                    className="inline-flex max-w-full flex-wrap items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2 py-1 text-xs text-[var(--text)]"
                                  >
                                    <span className="font-semibold text-[var(--accent)]">
                                      {getEdgeRelationLabel(t, edge)}:
                                    </span>
                                    <span className="break-words">
                                      {getNodeLabel(t, target)}
                                    </span>
                                  </li>
                                );
                              })}
                              {nodeEdges.incoming.map((edge) => {
                                const source = resolveSkillNodeById(graph, edge.fromId);
                                if (!source) return null;
                                return (
                                  <li
                                    key={edge.id}
                                    className="inline-flex max-w-full flex-wrap items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2 py-1 text-xs text-[var(--text)]"
                                  >
                                    <span className="break-words font-medium">
                                      {getNodeLabel(t, source)}
                                    </span>
                                    <span className="text-[var(--text-muted)]">
                                      ({getEdgeRelationLabel(t, edge)})
                                    </span>
                                  </li>
                                );
                              })}
                            </ul>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                </div>
              );
            })}
          </div>
        </TabsContent>
        </div>
      </TabsRoot>

      {/* Selected Node Detail Card */}
      {selectedNode && (
        <div
          role="region"
          aria-live="polite"
          aria-label={t('viz.skillMap.selectedNode')}
          className="mt-5 rounded-2xl border-2 border-[var(--accent)] bg-[var(--surface-elevated)] p-4 shadow-md sm:p-5"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
                  {t('viz.skillMap.selectedNode')}
                </span>
                <span
                  className={cn(
                    'inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-bold',
                    NODE_KIND_META[selectedNode.kind].badgeClass
                  )}
                >
                  {getNodeKindLabel(t, selectedNode.kind)}
                </span>
              </div>
              <h3 className="font-display-heading mt-2 text-lg font-bold leading-snug text-[var(--text)] sm:text-xl">
                {getNodeLabel(t, selectedNode)}
              </h3>
            </div>

            <button
              type="button"
              onClick={() => setSelectedNodeId(null)}
              aria-label={t('assess.drawer.close', { defaultValue: 'Close' })}
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface)] text-[var(--text)] hover:border-[var(--accent)] cursor-pointer"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          {selectedSummary && (
            <p className="mt-2 text-sm leading-relaxed text-[var(--text-muted)]">
              {selectedSummary}
            </p>
          )}

          {(selectedEdges.outgoing.length > 0 || selectedEdges.incoming.length > 0) && (
            <div className="mt-4 grid grid-cols-1 gap-3 border-t border-[var(--border)] pt-4 sm:grid-cols-2">
              {selectedEdges.outgoing.length > 0 && (
                <div>
                  <p className="mb-2 text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
                    {t('viz.skillMap.outgoingLinks', { defaultValue: 'Outgoing links' })}
                  </p>
                  <ul className="space-y-1.5">
                    {selectedEdges.outgoing.map((edge) => {
                      const target = resolveSkillNodeById(graph, edge.toId);
                      if (!target) return null;
                      return (
                        <li key={edge.id}>
                          <button
                            type="button"
                            onClick={() => handleSelectNode(target.id)}
                            className="inline-flex max-w-full flex-wrap items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-1.5 text-left text-xs text-[var(--text)] hover:border-[var(--accent)] cursor-pointer"
                          >
                            <span className="font-bold text-[var(--accent)]">
                              {getEdgeRelationLabel(t, edge)}
                            </span>
                            <ArrowRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            <span className="font-semibold break-words">
                              {getNodeLabel(t, target)}
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}

              {selectedEdges.incoming.length > 0 && (
                <div>
                  <p className="mb-2 text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
                    {t('viz.skillMap.incomingLinks', { defaultValue: 'Connected from' })}
                  </p>
                  <ul className="space-y-1.5">
                    {selectedEdges.incoming.map((edge) => {
                      const source = resolveSkillNodeById(graph, edge.fromId);
                      if (!source) return null;
                      return (
                        <li key={edge.id}>
                          <button
                            type="button"
                            onClick={() => handleSelectNode(source.id)}
                            className="inline-flex max-w-full flex-wrap items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-1.5 text-left text-xs text-[var(--text)] hover:border-[var(--accent)] cursor-pointer"
                          >
                            <span className="font-semibold break-words">
                              {getNodeLabel(t, source)}
                            </span>
                            <span className="rounded-full bg-[var(--surface)] px-2 py-0.5 font-semibold text-[var(--accent)]">
                              {getEdgeRelationLabel(t, edge)}
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}
            </div>
          )}

          <div className="mt-4 flex flex-wrap items-center justify-end gap-3 border-t border-[var(--border)] pt-4">
            <Link
              to={selectedNode.routeTo}
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[var(--accent)] px-4 py-2.5 text-sm font-bold text-[var(--on-accent)] shadow-sm transition-opacity hover:opacity-90"
            >
              <span>{t('viz.skillMap.openDestination')}</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </div>
      )}
    </section>
  );
}
