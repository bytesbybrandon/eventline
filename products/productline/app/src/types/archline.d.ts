// Type declarations for the archline engine (the workspace package archline, plain JavaScript), adapted from Dyad's
// src/types/archline-engine.d.ts; they stay here until the engine ships its own (spec 010 FR-005).
declare module "archline-axi" {
  export type Mode = "eda" | "request-response";
  export type Persistence = "event-sourced" | "state";
  export type Topology = "monolith" | "microservices" | "serverless";
  export type Runtime = "containers" | "functions";
  export type StoreKind = "relational" | "document" | "key-value" | "wide-column" | "search" | "in-memory" | "object";
  export type CacheEngine = "redis" | "memcache" | "bergcache" | "cache";
  export type NodeKind =
    | "client"
    | "cdn"
    | "lb"
    | "gateway"
    | "service"
    | "worker"
    | "function"
    | "cache"
    | "read-model"
    | "queue"
    | "event-store"
    | "event-bus"
    | "relay"
    | "database"
    | "ops";

  export interface EngineError {
    kind: string;
    code: string;
    message: string;
    details: Record<string, unknown>;
  }
  /** `value` is set when ok is true, `error` when it is false. */
  export type Result<T> = { ok: true; value: T; error?: undefined } | { ok: false; error: EngineError; value?: undefined };

  export interface Point {
    x: number;
    y: number;
  }
  export interface SourceInfo {
    kind: string;
    name: string;
    /** The eventline text as imported; documents save it and translate it again when opened (ADR-0020). */
    text?: string;
  }
  export interface ArchDocument {
    version: number;
    /** The .arch text. Style, groupings and scaling below are what it decides. */
    arch: string;
    mode: Mode;
    persistence: Persistence;
    topology: Topology;
    draft: ({ source: SourceInfo } & Record<string, unknown>) | null;
    positions: Record<string, Point>;
    /** What changed since the model was imported, oldest first; the last 100 changes. */
    history: TimelineEntry[];
    groupings: ServiceGrouping[];
    /** Fixed instance counts by service key (or `og:<grouping id>`); services not listed follow their load. */
    scaling: Record<string, number>;
    /** The availability target of the whole system in percent, such as 99.95. */
    target: number | null;
    /** How many zones the system runs in; null when the text doesn't say. */
    zones: number | null;
    /** Runtimes that differ from what the topology implies, by compute key. */
    compute: Record<string, { on: Runtime; max: number | null }>;
    /** Stores that read models are placed on. */
    stores: ReadStore[];
    /** Settings of the stores services write to: '' for a monolith's, else a service key or `og:<grouping id>`. */
    primaries: Record<string, StoreSettings>;
    /** Caches chosen in the text, by read model key; they win over the model's annotations. */
    caches: Record<string, { engine: CacheEngine | "none"; ttl: string | null }>;
    /** Read models a CDN answers, by key. `hit` is the share of requests it answers, or null for the assumed one. */
    cdn: Record<string, { ttl: string | null; hit: number | null }>;
    /** How tenants' data is kept apart; null for one tenant. */
    tenancy: Tenancy | null;
    /** How each workflow runs, by the lower-case command that starts it. One not listed is choreographed. */
    workflows: Record<string, WorkflowStyle>;
    /** The command that takes back a step; null when the step is meant to stand. */
    undos: { command: string; by: string | null }[];
    /** Where messages go that keep failing. */
    deadLetter: { after: number } | null;
    /** The C, Q and S lines, and the default load and response time of operations without one. */
    operations: { fallback: { scale: Scale | null; slo: { text: string; ms: number | null } | null } | null; lines: unknown[] };
  }
  export type TenancyModel = "shared" | "per-tenant" | "hybrid";
  export interface Tenancy {
    model: TenancyModel;
    /** The field that names the tenant. */
    field: string;
    /** Hybrid only: tenants with stores of their own. */
    dedicated: string[];
  }
  export type WorkflowStyle = "choreographed" | "orchestrated";
  /** A chain of commands across services, found in the model's policies. */
  export interface Workflow {
    /** The command that starts it. */
    name: string;
    style: WorkflowStyle;
    steps: {
      command: string;
      service: string;
      /** What made it run, and which policy or worker reacted; null for the first step. */
      event: string | null;
      by: string | null;
      /** Whether a later step in another service can fail after it. */
      needsUndo: boolean;
      /** The command that takes it back, "none" when it is meant to stand, or null while undecided. */
      undo: string | null;
    }[];
    nodeIds: string[];
  }
  export type Fallback = "degrades" | "fail-open" | "fail-closed";
  /** What an operation does when it fails, as written. */
  export interface Failure {
    onFailure: Fallback | null;
    degradesTo: string | null;
    timeout: string | null;
    limit: string | null;
  }
  /** Partition choice / normal-operation choice (PACELC). */
  export type Consistency = "PA/EL" | "PC/EL" | "PA/EC" | "PC/EC";
  export interface Scale {
    /** As written, such as "2k rps, burst x3". */
    text: string;
    rps: number;
    concurrent: number;
    burst: number;
  }
  export interface Operation {
    /** C: a command, Q: a read model, S: a stream. */
    kind: "C" | "Q" | "S";
    name: string;
    scale: Scale;
    /** Where the load comes from; null while the text has no loads at all. */
    source: "line" | "default" | null;
    /** `inherited` when it comes from the default line. */
    slo: { text: string; ms: number | null; measure: string; inherited?: boolean } | null;
    consistency: Consistency | null;
    options: { name: string; args: string | null }[];
  }
  export interface StoreSettings {
    kind: StoreKind | null;
    /** A field name; 'none' turns off the shard key a primary store gets from the model. */
    shard: string | null;
    replicas: number;
    /** Stores services write to only: how the outbox relay reads it. Null leaves it open. */
    relay?: Relay | null;
  }
  /** Polling queries the outbox table; CDC reads the database's transaction log. */
  export type Relay = "polling" | "cdc";
  export interface ReadStore extends StoreSettings {
    id: string;
    label: string;
    readModels: string[];
  }
  export interface ReadModel {
    key: string;
    label: string;
    params: string[];
    /** From @arch.cache in the eventline model. */
    cache: { engine: CacheEngine; ttl: string | null } | null;
  }
  /** A service, worker or API whose runtime can be chosen. */
  export interface ComputeTarget {
    id: string;
    key: string;
    name: string;
    type: "service" | "worker" | "api";
    on: Runtime;
    max: number | null;
    instances: number;
    fixed: boolean;
    /** Whether a fixed instance count can be set for it. */
    scalable: boolean;
    /** Instances at the peak of its bursts; the same as `instances` without any. */
    ceiling: number;
    /** The load it is sized for, when operations have one. */
    load: string | null;
  }
  export type Share = "store" | "deployment";
  /** Services (draft service keys) that share one store, or are deployed together as one service. */
  export interface ServiceGrouping {
    id: string;
    label: string;
    services: string[];
    share: Share;
  }
  /** A microservice candidate from the eventline draft. */
  export interface DraftService {
    key: string;
    label: string;
    boundaries?: string[];
    commands: string[];
    events: string[];
  }
  export interface ImportedDraft {
    source: SourceInfo;
    draft: unknown;
  }

