# LogicLanes

**Master problems from every angle.**

LogicLanes is a single-language multi-solution coding workspace. Describe a coding problem or paste existing code, pick one target language, and explore 2–4 genuinely distinct approaches side by side—complete with walkthroughs, Big-O complexity analysis, interactive execution flow traces, test cases, and a code runner.

## Features

- **Single-Language Multi-Solution Composer**: Choose from 12 languages (**Java, Python, JavaScript, TypeScript, C++, C#, Go, Rust, Kotlin, Swift, C, SQL**) and generate 2, 3, or 4 distinct approaches tailored to a focus mode (*Balanced progression*, *Interview focus*, *Production clean*, or *Low memory*).
- **Starter Problems**: Jump right in with built-in classic problems across arrays, strings, sliding window, intervals, linked lists, and dynamic programming.
- **Detailed Walkthroughs & Complexity**: Each solution includes core intuition, step-by-step explanations, pros/cons, edge cases handled, and best/average/worst time and auxiliary space analysis.
- **Editable Run Code Sandbox**:
  - **JavaScript** runs inside an isolated browser Web Worker with a timeout.
  - **Python, TypeScript, C, and C++** execute in temporary server directories with `prlimit` CPU/memory/file-size limits and timeouts (`gcc`/`g++`, `python3`, and Node.js required on the host).
  - **Java, Go, Rust, C#, Kotlin, Swift, and SQL** support step-by-step dry-run simulation tracing.
- **Visual Execution Flow & Variable Watch**: On-demand flowchart stages synced to exact code line numbers, variable state table with update highlights, Play/Pause, step controls, scrubber, and speed selector (`0.5x`, `1x`, `2x`).
- **Test Cases & Custom Tracing**: Categorized suite (*Standard*, *Edge Case*, *Boundary*, *Performance*), per-row tracing against any solution, custom input verification, and on-demand extra edge-case generation.
- **Compare Matrix & Side-by-Side View**: Complexity comparison table, interactive input-size growth chart (`n = 10` to `10,000`), and side-by-side code comparison.
- **Follow-Up Q&A**: Ask contextual questions about the active solution and keep the Q&A strictly in the selected language.
- **Local Library, Export & Sharing**: Searchable browser `localStorage` history, bookmarks (`All` / `Saved` filter), copy/download individual code files, Markdown report export, shareable URL hash links, and light/dark theme toggle.

## Tech Stack

- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS v4, Lucide Icons
- **Backend**: Express, `@google/genai` (server-side Gemini API integration)
- **Execution**: Browser Web Worker (JS) and sandboxed subprocess runner (Python, TypeScript, C, C++)

## Getting Started

### Prerequisites

- **Node.js** 22+ (required for TypeScript strip-types execution in the runner)
- A **Gemini API key** (`GEMINI_API_KEY`)
- Optional host tools for server-side code execution: `python3`, `gcc`, `g++`, `prlimit`

### Installation & Local Development

1. Install dependencies:

   ```bash
   npm install
   ```

2. Create a `.env` file from the example template and add your API key:

   ```bash
   cp .env.example .env
   ```

   ```env
   GEMINI_API_KEY="your_gemini_api_key"
   APP_URL="http://localhost:3000"
   ```

3. Start the development server:

   ```bash
   npm run dev
   ```

   The app will be available at `http://localhost:3000`.

### Available Scripts

| Command | Description |
| :--- | :--- |
| `npm run dev` | Starts the Express + Vite development server on port `3000` |
| `npm run build` | Builds the production frontend bundle into `dist/` |
| `npm start` | Runs the Express server in production mode (`NODE_ENV=production`) |
| `npm run lint` | Runs TypeScript type-checking (`tsc --noEmit`) |
| `npm run preview` | Previews the built Vite bundle |
| `npm run clean` | Removes `dist/` and `server.js` |

## API Endpoints

All AI calls and subprocess executions are handled server-side in `server.ts`:

- `POST /api/solve` — Generates 2–4 distinct solutions, complexity breakdowns, and starter test cases.
- `POST /api/trace-solution` — Generates flowchart stages and line-synced execution trace steps on demand.
- `POST /api/verify-test` — Mentally traces a solution against a custom or suite test case.
- `POST /api/generate-tests` — Appends non-duplicate edge and boundary test cases.
- `POST /api/ask-solution` — Answers follow-up questions about the active solution.
- `POST /api/run-code` — Compiles/runs Python, TypeScript, C, or C++ in a temporary directory with resource limits.

## Project Structure

```text
├── server.ts                          # Express API server, Gemini integration & code runner
├── shared/
│   └── types.ts                       # Shared TypeScript interfaces
├── index.html                         # HTML entry point & metadata
├── vite.config.ts                     # Vite & Tailwind CSS v4 configuration
├── .env.example                       # Environment variable template
└── src/
    ├── App.tsx                        # Main workspace shell, history & routing state
    ├── main.tsx                       # React entry point
    ├── index.css                      # Tailwind import, fonts & syntax theme colors
    ├── components/
    │   ├── BrandLogo.tsx              # LogicLanes SVG logo
    │   ├── CodeBlock.tsx              # Syntax-highlighted code viewer with copy/save/wrap
    │   ├── CompareView.tsx            # Complexity matrix, growth chart & side-by-side diff
    │   ├── Composer.tsx               # Language selector, prompt box & starter examples
    │   ├── DataStructureVisualizer.tsx# Array/map state visualizer for execution traces
    │   ├── ExecutionFlowView.tsx      # Flowchart, playback controls & variable watch
    │   ├── FeatureGuideModal.tsx      # Interactive 7-step feature tour modal
    │   ├── RunPanel.tsx               # Editable code runner scratchpad
    │   ├── Sidebar.tsx                # Program history, search, bookmarks & theme toggle
    │   ├── SolutionsView.tsx          # Solution tabs, walkthroughs & follow-up Q&A
    │   ├── TermsModal.tsx             # Terms & notice modal
    │   └── TestCasesView.tsx          # Categorized test suite & custom input tracing
    └── utils/
        ├── api.ts                     # API fetch helper
        ├── complexity.ts              # Big-O helpers & Markdown report export
        ├── languages.ts               # Supported languages, styles & starter problems
        ├── runCode.ts                 # Browser Web Worker JS runner & server runner client
        └── syntaxHighlight.tsx        # Lightweight syntax highlighter
```

## Notes

- Program history and theme preferences are stored locally in the browser (`localStorage`); no user database is required.
- Never commit your `.env` file or real `GEMINI_API_KEY` to GitHub.

## 👤 Author

**Sabiha** — Aspiring Software Engineer focused on Java backend development, Spring Boot, AI-powered applications, and building production-ready systems with strong testing practices.

