import {
  importEventlineDsl,
  decodeDocument as decodeEngineDocument,
  decodeShare as decodeEngineShare,
  type NodeKind,
  type Mode,
  type Persistence,
  type Topology,
  type StoreKind,
  type CacheEngine,
  type Relay,
  type TenancyModel,
  type Fallback,
  type WorkflowStyle,
} from "archline-axi";
import eventline from "eventline-axi/parser";
import twitterPure from "@/examples/twitter-pure.dsl?raw";
import rateLimiter from "@/examples/rate-limiter.dsl?raw";
import paymentWebhook from "@/examples/payment-webhook.dsl?raw";

// What the app uses of the engine. The build fails if the engine stops exporting one of these.
export {
  CACHE_ENGINES,
  CDN_HIT,
  CONSISTENCIES,
  DEFAULT_ARCH,
  DEFAULT_LOAD,
  FALLBACKS,
  GATEWAY_CAPACITY,
  INSTANCE_RPS,
  MAX_INSTANCES,
  MAX_REPLICAS,
  MAX_ZONES,
  MODES,
  PERSISTENCES,
  READ_NODE_RPS,
  RELAYS,
  STORE_KINDS,
  TENANCIES,
  TOPOLOGIES,
  WORKFLOW_STYLES,
  archReferences,
  RULES,
  clearPositions,
  encodeDocument,
  encodeShare,
  failureOf,
  metrics,
  movePosition,
  parseArch,
  project,
  readModelsOf,
  webDocumentStore,
} from "archline-axi";
export type {
  ArchDocument,
  ArchEdge,
  ArchNode,
  Archline,
  CacheEngine,
  CacheInput,
  ComputeTarget,
  Consistency,
  DraftService,
  Failure,
  FailureInput,
  Fallback,
  ImportedDraft,
  Metrics,
  Mode,
  NodeKind,
  Operation,
  OperationInput,
  Persistence,
  Point,
  ReadModel,
  ReadStore,
  Relay,
  Result,
  Rule,
  Runtime,
  Share,
  SourceInfo,
  StoreInput,
  StoreKind,
  StoreSettings,
  Tenancy,
  TenancyModel,
  TimelineEntry,
  Topology,
  View,
  Workflow,
  WorkflowStyle,
} from "archline-axi";
/**
 * The eventline parser, injected wherever the engine translates eventline text (spec 010 FR-006).
 *
 * # Performance & Risk Budget
 * - Tier: P1 (import < 300 ms)
 * - Complexity: O(T) where T = eventline text length, eventline's parse
 * - Cyclomatic Complexity (CC): 1 counted by hand; target <= 12
 * - Branch Coverage: no branches, so 100%; app code is not in the node --test lcov, the app e2e runs it; target >= 80%
 * - CRAP Score: 1.0 computed; threshold <= 15
 * - Caching: none
 */
export const parse = (text: string) => eventline.parse(text);

// Documents hold the model's eventline text, which the decoders translate again (ADR-0020).
export const decodeDocument = (text: string) => decodeEngineDocument(text, { parse });

export const decodeShare = (hash: string) => decodeEngineShare(hash, { parse });

/** Parse eventline text with the eventline-axi parser and turn it into an archline draft. */
export const importEventline = (text: string, name?: string) => importEventlineDsl(text, { parse, name });

export const EXAMPLES = [
  { id: "twitter-pure", label: "twitter-pure", text: twitterPure },
  { id: "rate-limiter", label: "rate-limiter", text: rateLimiter },
  { id: "payment-webhook", label: "payment-webhook", text: paymentWebhook },
];

// Presentation only from here on. Validation rules stay in the engine.
/** What the timeline calls each kind of change. */
export const CHANGE_TITLES: Record<string, string> = {
  "architecture-model-updated": "Model updated",
  "architecture-style-changed": "Communication changed",
  "architecture-persistence-changed": "Persistence changed",
  "architecture-topology-changed": "Topology changed",
  "architecture-services-grouped": "Services grouped",
  "architecture-services-ungrouped": "Grouping removed",
  "architecture-service-scaled": "Instances fixed",
  "architecture-service-scale-reset": "Instances follow the load",
  "architecture-runtime-set": "Runtime changed",
  "architecture-store-set": "Read store changed",
  "architecture-store-removed": "Read store removed",
  "architecture-primary-set": "Store settings changed",
  "architecture-cache-set": "Cache changed",
  "architecture-cdn-set": "CDN changed",
  "architecture-tenancy-set": "Tenancy changed",
  "architecture-default-load-set": "Default load changed",
  "architecture-operation-set": "Operation load changed",
  "architecture-target-set": "Availability target changed",
  "architecture-zones-set": "Zones changed",
  "architecture-responsetime-set": "Response time changed",
  "architecture-failure-set": "Failure handling changed",
  "architecture-deadletter-set": "Dead-letter queue changed",
  "architecture-workflow-set": "Workflow style changed",
  "architecture-undo-set": "Undo step changed",
  "architecture-text-edited": "Arch text edited",
};

export const changeTitle = (name: string) => CHANGE_TITLES[name] ?? name;


export const KIND_LABELS: Record<NodeKind, string> = {
  client: "client",
  cdn: "CDN",
  lb: "load balancer",
  gateway: "API gateway",
  service: "service",
  worker: "worker",
  function: "function",
  cache: "cache",
  "read-model": "read model",
  queue: "queue",
  "event-store": "event store",
  "event-bus": "event bus",
  relay: "outbox relay",
  database: "database",
  ops: "ops",
};

export const MODE_LABELS: Record<Mode, string> = {
  eda: "Event-driven",
  "request-response": "Request-response",
};

export const PERSISTENCE_LABELS: Record<Persistence, string> = {
  "event-sourced": "Event-sourced",
  state: "State-stored",
};

export const TOPOLOGY_LABELS: Record<Topology, string> = {
  monolith: "Monolith",
  microservices: "Microservices",
  serverless: "Serverless",
};

export const STORE_KIND_LABELS: Record<StoreKind, string> = {
  relational: "Relational",
  document: "Document",
  "key-value": "Key-value",
  "wide-column": "Wide-column",
  search: "Search index",
  "in-memory": "In-memory",
  object: "Object storage",
};

export const RELAY_LABELS: Record<Relay, string> = {
  polling: "Polling",
  cdc: "CDC (transaction log)",
};

export const TENANCY_LABELS: Record<TenancyModel, string> = {
  shared: "Shared stores",
  "per-tenant": "A store per tenant",
  hybrid: "Shared, some dedicated",
};

export const FALLBACK_LABELS: Record<Fallback, string> = {
  "fail-closed": "Fail closed: refuse",
  "fail-open": "Fail open: carry on",
  degrades: "Degrade: a lesser answer",
};

export const WORKFLOW_LABELS: Record<WorkflowStyle, string> = {
  choreographed: "Choreographed",
  orchestrated: "Orchestrated",
};

export const CACHE_LABELS: Record<CacheEngine, string> = {
  redis: "Redis",
  memcache: "Memcache",
  bergcache: "Bergcache",
  cache: "Any cache",
};

export const styleLabel = (s: { mode: Mode; persistence: Persistence; topology: Topology }) =>
  `${MODE_LABELS[s.mode]}, ${PERSISTENCE_LABELS[s.persistence].toLowerCase()}, ${TOPOLOGY_LABELS[s.topology].toLowerCase()}`;
