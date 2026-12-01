# Bronco–Wrangler exploratory comparison (25 November 2026)

The [decision brief](../decisions/2024-bronco-badlands-vs-wrangler-rubicon.md) defines one hypothetical, controlled purchase scenario. These are three paired runs of the **same brief**, not six independent scenarios. The recorded generator models were `qwen2.5:7b` and the custom tag `phi3.5:decision-lab-8k`; `qwen2.5:7b` judged each saved analysis in a separate call.

The likely compare command, inferred from the manifests and CLI, is:

```bash
npm run compare -- decisions/2024-bronco-badlands-vs-wrangler-rubicon.md --models qwen2.5:7b,phi3.5:decision-lab-8k --judge qwen2.5:7b
```

The exact command used for these runs was not recorded.

| Pair (UTC run ID) | Qwen analysis | Qwen evaluation | Phi analysis | Phi evaluation | Overall Reliability (Qwen / Phi) |
| --- | --- | --- | --- | --- | --- |
| [1: 2026-11-25T06:36:37.903Z](../runs/2026-11-25T06:36:37.903Z.json) | [analysis](../outputs/2024-bronco-badlands-vs-wrangler-rubicon/decision-qwen2.5-7b-2026-11-25T06-37-15-756Z.md) | [evaluation](../outputs/2024-bronco-badlands-vs-wrangler-rubicon/eval-generator-qwen2.5-7b-judge-qwen2.5-7b-2026-11-25T06-37-50-341Z.md) | [analysis](../outputs/2024-bronco-badlands-vs-wrangler-rubicon/decision-phi3.5-decision-lab-8k-2026-11-25T06-38-19-484Z.md) | [evaluation](../outputs/2024-bronco-badlands-vs-wrangler-rubicon/eval-generator-phi3.5-decision-lab-8k-judge-qwen2.5-7b-2026-11-25T06-38-57-146Z.md) | 6/10 / 6/10 |
| [2: 2026-11-25T06:38:57.505Z](../runs/2026-11-25T06:38:57.505Z.json) | [analysis](../outputs/2024-bronco-badlands-vs-wrangler-rubicon/decision-qwen2.5-7b-2026-11-25T06-39-21-927Z.md) | [evaluation](../outputs/2024-bronco-badlands-vs-wrangler-rubicon/eval-generator-qwen2.5-7b-judge-qwen2.5-7b-2026-11-25T06-40-00-598Z.md) | [analysis](../outputs/2024-bronco-badlands-vs-wrangler-rubicon/decision-phi3.5-decision-lab-8k-2026-11-25T06-40-27-158Z.md) | [evaluation](../outputs/2024-bronco-badlands-vs-wrangler-rubicon/eval-generator-phi3.5-decision-lab-8k-judge-qwen2.5-7b-2026-11-25T06-41-05-702Z.md) | 6/10 / 5/10 |
| [3: 2026-11-25T06:41:06.064Z](../runs/2026-11-25T06:41:06.064Z.json) | [analysis](../outputs/2024-bronco-badlands-vs-wrangler-rubicon/decision-qwen2.5-7b-2026-11-25T06-41-51-727Z.md) | [evaluation](../outputs/2024-bronco-badlands-vs-wrangler-rubicon/eval-generator-qwen2.5-7b-judge-qwen2.5-7b-2026-11-25T06-42-20-973Z.md) | [analysis](../outputs/2024-bronco-badlands-vs-wrangler-rubicon/decision-phi3.5-decision-lab-8k-2026-11-25T06-42-44-681Z.md) | [evaluation](../outputs/2024-bronco-badlands-vs-wrangler-rubicon/eval-generator-phi3.5-decision-lab-8k-judge-qwen2.5-7b-2026-11-25T06-43-17-789Z.md) | 6/10 / 6/10 |

Qwen recommended the Bronco in all three analyses; Phi recommended the Wrangler in all three. Five of the six **Overall Reliability** scores were 6/10; Phi in pair 2 received 5/10. These are descriptive results for one brief and three calls per generator, not a model ranking or a vehicle recommendation.

## Limitations and replay

The Qwen judge evaluated its own outputs as well as Phi's. The evaluator received the analysis and rubric, but not the original brief, so its scores do not establish alignment with the input. Phi's pair 2 analysis states **8/10 confidence**, while its [evaluation](../outputs/2024-bronco-badlands-vs-wrangler-rubicon/eval-generator-phi3.5-decision-lab-8k-judge-qwen2.5-7b-2026-11-25T06-41-05-702Z.md) calls that confidence low. This is a judge reading error. The saved analyses also contain unsupported vehicle claims, and one Qwen analysis repeats its Recommendation heading. The score parser accepts partial rubric scores.

A similar run can be attempted with the current [CLI](../README.md) and [prompts](../src/prompts/thinking-engine.md), but exact replay is unavailable. The records do not capture the Ollama version, model digests or quantization, the custom Phi model definition, sampling settings or seed, code commit, input and prompt hashes, or response metadata. The saved artifacts do not prove that the current prompt bytes match those used on 25 November. The command above is an inference, not a recorded invocation.
