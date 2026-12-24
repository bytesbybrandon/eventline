import { useEffect, useId, useRef } from "react";
import { KIND_LABELS, type ArchEdge, type ArchNode } from "@/lib/archline";
import { kindIcon } from "@/components/archline/KindIcon";
import { useIsMobile } from "@/hooks/use-mobile";

const W = 184;
const H = 64;

export interface DrawnPart {
  node: ArchNode;
  label: string;
  /** How many copies run; more than one is drawn as a stack. */
  count: number;
  /** The letter of the revision that added it. */
  rev: string | null;
  /** Whether a revision cloud is drawn around it. */
  clouded: boolean;
}

// Every part has a fixed place [along the flow, across it], so the drawing fills in around what is already there.
const CELL: Record<string, [number, number]> = {
  client: [0, 1],
  lb: [1, 1],
  health: [1, 2],
  service: [2, 1],
  // Between the API that asks it and the read model that fills it.
  "read-cache": [3, 0],
  queue: [3, 2],
  "read-model": [4, 0],
  "event-store": [4, 1],
  "burst-worker": [4, 2],
  "read-store-replica": [5, 0],
  worker: [5, 1],
  "db-replica": [5, 2],
};
// Two kinds of people using a system stand on either side of the place one would have.
const PAIRED_CLIENTS: [number, number][] = [[0, 0], [0, 2]];
const cellOf = (part: DrawnPart, parts: DrawnPart[]) => {
  const clients = parts.filter((p) => p.node.kind === "client");
  if (clients.length > 1 && clients.includes(part)) return PAIRED_CLIENTS[clients.indexOf(part)];
  return CELL[part.node.role ?? ""] ?? CELL[part.node.kind];
};

// Left to right on wide screens, top to bottom on phones.
const WIDE = { along: 252, across: 118, padX: 44, padY: 40 };
const TALL = { along: 116, across: 220, padX: 18, padY: 34 };

type Place = { x: number; y: number; along: number };

function edgePath(a: Place, b: Place, tall: boolean, spread: number) {
  const [aw, ah] = [W / 2, H / 2];
  const ac = [a.x + aw, a.y + ah];
  const bc = [b.x + aw, b.y + ah];
  const sideways = tall ? a.along === b.along : a.along !== b.along;
  // A line that passes a part on its way turns late, so it goes around that part instead of behind it.
  const [bend, land] = Math.abs(a.along - b.along) > 1 ? [0.9, 0.15] : [0.5, 0.5];
  if (sideways) {
    const s = Math.sign(bc[0] - ac[0]) || 1;
    const x1 = ac[0] + s * aw, x2 = bc[0] - s * (aw + 3), run = x2 - x1;
    return `M${x1} ${ac[1] + spread}C${x1 + run * bend} ${ac[1] + spread} ${x2 - run * land} ${bc[1] + spread} ${x2} ${bc[1] + spread}`;
  }
  const s = Math.sign(bc[1] - ac[1]) || 1;
  const y1 = ac[1] + s * ah, y2 = bc[1] - s * (ah + 3), run = y2 - y1;
  return `M${ac[0] + spread} ${y1}C${ac[0] + spread} ${y1 + run * bend} ${bc[0] + spread} ${y2 - run * land} ${bc[0] + spread} ${y2}`;
}

/** A revision cloud: the scalloped pencil line drawn around whatever a revision changed. */
function cloudPath(pad: number) {
  const w = W + pad * 2, h = H + pad * 2;
  const nx = 11, ny = 5;
  const dx = w / nx, dy = h / ny;
  const arc = (x: number, y: number) => `a${Math.hypot(x, y) * 0.54} ${Math.hypot(x, y) * 0.54} 0 0 1 ${x} ${y}`;
  return `M${-pad} ${-pad}${arc(dx, 0).repeat(nx)}${arc(0, dy).repeat(ny)}${arc(-dx, 0).repeat(nx)}${arc(0, -dy).repeat(ny)}`;
}
const CLOUD = cloudPath(9);

/** A label too long for one line breaks at its last space that fits. */
function linesOf(label: string) {
  const at = label.length > 17 ? label.lastIndexOf(" ", 16) : -1;
  return at > 0 ? [label.slice(0, at), label.slice(at + 1)] : [label];
}

interface Props {
  label: string;
  parts: DrawnPart[];
  edges: ArchEdge[];
  /** How many dots travel each line. */
  dotsOn: (from: string, to: string, edge: ArchEdge) => number;
  /** Whether the dots travel, or stay where they are. */
  moving: boolean;
  /** From this many dots on a line, they are drawn in pencil. */
  crowdedAt?: number;
  /** Cropped to its parts with larger labels, for a figure in a column of text. */
  compact?: boolean;
  testId: string;
}