  export interface ArchNode {
    id: string;
    label: string;
    kind: NodeKind;
    role?: string;
    sourceRefs: string[];
    /** Microservices only: the service's short name and whether its instance count is fixed. */
    short?: string;
    fixed?: boolean;
    /** How many instances it runs, and at the peak of its bursts. */
    instances?: number;
    ceiling?: number;
    /** More about the node than its kind, such as a store's kind and shard key or a function's service. */
    detail?: string;
    storeKind?: StoreKind | null;
    /** Stores services write to only: the key of its settings, and what the model says about sharding. */
    primary?: string;
    shardHint?: string | null;
    /** Whether that hint is the model's @arch.shard or the tenant key. */
    shardHintFrom?: "model" | "tenancy";
    shardFields?: string[];
  }
  /** Points the way the data moves. The tail starts it (a push) unless `pull` says the head does. */
  export interface ArchEdge {
    id: string;
    from: string;
    to: string;
    label: string;
    pull?: boolean;
    /** What happens when an operation it carries fails, a sentence each. */
    guards?: string[];
  }
  export interface ArchGroup {
    id: string;
    kind: "zone" | "boundary" | string;
    label: string;
    sourceRefs?: string[];
  }
  /** One change to the model or the .arch text, as it was when it happened. */
  export interface TimelineEntry {
    id: string;
    at: string;
    /** The event, such as "architecture-target-set". */
    name: string;
    /** How much of the model's text changed; null when `lines` says it all. */
    summary: string | null;
    /** The .arch lines it wrote and took away. */
    lines: { added: string[]; removed: string[] };
    changes: {
      nodesAdded: { id: string; label: string }[];
      nodesRemoved: string[];
      /** Nodes that stayed but read differently, such as with another instance count. */
      nodesChanged: { id: string; from: string; to: string }[];
      edgesAdded: number;
      edgesRemoved: number;
      edgesChanged: number;
      groupsAdded: string[];
      groupsRemoved: string[];
    };
  }
  export interface View {
    mode: Mode;
    persistence: Persistence;
    topology: Topology;
    nodes: ArchNode[];
    edges: ArchEdge[];
    groups: ArchGroup[];
    compute: ComputeTarget[];
    operations: Operation[];
    /** Whether sizes come from the load of each operation. */
    sized: boolean;
    timeline: TimelineEntry[];
    workflows: Workflow[];
    sources: SourceInfo[];
  }
  export interface Metrics {
    /** The traffic the design is sized for, as text. */
    traffic: string;
    /** The response time of the whole system, as text. */
    responseTime: string | null;
    availability: number;
    burst: string | null;
    zones: number;
    services: number;
    replicas: number;
    hasCache: boolean;
    hasQueue: boolean;
    components: number;
  }
  export interface Diagnostic {
    severity: "error" | "warn" | "info";
    namespace: string;
    /** Without its namespace; everything the parser reports is `parse`. */
    rule: string;
    tier: "invariant" | "core" | "extension";
    message: string;
    source: { file: string | null; line: number | null; endLine: number | null };
  }
  export interface ArchParse {
    ok: boolean;
    diagnostics: Diagnostic[];
  }
  /** `storeId` names the store being changed; leave it out for a new one. */
  export type StoreInput = StoreSettings & { storeId?: string; label: string; readModels: string[] };
  /** A null engine follows the model's annotation; 'none' turns the cache off. */
  export type CacheInput = { readModel: string; engine: CacheEngine | "none" | null; ttl: string | null };

