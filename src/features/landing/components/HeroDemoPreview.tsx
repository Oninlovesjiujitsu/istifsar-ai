'use client';

import { useState, useRef, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { HugeiconsIcon } from '@hugeicons/react';
import { ArrowRight01Icon } from '@hugeicons/core-free-icons';
import { gsap, useGSAP, Flip, GSAP_EASE, MOTION_QUERY } from '@/src/lib/gsap';

type RetrievalMode = 'hybrid' | 'vector';
type QueryKey = 'rizal' | 'tejeros';
type Side = 'left' | 'right' | 'noise';
type NodeKind = 'query' | 'entity' | 'vector' | 'graph' | 'noise';

type NodeSpec = {
  id: string;
  kind: Exclude<NodeKind, 'query'>;
  label: string;
  year?: string;
  work: string;
  pages?: string;
  sim: number;
  side: Side;
  entityId?: string;
  relation?: string;
  slot: number;
};

type Scenario = {
  id: QueryKey;
  shortLabel: string;
  queryLabel: string;
  question: string;
  leftTradition: string;
  rightTradition: string;
  nodes: NodeSpec[];
};

type SimNode = {
  id: string;
  kind: NodeKind;
  spec?: NodeSpec;
  x: number;
  y: number;
  vx: number;
  vy: number;
  orbitAngle: number;
  orbitSpeed: number;
  orbitDist: number;
};

type Inspected = {
  id: string;
  kind: NodeKind;
  label: string;
  year?: string;
  work: string;
  pages?: string;
  sim: number;
  side: Side;
  relation?: string;
  viaEntity?: string;
} | null;

const THRESHOLD = 0.75;

const SCENARIOS: Record<QueryKey, Scenario> = {
  rizal: {
    id: 'rizal',
    shortLabel: 'Rizal (1896)',
    queryLabel: 'Rizal, 1896',
    question: 'Did Jose Rizal sign a retraction document before execution?',
    leftTradition: 'Authenticity',
    rightTradition: 'Skeptical',
    nodes: [
      // Extracted KG Entities (Hop 1 anchors)
      {
        id: 'ent-santiago',
        kind: 'entity',
        label: 'Fort Santiago',
        work: 'KG Entity · Primary event locus (Dec 29–30, 1896)',
        sim: 0.89,
        side: 'left',
        slot: 0,
      },
      {
        id: 'ent-manuscript',
        kind: 'entity',
        label: '1935 Manuscript',
        work: 'KG Entity · Archdiocesan archive discovery by Fr. Garcia',
        sim: 0.88,
        side: 'right',
        slot: 0,
      },
      // Direct Vector Hits (sim >= 0.75)
      {
        id: 'schumacher',
        kind: 'vector',
        label: 'Schumacher',
        year: '1991',
        work: 'The Making of a Nation',
        pages: 'pp. 91–105',
        sim: 0.92,
        side: 'left',
        entityId: 'ent-santiago',
        relation: 'cites',
        slot: 0,
      },
      {
        id: 'guerrero',
        kind: 'vector',
        label: 'Guerrero',
        year: '1963',
        work: 'The First Filipino',
        pages: 'pp. 420–445',
        sim: 0.86,
        side: 'left',
        entityId: 'ent-santiago',
        relation: 'cites',
        slot: 1,
      },
      {
        id: 'pascual',
        kind: 'vector',
        label: 'Pascual',
        year: '1950',
        work: 'Rizal Beyond the Grave',
        pages: 'pp. 12–68',
        sim: 0.90,
        side: 'right',
        entityId: 'ent-manuscript',
        relation: 'disputes',
        slot: 0,
      },
      // 2-Hop GraphRAG Rescues (raw cosine < 0.75, reached via KG entity traversal)
      {
        id: 'balaguer',
        kind: 'graph',
        label: 'Fr. Balaguer',
        year: '1896',
        work: 'Fort Santiago Eyewitness Affidavit',
        pages: 'fol. 3–6',
        sim: 0.68,
        side: 'left',
        entityId: 'ent-santiago',
        relation: 'witnessed',
        slot: 2,
      },
      {
        id: 'palma',
        kind: 'graph',
        label: 'Palma',
        year: '1949',
        work: 'The Pride of the Malay Race',
        pages: 'pp. 351–364',
        sim: 0.66,
        side: 'right',
        entityId: 'ent-manuscript',
        relation: 'disputes',
        slot: 1,
      },
      {
        id: 'hessel',
        kind: 'graph',
        label: 'Hessel',
        year: '1965',
        work: 'Note on the Retraction Debate',
        pages: 'pp. 168–183',
        sim: 0.63,
        side: 'right',
        entityId: 'ent-manuscript',
        relation: 'analyzes',
        slot: 2,
      },
      // Unrelated corpus fragments (< 0.75, unlinked -> Withheld)
      {
        id: 'noise-malolos',
        kind: 'noise',
        label: 'Malolos Draft',
        year: '1898',
        work: 'Constitutional Committee Minutes',
        sim: 0.34,
        side: 'noise',
        slot: 0,
      },
      {
        id: 'noise-cavite',
        kind: 'noise',
        label: 'Cavite Mutiny',
        year: '1872',
        work: 'Izquierdo Archival Report',
        sim: 0.42,
        side: 'noise',
        slot: 1,
      },
      {
        id: 'noise-biak',
        kind: 'noise',
        label: 'Biak-na-Bato',
        year: '1897',
        work: 'Truce Correspondence',
        sim: 0.28,
        side: 'noise',
        slot: 2,
      },
      {
        id: 'noise-solidaridad',
        kind: 'noise',
        label: 'La Solidaridad',
        year: '1891',
        work: 'Madrid Editorial Ledger',
        sim: 0.51,
        side: 'noise',
        slot: 3,
      },
      {
        id: 'noise-dapitan',
        kind: 'noise',
        label: 'Dapitan Letters',
        year: '1894',
        work: 'Botanical Field Notes',
        sim: 0.47,
        side: 'noise',
        slot: 4,
      },
      {
        id: 'noise-noli',
        kind: 'noise',
        label: 'Berlin Press',
        year: '1887',
        work: 'Printing Invoice Ledger',
        sim: 0.24,
        side: 'noise',
        slot: 5,
      },
    ],
  },
  tejeros: {
    id: 'tejeros',
    shortLabel: 'Tejeros (1897)',
    queryLabel: 'Tejeros, 1897',
    question: 'Was the 1897 Tejeros Convention election marred by ballot fraud?',
    leftTradition: 'Ballot fraud',
    rightTradition: 'Factional split',
    nodes: [
      {
        id: 'ent-ballots',
        kind: 'entity',
        label: 'Pre-filled Ballots',
        work: 'KG Entity · Magdiwang delegate irregularity claim',
        sim: 0.89,
        side: 'left',
        slot: 0,
      },
      {
        id: 'ent-tirona',
        kind: 'entity',
        label: 'Tirona Protest',
        work: 'KG Entity · Public challenge to Bonifacio’s credentials',
        sim: 0.87,
        side: 'right',
        slot: 0,
      },
      // Direct Vector Hits (sim >= 0.75)
      {
        id: 'alvarez',
        kind: 'vector',
        label: 'Alvarez',
        year: '1992',
        work: 'The Katipunan and the Revolution',
        pages: 'pp. 82–89',
        sim: 0.91,
        side: 'left',
        entityId: 'ent-ballots',
        relation: 'witnessed',
        slot: 0,
      },
      {
        id: 'ricarte',
        kind: 'vector',
        label: 'Ricarte',
        year: '1963',
        work: 'Memoirs of General Artemio Ricarte',
        pages: 'pp. 35–43',
        sim: 0.86,
        side: 'left',
        entityId: 'ent-ballots',
        relation: 'witnessed',
        slot: 1,
      },
      {
        id: 'agoncillo',
        kind: 'vector',
        label: 'Agoncillo',
        year: '1956',
        work: 'The Revolt of the Masses',
        pages: 'pp. 206–218',
        sim: 0.94,
        side: 'right',
        entityId: 'ent-tirona',
        relation: 'analyzes',
        slot: 0,
      },
      // 2-Hop GraphRAG Rescues (raw cosine < 0.75, reached via KG traversal)
      {
        id: 'kalaw',
        kind: 'graph',
        label: 'Kalaw',
        year: '1925',
        work: 'The Philippine Revolution',
        pages: 'pp. 44–51',
        sim: 0.67,
        side: 'left',
        entityId: 'ent-ballots',
        relation: 'cites',
        slot: 2,
      },
      {
        id: 'corpuz',
        kind: 'graph',
        label: 'Corpuz',
        year: '1989',
        work: 'The Roots of the Filipino Nation',
        pages: 'pp. 312–324',
        sim: 0.69,
        side: 'right',
        entityId: 'ent-tirona',
        relation: 'analyzes',
        slot: 1,
      },
      {
        id: 'may',
        kind: 'graph',
        label: 'May',
        year: '1996',
        work: 'Inventing a Hero',
        pages: 'pp. 102–118',
        sim: 0.64,
        side: 'right',
        entityId: 'ent-tirona',
        relation: 'disputes',
        slot: 2,
      },
      // Unrelated corpus fragments (< 0.75, unlinked -> Withheld)
      {
        id: 'noise-malolos',
        kind: 'noise',
        label: 'Malolos Draft',
        year: '1898',
        work: 'Constitutional Committee Minutes',
        sim: 0.48,
        side: 'noise',
        slot: 0,
      },
      {
        id: 'noise-cavite',
        kind: 'noise',
        label: 'Cavite Mutiny',
        year: '1872',
        work: 'Izquierdo Archival Report',
        sim: 0.35,
        side: 'noise',
        slot: 1,
      },
      {
        id: 'noise-biak',
        kind: 'noise',
        label: 'Biak-na-Bato',
        year: '1897',
        work: 'Truce Correspondence',
        sim: 0.56,
        side: 'noise',
        slot: 2,
      },
      {
        id: 'noise-solidaridad',
        kind: 'noise',
        label: 'La Solidaridad',
        year: '1891',
        work: 'Madrid Editorial Ledger',
        sim: 0.29,
        side: 'noise',
        slot: 3,
      },
      {
        id: 'noise-dapitan',
        kind: 'noise',
        label: 'Dapitan Letters',
        year: '1894',
        work: 'Botanical Field Notes',
        sim: 0.27,
        side: 'noise',
        slot: 4,
      },
      {
        id: 'noise-noli',
        kind: 'noise',
        label: 'Berlin Press',
        year: '1887',
        work: 'Printing Invoice Ledger',
        sim: 0.22,
        side: 'noise',
        slot: 5,
      },
    ],
  },
};

const PALETTE = {
  ink: '#2b2521',
  primary: '#593830',
  oxblood: '#9e3f35',
  muted: '#7a6f66',
  border: '#cec0ae',
  parchment: '#f7f2e7',
} as const;

const MODE_OPTIONS: { id: RetrievalMode; label: string }[] = [
  { id: 'hybrid', label: 'Hybrid GraphRAG' },
  { id: 'vector', label: 'Vector only' },
];

const QUERY_KEYS: QueryKey[] = ['rizal', 'tejeros'];

function getThresholdRadius(width: number, height: number): number {
  return Math.min(width * 0.25, height * 0.35, 132);
}

function getTargetPosition(
  node: SimNode,
  qx: number,
  qy: number,
  thresholdR: number,
  width: number,
  height: number,
  mode: RetrievalMode,
  entityPosMap: Map<string, { x: number; y: number }>
): { x: number; y: number } {
  const spec = node.spec;
  if (!spec) return { x: width / 2, y: height / 2 };

  const spreadX = width < 540 ? 1.02 : 1.24;

  // 1. KG Entities sit inside the 0.75 boundary on Left/Right axis
  if (spec.kind === 'entity') {
    const dir = spec.side === 'left' ? -1 : 1;
    return {
      x: qx + dir * thresholdR * 0.56 * spreadX,
      y: qy - thresholdR * 0.06,
    };
  }

  // 2. Direct Vector Hits (>= 0.75) sit inside the cosine ring
  if (spec.kind === 'vector') {
    const dir = spec.side === 'left' ? -1 : 1;
    const angles = spec.side === 'left' ? [-0.62, 0.56] : [-0.46];
    const angle = angles[spec.slot % angles.length];
    const normalized = (1 - spec.sim) / (1 - THRESHOLD);
    const r = thresholdR * (0.52 + normalized * 0.32);
    return {
      x: qx + dir * Math.cos(angle) * r * spreadX,
      y: qy + Math.sin(angle) * r * 0.96,
    };
  }

  // 3. 2-Hop GraphRAG sources:
  //    In Hybrid mode -> anchored in the outer 2-hop KG ring tethered to their Entity diamond
  //    In Vector-only mode -> drift further outside, unlinked and missed
  if (spec.kind === 'graph') {
    const dir = spec.side === 'left' ? -1 : 1;
    const entityPos = spec.entityId ? entityPosMap.get(spec.entityId) : undefined;

    if (mode === 'hybrid' && entityPos) {
      const hopAngles = spec.side === 'left' ? [0.02] : [0.54, -0.58];
      const angle = hopAngles[(spec.slot - (spec.side === 'left' ? 2 : 1) + 4) % hopAngles.length];
      const hopDist = Math.min(thresholdR * 0.92, width * 0.21);
      return {
        x: entityPos.x + dir * Math.cos(angle) * hopDist * (width < 540 ? 0.92 : 1.08),
        y: entityPos.y + Math.sin(angle) * hopDist * 0.92,
      };
    }

    // Vector-only mode: sits outside 0.75 boundary as missed passage
    const missR = thresholdR * 1.32;
    const missAngles = spec.side === 'left' ? [0.12] : [0.48, -0.54];
    const a = missAngles[spec.slot % missAngles.length];
    return {
      x: qx + dir * Math.cos(a) * missR * spreadX,
      y: qy + Math.sin(a) * missR * 0.95,
    };
  }

  // 4. Unrelated corpus noise (< 0.75, unlinked) orbits in outer withheld zone
  const maxRx = Math.max(thresholdR * 1.45, width * 0.45);
  const maxRy = Math.max(thresholdR * 1.15, height * 0.43);
  const rx = Math.min(thresholdR * node.orbitDist * (width < 540 ? 1.12 : 1.46), maxRx);
  const ry = Math.min(thresholdR * node.orbitDist * 0.96, maxRy);
  return {
    x: width / 2 + Math.cos(node.orbitAngle) * rx,
    y: height / 2 + Math.sin(node.orbitAngle) * ry,
  };
}

function buildScenarioNodes(
  width: number,
  height: number,
  queryKey: QueryKey,
  mode: RetrievalMode
): SimNode[] {
  const cx = width / 2;
  const cy = height / 2;
  const thresholdR = getThresholdRadius(width, height);
  const scenario = SCENARIOS[queryKey];

  const queryNode: SimNode = {
    id: 'query',
    kind: 'query',
    x: cx,
    y: cy,
    vx: 0,
    vy: 0,
    orbitAngle: 0,
    orbitSpeed: 0,
    orbitDist: 0,
  };

  const entityPosMap = new Map<string, { x: number; y: number }>();

  const created: SimNode[] = scenario.nodes.map((spec, idx) => {
    const orbitAngle = (idx / scenario.nodes.length) * Math.PI * 2 + 0.4;
    const orbitDist = 1.28 + (idx % 3) * 0.12;
    const temp: SimNode = {
      id: spec.id,
      kind: spec.kind,
      spec,
      x: cx,
      y: cy,
      vx: 0,
      vy: 0,
      orbitAngle,
      orbitSpeed: (idx % 2 === 0 ? 1 : -1) * (0.0014 + (idx % 3) * 0.0004),
      orbitDist,
    };
    const pos = getTargetPosition(temp, cx, cy, thresholdR, width, height, mode, entityPosMap);
    temp.x = pos.x;
    temp.y = pos.y;
    if (spec.kind === 'entity') {
      entityPosMap.set(spec.id, pos);
    }
    return temp;
  });

  return [queryNode, ...created];
}

export default function HeroDemoPreview() {
  const [mode, setMode] = useState<RetrievalMode>('hybrid');
  const [queryKey, setQueryKey] = useState<QueryKey>('rizal');
  const [inspected, setInspected] = useState<Inspected>(null);

  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const modeFlipRef = useRef<ReturnType<typeof Flip.getState> | null>(null);
  const queryFlipRef = useRef<ReturnType<typeof Flip.getState> | null>(null);

  // Mutable simulation state (read only inside effects/handlers)
  const nodesRef = useRef<SimNode[]>([]);
  const sizeRef = useRef({ width: 920, height: 390, dpr: 1 });
  const modeRef = useRef<RetrievalMode>('hybrid');
  const queryKeyRef = useRef<QueryKey>('rizal');
  const dragNodeRef = useRef<SimNode | null>(null);
  const hoverIdRef = useRef<string | null>(null);
  const selectedIdRef = useRef<string | null>(null);
  const isVisibleRef = useRef(true);
  const fontsRef = useRef({ mono: 'ui-monospace, monospace', serif: 'Georgia, serif' });

  // GSAP-animated retrieval choreography scalars
  const animRef = useRef({
    pulseProgress: 1,
    pulseAlpha: 0,
    hopProgress: 1, // 0 -> 1 draws 2-hop KG edges + fades entities in
    signalPhase: 0, // continuous 0..1 ink bead traversal along active hops
  });

  const scenario = SCENARIOS[queryKey];

  const runRetrievalSequence = useCallback((nextMode: RetrievalMode, impulse = 2.6) => {
    const nodes = nodesRef.current;
    const q = nodes[0];
    if (q) {
      for (let i = 1; i < nodes.length; i++) {
        const n = nodes[i];
        const dx = n.x - q.x;
        const dy = n.y - q.y;
        const dist = Math.hypot(dx, dy) || 1;
        const dir = n.kind === 'vector' || n.kind === 'entity' ? -0.45 : 0.75;
        n.vx += (dx / dist) * impulse * dir;
        n.vy += (dy / dist) * impulse * dir;
      }
    }

    const anim = animRef.current;
    gsap.killTweensOf(anim);

    if (nextMode === 'hybrid') {
      anim.pulseProgress = 0;
      anim.pulseAlpha = 0.55;
      anim.hopProgress = 0;
      const tl = gsap.timeline();
      tl.to(
        anim,
        {
          pulseProgress: 1,
          pulseAlpha: 0,
          duration: 0.75,
          ease: 'power2.out',
        },
        0
      ).to(
        anim,
        {
          hopProgress: 1,
          duration: 0.65,
          ease: GSAP_EASE,
        },
        0.26
      );
    } else {
      anim.pulseProgress = 0;
      anim.pulseAlpha = 0.55;
      gsap.to(anim, {
        pulseProgress: 1,
        pulseAlpha: 0,
        hopProgress: 0,
        duration: 0.65,
        ease: 'power2.out',
      });
    }
  }, []);

  // Mode toggle animation (Hybrid GraphRAG <-> Vector only)
  useGSAP(
    () => {
      modeRef.current = mode;

      const mm = gsap.matchMedia();
      mm.add(MOTION_QUERY, () => {
        if (modeFlipRef.current) {
          Flip.from(modeFlipRef.current, {
            duration: 0.24,
            ease: GSAP_EASE,
            targets: '[data-flip-id="hero-mode-pill"]',
          });
          modeFlipRef.current = null;
        }
        runRetrievalSequence(mode, 2.4);
      });

      mm.add('(prefers-reduced-motion: reduce)', () => {
        animRef.current.hopProgress = mode === 'hybrid' ? 1 : 0;
        animRef.current.pulseAlpha = 0;
      });

      return () => {
        modeFlipRef.current = null;
      };
    },
    { scope: containerRef, dependencies: [mode] }
  );

  // Query toggle animation (Rizal 1896 <-> Tejeros 1897)
  useGSAP(
    () => {
      queryKeyRef.current = queryKey;
      const { width, height } = sizeRef.current;

      // Preserve smooth spatial continuity while swapping scenario corpus
      const prevNodes = nodesRef.current;
      const nextNodes = buildScenarioNodes(width, height, queryKey, modeRef.current);
      if (prevNodes.length === nextNodes.length) {
        for (let i = 0; i < nextNodes.length; i++) {
          nextNodes[i].x = prevNodes[i].x;
          nextNodes[i].y = prevNodes[i].y;
          nextNodes[i].vx = prevNodes[i].vx * 0.4;
          nextNodes[i].vy = prevNodes[i].vy * 0.4;
        }
      }
      nodesRef.current = nextNodes;

      const mm = gsap.matchMedia();
      mm.add(MOTION_QUERY, () => {
        if (queryFlipRef.current) {
          Flip.from(queryFlipRef.current, {
            duration: 0.24,
            ease: GSAP_EASE,
            targets: '[data-flip-id="hero-query-pill"]',
          });
          queryFlipRef.current = null;
        }
        runRetrievalSequence(modeRef.current, 3.0);
      });

      return () => {
        queryFlipRef.current = null;
      };
    },
    { scope: containerRef, dependencies: [queryKey] }
  );

  // Main 2D Physics Engine + GSAP Ticker Render Loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const computed = getComputedStyle(document.documentElement);
    const monoVar = computed.getPropertyValue('--font-geist-mono').trim();
    const serifVar = computed.getPropertyValue('--font-serif').trim();
    fontsRef.current = {
      mono: monoVar ? `${monoVar}, ui-monospace, monospace` : 'ui-monospace, monospace',
      serif: serifVar ? `${serifVar}, Georgia, serif` : 'Georgia, serif',
    };

    const reducedMotion = !window.matchMedia(MOTION_QUERY).matches;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const width = Math.max(300, Math.round(rect.width));
      const height = Math.max(300, Math.round(rect.height));
      const dpr = Math.min(window.devicePixelRatio || 1, 2);

      canvas.width = width * dpr;
      canvas.height = height * dpr;
      sizeRef.current = { width, height, dpr };

      if (nodesRef.current.length === 0) {
        nodesRef.current = buildScenarioNodes(width, height, queryKeyRef.current, modeRef.current);
      } else {
        nodesRef.current[0].x = width / 2;
        nodesRef.current[0].y = height / 2;
      }
    };

    resize();

    const stepPhysics = (dt: number) => {
      const nodes = nodesRef.current;
      if (nodes.length === 0) return;

      const { width, height } = sizeRef.current;
      const cx = width / 2;
      const cy = height / 2;
      const thresholdR = getThresholdRadius(width, height);
      const activeMode = modeRef.current;
      const q = nodes[0];
      const dragged = dragNodeRef.current;

      // Advance gentle traversal signal phase
      animRef.current.signalPhase = (animRef.current.signalPhase + 0.0065 * dt) % 1;

      // 1. Center spring for Query Node
      if (dragged !== q) {
        q.vx += (cx - q.x) * 0.048 * dt;
        q.vy += (cy - q.y) * 0.048 * dt;
        q.vx *= Math.pow(0.84, dt);
        q.vy *= Math.pow(0.84, dt);
        q.x += q.vx * dt;
        q.y += q.vy * dt;
      }

      // Build current Entity positions so 2-hop Graph nodes spring dynamically to their live Entity
      const entityPosMap = new Map<string, { x: number; y: number }>();
      for (let i = 1; i < nodes.length; i++) {
        if (nodes[i].kind === 'entity') {
          entityPosMap.set(nodes[i].id, { x: nodes[i].x, y: nodes[i].y });
        }
      }

      // 2. Per-node spring & boundary forces
      for (let i = 1; i < nodes.length; i++) {
        const n = nodes[i];
        const spec = n.spec;
        if (!spec) continue;

        if (n.kind === 'noise') {
          n.orbitAngle += n.orbitSpeed * dt;
        }

        if (dragged === n) {
          // Coupled elastic tug on Query or parent Entity when user drags a connected node
          if (n.kind === 'vector' || n.kind === 'entity') {
            q.vx += (n.x - q.x) * 0.0025 * dt;
            q.vy += (n.y - q.y) * 0.0025 * dt;
          } else if (n.kind === 'graph' && activeMode === 'hybrid' && spec.entityId) {
            const parent = nodes.find((item) => item.id === spec.entityId);
            if (parent) {
              parent.vx += (n.x - parent.x) * 0.004 * dt;
              parent.vy += (n.y - parent.y) * 0.004 * dt;
            }
          }
          continue;
        }

        const target = getTargetPosition(
          n,
          q.x,
          q.y,
          thresholdR,
          width,
          height,
          activeMode,
          entityPosMap
        );

        const isActiveInMode =
          n.kind === 'vector' ||
          (activeMode === 'hybrid' && (n.kind === 'entity' || n.kind === 'graph'));

        const springK = isActiveInMode ? 0.058 : 0.02;
        const damping = isActiveInMode ? 0.82 : 0.89;

        n.vx += (target.x - n.x) * springK * dt;
        n.vy += (target.y - n.y) * springK * dt;

        // Radial boundary enforcement:
        // - Vector & Entity stay inside >= 0.75 ring
        // - Noise (and Graph nodes in Vector-only mode) repel strictly outside >= 0.75 ring
        const dxq = n.x - q.x;
        const dyq = n.y - q.y;
        const distQ = Math.hypot(dxq, dyq) || 1;

        if (n.kind === 'noise' || (n.kind === 'graph' && activeMode === 'vector')) {
          const minOuter = thresholdR + 24;
          if (distQ < minOuter) {
            const push = (minOuter - distQ) * 0.1 * dt;
            n.vx += (dxq / distQ) * push;
            n.vy += (dyq / distQ) * push;
          }
        } else if (n.kind === 'graph' && activeMode === 'hybrid') {
          // 2-hop KG nodes clearly sit outside the 0.75 cosine boundary (showing they were rescued by graph hops, not vector!)
          const minHopOuter = thresholdR + 18;
          if (distQ < minHopOuter) {
            const push = (minHopOuter - distQ) * 0.07 * dt;
            n.vx += (dxq / distQ) * push;
            n.vy += (dyq / distQ) * push;
          }
        } else if (n.kind === 'vector' || n.kind === 'entity') {
          const maxInner = thresholdR - 14;
          if (distQ > maxInner) {
            const pull = (distQ - maxInner) * 0.065 * dt;
            n.vx -= (dxq / distQ) * pull;
            n.vy -= (dyq / distQ) * pull;
          }
        }

        n.vx *= Math.pow(damping, dt);
        n.vy *= Math.pow(damping, dt);
        n.x += n.vx * dt;
        n.y += n.vy * dt;

        // Viewport margin clamping so labels never clip off edge
        const padX = n.kind === 'noise' ? 20 : 54;
        const padY = 26;
        if (n.x < padX) {
          n.x = padX;
          n.vx *= -0.4;
        } else if (n.x > width - padX) {
          n.x = width - padX;
          n.vx *= -0.4;
        }
        if (n.y < padY) {
          n.y = padY;
          n.vy *= -0.4;
        } else if (n.y > height - padY) {
          n.y = height - padY;
          n.vy *= -0.4;
        }
      }

      // 3. Pairwise soft repulsion to keep labels clean
      for (let i = 1; i < nodes.length; i++) {
        for (let j = i + 1; j < nodes.length; j++) {
          const a = nodes[i];
          const b = nodes[j];
          const bothLabeled = a.kind !== 'noise' && b.kind !== 'noise';
          const minSep = bothLabeled ? 54 : 24;
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const d = Math.hypot(dx, dy) || 0.1;
          if (d < minSep) {
            const force = ((minSep - d) / minSep) * 0.52 * dt;
            const fx = (dx / d) * force;
            const fy = (dy / d) * force;
            if (dragged !== a) {
              a.vx -= fx;
              a.vy -= fy;
            }
            if (dragged !== b) {
              b.vx += fx;
              b.vy += fy;
            }
          }
        }
      }
    };

    const drawDiamond = (x: number, y: number, r: number) => {
      ctx.beginPath();
      ctx.moveTo(x, y - r);
      ctx.lineTo(x + r, y);
      ctx.lineTo(x, y + r);
      ctx.lineTo(x - r, y);
      ctx.closePath();
    };

    const drawPartialSegment = (
      x1: number,
      y1: number,
      x2: number,
      y2: number,
      progress: number
    ) => {
      const p = Math.max(0, Math.min(1, progress));
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x1 + (x2 - x1) * p, y1 + (y2 - y1) * p);
      ctx.stroke();
    };

    const draw = () => {
      const nodes = nodesRef.current;
      if (nodes.length === 0) return;

      const { width, height, dpr } = sizeRef.current;
      const thresholdR = getThresholdRadius(width, height);
      const q = nodes[0];
      const activeMode = modeRef.current;
      const hopP = animRef.current.hopProgress;
      const sigP = animRef.current.signalPhase;
      const activeId = dragNodeRef.current?.id ?? hoverIdRef.current ?? selectedIdRef.current;
      const sc = SCENARIOS[queryKeyRef.current];
      const { mono, serif } = fontsRef.current;

      const nodeById = new Map<string, SimNode>();
      for (const n of nodes) nodeById.set(n.id, n);

      const entities = nodes.filter((n) => n.kind === 'entity');
      const vectorNodes = nodes.filter((n) => n.kind === 'vector');
      const graphNodes = nodes.filter((n) => n.kind === 'graph');
      const noiseNodes = nodes.filter((n) => n.kind === 'noise');

      // Determine highlighted path set when hovering/dragging/selecting a node
      const litIds = new Set<string>();
      if (activeId) {
        litIds.add(activeId);
        litIds.add('query');
        const activeNode = nodeById.get(activeId);
        if (activeNode?.spec?.entityId && activeMode === 'hybrid') {
          litIds.add(activeNode.spec.entityId);
        }
        if (activeNode?.kind === 'entity') {
          for (const n of nodes) {
            if (n.spec?.entityId === activeNode.id) litIds.add(n.id);
          }
        }
      }

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, width, height);

      // 1. Minimal archival plate registration corner ticks
      ctx.strokeStyle = 'rgba(122, 111, 102, 0.3)';
      ctx.lineWidth = 1;
      const tick = 8;
      const m = 4;
      for (const [x, y, sx, sy] of [
        [m, m, 1, 1],
        [width - m, m, -1, 1],
        [m, height - m, 1, -1],
        [width - m, height - m, -1, -1],
      ]) {
        ctx.beginPath();
        ctx.moveTo(x, y + sy * tick);
        ctx.lineTo(x, y);
        ctx.lineTo(x + sx * tick, y);
        ctx.stroke();
      }

      // 2. Outer 2-Hop KG Zone ring (visible in Hybrid mode)
      if (hopP > 0.02) {
        const kgRingR = Math.min(thresholdR * 1.66, height * 0.45);
        ctx.save();
        ctx.beginPath();
        ctx.arc(q.x, q.y, kgRingR, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(89, 56, 48, ${(0.14 * hopP).toFixed(3)})`;
        ctx.lineWidth = 1;
        ctx.setLineDash([2, 6]);
        ctx.stroke();
        ctx.restore();
      }

      // 3. Vector Cosine >= 0.75 Threshold Ring
      ctx.save();
      ctx.beginPath();
      ctx.arc(q.x, q.y, thresholdR, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(239, 232, 216, 0.34)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(89, 56, 48, 0.36)';
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 4]);
      ctx.stroke();
      ctx.restore();

      // Ring typography
      ctx.font = `500 10px ${mono}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.fillStyle = 'rgba(89, 56, 48, 0.72)';
      ctx.fillText('VECTOR COSINE ≥ 0.75', q.x, q.y - thresholdR - 7);

      ctx.textBaseline = 'top';
      ctx.fillStyle = 'rgba(122, 111, 102, 0.68)';
      ctx.fillText(
        activeMode === 'hybrid'
          ? '2-HOP KG REACH · UNLINKED WITHHELD'
          : 'OUTSIDE 0.75 · MISSED BY VECTOR ONLY',
        q.x,
        Math.min(height - 15, q.y + thresholdR + 9)
      );

      // 4. GSAP Cosine Pulse Ring
      if (animRef.current.pulseAlpha > 0.01) {
        const pr = 10 + animRef.current.pulseProgress * (thresholdR * 1.55);
        ctx.beginPath();
        ctx.arc(q.x, q.y, pr, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(89, 56, 48, ${animRef.current.pulseAlpha.toFixed(3)})`;
        ctx.lineWidth = 1.25;
        ctx.stroke();
      }

      // 5. Subtle scholarly tradition labels (Hybrid mode)
      if (hopP > 0.05) {
        ctx.save();
        ctx.globalAlpha = hopP;
        ctx.font = `italic 12px ${serif}`;
        ctx.textBaseline = 'middle';
        const isNarrow = width < 540;
        const tradOffset = isNarrow ? thresholdR * 0.92 : thresholdR + 14;
        const tradY = q.y - thresholdR * (isNarrow ? 0.86 : 0.74);

        ctx.fillStyle = 'rgba(89, 56, 48, 0.78)';
        ctx.textAlign = isNarrow ? 'center' : 'right';
        ctx.fillText(sc.leftTradition, q.x - tradOffset, tradY);

        ctx.fillStyle = 'rgba(158, 63, 53, 0.8)';
        ctx.textAlign = isNarrow ? 'center' : 'left';
        ctx.fillText(sc.rightTradition, q.x + tradOffset, tradY);
        ctx.restore();
      }

      // 6. Direct Vector Similarity Spokes (Query -> Vector Hits)
      for (const n of vectorNodes) {
        const isLit = !activeId || litIds.has(n.id);
        const mx = (q.x + n.x) / 2 - n.vy * 1.2;
        const my = (q.y + n.y) / 2 + n.vx * 1.2;

        ctx.beginPath();
        ctx.moveTo(q.x, q.y);
        ctx.quadraticCurveTo(mx, my, n.x, n.y);
        ctx.strokeStyle =
          n.spec?.side === 'left'
            ? isLit
              ? 'rgba(89, 56, 48, 0.45)'
              : 'rgba(89, 56, 48, 0.12)'
            : isLit
              ? 'rgba(158, 63, 53, 0.45)'
              : 'rgba(158, 63, 53, 0.12)';
        ctx.lineWidth = activeId === n.id ? 1.6 : 1;
        ctx.stroke();
      }

      // 7. Hybrid GraphRAG Topology (Hop 1: Query -> Entity; Hop 2: Entity -> Passages; Contradiction Bridge)
      if (hopP > 0.02) {
        const leftEnt = entities.find((e) => e.spec?.side === 'left');
        const rightEnt = entities.find((e) => e.spec?.side === 'right');

        // 7a. Contradicts bridge between Left & Right KG entities
        if (leftEnt && rightEnt) {
          ctx.save();
          ctx.beginPath();
          ctx.moveTo(leftEnt.x, leftEnt.y);
          ctx.quadraticCurveTo(q.x, q.y - 44, rightEnt.x, rightEnt.y);
          ctx.strokeStyle = `rgba(158, 63, 53, ${(0.34 * hopP).toFixed(3)})`;
          ctx.lineWidth = 1.1;
          ctx.setLineDash([3, 4]);
          ctx.stroke();

          ctx.font = `500 9.5px ${mono}`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'bottom';
          ctx.fillStyle = `rgba(158, 63, 53, ${(0.72 * hopP).toFixed(3)})`;
          ctx.fillText('contradicts', q.x, q.y - 26);
          ctx.restore();
        }

        // 7b. Hop 1: Query -> Entity diamonds
        for (const ent of entities) {
          const isLit = !activeId || litIds.has(ent.id);
          ctx.strokeStyle =
            ent.spec?.side === 'left'
              ? `rgba(89, 56, 48, ${((isLit ? 0.65 : 0.16) * hopP).toFixed(3)})`
              : `rgba(158, 63, 53, ${((isLit ? 0.65 : 0.16) * hopP).toFixed(3)})`;
          ctx.lineWidth = isLit && activeId ? 1.6 : 1.25;
          drawPartialSegment(q.x, q.y, ent.x, ent.y, Math.min(1, hopP * 1.8));

          // Quiet moving ink signal bead along Hop 1 (reduced-motion safe)
          if (!reducedMotion && hopP > 0.9 && isLit) {
            const bx = q.x + (ent.x - q.x) * sigP;
            const by = q.y + (ent.y - q.y) * sigP;
            ctx.beginPath();
            ctx.arc(bx, by, 2.1, 0, Math.PI * 2);
            ctx.fillStyle = ent.spec?.side === 'left' ? PALETTE.primary : PALETTE.oxblood;
            ctx.fill();
          }
        }

        // 7c. Hop 2: Entity diamonds -> linked Vector & 2-Hop Graph passages
        const hop2P = Math.max(0, (hopP - 0.25) / 0.75);
        if (hop2P > 0.01) {
          for (const n of [...vectorNodes, ...graphNodes]) {
            if (!n.spec?.entityId) continue;
            const ent = nodeById.get(n.spec.entityId);
            if (!ent) continue;

            const isLit = !activeId || litIds.has(n.id);
            const isGraphRescue = n.kind === 'graph';
            const colorBase = n.spec.side === 'left' ? '89, 56, 48' : '158, 63, 53';
            const alpha = (isLit ? (isGraphRescue ? 0.62 : 0.28) : 0.1) * hop2P;

            ctx.save();
            ctx.strokeStyle = `rgba(${colorBase}, ${alpha.toFixed(3)})`;
            ctx.lineWidth = isLit && activeId === n.id ? 1.7 : isGraphRescue ? 1.25 : 0.9;
            if (isGraphRescue) {
              ctx.setLineDash([5, 3]);
            }
            drawPartialSegment(ent.x, ent.y, n.x, n.y, hop2P);
            ctx.restore();

            // Moving ink bead along Hop 2 for rescued 2-hop KG edges
            if (!reducedMotion && isGraphRescue && hop2P > 0.9 && isLit) {
              const phase2 = (sigP + 0.5) % 1;
              const bx = ent.x + (n.x - ent.x) * phase2;
              const by = ent.y + (n.y - ent.y) * phase2;
              ctx.beginPath();
              ctx.arc(bx, by, 2, 0, Math.PI * 2);
              ctx.fillStyle = n.spec.side === 'left' ? PALETTE.primary : PALETTE.oxblood;
              ctx.fill();
            }

            // Show typed edge relation on hover/selection
            if (activeId && (activeId === n.id || activeId === ent.id) && n.spec.relation && hop2P > 0.8) {
              const rx = (ent.x + n.x) / 2;
              const ry = (ent.y + n.y) / 2 - 5;
              ctx.font = `500 9px ${mono}`;
              ctx.textAlign = 'center';
              ctx.textBaseline = 'bottom';
              ctx.fillStyle = `rgba(${colorBase}, 0.85)`;
              ctx.fillText(n.spec.relation, rx, ry);
            }
          }
        }
      }

      // 8. Draw Noise Nodes (< 0.75, unlinked -> Withheld)
      for (const n of noiseNodes) {
        const isHot = activeId === n.id;
        ctx.beginPath();
        ctx.arc(n.x, n.y, isHot ? 4 : 2.6, 0, Math.PI * 2);
        ctx.fillStyle = isHot ? PALETTE.muted : 'rgba(122, 111, 102, 0.30)';
        ctx.fill();

        if (isHot && n.spec) {
          ctx.beginPath();
          ctx.arc(n.x, n.y, 8, 0, Math.PI * 2);
          ctx.strokeStyle = 'rgba(122, 111, 102, 0.45)';
          ctx.lineWidth = 1;
          ctx.stroke();

          ctx.font = `500 10px ${mono}`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'bottom';
          ctx.fillStyle = PALETTE.muted;
          ctx.fillText(`${n.spec.label} · ${n.spec.sim.toFixed(2)}`, n.x, n.y - 10);
        }
      }

      // 9. Draw 2-Hop GraphRAG Passage Nodes (active in Hybrid, dim/missed in Vector-only)
      for (const n of graphNodes) {
        const spec = n.spec;
        if (!spec) continue;
        const isHot = activeId === n.id;
        const isRescued = activeMode === 'hybrid' && hopP > 0.25;
        const isDimmed = Boolean(activeId) && !litIds.has(n.id);
        const color = spec.side === 'left' ? PALETTE.primary : PALETTE.oxblood;

        if (isHot) {
          ctx.beginPath();
          ctx.arc(n.x, n.y, 11, 0, Math.PI * 2);
          ctx.strokeStyle =
            spec.side === 'left' ? 'rgba(89, 56, 48, 0.35)' : 'rgba(158, 63, 53, 0.35)';
          ctx.lineWidth = 1;
          ctx.stroke();
        }

        // Paper halo
        ctx.beginPath();
        ctx.arc(n.x, n.y, 7, 0, Math.PI * 2);
        ctx.fillStyle = PALETTE.parchment;
        ctx.fill();

        ctx.save();
        ctx.globalAlpha = isRescued ? (isDimmed ? 0.35 : 1) : isHot ? 0.85 : 0.35;

        if (isRescued) {
          // Rescued by 2-hop KG: filled core + subtle ring
          ctx.beginPath();
          ctx.arc(n.x, n.y, isHot ? 5.8 : 4.8, 0, Math.PI * 2);
          ctx.fillStyle = color;
          ctx.fill();
        } else {
          // Missed in Vector-only mode: hollow muted ring
          ctx.beginPath();
          ctx.arc(n.x, n.y, isHot ? 5.2 : 4.2, 0, Math.PI * 2);
          ctx.strokeStyle = PALETTE.muted;
          ctx.lineWidth = 1.25;
          ctx.stroke();
        }

        ctx.font = `500 10.5px ${mono}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        ctx.fillStyle = isRescued ? (isHot ? PALETTE.ink : 'rgba(43, 37, 33, 0.82)') : PALETTE.muted;
        ctx.fillText(spec.label, n.x, n.y + 8);
        ctx.restore();
      }

      // 10. Draw Direct Vector Hit Nodes (>= 0.75)
      for (const n of vectorNodes) {
        const spec = n.spec;
        if (!spec) continue;
        const isHot = activeId === n.id;
        const isDimmed = Boolean(activeId) && !litIds.has(n.id);
        const color = spec.side === 'left' ? PALETTE.primary : PALETTE.oxblood;

        if (isHot) {
          ctx.beginPath();
          ctx.arc(n.x, n.y, 11.5, 0, Math.PI * 2);
          ctx.strokeStyle =
            spec.side === 'left' ? 'rgba(89, 56, 48, 0.35)' : 'rgba(158, 63, 53, 0.35)';
          ctx.lineWidth = 1;
          ctx.stroke();
        }

        ctx.beginPath();
        ctx.arc(n.x, n.y, 7.2, 0, Math.PI * 2);
        ctx.fillStyle = PALETTE.parchment;
        ctx.fill();

        ctx.save();
        ctx.globalAlpha = isDimmed ? 0.38 : 1;
        ctx.beginPath();
        ctx.arc(n.x, n.y, isHot ? 6 : 5, 0, Math.PI * 2);
        ctx.fillStyle = color;
        ctx.fill();

        ctx.font = `500 10.5px ${mono}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        ctx.fillStyle = isHot ? PALETTE.ink : 'rgba(43, 37, 33, 0.86)';
        ctx.fillText(spec.label, n.x, n.y + 8);
        ctx.restore();
      }

      // 11. Draw KG Entity Diamonds (Hybrid mode)
      if (hopP > 0.05) {
        for (const ent of entities) {
          const spec = ent.spec;
          if (!spec) continue;
          const isHot = activeId === ent.id;
          const isDimmed = Boolean(activeId) && !litIds.has(ent.id);
          const color = spec.side === 'left' ? PALETTE.primary : PALETTE.oxblood;

          ctx.save();
          ctx.globalAlpha = hopP * (isDimmed ? 0.35 : 1);

          drawDiamond(ent.x, ent.y, isHot ? 8.5 : 7);
          ctx.fillStyle = PALETTE.parchment;
          ctx.fill();
          ctx.strokeStyle = color;
          ctx.lineWidth = isHot ? 1.8 : 1.4;
          ctx.stroke();

          ctx.font = `600 9.5px ${mono}`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'top';
          ctx.fillStyle = color;
          ctx.fillText(spec.label, ent.x, ent.y + 10);
          ctx.restore();
        }
      }

      // 12. Draw Center Query Node (Double-ring archival crosshair)
      const isQueryHot = activeId === 'query';
      ctx.beginPath();
      ctx.arc(q.x, q.y, isQueryHot ? 13 : 11, 0, Math.PI * 2);
      ctx.fillStyle = PALETTE.parchment;
      ctx.fill();
      ctx.strokeStyle = isQueryHot ? PALETTE.primary : PALETTE.ink;
      ctx.lineWidth = isQueryHot ? 1.8 : 1.4;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(q.x, q.y, 4, 0, Math.PI * 2);
      ctx.fillStyle = PALETTE.ink;
      ctx.fill();

      ctx.font = `500 10.5px ${mono}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillStyle = PALETTE.ink;
      ctx.fillText(sc.queryLabel, q.x, q.y + 15);

      ctx.restore();
    };

    const findHitNode = (x: number, y: number, isTouch: boolean): SimNode | null => {
      const nodes = nodesRef.current;
      const hitR = isTouch ? 26 : 20;
      const activeMode = modeRef.current;
      let best: SimNode | null = null;
      let bestDist = hitR;

      for (const n of nodes) {
        if (n.kind === 'entity' && activeMode === 'vector') continue;
        const d = Math.hypot(n.x - x, n.y - y);
        const r = n.kind === 'query' ? hitR + 4 : n.kind === 'noise' ? hitR - 4 : hitR;
        if (d < r && d < bestDist) {
          bestDist = d;
          best = n;
        }
      }
      return best;
    };

    const syncInspected = (node: SimNode | null) => {
      if (!node || node.kind === 'query' || !node.spec) {
        setInspected(null);
        return;
      }
      const via = node.spec.entityId
        ? SCENARIOS[queryKeyRef.current].nodes.find((s) => s.id === node.spec?.entityId)?.label
        : undefined;
      setInspected({
        id: node.id,
        kind: node.kind,
        label: node.spec.label,
        year: node.spec.year,
        work: node.spec.work,
        pages: node.spec.pages,
        sim: node.spec.sim,
        side: node.spec.side,
        relation: node.spec.relation,
        viaEntity: via,
      });
    };

    const getPoint = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      return { x: e.clientX - rect.left, y: e.clientY - rect.top };
    };

    const onPointerDown = (e: PointerEvent) => {
      const pt = getPoint(e);
      const hit = findHitNode(pt.x, pt.y, e.pointerType === 'touch');
      if (!hit) {
        selectedIdRef.current = null;
        setInspected(null);
        if (reducedMotion) draw();
        return;
      }

      // Only capture pointer when grabbing a node so mobile page scrolling stays free
      e.preventDefault();
      canvas.setPointerCapture(e.pointerId);
      dragNodeRef.current = hit;
      selectedIdRef.current = hit.id;
      syncInspected(hit);
      canvas.style.cursor = 'grabbing';
      if (reducedMotion) draw();
    };

    const onPointerMove = (e: PointerEvent) => {
      const pt = getPoint(e);
      if (dragNodeRef.current) {
        const dragged = dragNodeRef.current;
        const { width, height } = sizeRef.current;
        const nx = Math.max(24, Math.min(width - 24, pt.x));
        const ny = Math.max(24, Math.min(height - 24, pt.y));
        dragged.vx = (nx - dragged.x) * 0.45;
        dragged.vy = (ny - dragged.y) * 0.45;
        dragged.x = nx;
        dragged.y = ny;
        if (reducedMotion) draw();
        return;
      }

      const hit = findHitNode(pt.x, pt.y, false);
      const nextHover = hit?.id ?? null;
      if (nextHover !== hoverIdRef.current) {
        hoverIdRef.current = nextHover;
        canvas.style.cursor = hit ? 'grab' : 'default';
        if (hit) {
          syncInspected(hit);
        } else if (!selectedIdRef.current) {
          setInspected(null);
        }
        if (reducedMotion) draw();
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      if (!dragNodeRef.current) return;
      if (canvas.hasPointerCapture(e.pointerId)) {
        canvas.releasePointerCapture(e.pointerId);
      }
      dragNodeRef.current = null;
      canvas.style.cursor = hoverIdRef.current ? 'grab' : 'default';
    };

    const onPointerLeave = () => {
      if (dragNodeRef.current) return;
      hoverIdRef.current = null;
      canvas.style.cursor = 'default';
      if (!selectedIdRef.current) {
        setInspected(null);
      }
      if (reducedMotion) draw();
    };

    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('pointercancel', onPointerUp);
    canvas.addEventListener('pointerleave', onPointerLeave);

    const resizeObserver = new ResizeObserver(() => {
      resize();
      if (reducedMotion) {
        for (let s = 0; s < 40; s++) stepPhysics(1);
        draw();
      }
    });
    resizeObserver.observe(canvas);

    const intersectionObserver = new IntersectionObserver(
      (entries) => {
        isVisibleRef.current = entries[0]?.isIntersecting ?? true;
      },
      { threshold: 0.05 }
    );
    intersectionObserver.observe(canvas);

    const tick = () => {
      if (!isVisibleRef.current) return;
      const dt = Math.min(gsap.ticker.deltaRatio(60), 2.5);
      stepPhysics(dt);
      draw();
    };

    if (reducedMotion) {
      animRef.current.hopProgress = modeRef.current === 'hybrid' ? 1 : 0;
      for (let s = 0; s < 90; s++) stepPhysics(1);
      draw();
    } else {
      gsap.ticker.add(tick);
    }

    return () => {
      gsap.ticker.remove(tick);
      resizeObserver.disconnect();
      intersectionObserver.disconnect();
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('pointercancel', onPointerUp);
      canvas.removeEventListener('pointerleave', onPointerLeave);
    };
  }, []);

  // Re-settle static equilibrium when toggling mode/query under reduced motion
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || window.matchMedia(MOTION_QUERY).matches) return;
    const { width, height } = sizeRef.current;
    nodesRef.current = buildScenarioNodes(width, height, queryKey, mode);
    animRef.current.hopProgress = mode === 'hybrid' ? 1 : 0;
    canvas.dispatchEvent(new PointerEvent('pointerleave'));
  }, [queryKey, mode]);

  const handleSelectMode = (nextMode: RetrievalMode) => {
    if (nextMode === mode) return;
    const pill = containerRef.current?.querySelector('[data-flip-id="hero-mode-pill"]');
    if (pill) modeFlipRef.current = Flip.getState(pill);
    selectedIdRef.current = null;
    setInspected(null);
    setMode(nextMode);
  };

  const handleSelectQuery = (nextKey: QueryKey) => {
    if (nextKey === queryKey) return;
    const pill = containerRef.current?.querySelector('[data-flip-id="hero-query-pill"]');
    if (pill) queryFlipRef.current = Flip.getState(pill);
    selectedIdRef.current = null;
    setInspected(null);
    setQueryKey(nextKey);
  };

  return (
    <div ref={containerRef} className="w-full text-left font-sans">
      {/* Minimal Top Bar: Retrieval Mode Comparison + Sample Inquiry */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <div
            role="group"
            aria-label="Retrieval architecture mode"
            className="flex items-center gap-0.5 rounded-md border border-border/70 bg-card/60 p-0.5"
          >
            {MODE_OPTIONS.map((opt) => {
              const active = opt.id === mode;
              return (
                <button
                  key={opt.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => handleSelectMode(opt.id)}
                  className={`relative px-2.5 py-0.5 rounded text-[11px] font-mono transition-colors duration-150 cursor-pointer ${
                    active ? 'text-foreground' : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {active && (
                    <span
                      data-flip-id="hero-mode-pill"
                      aria-hidden="true"
                      className="absolute inset-0 rounded bg-background border border-border/70 shadow-2xs"
                    />
                  )}
                  <span className="relative z-10">{opt.label}</span>
                </button>
              );
            })}
          </div>

          <span className="hidden lg:inline text-xs font-serif italic text-muted-foreground truncate max-w-md">
            &ldquo;{scenario.question}&rdquo;
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div
            role="group"
            aria-label="Sample inquiries"
            className="flex items-center gap-0.5 rounded-md border border-border/70 bg-card/60 p-0.5"
          >
            {QUERY_KEYS.map((key) => {
              const selected = key === queryKey;
              return (
                <button
                  key={key}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => handleSelectQuery(key)}
                  className={`relative px-2.5 py-0.5 rounded text-[11px] font-mono tabular-nums transition-colors duration-150 cursor-pointer ${
                    selected ? 'text-foreground' : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {selected && (
                    <span
                      data-flip-id="hero-query-pill"
                      aria-hidden="true"
                      className="absolute inset-0 rounded bg-background border border-border/70 shadow-2xs"
                    />
                  )}
                  <span className="relative z-10">{SCENARIOS[key].shortLabel}</span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => runRetrievalSequence(mode, 3.6)}
            className="text-xs font-mono text-muted-foreground hover:text-foreground border border-border/70 hover:border-foreground/35 bg-background px-2.5 py-1 rounded-md transition-colors duration-150 cursor-pointer active:scale-[0.97]"
          >
            Re-run
          </button>
        </div>
      </div>

      {/* Open-Parchment 2D Physics Canvas */}
      <div className="relative w-full h-85 sm:h-100">
        <canvas
          ref={canvasRef}
          role="img"
          aria-label={
            mode === 'hybrid'
              ? `Hybrid GraphRAG physics diagram for ${scenario.shortLabel}: three direct vector passages pass the 0.75 cosine threshold while two knowledge-graph entities traverse two hops to retrieve three additional primary sources and map competing ${scenario.leftTradition} and ${scenario.rightTradition} positions. Six unrelated passages remain withheld.`
              : `Vector-only RAG physics diagram for ${scenario.shortLabel}: only three passages pass the 0.75 cosine threshold; three related primary sources outside the radius are missed without graph traversal.`
          }
          className="block w-full h-full touch-pan-y select-none"
        />
      </div>

      {/* Single-Line Archival Readout + Compact Key */}
      <div className="pt-3 border-t border-border/50 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
        <div className="font-mono text-muted-foreground tabular-nums truncate">
          {inspected ? (
            inspected.kind === 'entity' ? (
              <span>
                <span className="text-foreground font-medium">◇ {inspected.label}</span> ·{' '}
                {inspected.work}
              </span>
            ) : inspected.kind === 'vector' ? (
              <span>
                <span className="text-foreground font-medium">
                  [{inspected.label}, {inspected.year}]
                </span>{' '}
                · <em>{inspected.work}</em> ({inspected.pages}) · sim{' '}
                <span className="text-primary">{inspected.sim.toFixed(2)}</span> · Vector hit
              </span>
            ) : inspected.kind === 'graph' ? (
              mode === 'hybrid' ? (
                <span>
                  <span className="text-foreground font-medium">
                    [{inspected.label}, {inspected.year}]
                  </span>{' '}
                  · sim {inspected.sim.toFixed(2)} · Rescued via 2-hop KG ({inspected.viaEntity})
                </span>
              ) : (
                <span>
                  <span className="text-foreground/80">
                    [{inspected.label}, {inspected.year}]
                  </span>{' '}
                  · sim {inspected.sim.toFixed(2)} · Missed by Vector only (enable Hybrid GraphRAG)
                </span>
              )
            ) : (
              <span>
                <span className="text-foreground/80">
                  {inspected.label} ({inspected.year})
                </span>{' '}
                · sim {inspected.sim.toFixed(2)} · Withheld (&lt; 0.75, unlinked)
              </span>
            )
          ) : mode === 'hybrid' ? (
            <span>
              ◎ Query · ◇ Entity · ● Grounded — Vector ≥ 0.75 (3) + 2-hop KG (3) · 6 withheld
            </span>
          ) : (
            <span>
              Vector ≥ 0.75 (3) · 3 linked sources missed outside radius · no graph traversal
            </span>
          )}
        </div>

        <Link
          href="/explore"
          className="inline-flex items-center gap-1.5 font-sans font-medium text-foreground hover:text-primary transition-colors duration-150 shrink-0"
        >
          <span>Open full archive</span>
          <HugeiconsIcon icon={ArrowRight01Icon} size={14} />
        </Link>
      </div>
    </div>
  );
}
