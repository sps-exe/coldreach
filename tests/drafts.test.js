import test from 'node:test';
import assert from 'node:assert/strict';
import { analyzeLocally, checkVersion, countAsks, draftLocally, rankRepos } from '../src/utils/drafts.js';

const repo = (name, description = '', language = '', stars = 0) => ({ name, description, language, stars, topics: [], url: `https://github.com/me/${name}` });

const input = (changes = {}) => ({
  senderName: 'Asha Rao', degree: 'B.Tech CS & AI', college: 'Rishihood University', skill: 'React',
  recipientName: 'Priya', recipientTitle: '', recipientCompany: 'Razorpay', purpose: 'Job / Internship',
  platform: 'LinkedIn DM', context: '', extraNotes: '', rankedRepos: [], ...changes
});

test('reads a job post without guessing', () => {
  const result = analyzeLocally('We are hiring a frontend intern at Razorpay to work with our internal admin tools in React and Node.js.');
  assert.equal(result.suggested_purpose, 'Job / Internship');
  assert.equal(result.recipient_company, 'Razorpay');
  assert.equal(result.suggested_skill, 'frontend');
  assert.equal(result.suggested_platform, '', '"admin" is not a DM');

  const vague = analyzeLocally('Our internal collaboration platform handles reactions. Join our team!');
  assert.deepEqual([vague.suggested_purpose, vague.suggested_skill, vague.recipient_company], ['', '', '']);
  assert.equal(analyzeLocally('Send it to jobs@acme.com').suggested_platform, 'Email');
});

test('ranks repos by whole words and says why', () => {
  const ranked = rankRepos([repo('reactions', 'Emoji picker'), repo('shop', 'Storefront in React', 'TypeScript')], { skill: 'React', opportunityText: '' });
  assert.equal(ranked[0].name, 'shop');
  assert.equal(ranked[0].fit_reason, 'Mentions react.');
  assert.match(ranked[1].fit_reason, /Nothing matched/);
  assert.equal(rankRepos([repo('new'), repo('old')], { skill: 'Rust', opportunityText: '' })[0].name, 'new', 'ties keep the most recent first');
});

test('counts one ask per sentence', () => {
  assert.equal(countAsks('Would you be open to a quick reply?'), 1);
  assert.equal(countAsks('Could we do a 15-minute call? Or would you send a voice note?'), 2);
  assert.equal(countAsks('I fixed the API calls.'), 0);
});

test('finds the problems it promises to find', () => {
  const issues = (message, subject = 'Hi') => checkVersion({ subject, message }, 'Email').join('; ');
  assert.match(issues('I am great. Would you reply?'), /opens by talking about you/);
  assert.match(issues('Hi, let us leverage this. Would you reply?'), /buzzword/);
  assert.match(issues('Hi there.'), /no clear ask/);
  assert.match(issues(`${'word '.repeat(121)} would you reply?`), /longer than 120/);
  assert.match(issues('Hi. Would you reply?', 'one two three four five six seven'), /subject/);
});

test('every template draft passes its own checks', () => {
  const project = repo('forge-os', 'A daily dashboard for engineers that tracks LeetCode, GitHub and streaks in one place, with reminders and reports.', 'TypeScript');
  const purposes = ['Job / Internship', 'YouTube Collaboration', 'Mentorship & Advice', 'Freelance Project', 'Podcast / Interview', 'Research Opportunity', 'Networking', 'a guest lecture'];
  for (const purpose of purposes) {
    for (const platform of ['LinkedIn DM', 'Email']) {
      for (const context of ['', 'your post on payment retries.']) {
        for (const rankedRepos of [[], [project]]) {
          for (const version of draftLocally(input({ purpose, platform, context, rankedRepos })).versions) {
            assert.deepEqual(checkVersion(version, platform), [], `${purpose}, ${platform}, ${version.label}:\n${version.message}`);
            assert.doesNotMatch(version.message, /undefined|\.\.|\bnull\b/);
          }
        }
      }
    }
  }
});

test('finds the company in ordinary posts, or leaves it empty', () => {
  const company = (text) => analyzeLocally(text).recipient_company;
  assert.equal(company('We are hiring at Razorpay\n\nResponsibilities:\nShip things'), 'Razorpay');
  assert.equal(company('Backend engineer at Bangalore office. Company: Freshworks'), 'Freshworks');
  assert.equal(company('Company: Zepto\nRole: SDE intern'), 'Zepto');
  assert.equal(company('Intern at Google India Pvt. Ltd. in Hyderabad'), 'Google India Pvt. Ltd.');
  for (const text of ['Live at 5 PM IST at Mumbai', 'At Least 2 years experience', 'Book at Topmate']) assert.equal(company(text), '', text);
});

test('tells a job from a gig, a podcast or a PhD', () => {
  const purpose = (text) => analyzeLocally(text).suggested_purpose;
  assert.equal(purpose('Freelance video editor needed. This is not a full-time role.'), 'Freelance Project');
  assert.equal(purpose('Be a guest on our podcast and tell us how you left your job'), 'Podcast / Interview');
  assert.equal(purpose('Fully funded PhD position. No previous job experience needed.'), 'Research Opportunity');
  assert.equal(purpose('Hiring a video editor for our YouTube channel'), 'Job / Internship');
});

test('uses the words of the job post to pick a repo', () => {
  const repos = [repo('dotfiles', 'My config of choice'), repo('forge-os', 'Dashboard for LeetCode streaks')];
  const [best, other] = rankRepos(repos, { skill: 'Figma', opportunityText: 'Build a dashboard that tracks LeetCode streaks of our users' });
  assert.equal(best.name, 'forge-os');
  assert.equal(other.matches, false);
  const draft = draftLocally(input({ skill: 'Figma', rankedRepos: [other] }));
  assert.doesNotMatch(draft.versions[0].message, /closest thing/, 'an unrelated repo is not called the closest');
});

test('punctuates whatever the user typed', () => {
  const text = (changes) => draftLocally(input(changes)).versions.map((version) => version.message).join('\n');
  assert.doesNotMatch(text({ recipientCompany: 'Google India Pvt. Ltd.' }), /\.\./);
  assert.match(text({ context: 'how you use Kafka?' }), /how you use Kafka\?\n/);
  assert.match(text({ context: 'your post!!!' }), /your post!\n/);
  assert.match(text({ context: 'your talk\non caching' }), /your talk on caching\.\n/);
  assert.match(text({ purpose: 'a guest lecture' }), /I'm writing about this: a guest lecture\./);
});
