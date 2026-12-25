import {
  Activity,
  Cog,
  Database,
  Eye,
  Globe,
  Layers,
  ListOrdered,
  Monitor,
  Network,
  Radio,
  ScrollText,
  Send,
  Server,
  Split,
  SquareFunction,
  Zap,
  type LucideIcon,
} from "lucide-react";
import type { NodeKind } from "@/lib/archline";

export const KIND_ICONS: Record<NodeKind, LucideIcon> = {
  client: Monitor,
  cdn: Globe,
  lb: Split,
  gateway: Network,
  service: Server,
  worker: Cog,
  function: SquareFunction,
  cache: Zap,
  "read-model": Eye,
  queue: ListOrdered,
  "event-store": ScrollText,
  "event-bus": Radio,
  relay: Send,
  database: Database,
  ops: Activity,
};

export const kindIcon = (kind: NodeKind): LucideIcon => KIND_ICONS[kind] ?? Layers;
