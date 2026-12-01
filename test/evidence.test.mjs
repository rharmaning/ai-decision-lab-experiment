import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const brief = path.join(root, "decisions/2024-bronco-badlands-vs-wrangler-rubicon.md");
const runIds = [
  "2026-11-25T06:36:37.903Z",
  "2026-11-25T06:38:57.505Z",
  "2026-11-25T06:41:06.064Z",
];
const scoreKeys = [
  "Clarity", "Completeness", "Practicality", "Handling of Uncertainty",
  "Unsupported Claim Risk", "Option Quality", "Recommendation Logic",
  "Signal-to-Noise Ratio", "Overall Reliability",
];

function linkedFile(manifest, value) {
  assert.equal(path.isAbsolute(value), false, `${manifest}: expected relative path`);
  const target = path.resolve(path.dirname(manifest), value);
  assert.ok(target.startsWith(root + path.sep), `${manifest}: path escapes repository`);
  assert.ok(existsSync(target), `${manifest}: missing ${value}`);
  return target;
}

test("curated paired runs link to the brief and twelve distinct outputs with matching scores", () => {
  const outputs = new Set();
  const overall = [];

  for (const runId of runIds) {
    const manifest = path.join(root, "runs", `${runId}.json`);
    const records = JSON.parse(readFileSync(manifest, "utf8"));
    assert.equal(records.length, 2, `${runId}: expected two records`);
    assert.deepEqual(records.map((r) => r.generator_model), ["qwen2.5:7b", "phi3.5:decision-lab-8k"]);

    for (const record of records) {
      assert.equal(record.run_id, runId);
      assert.equal(record.judge_model, "qwen2.5:7b");
      assert.equal(linkedFile(manifest, record.decision_file), brief);
      const analysis = linkedFile(manifest, record.decision_output);
      const evaluation = linkedFile(manifest, record.evaluation_output);
      assert.notEqual(analysis, evaluation);
      outputs.add(analysis);
      outputs.add(evaluation);

      assert.deepEqual(Object.keys(record.scores).sort(), [...scoreKeys].sort());
      const evaluationText = readFileSync(evaluation, "utf8");
      const evaluationLines = evaluationText.split(/\r?\n/);
      for (const key of scoreKeys) {
        const heading = key === "Overall Reliability" ? "#" : "##";
        const scoreLine = evaluationLines[evaluationLines.indexOf(`${heading} ${key}`) + 1];
        const match = scoreLine?.match(/^Score: ([0-9]+)\/10$/);
        assert.ok(match, `${evaluation}: missing ${key} score`);
        const score = record.scores[key];
        assert.ok(Number.isInteger(score) && score >= 1 && score <= 10, `${manifest}: invalid ${key}`);
        assert.equal(score, Number(match[1]), `${manifest}: ${key} differs from evaluation`);
      }
      overall.push(record.scores["Overall Reliability"]);
    }
  }

  assert.equal(outputs.size, 12, "expected twelve distinct linked artifacts");
  assert.deepEqual(overall, [6, 6, 6, 5, 6, 6]);
});
