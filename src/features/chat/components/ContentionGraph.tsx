'use client';

import { useState, useCallback, useEffect, useMemo } from 'react';
import {
  ReactFlow,
  Background,
  Handle,
  Position,
  useNodesState,
  useEdgesState,
  useReactFlow,
  BaseEdge,
  getStraightPath,
  type Node,
  type Edge,
  type EdgeProps,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { HugeiconsIcon } from '@hugeicons/react';
import {
  PlusSignIcon,
  MinusSignIcon,
  Maximize01Icon,
} from '@hugeicons/core-free-icons';
import { cn } from '@/src/lib/utils';
import type { ContentionClaim, ContentionMeta } from '@/src/types/contention';

type Props = {
  contentions: ContentionMeta[];
  layout?: 'vertical' | 'horizontal';
  interactive?: boolean;
  isMobile?: boolean;
  zoomOnScroll?: boolean;
  panOnScroll?: boolean;
  selectedDocumentId?: string | null;
  onSelectClaim?: (claim: ContentionClaim | null) => void;
  hideInlineTooltip?: boolean;
  showControls?: boolean;
};

const SCHOLAR_PALETTE = [
  { hex: '#d4af37', dash: '8 4' },
  { hex: '#b8922c', dash: '4 4' },
  { hex: '#9e7d25', dash: '12 4 4 4' },
  { hex: '#c9a84c', dash: '6 8' },
  { hex: '#a68532', dash: '10 3' },
] as const;

/* ── Custom Center Node ──────────────────────────────────────────────── */

function CustomCenterNode({ data }: { data: { label: string } }) {
  return (
    <div className="flex flex-col items-center justify-center pointer-events-auto">
      <Handle
        type="source"
        position={Position.Top}
        className="opacity-0"
        id="center-source"
        style={{ left: '50%', top: '50%', transform: 'translate(-50%, -50%)' }}
      />
      <Handle
        type="target"
        position={Position.Top}
        className="opacity-0"
        id="center-target"
        style={{ left: '50%', top: '50%', transform: 'translate(-50%, -50%)' }}
      />

      <div className="w-16 h-16 sm:w-18 sm:h-18 rounded-xl bg-primary flex items-center justify-center border-4 border-card shadow-md">
        <svg
          className="w-7 h-7 sm:w-8 sm:h-8 text-primary-foreground"
          fill="currentColor"
          viewBox="0 0 24 24"
          aria-hidden="true"
        >
          <path d="M11.25 4.533A9.707 9.707 0 0 0 6 3a9.735 9.735 0 0 0-3.25.555.75.75 0 0 0-.5.707v14.25a.75.75 0 0 0 1 .707A8.237 8.237 0 0 1 6 18.75c1.995 0 3.823.707 5.25 1.886V4.533ZM12.75 20.636A8.214 8.214 0 0 1 18 18.75c.966 0 1.89.166 2.75.47a.75.75 0 0 0 1-.708V4.262a.75.75 0 0 0-.5-.707A9.735 9.735 0 0 0 18 3a9.707 9.707 0 0 0-5.25 1.533v16.103Z" />
        </svg>
      </div>

      <div className="mt-2 bg-card px-3.5 py-1.5 border border-border rounded-md text-center max-w-[210px] shadow-sm">
        <h3 className="font-heading text-xs font-medium text-foreground leading-snug">
          {data.label}
        </h3>
        <span className="text-[9px] font-mono uppercase tracking-wider text-muted-foreground block mt-0.5">
          Contested Topic
        </span>
      </div>
    </div>
  );
}

/* ── Custom Scholar Node with Hover, Pin & Inspector Selection ───────── */

function CustomScholarNode({
  data,
}: {
  data: {
    claim: ContentionClaim;
    color: string;
    isActive: boolean;
    hideInlineTooltip: boolean;
    onToggle: () => void;
  };
}) {
  const { claim, isActive, hideInlineTooltip, onToggle } = data;
  const [isHovered, setIsHovered] = useState(false);
  const showTooltip = !hideInlineTooltip && (isActive || isHovered);

  return (
    <div
      className="flex flex-col items-center pointer-events-auto select-none"
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      <Handle
        type="source"
        position={Position.Top}
        className="opacity-0"
        id="scholar-source"
        style={{ left: '50%', top: '50%', transform: 'translate(-50%, -50%)' }}
      />
      <Handle
        type="target"
        position={Position.Top}
        className="opacity-0"
        id="scholar-target"
        style={{ left: '50%', top: '50%', transform: 'translate(-50%, -50%)' }}
      />

      <div
        role="button"
        tabIndex={0}
        aria-pressed={isActive}
        aria-label={`Inspect claim by ${claim.scholarName}`}
        className="group relative flex flex-col items-center cursor-pointer focus:outline-none"
        onClick={(e) => {
          e.stopPropagation();
          onToggle();
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            e.stopPropagation();
            onToggle();
          }
        }}
      >
        <div
          className={cn(
            'w-12 h-12 sm:w-14 sm:h-14 rounded-xl flex items-center justify-center transition-all duration-150 shadow-sm border-2',
            isActive
              ? 'bg-primary text-primary-foreground border-primary ring-4 ring-primary/20 scale-110 shadow-md'
              : 'bg-background text-primary border-border group-hover:border-primary/60 group-hover:bg-card group-hover:scale-105'
          )}
        >
          <svg
            className="w-5 h-5 sm:w-6 sm:h-6"
            fill="currentColor"
            viewBox="0 0 24 24"
            aria-hidden="true"
          >
            <path d="M7.5 6a4.5 4.5 0 1 1 9 0 4.5 4.5 0 0 1-9 0ZM3.751 20.105a8.25 8.25 0 0 1 16.498 0 .75.75 0 0 1-.437.695A18.683 18.683 0 0 1 12 22.5c-2.786 0-5.433-.608-7.812-1.7a.75.75 0 0 1-.437-.695Z" />
          </svg>
        </div>

        <span
          className={cn(
            'mt-2 px-2 py-0.5 rounded-md font-sans text-[11px] text-center max-w-[130px] truncate transition-colors',
            isActive
              ? 'bg-primary text-primary-foreground font-medium shadow-xs'
              : 'bg-card/90 text-foreground border border-border/70 group-hover:border-primary/40'
          )}
        >
          {claim.scholarName}
        </span>

        {/* Inline Tooltip overlay (used inside chat panel when no side inspector is present) */}
        {!hideInlineTooltip && (
          <div
            className={cn(
              'absolute w-[240px] sm:w-[280px] p-4 bg-card border border-border rounded-md shadow-2xl transition-all duration-200 pointer-events-auto',
              'bottom-[calc(100%+0.75rem)] left-1/2 -translate-x-1/2 origin-bottom',
              showTooltip
                ? 'opacity-100 scale-100 translate-y-0 z-[100] pointer-events-auto'
                : 'opacity-0 scale-95 translate-y-2 pointer-events-none'
            )}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex flex-col gap-2">
              <h4 className="font-sans font-semibold text-[13px] sm:text-sm text-primary leading-snug">
                {claim.argumentHeadline}
              </h4>
              <p className="font-serif italic text-[11px] sm:text-xs text-muted-foreground leading-relaxed pl-2 border-l border-primary/30">
                &ldquo;{claim.claim}&rdquo;
              </p>
            </div>
            <span className="absolute w-2.5 h-2.5 bg-card border-r border-b border-border rotate-45 left-1/2 -translate-x-1/2 top-full -mt-1" />
          </div>
        )}
      </div>
    </div>
  );
}

