# ColdReach

Turns a job post and your GitHub projects into three short, personal messages you can send on LinkedIn or by email.

**[Try it live](https://sps-exe.github.io/coldreach/)** (no sign-up, and it works without an API key)

![Three message drafts for a job post, written by the built-in templates](docs/result.webp)

## Why I built it

Students send a lot of cold messages for internships, and most sound the same: long, vague and all about the sender. ColdReach starts from something real, a project you have already built, and keeps each message short with one small ask.

## How to use it

1. Enter your name, main skill and GitHub username.
2. Paste the job post. ColdReach fills in what it can find.
3. Add one real thing you noticed about the person or company.
4. Get a warm, a sharp and a bold version, plus two follow-ups.

It does not send anything. You copy the version you like and send it yourself.

![The form, filled in from a job post](docs/form.webp)

## How it works

Plain HTML, CSS and JavaScript, with no build step and no server.

- **Finding the right project.** Your public repos are scored by the words they share with your skill and the job post. The app shows which words matched.
- **Writing.** With a Gemini key, Google's Gemini writes the messages. Without one, or when the key runs out of quota, built-in templates take over and the page says so.
- **Checking.** Every draft is checked for length (80 words on LinkedIn, 120 by email), buzzwords, and exactly one ask. If a Gemini draft fails, it is sent back once with the list of problems.
- **Privacy.** Your key is held in memory only and is gone when you reload. Your details go to Google only if you add a key.

## Run it

```bash
git clone https://github.com/sps-exe/coldreach.git
cd coldreach
npx serve
```

Open the address it prints. Opening `index.html` directly will not work, because browsers block JavaScript modules on local files.

To let Gemini write the messages, open Settings and add a [free API key](https://aistudio.google.com/app/apikey).

Run the tests with `npm test` (Node 22 or newer, nothing to install).

## Project layout

```
index.html                 the page
src/app.js                 connects the form, the writing and the results
src/utils/drafts.js        job post reader, repo ranking, templates and checks
src/utils/gemini.js        prompts and Gemini requests
src/utils/github.js        loads public repos
src/components/            settings, repo list and results
tests/                     tests for the writing, checks and Gemini handling
```

## Known limits

- GitHub allows 60 lookups an hour without signing in.
- The template drafts are a solid start, but Gemini's are more specific. Read any draft before you send it.

Built by [Shaurya Pratap Singh](https://github.com/sps-exe).
