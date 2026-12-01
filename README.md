# AI Decision Lab

AI Decision Lab is a small TypeScript CLI for running structured decision analysis with an LLM, saving the result as Markdown, and optionally scoring that result with a second prompt.

It is built for practical personal or small-project decisions where you want:

- a clean decision frame
- explicit assumptions and unknowns
- realistic options
- a recommendation with visible uncertainty
- a simple way to compare model outputs

## What The Project Does

The repo has three main workflows:

1. `decide`
Generates a structured decision analysis from a Markdown input file.

2. `eval`
Evaluates an existing analysis using a scoring rubric.

3. `compare`
Runs multiple models against the same decision, evaluates each result, and prints a scoreboard.

There is also a `think` wrapper that runs `decide` and `eval` back to back for the same decision file.

## Project Layout

```text
.
├── decisions/                  # Your input decision briefs
├── outputs/                    # Generated decision analyses and evaluations
├── runs/                       # Compare-run manifests
├── src/
│   ├── decide.ts               # Generate a decision analysis
│   ├── evaluate.ts             # Score an analysis
│   ├── compare.ts              # Run and compare multiple models
│   ├── think.ts                # Wrapper for decide + eval
│   └── prompts/
│       ├── thinking-engine.md  # System prompt for analysis generation
│       └── evaluator.md        # System prompt for scoring
└── package.json
```

## Requirements

- Node.js 18+ recommended
- `npm`
- One of:
  - an OpenAI API key
  - a compatible local model endpoint such as Ollama

## Setup

Install dependencies:

```bash
npm install
```

Create a `.env` file in the project root.

### Option A: OpenAI

```env
OPENAI_API_KEY=your_api_key_here
AI_MODEL=gpt-4.1
```

### Option B: Ollama

```env
AI_BASE_URL=http://127.0.0.1:11434/v1
AI_MODEL=qwen2.5:7b
AI_API_KEY=ollama
```

Notes:

- If `AI_BASE_URL` points to `localhost` or `127.0.0.1`, the scripts treat it as a local Ollama-style setup.
- `AI_MODEL` is optional but recommended.
- `--model` on the command line overrides `.env`.
- `AI_API_KEY` can be used instead of `OPENAI_API_KEY`.

## Write A Decision File

Put input files in [`decisions/`](decisions). Markdown is the expected format.

A good input includes:

- the decision itself
- context
- constraints
- criteria
- unknowns
- options if you already have them

Example:

```md
# Decision
Choose between Option A and Option B.

# Context
I need something practical for weekly use.

# Criteria
- Cost
- Reliability
- Ease of use

# Constraints
- Budget under $X
- Must be usable this month

# Known Unknowns
- Long-term maintenance
- Resale value
```

The generator prompt in [`src/prompts/thinking-engine.md`](src/prompts/thinking-engine.md) asks the model to return this structure:

- `# Decision Framing`
- `# Objective`
- `# Decision Dimensions`
- `# Assumptions`
- `# Unknowns`
- `# Options`
- `# Recommendation`
- `# Confidence`
- `# What Would Change This`

## Usage

### 1. Generate A Decision Analysis

Run:

```bash
npm run decide -- decisions/oregon-coast-test.md
```

Use a model override:

```bash
npm run decide -- decisions/2024-bronco-badlands-vs-wrangler-rubicon.md --model qwen2.5:7b
```

What it does:

- loads your decision file
- loads [`src/prompts/thinking-engine.md`](src/prompts/thinking-engine.md)
- calls the configured model
- prints the generated analysis
- saves it under `outputs/<decision-slug>/`

Example output path:

```text
outputs/2024-bronco-badlands-vs-wrangler-rubicon/decision-qwen2.5-7b-2026-11-25T06-37-15-756Z.md
```

### 2. Evaluate An Analysis

Run:

```bash
npm run eval -- outputs/2024-bronco-badlands-vs-wrangler-rubicon/decision-qwen2.5-7b-2026-11-25T06-37-15-756Z.md
```

Recommended when you want clean output organization:

```bash
npm run eval -- \
  outputs/2024-bronco-badlands-vs-wrangler-rubicon/decision-qwen2.5-7b-2026-11-25T06-37-15-756Z.md \
  --model qwen2.5:7b \
  --source-model qwen2.5:7b \
  --decision-file decisions/2024-bronco-badlands-vs-wrangler-rubicon.md
```

What it does:

- loads the analysis Markdown file
- loads [`src/prompts/evaluator.md`](src/prompts/evaluator.md)
- scores the analysis across clarity, completeness, practicality, uncertainty handling, unsupported claim risk, option quality, recommendation logic, and overall reliability
- saves the evaluation under `outputs/<decision-slug>/`

