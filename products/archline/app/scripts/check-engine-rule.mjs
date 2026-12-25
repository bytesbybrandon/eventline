// Spec 013 FR-004: lint fails when a view may import the engine package archline-axi directly.
// The sample is linted as a file under src/components/, where views reach the engine only through @/lib/archline.
import { ESLint } from "eslint";

const sample = 'import { project } from "archline-axi";\nexport const A = () => String(project);\n';
const [result] = await new ESLint().lintText(sample, { filePath: "src/components/EngineRuleCheck.tsx" });
const lines = result.messages.filter((m) => m.ruleId === "no-restricted-imports" && m.message.includes("archline-axi")).map((m) => m.line);
if (lines.join() !== "1") {
  console.error(`The engine import rule reported lines [${lines}] of the sample; expected [1]. See eslint.config.js.`);
  process.exit(1);
}
