import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import process from "node:process";

type ScoreKey =
  | "Clarity"
  | "Completeness"
  | "Practicality"
  | "Handling of Uncertainty"
  | "Unsupported Claim Risk"
  | "Option Quality"
  | "Recommendation Logic"
  | "Signal-to-Noise Ratio"
  | "Overall Reliability";

type ModelResult = {
  model: string;
  judgeModel: string;
  evalFile: string;
  scores: Partial<Record<ScoreKey, number>>;
};

type RunRecord = {
  run_id: string;
  decision_file: string;
  generator_model: string;
  judge_model: string;
  decision_output: string;
  evaluation_output: string;
  scores: Partial<Record<ScoreKey, number>>;
};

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

function parseScores(markdown: string): Partial<Record<ScoreKey, number>> {
  const keys: ScoreKey[] = [
    "Clarity",
    "Completeness",
    "Practicality",
    "Handling of Uncertainty",
    "Unsupported Claim Risk",
    "Option Quality",
    "Recommendation Logic",
    "Signal-to-Noise Ratio",
    "Overall Reliability",
  ];

  const scores: Partial<Record<ScoreKey, number>> = {};

  for (const key of keys) {
  const sectionRegex =
    key === "Overall Reliability"
      ? /# Overall Reliability[\s\S]*?Score:\s*(\d+)\s*\/?\s*10?/i
      : new RegExp(
          `## ${escapeRegex(key)}[\\s\\S]*?Score:\\s*(\\d+)\\s*\\/?\\s*10?`,
          "i"
        );

  const match = markdown.match(sectionRegex);
  if (match?.[1]) {
    scores[key] = Number(match[1]);
    }
  }

  return scores;
}