Example output path:

```text
outputs/2024-bronco-badlands-vs-wrangler-rubicon/eval-generator-qwen2.5-7b-judge-qwen2.5-7b-2026-11-25T06-37-50-341Z.md
```

### 3. Compare Multiple Models

For a new local comparison, start Ollama and check which model tags are installed. The following command prompts for two tags from `ollama list` and uses the first as the fixed judge:

```bash
ollama list
printf "First installed model tag: "
read -r MODEL_A
printf "Second installed model tag: "
read -r MODEL_B
npm run compare -- decisions/2024-bronco-badlands-vs-wrangler-rubicon.md --models "$MODEL_A,$MODEL_B" --judge "$MODEL_A"
```

This requires two installed models. The [saved November experiment](experiments/bronco-wrangler-2026-11-25.md) used `qwen2.5:7b` and a custom `phi3.5:decision-lab-8k` tag, with Qwen as judge. That custom Phi model definition was not captured, so its historical command is not a fresh-clone quick start.

What it does:

- runs `decide` once per model
- runs `eval` for each generated output
- parses the numeric scores from each evaluation
- prints a comparison table
- writes a JSON manifest in `runs/`

The manifest includes:

- decision file path
- generator model
- judge model
- saved decision output path
- saved evaluation output path
- parsed scores

### 4. Think Wrapper

Run:

```bash
npm run think -- decisions/oregon-coast-test.md
```

Or:

```bash
npm run think -- decisions/oregon-coast-test.md --model phi3.5
```

What it does:

- runs `decide` for the decision file
- finds the newest generated analysis in `outputs/<decision-slug>/`
- runs `eval` against that analysis
- prints both saved output paths at the end

This is the quickest end-to-end workflow when you want one analysis and one evaluation for the same decision file.

## Straightforward Workflow

If you just want to use the project without thinking about internals:

1. Add your model settings to `.env`.
2. Create a Markdown file under `decisions/`.
3. Run `npm run think -- decisions/your-file.md`.
4. Open the generated analysis and evaluation in `outputs/<decision-slug>/`.

If you want full control over generator and evaluator arguments, run `decide` and `eval` separately.

If you want to compare models:

1. Create one decision file.
2. Run `npm run compare -- decisions/your-file.md --models model1,model2`.
3. Review the printed scoreboard.
4. Open the saved evaluation files and the JSON manifest in `runs/`.

## Prompt Behavior

The repo’s quality comes mostly from the prompt files:

- [`src/prompts/thinking-engine.md`](src/prompts/thinking-engine.md) keeps the generator practical, explicit about uncertainty, and constrained to plain English.
- [`src/prompts/evaluator.md`](src/prompts/evaluator.md) requests a fixed scoring format. `compare.ts` extracts scores it can find; it does not require every rubric category or check score ranges for new runs.

If you want different analysis style or stricter scoring, edit those prompt files first.

## Output Conventions

Generated files are organized by decision slug:

```text
outputs/
  2024-bronco-badlands-vs-wrangler-rubicon/
    decision-<model>-<timestamp>.md
    eval-generator-<source-model>-judge-<judge-model>-<timestamp>.md
```

Comparison manifests are stored in:

```text
runs/<timestamp>.json
```

Generated artifacts are ignored by Git in [`.gitignore`](.gitignore); the three paired Bronco–Wrangler manifests and their twelve linked outputs are tracked as a curated exception. See the [experiment note](experiments/bronco-wrangler-2026-11-25.md).

## Troubleshooting

### No API key or local configuration found

Make sure your `.env` includes either:

- `OPENAI_API_KEY`
- or `AI_BASE_URL` plus a usable local model

### 401 authentication failed

Check:

- `OPENAI_API_KEY`
- `AI_API_KEY`
- `AI_BASE_URL` if you are using a compatible endpoint

### 404 model or endpoint not found

Check:

- the model name in `AI_MODEL`
- the model name passed to `--model`
- the local server URL in `AI_BASE_URL`
- that the Ollama model is installed and available

### Empty model output

Try:

- rerunning the command
- switching to another model
- waiting a bit longer on the first local run if the model is still loading

## Development Notes

- The project uses TypeScript with `tsx` to run scripts directly.
- `dotenv` loads configuration at runtime.
- OpenAI-compatible remote calls use the Responses API.
- Local Ollama-style runs use chat completions.
- `npm test` checks the curated Bronco–Wrangler manifest links and scores offline. It does not call models or test the general CLI workflow.

## Suggested Next Improvements

- add a reusable decision template under `decisions/`
- add a command to list or open the latest output for a given decision
- add tests around score parsing and output-path logic
