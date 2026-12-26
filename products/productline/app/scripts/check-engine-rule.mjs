// Spec 013 FR-004 and spec 071 FR-011: lint fails when a file imports a package it must reach through an adapter.
// One sample per group of files in eslint.config.js, each with the reports it must give, line by line.
import { ESLint } from "eslint";

const SAMPLES = [
  {
    filePath: "src/components/KeptRuleCheck.tsx",
    text: 'import complete from "eventline-app/complete";\nimport editing from "../../../../eventline/site/app/editing.js";\nexport const A = () => String([complete, editing]);\n',
    expected: ["1 eventline-app", "2 eventline-app"],
  },
  {
    filePath: "src/components/EngineRuleCheck.tsx",
    text: 'import { project } from "archline-axi";\nimport { turnOn } from "productline-project";\nimport { projectStore } from "@/lib/project-store";\nimport { frontline } from "frontline-axi";\nexport const A = () => String([project, turnOn, projectStore, frontline]);\n',
    expected: ["1 archline-axi", "2 productline-project", "3 @/lib/project-store", "4 frontline-axi"],
  },
  {
    filePath: "src/hooks/engine-rule-check.ts",
    text: 'import { project } from "archline-axi";\nimport { turnOn } from "productline-project";\nexport const a = [project, turnOn];\n',
    expected: ["1 archline-axi", "2 productline-project"],
  },
  {
    filePath: "src/lib/archline.ts",
    text: 'import { project } from "archline-axi";\nimport { turnOn } from "productline-project";\nexport const a = [project, turnOn];\n',
    expected: ["2 productline-project"],
  },
  {
    filePath: "src/lib/frontline.ts",
    text: 'import { project } from "archline-axi";\nimport { turnOn } from "productline-project";\nimport { frontline } from "frontline-axi";\nexport const a = [project, turnOn, frontline];\n',
    expected: ["1 archline-axi", "2 productline-project"],
  },
  {
    filePath: "src/lib/project.ts",
    text: 'import { project } from "archline-axi";\nimport { turnOn } from "productline-project";\nexport const a = [project, turnOn];\n',
    expected: ["1 archline-axi"],
  },
  // spec 078 FR-002: eventline's whole engine, imported at once anywhere but in frontline's adapter, or loaded outside its own.
  {
    filePath: "src/components/DrawingRuleCheck.tsx",
    text: 'import eventline from "eventline-axi";\nexport const A = () => String([eventline, import("eventline-axi"), import("archline-axi"),\nimport("eventline-app/complete")]);\n',
    expected: ["1 eventline-axi", "2 import()", "2 import()", "3 import()"],
  },
  {
    filePath: "src/hooks/drawing-rule-check.ts",
    text: 'export const load = () => import("eventline-axi");\n',
    expected: ["1 import()"],
  },
  {
    filePath: "src/lib/eventline-app.ts",
    text: 'import eventline from "eventline-axi";\nexport const load = () => [eventline, import("eventline-axi")];\nexport const other = () => import("archline-axi");\n',
    expected: ["1 eventline-axi", "3 import()"],
  },
];
const NAMES = ["archline-axi", "productline-project", "@/lib/project-store", "eventline-app", "frontline-axi", "eventline-axi"];

const eslint = new ESLint();
let failed = false;
for (const { filePath, text, expected } of SAMPLES) {
  const [result] = await eslint.lintText(text, { filePath });
  const got = result.messages
    .filter((m) => m.ruleId === "no-restricted-imports" || m.message.startsWith("Load an engine"))
    .map((m) => `${m.line} ${m.ruleId === "no-restricted-syntax" ? "import()" : (NAMES.find((name) => m.message.startsWith(`'${name}`)) ?? NAMES.find((name) => m.message.includes(name)) ?? m.message)}`);
  if (got.join() !== expected.join()) {
    console.error(`The import rules reported [${got}] for ${filePath}; expected [${expected}]. See eslint.config.js.`);
    failed = true;
  }
}
if (failed) process.exit(1);
