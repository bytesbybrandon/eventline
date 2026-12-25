// Spec 010 SC-009: lint fails when the href rule stops reporting a root-relative literal or template.
// The sample is linted as a file under src/components/, where the strictest no-restricted-syntax block applies.
import { ESLint } from "eslint";

const sample = [
  'export const A = () => <a href="/docs">Docs</a>;',
  "export const B = (slug: string) => <a href={`/docs/${slug}`}>Docs</a>;",
  "export const C = () => <a href={`${import.meta.env.BASE_URL}docs`}>Docs</a>;",
].join("\n");

const [result] = await new ESLint().lintText(sample, { filePath: "src/components/HrefRuleCheck.tsx" });
const lines = result.messages.filter((m) => m.message.includes("import.meta.env.BASE_URL")).map((m) => m.line);
if (lines.join() !== "1,2") {
  console.error(`The href rule reported lines [${lines}] of the sample; expected [1,2]. See eslint.config.js.`);
  process.exit(1);
}