  /** An empty load goes back to the default. */
  export type OperationInput = { kind: "C" | "Q"; operation: string; scale: string; consistency: Consistency | null };

  export type FailureInput = { kind: "C" | "Q"; operation: string } & Failure;

  export interface Archline {
    initialState(): ArchDocument;
    importDraft(doc: ArchDocument, imported: ImportedDraft): Result<ArchDocument>;
    updateModel(doc: ArchDocument, imported: ImportedDraft): Result<ArchDocument>;
    changeStyle(doc: ArchDocument, mode: Mode): Result<ArchDocument>;
    changePersistence(doc: ArchDocument, persistence: Persistence): Result<ArchDocument>;
    changeTopology(doc: ArchDocument, topology: Topology): Result<ArchDocument>;
    groupServices(doc: ArchDocument, grouping: { label: string; services: string[]; share: Share }): Result<ArchDocument>;
    ungroupServices(doc: ArchDocument, groupId: string): Result<ArchDocument>;
    scaleService(doc: ArchDocument, scale: { service: string; instances: number }): Result<ArchDocument>;
    resetServiceScale(doc: ArchDocument, service: string): Result<ArchDocument>;
    setRuntime(doc: ArchDocument, run: { target: string; on: Runtime }): Result<ArchDocument>;
    setStore(doc: ArchDocument, store: StoreInput): Result<ArchDocument>;
    removeStore(doc: ArchDocument, storeId: string): Result<ArchDocument>;
    setPrimary(doc: ArchDocument, primary: StoreSettings & { target: string }): Result<ArchDocument>;
    setCache(doc: ArchDocument, cache: CacheInput): Result<ArchDocument>;
    /** An empty load removes the default. */
    setDefaultLoad(doc: ArchDocument, scale: string): Result<ArchDocument>;
    /** Takes text such as "99.95%"; empty for none. */
    setTarget(doc: ArchDocument, target: string): Result<ArchDocument>;
    setZones(doc: ArchDocument, zones: number | null): Result<ArchDocument>;
    /** Takes text such as "<100ms p99"; empty for none. */
    setResponseTime(doc: ArchDocument, slo: string): Result<ArchDocument>;
    setOperation(doc: ArchDocument, operation: OperationInput): Result<ArchDocument>;
    setCdn(doc: ArchDocument, cdn: { readModel: string; on: boolean; ttl: string | null }): Result<ArchDocument>;
    /** A null model goes back to one tenant. */
    setTenancy(doc: ArchDocument, tenancy: { model: TenancyModel | null; field: string; dedicated: string[] }): Result<ArchDocument>;
    setFailure(doc: ArchDocument, failure: FailureInput): Result<ArchDocument>;
    /** The number of tries, or null for no dead-letter queue. */
    setDeadLetter(doc: ArchDocument, after: number | null): Result<ArchDocument>;
    setWorkflow(doc: ArchDocument, flow: { workflow: string; style: WorkflowStyle }): Result<ArchDocument>;
    setUndo(doc: ArchDocument, undo: { command: string; by: string | null }): Result<ArchDocument>;
    editArch(doc: ArchDocument, text: string): Result<ArchDocument>;
  }

