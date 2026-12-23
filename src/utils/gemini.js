const SYSTEM = `You are an expert cold outreach copywriter who deeply understands human psychology and professional communication.

Given structured sender and recipient information, you will:

1. Analyze all GitHub repos provided. Pick the single most relevant one for this specific outreach context (match repo domain to purpose and recipient's work). If no repos are provided, leave chosen_repo empty and do not mention any project.

2. Write exactly 3 cold outreach messages:
   - VERSION 1, labelled Friendly: conversational, peer-to-peer, no corporate stiffness
   - VERSION 2, labelled To the point: crisp, confident, zero fluff, respects their time
   - VERSION 3, labelled Bold: opens unexpectedly, provocative or hyper-specific

The three must open differently, be built differently and ask for different things. Do not reword one message three times.

ABSOLUTE RULES — never break these:
- Use only facts from the input. Never invent a post, video, paper, product detail or achievement. If there is no context clue, keep it general.
- Use at least one detail from the job post and one from the chosen project, when they are given.
- The skills in the job post are what they want. Do not claim the sender has them unless the input or a repo shows it.
- If recipientName is empty, greet with "Hi there" or no name. Never make up a name.
- Zero placeholders or brackets in final messages. Write real sentences with real words.
- Subject line: under 7 words, no salesy words
- First line: must NOT start with "I", "My name is", or "I hope this"
- Max length: 120 words for email, 80 words for LinkedIn DM
- Exactly ONE call to action per message
- If previous_issues is present, fix every issue listed there
- CTA must be lightweight: 15-min call, voice note, or quick reply
- No buzzwords: synergy, circle back, touch base, leverage, game-changer, reach out
- Compliments must be specific — no hollow praise
- No emoji unless platform is LinkedIn DM and tone is casual

STRATEGY BY PURPOSE:
- Job/Internship → lead with a specific project + skill, frame ask as learning not just getting hired
- YouTube Collaboration → reference a specific video + the gap your angle fills for their audience
- Mentorship & Advice → open with a precise thing learned from them, ask for direction not shortcuts
- Freelance Project → spot a real problem in their product/channel, offer a specific fix
- Podcast/Interview → pitch a specific angle that fits their show's existing theme
- Research Opportunity → reference their actual paper/work, show you've done the reading
- Networking → find common ground first, make ask about exchange not extraction
- Custom → adapt psychology to whatever the stated purpose describes

Respond ONLY with this JSON, no other text:
{
  "chosen_repo": { "name": "", "reason": "" },
  "versions": [
    { "label": "Friendly", "subject": "", "message": "", "why_it_works": "" },
    { "label": "To the point", "subject": "", "message": "", "why_it_works": "" },
    { "label": "Bold", "subject": "", "message": "", "why_it_works": "" }
  ],
  "follow_ups": [
    { "label": "After 3 days", "message": "" },
    { "label": "After 7 days", "message": "" }
  ],
  "personalization_tips": ["", "", ""],
  "avoid": ["", ""]
}`;

const ANALYZE_SYSTEM = `You are an opportunity parser and outreach strategist.

Given a pasted job post, collaboration brief, or opportunity text, extract practical data for auto-filling an outreach form.

Rules:
- Respond with JSON only.
- No placeholders or brackets.
- Infer likely purpose and platform from context.
- Keep extracted text concise and usable.

Return exactly:
{
  "suggested_purpose": "",
  "suggested_platform": "LinkedIn DM or Email",
  "recipient_title": "",
  "recipient_company": "",
  "context_clue": "",
  "extra_notes": "",
  "repo_focus_keywords": ["", "", ""]
}`;

const GENERATE_RESPONSE_SCHEMA = {
  type: 'object',
  properties: {
    chosen_repo: {
      type: 'object',
      properties: {
        name: { type: 'string' },
        reason: { type: 'string' }
      },
      required: ['name', 'reason']
    },
    versions: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          label: { type: 'string' },
          subject: { type: 'string' },
          message: { type: 'string' },
          why_it_works: { type: 'string' }
        },
        required: ['label', 'subject', 'message', 'why_it_works']
      }
    },
    follow_ups: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          label: { type: 'string' },
          message: { type: 'string' }
        },
        required: ['label', 'message']
      }
    },
    personalization_tips: {
      type: 'array',
      items: { type: 'string' }
    },
    avoid: {
      type: 'array',
      items: { type: 'string' }
    }
  },
  required: ['chosen_repo', 'versions', 'follow_ups', 'personalization_tips', 'avoid']
};