/* ── Custom Edge Components ──────────────────────────────────────────── */

function CenterEdge({ id, sourceX, sourceY, targetX, targetY, style }: EdgeProps) {
  const [edgePath] = getStraightPath({ sourceX, sourceY, targetX, targetY });
  return (
    <BaseEdge
      id={id}
      path={edgePath}
      className="center-edge-path"
      style={style}
    />
  );
}

function ContentionEdge({ id, sourceX, sourceY, targetX, targetY, style }: EdgeProps) {
  const [edgePath] = getStraightPath({ sourceX, sourceY, targetX, targetY });
  return (
    <BaseEdge
      id={id}
      path={edgePath}
      className="contention-edge-path"
      style={style}
    />
  );
}

/* ── Explicit Archival Canvas Controls ───────────────────────────────── */

function ArchivalCanvasControls() {
  const { zoomIn, zoomOut, fitView } = useReactFlow();

  return (
    <div
      className="absolute bottom-3 right-3 z-20 flex items-center gap-1 rounded-lg border border-border bg-card/95 p-1 shadow-xs backdrop-blur-xs"
      onClick={(e) => e.stopPropagation()}
    >
      <button
        type="button"
        onClick={() => zoomIn({ duration: 200 })}
        title="Zoom in"
        aria-label="Zoom in"
        className="w-7 h-7 flex items-center justify-center rounded-md text-muted-foreground hover:text-foreground hover:bg-muted transition-colors cursor-pointer"
      >
        <HugeiconsIcon icon={PlusSignIcon} size={14} />
      </button>
      <button
        type="button"
        onClick={() => zoomOut({ duration: 200 })}
        title="Zoom out"
        aria-label="Zoom out"
        className="w-7 h-7 flex items-center justify-center rounded-md text-muted-foreground hover:text-foreground hover:bg-muted transition-colors cursor-pointer"
      >
        <HugeiconsIcon icon={MinusSignIcon} size={14} />
      </button>
      <span className="w-px h-4 bg-border mx-0.5" aria-hidden="true" />
      <button
        type="button"
        onClick={() => fitView({ padding: 0.2, duration: 240, maxZoom: 1.05 })}
        title="Reset view"
        aria-label="Reset view"
        className="w-7 h-7 flex items-center justify-center rounded-md text-muted-foreground hover:text-foreground hover:bg-muted transition-colors cursor-pointer"
      >
        <HugeiconsIcon icon={Maximize01Icon} size={13} />
      </button>
    </div>
  );
}