function escapeRegex(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function pad(value: string | number, width: number): string {
  return String(value).padEnd(width, " ");
}

function averageScore(scores: Partial<Record<ScoreKey, number>>): number | undefined {
  const keys: ScoreKey[] = [
    "Clarity",
    "Completeness",
    "Practicality",
    "Handling of Uncertainty",
    "Unsupported Claim Risk",
    "Option Quality",
    "Recommendation Logic",
    "Signal-to-Noise Ratio",
    "Overall Reliability",
  ];

  const nums = keys
    .map((key) => scores[key])
    .filter((n): n is number => typeof n === "number");

  if (!nums.length) return undefined;
  return nums.reduce((a, b) => a + b, 0) / nums.length;
}

function getModelsFromArgs(): string[] {
  const idx = process.argv.indexOf("--models");
  const modelsArg = idx === -1 ? undefined : process.argv[idx + 1];

  if (!modelsArg) {
    return [];
  }

  return modelsArg
    .split(",")
    .map((m) => m.trim())
    .filter(Boolean);
}

function getJudgeFromArgs(): string | undefined {
  const idx = process.argv.indexOf("--judge");
  const judgeArg = idx === -1 ? undefined : process.argv[idx + 1];

  if (!judgeArg) {
    return undefined;
  }

  return judgeArg.trim();
}

function sanitizeModelName(value: string): string {
  return value.replace(/[^a-zA-Z0-9._-]+/g, "-");
}

function getDecisionSlugFromPath(inputPath: string): string {
  const parsed = path.parse(inputPath);
  return sanitizeModelName(parsed.name);
}

function findLatestMatchingFile(directory: string, prefix: string): string | undefined {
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

async function main() {
  const inputPath = process.argv[2];
  const models = getModelsFromArgs();
  const judgeModel = getJudgeFromArgs();

  if (!inputPath || inputPath.startsWith("--")) {
    exitWithMessage("No decision file was provided.", [
      "Run: npm run compare -- decisions/file.md --models model1,model2",
      "Example: npm run compare -- decisions/oregon-coast-test.md --models qwen2.5:7b,phi3.5",
      "Optional: add --judge modelName to use one fixed evaluator for all outputs.",
    ]);
  }

  if (!models.length) {
    exitWithMessage("No models were provided.", [
      "Use --models with a comma-separated list.",
      "Example: --models qwen2.5:7b,phi3.5",
    ]);
  }

  const resolvedInputPath = path.resolve(inputPath);
  const decisionSlug = getDecisionSlugFromPath(resolvedInputPath);
  const decisionOutputDir = path.resolve("outputs", decisionSlug);
  const runId = new Date().toISOString();
  const runRecords: RunRecord[] = [];

  if (!fs.existsSync(resolvedInputPath)) {
    exitWithMessage(`Decision file not found: ${resolvedInputPath}`, [
      "Double-check the file path.",
      "Make sure the file exists under the decisions/ folder.",
    ]);
  }

  const results: ModelResult[] = [];

  console.log("\n=== AI Decision Lab Compare ===\n");
  console.log(`Decision file: ${resolvedInputPath}`);
  console.log(`Decision slug: ${decisionSlug}`);
  console.log(`Models: ${models.join(", ")}\n`);
  if (judgeModel) {
    console.log(`Fixed judge: ${judgeModel}\n`);
  }

  for (const model of models) {
    console.log(`--- Running model: ${model} ---\n`);

    const decideArgs = ["run", "decide", "--", resolvedInputPath, "--model", model];
    const decideResult = spawnSync("npm", decideArgs, { stdio: "inherit" });

    if (decideResult.status !== 0) {
      console.error(`\nSkipping ${model} because the decision run failed.\n`);
      continue;
    }

    const safeGeneratorModel = sanitizeModelName(model);
    const latestDecisionFile = findLatestMatchingFile(
      decisionOutputDir,
      `decision-${safeGeneratorModel}-`
    );
    if (!latestDecisionFile) {
      console.error(`\nNo decision file found for ${model}.\n`);
      continue;
    }

    const evaluatorToUse = judgeModel || model;
    const evalArgs = [
      "run",
      "eval",
      "--",
      latestDecisionFile,
      "--model",
      evaluatorToUse,
      "--source-model",
      model,
      "--decision-file",
      resolvedInputPath,
    ];
    const evalResult = spawnSync("npm", evalArgs, { stdio: "inherit" });

    if (evalResult.status !== 0) {
      console.error(`\nSkipping ${model} because the evaluation run failed.\n`);
      continue;
    }

    const safeJudgeModel = sanitizeModelName(evaluatorToUse);
    const latestEvalFile = findLatestMatchingFile(
      decisionOutputDir,
      `eval-generator-${safeGeneratorModel}-judge-${safeJudgeModel}-`
    );
    if (!latestEvalFile) {
      console.error(`\nNo evaluation file found for ${model}.\n`);
      continue;
    }

    const evalText = fs.readFileSync(latestEvalFile, "utf8");
    const scores = parseScores(evalText);

    results.push({
      model,
      judgeModel: evaluatorToUse,
      evalFile: latestEvalFile,
      scores,
    });

    runRecords.push({
      run_id: runId,
      decision_file: resolvedInputPath,
      generator_model: model,
      judge_model: evaluatorToUse,
      decision_output: latestDecisionFile,
      evaluation_output: latestEvalFile,
      scores,
    });
  }

  if (!results.length) {
    exitWithMessage("No successful model comparisons were completed.");
  }

  console.log("\n=== Comparison Scoreboard ===\n");

  const headers = [
    pad("MODEL", 18),
    pad("CLAR", 6),
    pad("COMP", 6),
    pad("PRAC", 6),
    pad("UNC", 6),
    pad("RISK", 6),
    pad("OPT", 6),
    pad("LOGIC", 7),
    pad("SNR", 6),
    pad("OVER", 6),
    pad("MEAN", 6),
  ].join(" ");

  console.log(headers);
  console.log("-".repeat(headers.length));

  for (const result of results) {
    const s = result.scores;
    const mean = averageScore(s);

    console.log(
      [
        pad(result.model, 18),
        pad(s["Clarity"] ?? "-", 6),
        pad(s["Completeness"] ?? "-", 6),
        pad(s["Practicality"] ?? "-", 6),
        pad(s["Handling of Uncertainty"] ?? "-", 6),
        pad(s["Unsupported Claim Risk"] ?? "-", 6),
        pad(s["Option Quality"] ?? "-", 6),
        pad(s["Recommendation Logic"] ?? "-", 7),
        pad(s["Signal-to-Noise Ratio"] ?? "-", 6),
        pad(s["Overall Reliability"] ?? "-", 6),
        pad(mean ? mean.toFixed(1) : "-", 6),
      ].join(" ")
    );
  }

  console.log("\n=== Evaluation Files ===\n");
  for (const result of results) {
    console.log(`${result.model} (judged by ${result.judgeModel}): ${result.evalFile}`);
  }

  const runsDir = path.resolve("runs");
  if (!fs.existsSync(runsDir)) {
    fs.mkdirSync(runsDir);
  }

  const manifestPath = path.join(runsDir, `${runId}.json`);

  fs.writeFileSync(
    manifestPath,
    JSON.stringify(runRecords, null, 2),
    "utf8"
  );

  console.log(`\nRun manifest saved to: ${manifestPath}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