const ANALYZE_RESPONSE_SCHEMA = {
  type: 'object',
  properties: {
    suggested_purpose: { type: 'string' },
    suggested_platform: { type: 'string' },
    recipient_title: { type: 'string' },
    recipient_company: { type: 'string' },
    context_clue: { type: 'string' },
    extra_notes: { type: 'string' },
    repo_focus_keywords: {
      type: 'array',
      items: { type: 'string' }
    }
  },
  required: ['suggested_purpose', 'suggested_platform', 'recipient_title', 'recipient_company', 'context_clue', 'extra_notes', 'repo_focus_keywords']
};

// Checked against ai.google.dev in December 2026. The first one the key can use is picked.
const PREFERRED_MODELS = ['gemini-3.5-flash-lite', 'gemini-3.6-flash', 'gemini-3.8-flash', 'gemini-flash-latest'];
const API = 'https://generativelanguage.googleapis.com/v1beta';

/** `busy` means Google cannot answer right now, so template drafts are a fair substitute. */
export class GeminiError extends Error {
  constructor(message, { busy = false, retry = false } = {}) {
    super(message);
    this.busy = busy;
    this.retry = retry;
  }
}

const request = async (apiKey, path, body) => {
  let response;
  try {
    response = await fetch(`${API}/${path}`, {
      method: body ? 'POST' : 'GET',
      headers: { 'x-goog-api-key': apiKey, 'Content-Type': 'application/json' },
      body: body && JSON.stringify(body),
      signal: AbortSignal.timeout(60_000)
    });
  } catch {
    throw new GeminiError('Gemini could not be reached.', { busy: true });
  }

  const data = await response.json().catch(() => ({}));
  if (response.ok) return data;

  const reason = data.error?.message || `error ${response.status}`;
  if (response.status === 429) throw new GeminiError('This Gemini key has used up its quota for now.', { busy: true });
  if (response.status >= 500) throw new GeminiError('Gemini is overloaded right now.', { busy: true });
  if (/api key|permission/i.test(reason)) {
    throw new GeminiError('Gemini did not accept this API key. Check it in Settings.');
  }
  throw new GeminiError(`Gemini refused the request: ${reason}`);
};

const resolved = { apiKey: '', model: '' };

const resolveModel = async (apiKey) => {
  if (resolved.apiKey === apiKey) return resolved.model;

  const { models = [] } = await request(apiKey, 'models?pageSize=1000');
  const names = models
    .filter((model) => model.supportedGenerationMethods?.includes('generateContent'))
    .map((model) => model.name.replace(/^models\//, ''));
  const model = PREFERRED_MODELS.find((name) => names.includes(name))
    || names.find((name) => /^gemini-[\d.]+-flash(-lite)?$/.test(name));
  if (!model) throw new GeminiError('This API key has no Gemini Flash model available.');

  Object.assign(resolved, { apiKey, model });
  return model;
};

const parseAnswer = (data, isUsable) => {
  if (data.promptFeedback?.blockReason) throw new GeminiError('Gemini declined to answer this request. Try rewording it.');
  const candidate = data.candidates?.[0];
  if (candidate?.finishReason === 'MAX_TOKENS') throw new GeminiError('The answer from Gemini was cut off.', { retry: true });
  const text = (candidate?.content?.parts || []).filter((part) => !part.thought).map((part) => part.text || '').join('');
  let answer = null;
  try {
    answer = JSON.parse(text);
  } catch {
    // reported below, like any other unusable answer
  }
  if (!answer || !isUsable(answer)) throw new GeminiError('Gemini returned an answer that could not be read.', { retry: true });
  return answer;
};

const ask = async ({ apiKey, system, input, schema, temperature, isUsable = () => true }) => {
  const model = await resolveModel(apiKey);
  const body = {
    systemInstruction: { parts: [{ text: system }] },
    contents: [{ role: 'user', parts: [{ text: JSON.stringify(input) }] }],
    generationConfig: {
      temperature,
      maxOutputTokens: 8192,
      responseMimeType: 'application/json',
      responseJsonSchema: schema
    }
  };

  try {
    return parseAnswer(await request(apiKey, `models/${model}:generateContent`, body), isUsable);
  } catch (error) {
    if (!error.retry) throw error;
    return parseAnswer(await request(apiKey, `models/${model}:generateContent`, body), isUsable);
  }
};

export const generateWithGemini = (apiKey, input) => ask({
  apiKey, input, system: SYSTEM, schema: GENERATE_RESPONSE_SCHEMA, temperature: 0.5,
  isUsable: ({ versions }) => Array.isArray(versions) && versions.length > 0
    && versions.every((version) => typeof version?.message === 'string' && version.message.trim())
});

export const analyzeWithGemini = (apiKey, opportunityText) => ask({
  apiKey, input: { opportunity_text: opportunityText }, system: ANALYZE_SYSTEM, schema: ANALYZE_RESPONSE_SCHEMA, temperature: 0.3
});