/* ── Inner Canvas (Hooks always run unconditionally) ─────────────────── */

function ContentionGraphCanvas({
  contentions,
  layout = 'vertical',
  interactive = true,
  isMobile = false,
  zoomOnScroll,
  panOnScroll,
  selectedDocumentId,
  onSelectClaim,
  hideInlineTooltip = false,
  showControls = false,
}: Props) {
  const [activeTooltipIds, setActiveTooltipIds] = useState<string[]>([]);
  const isControlled = selectedDocumentId !== undefined;

  const effectiveZoomOnScroll = zoomOnScroll ?? interactive;
  const effectivePanOnScroll = panOnScroll ?? interactive;

  const nodeTypes = useMemo(
    () => ({
      centerNode: CustomCenterNode,
      scholarNode: CustomScholarNode,
    }),
    []
  );

  const edgeTypes = useMemo(
    () => ({
      centerEdge: CenterEdge,
      contentionEdge: ContentionEdge,
    }),
    []
  );

  const [nodes, setNodes, onNodesChange] = useNodesState<Node>([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>([]);

  const canvasHeight = useMemo(() => {
    if (layout === 'horizontal') return isMobile ? 420 : 520;
    return Math.max(isMobile ? 440 : 540, contentions.length * (isMobile ? 420 : 540));
  }, [contentions.length, layout, isMobile]);

  useEffect(() => {
    const baseNodes: Node[] = [];
    const baseEdges: Edge[] = [];
    const radius = isMobile ? 135 : 195;

    contentions.forEach((contention, k) => {
      const { claims, contentionId } = contention;
      const topicLabel = contention.topic ?? contention.title;
      const isLegacy = claims.length === 0;

      let centerX = 0;
      let centerY = 0;

      if (layout === 'horizontal') {
        centerX = k * (isMobile ? 460 : 660) + (isMobile ? 230 : 330);
        centerY = isMobile ? 220 : 270;
      } else {
        centerX = isMobile ? 200 : 300;
        centerY = k * (isMobile ? 420 : 540) + (isMobile ? 220 : 270);
      }

      baseNodes.push({
        id: `center-${contentionId}`,
        type: 'centerNode',
        position: { x: centerX - 100, y: centerY - 56 },
        data: { label: topicLabel },
        draggable: interactive,
      });

      if (!isLegacy) {
        const N = claims.length;
        claims.forEach((claim, i) => {
          const angle = -Math.PI / 2 + (i * 2 * Math.PI) / N;
          const x = centerX + radius * Math.cos(angle) - 56;
          const y = centerY + radius * Math.sin(angle) - 46;
          const uniqueScholarId = `${contentionId}-${claim.documentId}`;

          baseNodes.push({
            id: uniqueScholarId,
            type: 'scholarNode',
            position: { x, y },
            data: {
              claim,
              color: SCHOLAR_PALETTE[i % SCHOLAR_PALETTE.length].hex,
              isActive: isControlled
                ? selectedDocumentId === claim.documentId
                : activeTooltipIds.includes(claim.documentId),
              hideInlineTooltip,
              onToggle: () => {
                if (onSelectClaim) {
                  onSelectClaim(claim);
                } else {
                  setActiveTooltipIds((prev) =>
                    prev.includes(claim.documentId)
                      ? prev.filter((id) => id !== claim.documentId)
                      : [...prev, claim.documentId]
                  );
                }
              },
            },
            draggable: interactive,
          });

          baseEdges.push({
            id: `edge-center-${uniqueScholarId}`,
            source: `center-${contentionId}`,
            sourceHandle: 'center-source',
            target: uniqueScholarId,
            targetHandle: 'scholar-target',
            type: 'centerEdge',
            style: {
              stroke: SCHOLAR_PALETTE[i % SCHOLAR_PALETTE.length].hex,
              strokeWidth: 2,
              strokeDasharray: SCHOLAR_PALETTE[i % SCHOLAR_PALETTE.length].dash,
            },
          });
        });

        for (let i = 0; i < N; i++) {
          for (let j = i + 1; j < N; j++) {
            baseEdges.push({
              id: `edge-contention-${contentionId}-${claims[i].documentId}-${claims[j].documentId}`,
              source: `${contentionId}-${claims[i].documentId}`,
              sourceHandle: 'scholar-source',
              target: `${contentionId}-${claims[j].documentId}`,
              targetHandle: 'scholar-target',
              type: 'contentionEdge',
              style: {
                stroke: '#ef4444',
                strokeWidth: 1.5,
                strokeDasharray: '5 5',
              },
            });
          }
        }
      }
    });

    setNodes(baseNodes);
    setEdges(baseEdges);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [contentions, layout, isMobile, interactive, hideInlineTooltip, setNodes, setEdges]);

  // Sync active node highlight without resetting user-dragged node positions
  useEffect(() => {
    setNodes((prevNodes) =>
      prevNodes.map((node) => {
        if (node.type === 'scholarNode') {
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          const data = node.data as any;
          if (data?.claim) {
            const nextActive = isControlled
              ? selectedDocumentId === data.claim.documentId
              : activeTooltipIds.includes(data.claim.documentId);
            if (data.isActive !== nextActive || data.hideInlineTooltip !== hideInlineTooltip) {
              return {
                ...node,
                data: {
                  ...data,
                  isActive: nextActive,
                  hideInlineTooltip,
                },
              };
            }
          }
        }
        return node;
      })
    );
  }, [activeTooltipIds, selectedDocumentId, isControlled, hideInlineTooltip, setNodes]);

  const onPaneClick = useCallback(() => {
    if (!isControlled) {
      setActiveTooltipIds([]);
    }
  }, [isControlled]);

  return (
    <article
      className="relative flex flex-col bg-background lg:flex-1 lg:min-h-0 h-full"
      onClick={onPaneClick}
    >
      <div
        className="relative w-full h-[var(--canvas-height)] lg:h-full lg:flex-1 lg:min-h-0 overflow-hidden bg-card/40"
        style={{ '--canvas-height': `${canvasHeight}px` } as React.CSSProperties}
      >
        <ReactFlow
          nodes={nodes}
          edges={edges}
          onNodesChange={onNodesChange}
          onEdgesChange={onEdgesChange}
          nodeTypes={nodeTypes}
          edgeTypes={edgeTypes}
          fitView
          fitViewOptions={{ padding: 0.22, maxZoom: 1.05 }}
          minZoom={0.6}
          maxZoom={1.5}
          zoomOnScroll={effectiveZoomOnScroll}
          panOnScroll={effectivePanOnScroll}
          panOnDrag={interactive}
          zoomOnPinch={true}
          zoomOnDoubleClick={interactive}
          nodesDraggable={interactive}
          nodesConnectable={false}
          elementsSelectable={interactive}
          onPaneClick={onPaneClick}
          proOptions={{ hideAttribution: true }}
        >
          <Background color="hsl(var(--primary) / 0.06)" gap={18} size={1} />
          {showControls && <ArchivalCanvasControls />}
        </ReactFlow>
      </div>
    </article>
  );
}

/* ── Unified Contention Graph Export ─────────────────────────────────── */

export default function ContentionGraph(props: Props) {
  if (!props.contentions || props.contentions.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center p-12 text-center h-full min-h-[300px]">
        <p className="text-muted-foreground font-sans text-sm">
          No contentions detected. All claims are in consensus.
        </p>
      </div>
    );
  }

  return <ContentionGraphCanvas {...props} />;
}