/** A design as a blueprint. It has to sit on an .al-sheet. */
export function Drawing({ label, parts, edges: allEdges, dotsOn, moving, crowdedAt = Infinity, compact, testId }: Props) {
  const arrow = useId();
  const svg = useRef<SVGSVGElement>(null);
  // After every render, because dots added while paused are only placed on their lines when the time is set.
  useEffect(() => {
    const drawing = svg.current!;
    if (moving) return drawing.unpauseAnimations();
    drawing.pauseAnimations();
    drawing.setCurrentTime(drawing.getCurrentTime());
  });
  const tall = useIsMobile();
  const large = tall || compact;
  const grid = tall ? TALL : WIDE;
  const [stepX, stepY] = tall ? [grid.across, grid.along] : [grid.along, grid.across];
  const at = ([along, across]: [number, number]) => {
    const [col, row] = tall ? [across, along] : [along, across];
    return { x: grid.padX + col * stepX, y: grid.padY + row * stepY, along };
  };
  const places = new Map<string, Place>(parts.map((p) => [p.node.id, at(cellOf(p, parts))]));

  const used = compact ? [...places.values()] : Object.values(CELL).map(at);
  const left = Math.min(...used.map((p) => p.x)) - grid.padX;
  const top = Math.min(...used.map((p) => p.y)) - grid.padY;
  const width = Math.max(...used.map((p) => p.x)) + W + grid.padX - left;
  const height = Math.max(...used.map((p) => p.y)) + H + grid.padY - top;

  const kindAt = new Map(parts.map((p) => [p.node.id, p.node.role ?? p.node.kind]));
  // One line per direction between two parts, however many reasons they have to talk.
  const edges = allEdges.filter(
    (e, i, all) => places.has(e.from) && places.has(e.to) && all.findIndex((x) => x.from === e.from && x.to === e.to) === i,
  );
  const pair = (e: ArchEdge) => [e.from, e.to].sort().join("|");

  return (
    <svg
      ref={svg}
      viewBox={`${left} ${top} ${width} ${height}`}
      role="img"
      aria-label={label}
      className="al-drawing al-fade block h-auto w-full"
      data-testid={testId}
    >
      <defs>
        <marker id={arrow} viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
          <path d="M1 1L9 5L1 9" fill="none" stroke="var(--al-line)" strokeWidth="1.6" />
        </marker>
      </defs>

      {/* Registration marks where nothing is needed yet */}
      {Object.values(CELL).map((cell) => {
        const { x, y } = at(cell);
        return <path key={cell.join("-")} d={`M${x + W / 2 - 7} ${y + H / 2}h14M${x + W / 2} ${y + H / 2 - 7}v14`} className="al-mark" />;
      })}

      {edges.map((e) => {
        const twins = edges.filter((x) => pair(x) === pair(e));
        const d = edgePath(places.get(e.from)!, places.get(e.to)!, tall, (twins.indexOf(e) - (twins.length - 1) / 2) * 18);
        const dots = dotsOn(kindAt.get(e.from) ?? "", kindAt.get(e.to) ?? "", e);
        return (
          <g key={e.id} className="al-fade">
            <path d={d} className="al-wire" strokeDasharray={e.pull ? "6 5" : undefined} markerEnd={`url(#${arrow})`} />
            {Array.from({ length: dots }, (_, i) => (
              <circle
                key={`${dots}-${i}`}
                r={compact ? 5 : 3.2}
                fill={dots >= crowdedAt ? "var(--al-pencil)" : "var(--al-line)"}
                data-testid="flow-dot"
              >
                <animateMotion path={d} dur="2.4s" begin={`${(-2.4 * i) / dots}s`} repeatCount="indefinite" />
              </circle>
            ))}
          </g>
        );
      })}

      {parts.map((p) => {
        const { x, y } = places.get(p.node.id)!;
        const Icon = kindIcon(p.node.kind);
        const kind = KIND_LABELS[p.node.kind];
        const showKind = !large && kind !== p.label.toLowerCase();
        const lines = linesOf(p.label);
        return (
          <g key={p.node.id} transform={`translate(${x} ${y})`} data-part={p.label}>
            <g className={p.rev ? "al-part is-new" : "al-part"}>
              {p.count > 1 &&
                [2, 1].map((i) => <rect key={i} x={i * 6} y={i * -6} width={W} height={H} rx={10} className="al-part-box is-behind" />)}
              <rect width={W} height={H} rx={10} className="al-part-box" />
              {lines.map((line, i) => (
                <text
                  key={line}
                  x={15}
                  y={lines.length > 1 ? 28 + i * 21 : showKind ? 28 : 38}
                  fontSize={large && lines.length === 1 ? 20 : 17}
                  className="al-part-label"
                >
                  {line}
                </text>
              ))}
              {showKind && lines.length === 1 && <text x={15} y={48} className="al-part-kind">{kind}</text>}
              {!tall && <Icon x={W - 29} y={H - 28} width={16} height={16} strokeWidth={1.5} stroke="var(--al-line)" opacity={0.75} />}
            </g>
            {p.clouded && <path d={CLOUD} pathLength={1} className="al-cloud" />}
            {p.rev && (
              <g transform={`translate(${W - 13} -13)`} className="al-fade">
                <path d="M13 0L26 23H0Z" fill="var(--al-pencil)" stroke="var(--al-pencil)" strokeWidth={2} strokeLinejoin="round" />
                <text x={13} y={19.5} textAnchor="middle" fontSize={13} fontWeight={700} fontFamily="var(--font-display)" fill="var(--al-pencil-ink)">
                  {p.rev}
                </text>
              </g>
            )}
          </g>
        );
      })}
    </svg>
  );
}
