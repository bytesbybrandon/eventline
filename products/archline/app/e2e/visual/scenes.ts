import { expect, type Page } from "@playwright/test";

// The scenes of the pixel checks (spec 010 FR-018 and the plan's scene table), shared by the Dyad capture and the compare.
// Paths are relative, so the same steps run at Dyad's root and below the archline address.

export const VIEWPORTS = [
  ["desktop", 1440, 900],
  ["phone", 390, 844],
] as const;

export type Viewport = (typeof VIEWPORTS)[number];

export interface Mask {
  /** A CSS selector, the same in both builds. */
  selector: string;
  /** Why this region may differ from Dyad, as listed under Pixel check masks in the spec. */
  reason: string;
}

export interface Scene {
  name: string;
  /** Brings the page to the state captured. */
  open(page: Page, viewport: Viewport): Promise<void>;
  /** Regions masked in the Dyad comparison; the archline reference of the scene pins them. */
  masks: Mask[];
  /** Why only the first screen is compared with Dyad, when content above the fold moves everything below it. */
  firstScreenOnly?: string;
}

// Each mask is listed under Pixel check masks in spec 010, with the spec 009 Appendix B items it shows.
const CANVAS: Mask = { selector: '[data-testid="diagram-scroll"]', reason: "the diagram canvas, with the legend, minimap and zoom bar drawn on it (decision 10)" };
const TRACE_NODES: Mask = { selector: 'section[aria-labelledby="nodes-heading"]', reason: "the Trace panel's node count and list, which hold the engine's nodes" };
const TIMELINE: Mask = {
  // The panel body, not the list: a mask must have the same box in both builds, and the list's height follows its entries.
  selector: "div.overflow-y-auto:has(> [role=tabpanel] [data-testid=timeline])",
  reason: "the Timeline panel body, whose entries list the nodes each change added and removed",
};
const METRICS: Mask = {
  selector: "[data-testid=metrics-panel] dl > div:is(:nth-child(5), :nth-child(7)) dd",
  reason: "the Services and Components counts, which count the engine's nodes",
};
const DRAWING: Mask = { selector: '[data-testid="doc-drawing"]', reason: "the docs drawings (decision 10)" };

const DOCS = ["getting-started", "reading-the-diagram", "loads", "arch-language", "rules"];
const LEFT_TABS = ["Import model", "Arch", "Load", "Services", "Data"];
const RIGHT_TABS = ["Trace", "Timeline", "Metrics"];
// The docs page as the dev server and the production build name it (error-screen.spec.ts).
const DOCS_CODE = /\/pages\/Docs\.tsx|\/assets\/Docs-/;

const phone = (viewport: Viewport) => viewport[0] === "phone";

async function landing(page: Page) {
  await page.goto("./");
  await expect(page.getByTestId("live-drawing")).toBeVisible();
}

async function workspace(page: Page) {
  await page.goto("./app");
  await expect(page.getByTestId("diagram")).toBeVisible();
}

/** Opens the drawer that holds the tab, as a phone needs, and the tab. */
async function openTab(page: Page, viewport: Viewport, tab: string) {
  const left = LEFT_TABS.includes(tab);
  if (phone(viewport)) {
    const toggle = page.getByRole("button", { name: left ? "Show design panel" : "Show trace panel" });
    if (await toggle.isVisible()) await toggle.click();
  }
  await page.getByRole("tab", { name: tab, exact: true }).click();
}

async function twitterPure(page: Page, viewport: Viewport) {
  await workspace(page);
  await openTab(page, viewport, "Import model");
  await page.getByRole("button", { name: "Load", exact: true }).click();
  await page.getByRole("button", { name: "Import model" }).click();
  await expect(page.getByTestId("source-name")).toHaveText("twitter-pure");
  await page.getByRole("radio", { name: "Microservices" }).click();
  await expect(page.getByTestId("style-label")).toContainText(/microservices/i);
}

export const SCENES: Scene[] = [
  { name: "landing", open: landing, masks: [{ selector: '[data-testid="live-drawing"]', reason: "the landing drawing (decision 10)" }] },
  {
    name: "landing-zone",
    open: async (page) => {
      await landing(page);
      await page.getByRole("button", { name: "survive losing a zone" }).click();
      await expect(page.getByRole("button", { name: "survive losing a zone" })).toHaveAttribute("aria-pressed", "true");
    },
    masks: [{ selector: '[data-testid="live-drawing"]', reason: "the landing drawing (decision 10)" }],
  },
  ...DOCS.map((slug) => ({
    name: `docs-${slug}`,
    open: async (page: Page) => {
      await page.goto(`./docs/${slug}`);
      await expect(page.getByTestId("doc-title-block")).toBeVisible();
    },
    masks: ["reading-the-diagram", "loads"].includes(slug) ? [DRAWING] : [],
    firstScreenOnly:
      slug === "rules" ? "the Rules page lists the engine's RULES, and archline's adds rules Dyad lacks, which moves the rest of the page" : undefined,
  })),
  {
    name: "not-found",
    open: async (page) => {
      await landing(page);
      await page.evaluate(() => {
        history.pushState(null, "", "nowhere");
        dispatchEvent(new PopStateEvent("popstate"));
      });
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    },
    masks: [],
  },
  { name: "workspace-baseline", open: workspace, masks: [CANVAS] },
  { name: "workspace-twitter-pure", open: twitterPure, masks: [CANVAS, TRACE_NODES] },
  ...[...LEFT_TABS, ...RIGHT_TABS].map((tab) => ({
    name: `workspace-tab-${tab.toLowerCase().replace(/ /g, "-")}`,
    open: async (page: Page, viewport: Viewport) => {
      await twitterPure(page, viewport);
      await openTab(page, viewport, tab);
    },
    masks: [CANVAS, TRACE_NODES, TIMELINE, METRICS],
  })),
  {
    name: "workspace-statements",
    open: async (page, viewport) => {
      await twitterPure(page, viewport);
      await openTab(page, viewport, "Arch");
      await page.getByTestId("arch-reference-open").click();
      await expect(page.getByTestId("arch-reference")).toBeVisible();
    },
    masks: [CANVAS, TRACE_NODES],
  },
  {
    name: "workspace-share",
    open: async (page, viewport) => {
      // Without a clipboard the app shows the link to copy by hand, every time.
      await page.addInitScript(() => Object.defineProperty(navigator, "clipboard", { value: undefined }));
      await workspace(page);
      if (phone(viewport)) {
        await page.getByRole("button", { name: "Document menu" }).click();
        await page.getByRole("menuitem", { name: "Copy share link" }).click();
      } else {
        await page.getByRole("button", { name: "Share link" }).click();
      }
      await expect(page.getByRole("dialog")).toBeVisible();
    },
    masks: [
      CANVAS,
      { selector: '[data-testid="share-url"]', reason: "the share link, which holds the format 7 document (spec 009 US5) below the archline address (FR-009)" },
    ],
  },
  {
    name: "error-screen",
    open: async (page) => {
      await landing(page);
      await page.route(DOCS_CODE, (route) => route.abort());
      await page.getByRole("link", { name: "Read the docs" }).click();
      await expect(page.getByRole("alert")).toContainText("Something went wrong.");
    },
    masks: [],
  },
];
