import dotenv from "dotenv";
import fs from "node:fs";
import path from "node:path";
import process from "node:process";
import OpenAI from "openai";

dotenv.config();

function getModelFromArgs(): string | undefined {
  const idx = process.argv.indexOf("--model");
  if (idx !== -1 && process.argv[idx + 1]) {
    return process.argv[idx + 1];
  }
  return undefined;
}

function getSourceModelFromArgs(): string | undefined {
  const idx = process.argv.indexOf("--source-model");
  if (idx !== -1 && process.argv[idx + 1]) {
    return process.argv[idx + 1];
  }
  return undefined;
}

function getDecisionFileFromArgs(): string | undefined {
  const idx = process.argv.indexOf("--decision-file");
  if (idx !== -1 && process.argv[idx + 1]) {
    return process.argv[idx + 1];
  }
  return undefined;
}

const baseURL = process.env.AI_BASE_URL?.trim();
const apiKey =
  process.env.AI_API_KEY?.trim() ||
  process.env.OPENAI_API_KEY?.trim() ||
  (baseURL && /(localhost|127\.0\.0\.1)/i.test(baseURL) ? "ollama" : undefined);
const cliModel = getModelFromArgs();
const sourceModel = getSourceModelFromArgs();
const decisionFile = getDecisionFileFromArgs();
const model = cliModel || process.env.AI_MODEL?.trim() || "gpt-4.1";

const client = new OpenAI({
  apiKey,
  baseURL,
});

const isLocalOllama = Boolean(
  baseURL && /(localhost|127\.0\.0\.1)/i.test(baseURL)
);

function sanitizeModelName(value: string): string {
  return value.replace(/[^a-zA-Z0-9._-]+/g, "-");
}

function getDecisionSlugFromPath(inputPath: string): string {
  const parsed = path.parse(inputPath);
  return sanitizeModelName(parsed.name);
}

function printHeader(title: string) {
  console.log(`\n=== ${title} ===\n`);
}

function printInfo(label: string, value: string) {
  console.log(`${label}: ${value}`);
}

function printNextSteps(steps: string[]) {
  console.error("\nNext steps:");
  for (const step of steps) {
    console.error(`- ${step}`);
  }
}

function exitWithMessage(message: string, steps?: string[]): never {
  console.error(`\nError: ${message}`);
  if (steps && steps.length > 0) {
    printNextSteps(steps);
  }
  process.exit(1);
}

async function main() {
  if (!apiKey) {
    exitWithMessage(
      "No API key or local Ollama configuration was found.",
      [
        "For OpenAI: set OPENAI_API_KEY in your .env file.",
        "For Ollama: set AI_BASE_URL=http://127.0.0.1:11434/v1 in your .env file.",
        "Optionally set AI_MODEL to a model name like qwen2.5:7b.",
      ]
    );
  }

  const inputPath = process.argv[2];

  if (!inputPath || inputPath.startsWith("--")) {
    exitWithMessage("No analysis file was provided.", [
      "Run: npm run eval -- outputs/file.md",
      "Example: npm run eval -- outputs/decision-2026-03-15T21-12-53-080Z.md",
    ]);
  }

  const resolvedInputPath = path.resolve(inputPath);

  const decisionSlug = decisionFile
    ? getDecisionSlugFromPath(path.resolve(decisionFile))
    : sanitizeModelName(path.basename(path.dirname(resolvedInputPath)) || "misc");

  if (!fs.existsSync(resolvedInputPath)) {
    exitWithMessage(`Analysis file not found: ${resolvedInputPath}`, [
      "Double-check the file path.",
      "Make sure the file exists under the outputs/ folder.",
    ]);
  }

  const analysisText = fs.readFileSync(resolvedInputPath, "utf8");
  const promptText = fs.readFileSync(
    path.resolve("src/prompts/evaluator.md"),
    "utf8"
  );

  printHeader("AI Decision Lab Evaluator");
  printInfo("Analysis file", resolvedInputPath);
  if (decisionFile) {
    printInfo("Decision file", path.resolve(decisionFile));
  }
  printInfo("Decision slug", decisionSlug);
  printInfo("Model", model + (cliModel ? " (CLI override)" : ""));
  if (sourceModel) {
    printInfo("Source model", sourceModel);
  }
  printInfo("Provider", baseURL ?? "OpenAI default");
  printInfo("Mode", isLocalOllama ? "Ollama local" : "OpenAI / compatible API");

  console.log("\nSending request to model...");
  const startedAt = Date.now();

  let outputText = "";

  if (isLocalOllama) {
    const response = await client.chat.completions.create({
      model,
      messages: [
        {
          role: "system",
          content: promptText,
        },
        {
          role: "user",
          content: analysisText,
        },
      ],
    });

    outputText = response.choices[0]?.message?.content ?? "";
  } else {
    const response = await client.responses.create({
      model,
      input: [
        {
          role: "system",
          content: [{ type: "input_text", text: promptText }],
        },
        {
          role: "user",
          content: [{ type: "input_text", text: analysisText }],
        },
      ],
    });

    outputText = response.output_text;
  }

  const elapsedMs = Date.now() - startedAt;
  console.log(`Request completed in ${(elapsedMs / 1000).toFixed(1)}s.`);

  if (!outputText.trim()) {
    exitWithMessage("The model returned an empty evaluation.", [
      "Try rerunning the command.",
      "If using Ollama, try a different local model from `ollama list`.",
    ]);
  }

  const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
  const safeJudgeModel = sanitizeModelName(model);
  const safeSourceModel = sanitizeModelName(sourceModel || "unknown-source");
  const decisionOutputDir = path.resolve("outputs", decisionSlug);

  fs.mkdirSync(decisionOutputDir, { recursive: true });

  const outputPath = path.resolve(
    decisionOutputDir,
    `eval-generator-${safeSourceModel}-judge-${safeJudgeModel}-${timestamp}.md`
  );

  fs.writeFileSync(outputPath, outputText, "utf8");

  printHeader("Evaluation Output");
  console.log(outputText);
  console.log(`\nSaved output to: ${outputPath}`);
}

main().catch((err: unknown) => {
  const maybeError = err as {
    code?: string;
    message?: string;
    status?: number;
  };

  if (maybeError?.code === "insufficient_quota") {
    exitWithMessage(
      "Your OpenAI API account does not currently have usable quota.",
      [
        "Enable API billing later if you want to use hosted OpenAI models.",
        "Or switch to Ollama with AI_BASE_URL=http://127.0.0.1:11434/v1.",
        "Then set AI_MODEL to one of your local models from `ollama list`.",
      ]
    );
  }

  if (maybeError?.status === 401) {
    exitWithMessage("Authentication failed.", [
      "Check OPENAI_API_KEY or AI_API_KEY in your .env file.",
      "If using Ollama locally, make sure AI_BASE_URL is set correctly.",
    ]);
  }

  if (maybeError?.status === 404) {
    exitWithMessage("The model or API endpoint could not be found.", [
      "Double-check AI_MODEL.",
      "Double-check AI_BASE_URL.",
      "If using Ollama, confirm the model is installed with `ollama list`.",
      "If using Ollama, this evaluator uses chat completions for local runs.",
    ]);
  }

  if (maybeError?.message) {
    exitWithMessage(maybeError.message, [
      "If using Ollama, confirm the Ollama app is running.",
      "If needed, try another local model from `ollama list`.",
      "If the command appears stuck, wait a bit on the first run because the model may still be loading into memory.",
    ]);
  }

  exitWithMessage("An unknown error occurred.", [
    "Re-run the command and review the message above.",
    "If it still fails, paste the full output here and we can tune it.",
  ]);
});