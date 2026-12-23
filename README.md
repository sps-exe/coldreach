# ColdReach

Turns a job post and one of your GitHub projects into three short messages you can send on LinkedIn or by email.

**[Try it live](https://sps-exe.github.io/coldreach/)** and press "Try an example". No sign-up, no API key needed.

![The ColdReach page: a job post and a GitHub username filled in on an airmail envelope](docs/form.webp)

## Why I built it

Students send a lot of cold messages for internships, and most sound the same: long, vague and all about the sender. ColdReach starts from what the post says and something you have already built, and keeps each message short with one small ask.

## How to use it

1. Paste the job post.
2. Type your name and, if you have one, your GitHub username.
3. Press "Write three messages", copy the one that sounds most like you, and send it yourself.

"Add details" has everything optional, such as the person's name or one real thing you noticed about them.

![Three messages for one job post, each with a postmark that shows its word count and number of asks](docs/result.webp)

## How it works

Plain HTML, CSS and JavaScript, with no server and no packages.

- **Reading the post.** Simple rules look for the company, role, skills and one line about the work. They miss some posts, so the page shows what was found and you can correct it.
- **Finding a project.** Your public repos are scored by the words they share with the post. You can pick another one.
- **Writing.** Built-in templates write three drafts that differ in how they open, how they are built and what they ask for: a friendly letter, a short fact sheet, and one that starts with your project. With a Gemini key, Google's Gemini writes them instead.
- **Checking.** Each message is checked for length (80 words on LinkedIn, 120 by email), buzzwords and exactly one ask. The postmark turns red when something needs fixing.
- **Showing its work.** Under the messages, the job post and a message are marked side by side, each project shows its points, and a typical bad message goes through the same checks.

![The job post and a message side by side, with the role, company, work and skills marked in both](docs/how.webp)

## Privacy

- Your GitHub username is sent to GitHub to list your public repos.
- Your details and the job post go to Google only if you add a Gemini key.
- The key is kept in memory and is gone when you reload. Nothing is saved.

## Run it

```bash
git clone https://github.com/sps-exe/coldreach.git
cd coldreach
npx serve
```

Open the address it prints. `npm test` runs the tests (Node 22 or newer, nothing to install).

For the public site, `node build.mjs` joins the page, styles and code into one file, so a browser never mixes two versions.

To let Gemini write the messages, open Settings and add a [free API key](https://aistudio.google.com/app/apikey).

## Known limits

- The post reader knows common English job posts and a fixed list of skills.
- The templates can only quote your repo's own description, so a clear description gives better messages.
- GitHub allows 60 lookups an hour without signing in.

Built by [Shaurya Pratap Singh](https://github.com/sps-exe).
