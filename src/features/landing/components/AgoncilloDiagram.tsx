'use client';

import { useRef, useState } from 'react';
import { gsap, useGSAP, ScrollTrigger, GSAP_EASE, MOTION_QUERY } from '@/src/lib/gsap';

export type AgoncilloDiagramState = 'none' | 'constraint' | 'contention' | 'citation';

const CAPTIONS: Record<AgoncilloDiagramState, string> = {
  none: 'Every inquiry resolves through verified manuscripts, published historians, and traceable page references.',
  constraint: 'Similarity gate at ≥ 0.75: ungrounded claims are stopped before synthesis. “No document, no history.”',
  contention: 'Tejeros Convention (1897): conflicting accounts from Agoncillo (1956) and Alvarez (1927) stay side by side.',
  citation: 'Each synthesized statement traces down through published monographs to exact folio page numbers.',
};

export default function AgoncilloDiagram({
  activeTab,
}: {
  activeTab: AgoncilloDiagramState;
}) {
  const figureRef = useRef<HTMLElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const [hasEntered, setHasEntered] = useState(false);

  // Gate initial DrawSVG reveal until the plate scrolls into view
  useGSAP(
    () => {
      if (!figureRef.current) return;

      let enteredSync = false;

      const st = ScrollTrigger.create({
        trigger: figureRef.current,
        start: 'top 80%',
        once: true,
        onEnter: () => {
          enteredSync = true;
          setHasEntered(true);
        },
      });

      const mm = gsap.matchMedia();
      mm.add(MOTION_QUERY, () => {
        if (enteredSync) return;
        const paths = svgRef.current?.querySelectorAll<SVGGeometryElement>('[data-draw]');
        const nodes = svgRef.current?.querySelectorAll<SVGGElement>('[data-node]');
        if (paths && paths.length > 0) gsap.set(paths, { drawSVG: '0%' });
        if (nodes && nodes.length > 0) gsap.set(nodes, { opacity: 0 });
      });

      return () => {
        st.kill();
      };
    },
    { scope: figureRef, dependencies: [] }
  );

  // Draw ink strokes when scrolled into view or whenever the user switches plates
  useGSAP(
    () => {
      if (!hasEntered) return;

      const mm = gsap.matchMedia();

      mm.add(MOTION_QUERY, () => {
        const paths = svgRef.current?.querySelectorAll<SVGGeometryElement>('[data-draw]');
        const nodes = svgRef.current?.querySelectorAll<SVGGElement>('[data-node]');

        if (paths && paths.length > 0) {
          gsap.fromTo(
            paths,
            { drawSVG: '0%' },
            {
              drawSVG: '100%',
              duration: 0.6,
              stagger: 0.045,
              ease: GSAP_EASE,
            }
          );
        }

        if (nodes && nodes.length > 0) {
          gsap.fromTo(
            nodes,
            { opacity: 0, y: 4 },
            {
              opacity: 1,
              y: 0,
              duration: 0.35,
              stagger: 0.04,
              delay: 0.1,
              ease: GSAP_EASE,
              clearProps: 'transform,opacity',
            }
          );
        }
      });
    },
    { scope: figureRef, dependencies: [activeTab, hasEntered] }
  );

  return (
    <figure
      ref={figureRef}
      className="w-full rounded-xl border border-border/80 bg-card/60 p-5 sm:p-6 flex flex-col gap-4"
    >
      <div className="flex items-center justify-between text-xs font-mono text-muted-foreground border-b border-border/50 pb-3">
        <span>Plate</span>
        <span className="tabular-nums">
          {activeTab === 'constraint'
            ? 'Fig. I · Threshold ≥ 0.75'
            : activeTab === 'contention'
              ? 'Fig. II · Contention bridge'
              : activeTab === 'citation'
                ? 'Fig. III · Citation stem'
                : 'Fig. 0 · Archival map'}
        </span>
      </div>

      <svg
        ref={svgRef}
        key={activeTab}
        viewBox="0 0 520 340"
        className="w-full h-auto"
        role="img"
        aria-label={CAPTIONS[activeTab]}
      >
        {/* Faint ruled ledger lines */}
        <g stroke="#d8cfc0" strokeWidth="0.75" opacity="0.55">
          <line x1="24" y1="68" x2="496" y2="68" />
          <line x1="24" y1="136" x2="496" y2="136" />
          <line x1="24" y1="204" x2="496" y2="204" />
          <line x1="24" y1="272" x2="496" y2="272" />
        </g>

        {activeTab === 'constraint' && (
          <g>
            {/* Gate line */}
            <line
              data-draw
              x1="292"
              y1="32"
              x2="292"
              y2="308"
              stroke="#593830"
              strokeWidth="1.25"
              strokeDasharray="4 4"
            />
            <g data-node>
              <text
                x="292"
                y="24"
                textAnchor="middle"
                fill="#593830"
                className="font-mono"
                fontSize="11"
              >
                Gate · ≥ 0.75
              </text>
            </g>

            {/* Verified source paths crossing the gate */}
            <path
              data-draw
              d="M 140 92 C 208 92, 234 120, 360 120"
              fill="none"
              stroke="#593830"
              strokeWidth="1.5"
            />
            <path
              data-draw
              d="M 140 156 C 208 156, 234 120, 360 120"
              fill="none"
              stroke="#593830"
              strokeWidth="1.5"
            />

            {/* Ungrounded path halted at the gate */}
            <path
              data-draw
              d="M 140 244 L 282 244"
              fill="none"
              stroke="#9e3f35"
              strokeWidth="1.25"
              strokeDasharray="4 4"
            />
            <path
              data-draw
              d="M 276 238 L 288 250 M 288 238 L 276 250"
              fill="none"
              stroke="#9e3f35"
              strokeWidth="1.5"
            />

            {/* Source nodes (left) */}
            <g data-node>
              <circle cx="132" cy="92" r="5" fill="#593830" />
              <text x="120" y="96" textAnchor="end" fill="#2b2521" className="font-sans" fontSize="12">
                Primary text
              </text>
              <text x="120" y="111" textAnchor="end" fill="#6f655d" className="font-mono" fontSize="10">
                score 0.84
              </text>
            </g>

            <g data-node>
              <circle cx="132" cy="156" r="5" fill="#593830" />
              <text x="120" y="160" textAnchor="end" fill="#2b2521" className="font-sans" fontSize="12">
                Historian work
              </text>
              <text x="120" y="175" textAnchor="end" fill="#6f655d" className="font-mono" fontSize="10">
                score 0.79
              </text>
            </g>

            <g data-node>
              <circle cx="132" cy="244" r="4.5" fill="none" stroke="#9e3f35" strokeWidth="1.5" />
              <text x="120" y="248" textAnchor="end" fill="#6f655d" className="font-sans" fontSize="12">
                Unverified claim
              </text>
              <text x="120" y="263" textAnchor="end" fill="#9e3f35" className="font-mono" fontSize="10">
                score 0.41
              </text>
            </g>

            {/* Synthesis node (right) */}
            <g data-node>
              <rect
                x="362"
                y="92"
                width="134"
                height="56"
                rx="8"
                fill="#f7f2e7"
                stroke="#593830"
                strokeWidth="1.25"
              />
              <text x="429" y="116" textAnchor="middle" fill="#2b2521" className="font-serif" fontSize="13">
                Grounded answer
              </text>
              <text x="429" y="133" textAnchor="middle" fill="#6f655d" className="font-mono" fontSize="10">
                cited to page
              </text>
            </g>

            <g data-node>
              <text x="308" y="248" fill="#9e3f35" className="font-mono" fontSize="10.5">
                Withheld · gap logged
              </text>
            </g>
          </g>
        )}

        {activeTab === 'contention' && (
          <g>
            {/* Branches from Tejeros event node */}
            <path
              data-draw
              d="M 260 88 C 260 135, 124 125, 124 184"
              fill="none"
              stroke="#4d6145"
              strokeWidth="1.5"
            />
            <path
              data-draw
              d="M 260 88 C 260 135, 396 125, 396 184"
              fill="none"
              stroke="#9e3f35"
              strokeWidth="1.5"
            />

            {/* Contradicts bridge */}
            <line
              data-draw
              x1="212"
              y1="216"
              x2="308"
              y2="216"
              stroke="#7a6f66"
              strokeWidth="1.25"
              strokeDasharray="4 4"
            />

            {/* Event Node */}
            <g data-node>
              <rect
                x="182"
                y="40"
                width="156"
                height="48"
                rx="8"
                fill="#f7f2e7"
                stroke="#593830"
                strokeWidth="1.25"
              />
              <text x="260" y="61" textAnchor="middle" fill="#2b2521" className="font-serif" fontSize="13">
                Tejeros Convention
              </text>
              <text x="260" y="77" textAnchor="middle" fill="#6f655d" className="font-mono" fontSize="10">
                event · 1897
              </text>
            </g>

            {/* Agoncillo Node */}
            <g data-node>
              <rect
                x="36"
                y="186"
                width="176"
                height="62"
                rx="8"
                fill="#f7f2e7"
                stroke="#4d6145"
                strokeWidth="1.25"
              />
              <text x="124" y="210" textAnchor="middle" fill="#2b2521" className="font-serif" fontSize="13">
                Agoncillo
              </text>
              <text x="124" y="227" textAnchor="middle" fill="#4d6145" className="font-mono" fontSize="10">
                Revolt of the Masses (1956)
              </text>
            </g>

            {/* Alvarez Node */}
            <g data-node>
              <rect
                x="308"
                y="186"
                width="176"
                height="62"
                rx="8"
                fill="#f7f2e7"
                stroke="#9e3f35"
                strokeWidth="1.25"
              />
              <text x="396" y="210" textAnchor="middle" fill="#2b2521" className="font-serif" fontSize="13">
                Alvarez
              </text>
              <text x="396" y="227" textAnchor="middle" fill="#9e3f35" className="font-mono" fontSize="10">
                Memoirs (1927)
              </text>
            </g>

            {/* Bridge Label */}
            <g data-node>
              <rect x="218" y="204" width="84" height="22" rx="4" fill="#f7f2e7" />
              <text x="260" y="219" textAnchor="middle" fill="#6f655d" className="font-mono" fontSize="10">
                contradicts
              </text>
              <text x="260" y="290" textAnchor="middle" fill="#6f655d" className="font-sans" fontSize="11.5">
                Both traditions surfaced without forcing a false consensus
              </text>
            </g>
          </g>
        )}

        {activeTab === 'citation' && (
          <g>
            {/* Central stem */}
            <line
              data-draw
              x1="260"
              y1="88"
              x2="260"
              y2="146"
              stroke="#593830"
              strokeWidth="1.5"
            />
            <line
              data-draw
              x1="96"
              y1="146"
              x2="424"
              y2="146"
              stroke="#593830"
              strokeWidth="1.25"
            />
            <line data-draw x1="96" y1="146" x2="96" y2="200" stroke="#593830" strokeWidth="1.25" />
            <line data-draw x1="260" y1="146" x2="260" y2="200" stroke="#593830" strokeWidth="1.25" />
            <line data-draw x1="424" y1="146" x2="424" y2="200" stroke="#593830" strokeWidth="1.25" />

            {/* Top Claim */}
            <g data-node>
              <rect
                x="166"
                y="38"
                width="188"
                height="50"
                rx="8"
                fill="#f7f2e7"
                stroke="#593830"
                strokeWidth="1.25"
              />
              <text x="260" y="60" textAnchor="middle" fill="#2b2521" className="font-serif" fontSize="13">
                Synthesized statement
              </text>
              <text x="260" y="76" textAnchor="middle" fill="#6f655d" className="font-mono" fontSize="10">
                3 anchored citations
              </text>
            </g>

            {/* Folio page slips */}
            {[
              { x: 30, label: 'Schumacher', year: '1991', page: 'p. 91' },
              { x: 194, label: 'Agoncillo', year: '1956', page: 'p. 112' },
              { x: 358, label: 'Guerrero', year: '1963', page: 'p. 420' },
            ].map((item) => (
              <g key={item.label} data-node>
                <rect
                  x={item.x}
                  y="202"
                  width="132"
                  height="72"
                  rx="6"
                  fill="#f7f2e7"
                  stroke="#b7aa97"
                  strokeWidth="1"
                />
                <text
                  x={item.x + 66}
                  y="228"
                  textAnchor="middle"
                  fill="#2b2521"
                  className="font-serif"
                  fontSize="13"
                >
                  {item.label}
                </text>
                <text
                  x={item.x + 66}
                  y="246"
                  textAnchor="middle"
                  fill="#6f655d"
                  className="font-mono"
                  fontSize="10"
                >
                  {item.year}
                </text>
                <line
                  x1={item.x + 20}
                  y1="256"
                  x2={item.x + 112}
                  y2="256"
                  stroke="#d8cfc0"
                  strokeWidth="0.75"
                />
                <text
                  x={item.x + 66}
                  y="268"
                  textAnchor="middle"
                  fill="#593830"
                  className="font-mono"
                  fontSize="10"
                >
                  [{item.page}]
                </text>
              </g>
            ))}
          </g>
        )}

        {activeTab === 'none' && (
          <g>
            <line data-draw x1="120" y1="100" x2="260" y2="170" stroke="#7a6f66" strokeWidth="1.25" />
            <line data-draw x1="400" y1="100" x2="260" y2="170" stroke="#7a6f66" strokeWidth="1.25" />
            <line data-draw x1="120" y1="244" x2="260" y2="170" stroke="#7a6f66" strokeWidth="1.25" />
            <line data-draw x1="400" y1="244" x2="260" y2="170" stroke="#7a6f66" strokeWidth="1.25" />

            <g data-node>
              <circle cx="260" cy="170" r="8" fill="#593830" />
              <text x="260" y="198" textAnchor="middle" fill="#2b2521" className="font-serif" fontSize="13">
                Inquiry
              </text>
            </g>

            {[
              { cx: 120, cy: 100, label: 'Primary text', anchor: 'middle', dy: -14 },
              { cx: 400, cy: 100, label: 'Historian', anchor: 'middle', dy: -14 },
              { cx: 120, cy: 244, label: 'Contention', anchor: 'middle', dy: 22 },
              { cx: 400, cy: 244, label: 'Citation', anchor: 'middle', dy: 22 },
            ].map((pt) => (
              <g key={pt.label} data-node>
                <circle cx={pt.cx} cy={pt.cy} r="5" fill="#f7f2e7" stroke="#593830" strokeWidth="1.5" />
                <text
                  x={pt.cx}
                  y={pt.cy + pt.dy}
                  textAnchor="middle"
                  fill="#6f655d"
                  className="font-mono"
                  fontSize="11"
                >
                  {pt.label}
                </text>
              </g>
            ))}
          </g>
        )}
      </svg>

      <figcaption className="text-xs font-sans text-muted-foreground leading-relaxed border-t border-border/50 pt-3">
        {CAPTIONS[activeTab]}
      </figcaption>
    </figure>
  );
}