  export const systemClock: { now(): string };
  export const uuidv7Ids: { next(): string };
  export function createArchline(ports: { clock: unknown; ids: unknown }): Archline;
  export function movePosition(doc: ArchDocument, nodeId: string, xy: Point): ArchDocument;
  export function clearPositions(doc: ArchDocument): ArchDocument;
  export function project(doc: ArchDocument): View;
  export function metrics(doc: ArchDocument, view?: View): Metrics;
  export const MODES: Mode[];
  export const PERSISTENCES: Persistence[];
  export const TOPOLOGIES: Topology[];
  export const SHARES: Share[];
  export const MAX_INSTANCES: number;
  export const DOC_VERSION: number;
  export function importEventlineDsl(
    text: string,
    opts: { parse: (text: string) => unknown; name?: string },
  ): Result<ImportedDraft>;
  /** The eventline parser the decoders need to translate a saved model again. */
  export interface ParseOptions {
    parse?: (text: string) => unknown;
  }
  type Encodable = Pick<ArchDocument, "version" | "arch" | "draft" | "positions"> & { history?: TimelineEntry[] | null };
  /** The saved shape: { version, arch, source, positions, history }. */
  export function encodeDocument(doc: Encodable): string;
  export function encodeShare(doc: Encodable): string;
  export function decodeShare(hash: string, options?: ParseOptions): Result<ArchDocument>;
  export function decodeDocument(text: string, options?: ParseOptions): Result<ArchDocument>;
  export interface DocumentStore {
    /** null when nothing is saved under the key. */
    load(key: string): Result<ArchDocument | null>;
    save(key: string, doc: ArchDocument): Result<null>;
  }
  export function webDocumentStore(getStorage: () => Storage, options?: ParseOptions): DocumentStore;
  export interface ArchReferences {
    services: DraftService[];
    readModels: ReadModel[];
    workers: string[];
    commands: { name: string; dedupe: boolean }[];
    events: string[];
    shards: string[];
    reactions: { event: string; by: string; worker: string; from: string; to: string }[];
    /** Ids written with @id(...) in the model, which .arch text can use as #id. */
    ids: ElementId[];
  }
  export interface ElementId {
    id: string;
    kind: "command" | "read-model" | "service" | "worker" | "event";
    name: string;
  }
  export function archReferences(draft: ArchDocument["draft"]): ArchReferences;
  export function parseArch(text: string, refs?: Partial<ArchReferences>): ArchParse;
  export function readModelsOf(draft: ArchDocument["draft"]): ReadModel[];
  export const STORE_KINDS: StoreKind[];
  export const CACHE_ENGINES: CacheEngine[];
  export const MAX_REPLICAS: number;
  export const RELAYS: Relay[];
  export const DEFAULT_ARCH: string;
  export const CONSISTENCIES: Consistency[];
  export const DEFAULT_LOAD: string;
  export const INSTANCE_RPS: number;
  export const GATEWAY_CAPACITY: number;
  export const READ_NODE_RPS: number;
  /** The share of requests a CDN is assumed to answer. */
  export const CDN_HIT: number;
  export const MAX_ZONES: number;
  export const TENANCIES: TenancyModel[];
  export const FALLBACKS: Fallback[];
  export const MAX_ATTEMPTS: number;
  export function failureOf(operation: Operation): Failure;
  export const WORKFLOW_STYLES: WorkflowStyle[];
  export interface Rule {
    severity: "error" | "warn" | "info";
    category: string;
    title: string;
    why: string;
    fix: string;
  }
  export const RULES: Record<string, Rule>;
}

declare module "eventline-axi/parser" {
  const eventline: { parse(text: string): unknown };
  export default eventline;
}
