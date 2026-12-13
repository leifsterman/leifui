# LeifUI — Open-Source UI & UX Testing for Web and Android

**LeifUI is an experimental, open-source UI testing and UX review toolkit. It combines Playwright browser automation, WCAG 2.2 accessibility checks, APCA perceptual contrast, simulated user personas, cross-screen exploration, design-system consistency checks, pairwise AI design review, and an MCP server for Claude Code, Codex, and Gemini CLI.**

Use it to audit a website, explore a web app, test Android interfaces, compare design variants, or give an AI coding agent structured UI/UX feedback. LeifUI is built for developers, UX engineers, accessibility practitioners, and teams working with AI coding agents.

**Project status:** actively developed; research and evaluation features are experimental. See [limitations and evaluation](#evaluation-and-limitations) before interpreting scores.

[![Open In Colab](https://colab.research.google.com/assets/colab-badge.svg)](https://colab.research.google.com/github/leifsterman/leifui/blob/main/training/leifui_colab_gpu_training.ipynb) — train the pairwise visual ranker on a free **Google Colab T4 GPU** using the curated top-designer reference catalog (`daten/designer-vorbilder.json`) and strict website-disjoint **LOWO** validation.

*(Ausführliche deutsche Anleitung: [LIESMICH.md](LIESMICH.md) · Konzept: [KONZEPT.md](KONZEPT.md) · Training & Benchmarks: [TRAINING-KONZEPT.md](TRAINING-KONZEPT.md) · Wissenschaftliche Quellen: [QUELLEN.md](QUELLEN.md))*

---

## Why LeifUI?

Most UI/UX tools either return vague, uncalibrated LLM opinions ("Score: 84/100") or only check static accessibility rules. **LeifUI** separates every finding into three transparent layers:

1. **Objective Rules (`●`):** WCAG 2.2 via `axe-core`, perceptual contrast via **APCA-W3 ($L^c$)**, target sizes (FFitts Law & thumb zones), CSS design-token fidelity, neo-brutalist shadow/border consistency, and interaction moments (menus, keyboard resize, focus order, press feedback).
2. **Measurable Behavior (`◐`):** Simulated personas (12–90 years, mobile & desktop) navigating with an information-scent search model, plus an automated **App Explorer** (`leifui erkunden`) that maps screens, dead ends, and cross-screen inconsistencies without submitting forms or triggering destructive actions.
3. **Experimental Design Judgment (`○` → `◐`):** Pairwise visual judging with order-swapping to measure position effects, weighted **design-goal profiles**, **Bradley-Terry ranking** for 2–20 design variants, and a regression gate (`leifui regression`) evaluated against a small, creator-labeled human goldset. Current benchmark numbers are preliminary internal results, not evidence of general human-level accuracy.


## What you can use LeifUI for

- **Automated UI testing:** inspect rendered websites and browser-based applications with Playwright.
- **UX and usability testing:** run task-oriented simulated personas and inspect findability, readability, interaction cost, and navigation paths.
- **Accessibility testing:** combine axe-core / WCAG 2.2 checks with perceptual APCA contrast and target-size measurements.
- **Visual design review:** check design-token consistency, layout patterns, hierarchy signals, and compare alternative designs.
- **AI-assisted design workflows:** let an MCP-compatible coding agent request audits, inspect findings, compare variants, and create refinement briefs.
- **Android UI auditing:** inspect supported native and hybrid Android screens through ADB.

## Evaluation and limitations

LeifUI deliberately separates deterministic checks from behavioral models and AI-generated judgments. A rule-based accessibility finding is not the same kind of evidence as a simulated persona result or an LLM design opinion.

- **Goldset & Website Leakage (A):** `daten/goldset-markt.json` contains 42 stable pairwise judgments from one evaluator across 18 public websites. It is useful for developing the workflow, not a representative measure of general human perception. Because pair-level Leave-One-Out (LOO) allows the same website to appear in both training and test folds, `leifui trainieren` and `leifui pruefstand` report strictly website-disjoint **Leave-Websites-Out (LOWO)** validation first (`goldset-experten.json`: **65 % LOWO** vs. 83 % pair-LOO; `goldset-markt.json`: **69 % LOWO** vs. 71 % pair-LOO). Independent datasets with unseen apps and multiple human evaluators are required for broader claims.
- **Accuracy & Repeatability Claims (B):** The reported **84–87 %** reflects judge agreement with one rater on those 42 homepage pairs — **not** 84–87 % agreement with general human perception. Likewise, **94 % repeat-run self-consistency** (32/34) measures stability of the same LLM judge across two runs, **not** human inter-rater reliability.
- **Simulated Personas (C):** Age-based personas (12–90 years) are parameterized heuristic probes (reading speed, patience, motor targeting, scent search), not representative demographic groups. Real people of the same age differ widely, so real-user observation (`TESTPROTOKOLL.md`, `leifui kalibrieren`) remains essential.
- **No Single Overall Grade (D):** Contrast, target sizes, and spacing are measurable (`●`), while clarity, hierarchy, aesthetics, and goal fit are not (`◐`/`○`). `leifui bericht` therefore outputs separated evidence layers (`●` / `◐` / `○`) and never collapses them into a pseudo-objective 0–100 overall grade.

## Search terms

Open-source UI testing · automated UX testing · usability testing · Playwright testing · web app testing · Android UI testing · WCAG 2.2 accessibility testing · APCA contrast · visual design review · design-system consistency · AI design review · MCP server for AI coding agents.

---

## Quick Start

Requires **Node.js ≥ 22**.

```bash
git clone https://github.com/leifsterman/leifui.git
cd leifui
npm install
npx playwright install chromium
npm link
```

Verify your setup:

```bash
leifui doctor
```

Run your first persona audit:

```bash
leifui pruefen --url https://example.org --persona alle --aufgabe "suche;kontakt"
```

---

## Core Commands

| Command | Purpose |
|---|---|
| `leifui init [--mcp]` | Create `leifui.json` and ready-to-use MCP configuration for Claude Code, Codex, and Gemini CLI in one command. |
| `leifui anmelden --url <url>` | Open a browser once for manual login and save Playwright `storageState` locally (`--auth .leifui/auth.json`) for authenticated app exploration. |
| `leifui datenschutz` | Scan repository or PR changes for secrets, private paths, auth files, and accidental screenshots (also enforced via `privacy-guard.yml`). |
| `leifui pruefen --url <url>` | Simulate personas (perception, comprehension, motor/thumb, findability, conventions, moments, visual design, WCAG 2.2). |
| `leifui erkunden --url <url>` | Safely crawl screens (`--auth` supported), build a navigation graph, **ARIA snapshots**, **empty/error-state checks**, and an interactive **`replay.html`** timeline with 1-click fix prompts. |
| `leifui varianten <dir>` | Pairwise tournament of 2–20 design variants with **Bradley-Terry strength scores**, `--zielprofil`, `--rubrik prinzipien`, and multi-provider judge (`--anbieter claude\|codex\|gemini`). |
| `leifui vertiefen --rennen <file>` | Generates a concrete refinement brief plus a ready-to-run Playwright regression test (`Sperrklinke`) for the chosen variant. |
| `leifui urteil --sieger A --verlierer B` | Records human pairwise judgments locally (`.leifui/gold/urteile.json`) and tracks self-consistency. |
| `leifui ziele [profile]` | List or blend **design-goal profiles** (`ultra-minimal`, `dicht-profi`, `verspielt`, `barrierearm`, `neobrutalismus`, e.g. `ultra-minimal:70,verspielt:30`). |
| `leifui synthese [--url <url>]` | **Synthetic defect sensitivity gate:** injects 8 known UI/UX defects offline (**8/8 = 100 %**) or live into Playwright via CSS (**7/8 = 88 %** in browser probe). |
| `leifui trainieren [--goldset experten\|markt]` | **Pairwise feature learning layer** (L2-regularized Bradley-Terry logistic regression) with strictly website-disjoint **Leave-Websites-Out (LOWO)**, pair-level LOO, and drift guard. |
| `leifui pruefstand [--goldset experten\|markt]` | **Exploratory benchmark:** compares rule scores, UIClip, feature learner (**65 % website-disjoint LOWO** / **83 % pair-LOO** on Designer/Expert goldset vs. **66 %** rules / **55 %** UIClip; **69 % LOWO** on market goldset), and LLM judge (**87 %** / **84 %** single-rater match on 42 market pairs). |
| `leifui goldset [--schreiben]` | Build/refresh the **Designer & Expert Goldset** (`daten/goldset-experten.json`) from curated references and App Breakdown expert ratings (no self-bias). |
| `leifui diff <a> <b>` | **Semantic layout diff:** detects vanished, clipped, overlapping, shrunken, and shifted UI elements without pixel-diff noise. |
| `leifui update` | Checks GitHub Releases for a newer LeifUI version and prints the safe manual update command. |
| `leifui stelle --url <url> --x 50 --y 80` | Resolve a screenshot coordinate (%) to the exact DOM selector, bounding box, computed style, and parent chain. |
| `leifui bericht --url <url>` | App report with **separated evidence layers (`●`/`◐`/`○`, no artificial overall grade)**, market position vs. reference apps, and deduplicated issues. |
| `leifui ui --offen` | Passive **AI-first Neo-Brutalism Live Dashboard** (`127.0.0.1` + random token): watches live missions launched by Claude Code / Codex / Gemini (`leifui_mission`), renders your app on the right with numbered problem hotspots, and displays evaluated **2–10 area variants** (`leifui_varianten_vorschlagen`) for 1-click user selection (`leifui_auswahl`). |
| `leifui mission --url <url> --zweck "…" --zielgruppe "…"` | Launch an autonomous tester & explorer fleet from app purpose + target audience and push hotspots directly to the live dashboard. |
| `leifui android --paket <id>` | Audit native/hybrid Android apps via `adb` (`uiautomator` + `screencap` / WebView). |
| `leifui windows --titel "<name>"` | Audit native Windows desktop programs via built-in UI Automation (Narrator names, target size, estimated contrast; `--liste` lists windows). |
| `leifui vorbilder` | Learn common patterns from well-designed reference apps to quiet pure-taste false positives (never weakens objective a11y rules). |
| `leifui regression` | Measure the pairwise judge against the fixed goldset (`daten/goldset-markt.json`) with Wilson confidence intervals. |
| `leifui doctor` | Self-check Node, Playwright, axe-core, browser, optional Claude CLI, UIClip, and Android SDK/emulator (`--report` for AI self-repair). |

---

## Connect to AI Coding Agents (MCP)

LeifUI ships with a zero-dependency stdio MCP server (`src/leifui-mcp.mjs`) providing 22 tools (`leifui_mission`, `leifui_varianten_vorschlagen`, `leifui_auswahl`, `leifui_profil`, `leifui_profil_setzen`, `leifui_ziele`, `leifui_pruefen`, `leifui_befund`, `leifui_empfehlung`, `leifui_erkunden`, `leifui_bericht`, `leifui_stelle`, `leifui_varianten`, `leifui_vertiefen`, `leifui_urteil`, `leifui_synthese`, `leifui_guete`, `leifui_windows`, `leifui_auftraege`, `leifui_aria`, `leifui_diff`, `leifui_doctor`).

### Autonomous AI Collaboration Loop
1. **Your coding agent** sends app purpose, target audience, tasks, and URL/Android package via **`leifui_mission`**.
2. **LeifUI** dispatches matching simulated personas + explorer automatically, measures durations and issues, and updates the live dashboard with numbered hotspots next to your app preview.
3. **Your agent** generates up to 10 concrete UI variants for a weak spot (`leifui_varianten_vorschlagen`), **you pick your favorite in the dashboard**, and your agent reads your choice via **`leifui_auswahl`**.

- **Claude Code:**
  ```bash
  claude mcp add leifui -- node /path/to/leifui/src/leifui-mcp.mjs
  ```
- **Codex:**
  ```bash
  codex mcp add leifui -- node /path/to/leifui/src/leifui-mcp.mjs
  ```
- **Gemini CLI:**
  ```bash
  gemini extensions link /path/to/leifui
  ```

---

## Programmatic Usage (Playwright & Modules)

The npm package name is configured in `package.json`, but **`leifui-tools` is not published to the npm registry yet**. Until a release is published, use the source checkout above. To link it into a separate local project, run `npm link` in the LeifUI directory and `npm link leifui-tools` in the consuming project.

```js
import { test } from "@playwright/test";
import { pruefeSeite, erwarteTestperson, geraetProfil } from "leifui-tools";
import { apcaPruefen } from "leifui-tools/apca";

test.use(geraetProfil("handy").kontext);

test("Persona finds search and meets contrast", async ({ page }) => {
  await page.goto("/");
  const bericht = await pruefeSeite(page, { persona: "jonas-18", aufgaben: ["suche"] });
  erwarteTestperson(bericht, {
    aufgabenGeloest: true,
    nichtRot: ["bedienen", "finden"],
    keine: ["ohne-namen", "kontrast"],
  });
});
```

---

## Testing & CI

```bash
npm test
npm run doctor
```

Every rule module (`src/*-regeln.mjs`) is pure JavaScript with zero network or filesystem dependencies, verified across **Ubuntu, Windows, and macOS** in GitHub Actions.

---

## Community and project policies

- [Contributing guidelines](CONTRIBUTING.md)
- [Security policy](SECURITY.md)
- [Code of conduct](CODE_OF_CONDUCT.md)
- [Open an issue](https://github.com/leifsterman/leifui/issues)
- [View the source and releases](https://github.com/leifsterman/leifui)

## License

[MIT](LICENSE)
