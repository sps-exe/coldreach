# ColdReach

ColdReach is a browser-based outreach assistant that turns a job post, collaboration brief, or networking context into personalized cold messages.

It combines GitHub repo context, lightweight opportunity analysis, and AI-assisted drafting to help students and early-career builders send sharper outreach faster.

## Live Demo

[Open the app](https://sps-exe.github.io/coldreach/)

## Why This Project Stands Out

- Static frontend app with zero backend setup
- Pulls public GitHub repositories and ranks them for message relevance
- Generates multiple outreach styles instead of one generic draft
- Includes follow-up suggestions, quality checks, and send-time guidance
- Gracefully falls back to local analysis/generation when Gemini quota is exhausted

## Core Features

- `GitHub repo fetch + ranking`
  Pulls repositories from the public GitHub API and surfaces the most relevant projects for the current outreach context.

- `Opportunity analysis`
  Parses pasted job posts or brief descriptions to suggest purpose, platform, skill emphasis, and context clues.

- `Multi-version outreach generation`
  Produces:
  - Warm & Human
  - Sharp & Professional
  - Bold & Pattern-Interrupt

- `Built-in output validation`
  Checks message length, CTA count, banned buzzwords, and weak opening patterns.

- `Quota-safe fallback mode`
  If Gemini rate-limits the API key, the app still returns usable analysis and message drafts locally instead of hard failing.

## Tech Stack

- HTML
- CSS
- Vanilla JavaScript (ES modules)
- GitHub REST API
- Google Gemini API
- GitHub Pages for deployment

## How It Works

1. Enter your profile details and GitHub username.
2. Fetch repositories to give the app project context.
3. Paste a job post or opportunity brief.
4. Let the app infer purpose, platform, and messaging direction.
5. Generate multiple outreach variants plus follow-ups and quality checks.

## Reliability Notes

- API keys are stored only in browser `localStorage`.
- GitHub data is fetched directly from the public GitHub API.
- Gemini calls are made directly from the browser.
- If Gemini returns malformed or truncated structured output, the app retries with stricter settings.
- If Gemini quota is exhausted, the app falls back to local heuristics so the workflow still works.

## Local Run

No build step is required.

1. Clone the repository.
2. Open [index.html](./index.html) in a modern browser.
3. Add a Gemini API key in Settings.
4. Start testing outreach flows.

Gemini API keys can be created here:

[https://aistudio.google.com/app/apikey](https://aistudio.google.com/app/apikey)

## Project Structure

- [index.html](./index.html) - App shell and UI markup
- [src/app.js](./src/app.js) - Main orchestration and form flow
- [src/components/settings.js](./src/components/settings.js) - Settings panel behavior and persistence
- [src/components/repoFetcher.js](./src/components/repoFetcher.js) - GitHub repo fetch flow and chip rendering
- [src/components/outputRenderer.js](./src/components/outputRenderer.js) - Output cards, copy buttons, and follow-up rendering
- [src/utils/github.js](./src/utils/github.js) - GitHub API integration
- [src/utils/claude.js](./src/utils/claude.js) - Gemini request handling, parsing, retries, and local fallback logic
- [src/utils/storage.js](./src/utils/storage.js) - Local storage helpers
- [src/styles](./src/styles) - Design tokens, layout, and component styling

## Resume-Friendly Highlights

- Built and deployed a client-side AI product to GitHub Pages
- Integrated external APIs without a backend
- Added structured-output handling, retry logic, and truncation mitigation for LLM responses
- Designed graceful degradation so the app remains usable during model quota failures

## Future Improvements

- Export message sets as PDF or copy-ready share cards
- Save outreach history locally
- Add company/recruiter profile enrichment
- Support more tone presets and outreach goals
