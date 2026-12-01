import fs from "node:fs";
import path from "node:path";
import process from "node:process";
import { spawnSync } from "node:child_process";

function exitWithMessage(message: string, steps?: string[]): never {
  console.error(`\nError: ${message}`);
  if (steps?.length) {
    console.error("\nNext steps:");
    for (const step of steps) {
      console.error(`- ${step}`);
    }
  }
  process.exit(1);
}

function sanitizeModelName(value: string): string {
  return value.replace(/[^a-zA-Z0-9._-]+/g, "-");
}

function getDecisionSlugFromPath(inputPath: string): string {
  const parsed = path.parse(inputPath);
  return sanitizeModelName(parsed.name);
}

function findLatestFile(directory: string, prefix: string): string | undefined {
  if (!fs.existsSync(directory)) {
    return undefined;
  }

  const files = fs
    .readdirSync(directory)
    .filter((file) => file.startsWith(prefix) && file.endsWith(".md"))
    .sort();

  const latestFile = files.at(-1);
  return latestFile ? path.join(directory, latestFile) : undefined;
}

function getModelFromArgs(): string | undefined {
  const idx = process.argv.indexOf("--model");
  if (idx !== -1 && process.argv[idx + 1]) {
    return process.argv[idx + 1];
  }
  return undefined;
}

async function main() {
  const inputPath = process.argv[2];
  const model = getModelFromArgs();

  if (!inputPath || inputPath.startsWith("--")) {
    exitWithMessage("No decision file was provided.", [
      "Run: npm run think -- decisions/file.md",
      "Example: npm run think -- decisions/oregon-coast-test.md",
      "Optional: npm run think -- decisions/oregon-coast-test.md --model phi3.5",
    ]);
  }

  const resolvedInputPath = path.resolve(inputPath);
  const decisionSlug = getDecisionSlugFromPath(resolvedInputPath);
  const decisionOutputDir = path.resolve("outputs", decisionSlug);

  if (!fs.existsSync(resolvedInputPath)) {
    exitWithMessage(`Decision file not found: ${resolvedInputPath}`, [
      "Double-check the file path.",
      "Make sure the file exists under the decisions/ folder.",
    ]);
  }

  console.log("\n=== AI Decision Lab Think ===");
  console.log(`Decision file: ${resolvedInputPath}`);
  console.log(`Decision slug: ${decisionSlug}`);
  if (model) {
    console.log(`Model override: ${model}`);
  }

  const decideArgs = ["run", "decide", "--", resolvedInputPath];
  if (model) {
    decideArgs.push("--model", model);
  }

  console.log("\n--- Step 1: Run decision analysis ---\n");
  const decideResult = spawnSync("npm", decideArgs, { stdio: "inherit" });

  if (decideResult.status !== 0) {
    exitWithMessage("Decision analysis step failed.");
  }

  const latestDecisionFile = findLatestFile(decisionOutputDir, "decision-");
  if (!latestDecisionFile) {
    exitWithMessage(
      `Could not find the latest decision output file in ${decisionOutputDir}.`
    );
  }

  const evalArgs = [
    "run",
    "eval",
    "--",
    latestDecisionFile,
    "--decision-file",
    resolvedInputPath,
  ];
  if (model) {
    evalArgs.push("--model", model);
    evalArgs.push("--source-model", model);
  }

  console.log("\n--- Step 2: Evaluate decision analysis ---\n");
  const evalResult = spawnSync("npm", evalArgs, { stdio: "inherit" });

  if (evalResult.status !== 0) {
    exitWithMessage("Evaluation step failed.");
  }

  const latestEvalFile = findLatestFile(decisionOutputDir, "eval-");
  if (!latestEvalFile) {
    exitWithMessage(
      `Could not find the latest evaluation output file in ${decisionOutputDir}.`
    );
  }

  console.log("\n=== Think run complete ===\n");
  console.log(`Decision output: ${latestDecisionFile}`);
  console.log(`Evaluation output: ${latestEvalFile}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
