const SYSTEM = `You are an expert cold outreach copywriter who deeply understands human psychology and professional communication.

Given structured sender and recipient information, you will:

1. Analyze all GitHub repos provided. Pick the single most relevant one for this specific outreach context (match repo domain to purpose and recipient's work). If no repos provided, skip this step.

2. Write exactly 3 cold outreach messages:
   - VERSION 1: Warm & Human — conversational, peer-to-peer, no corporate stiffness
   - VERSION 2: Sharp & Professional — crisp, confident, zero fluff, respects their time
   - VERSION 3: Bold & Pattern-Interrupt — opens unexpectedly, provocative or hyper-specific

ABSOLUTE RULES — never break these:
- Zero placeholders or brackets in final messages. Write real sentences with real words.
- Subject line: under 7 words, no salesy words
- First line: must NOT start with "I", "My name is", or "I hope this"
- Max length: 120 words for email, 80 words for LinkedIn DM
- Exactly ONE call to action per message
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
  "repo_candidates": [
    { "name": "", "reason": "", "fit_score": 0 }
  ],
  "versions": [
    { "label": "Warm & Human", "subject": "", "message": "", "why_it_works": "" },
    { "label": "Sharp & Professional", "subject": "", "message": "", "why_it_works": "" },
    { "label": "Bold & Pattern-Interrupt", "subject": "", "message": "", "why_it_works": "" }
  ],
  "follow_ups": [
    { "label": "Follow-up 1 (3 days)", "message": "" },
    { "label": "Follow-up 2 (7 days)", "message": "" }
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
  "suggested_skill": "",
  "recipient_title": "",
  "recipient_company": "",
  "context_clue": "",
  "extra_notes": "",
  "keywords": ["", "", ""],
  "repo_focus_keywords": ["", "", ""],
  "followup_strategy": ""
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
    repo_candidates: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          name: { type: 'string' },
          reason: { type: 'string' },
          fit_score: { type: 'number' }
        },
        required: ['name', 'reason', 'fit_score']
      }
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
  required: ['chosen_repo', 'repo_candidates', 'versions', 'follow_ups', 'personalization_tips', 'avoid']
};

const ANALYZE_RESPONSE_SCHEMA = {
  type: 'object',
  properties: {
    suggested_purpose: { type: 'string' },
    suggested_platform: { type: 'string' },
    suggested_skill: { type: 'string' },
    recipient_title: { type: 'string' },
    recipient_company: { type: 'string' },
    context_clue: { type: 'string' },
    extra_notes: { type: 'string' },
    keywords: {
      type: 'array',
      items: { type: 'string' }
    },
    repo_focus_keywords: {
      type: 'array',
      items: { type: 'string' }
    },
    followup_strategy: { type: 'string' }
  },
  required: ['suggested_purpose', 'suggested_platform', 'suggested_skill', 'recipient_title', 'recipient_company', 'context_clue', 'extra_notes', 'keywords', 'repo_focus_keywords', 'followup_strategy']
};

const stripFences = (text) => {
  const value = (text || '').trim();
  if (!value.startsWith('```')) {
    return value;
  }

  return value
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```$/, '')
    .trim();
};

const unwrapJSONString = (value) => {
  if (typeof value !== 'string') {
    return value;
  }

  const trimmed = value.trim();
  if (!trimmed) {
    return trimmed;
  }

  if ((trimmed.startsWith('"') && trimmed.endsWith('"')) || (trimmed.startsWith('\'') && trimmed.endsWith('\''))) {
    try {
      return JSON.parse(trimmed);
    } catch {
      return value;
    }
  }

  return value;
};

const parseJSON = (text) => {
  const cleaned = unwrapJSONString(stripFences(text));

  try {
    return JSON.parse(cleaned);
  } catch {
    const start = cleaned.indexOf('{');
    const end = cleaned.lastIndexOf('}');

    if (start >= 0 && end > start) {
      const candidate = cleaned.slice(start, end + 1);
      return JSON.parse(candidate);
    }

    throw new Error('Gemini returned invalid JSON.');
  }
};

const repairLooseJSON = (text) => (text || '')
  .replace(/[\u201C\u201D]/g, '"')
  .replace(/[\u2018\u2019]/g, "'")
  .replace(/,\s*([}\]])/g, '$1')
  .replace(/([{,]\s*)([A-Za-z0-9_]+)(\s*:)/g, '$1"$2"$3')
  .replace(/:\s*'([^'\\]*(?:\\.[^'\\]*)*)'/g, (_, inner) => `: ${JSON.stringify(inner)}`);

const tryParseWithRepairs = (text) => {
  const attempts = [];
  const base = stripFences(text || '').trim();
  if (!base) {
    throw new Error('Gemini returned an empty response.');
  }

  attempts.push(base);

  const blockStart = base.indexOf('{');
  const blockEnd = base.lastIndexOf('}');
  if (blockStart >= 0 && blockEnd > blockStart) {
    attempts.push(base.slice(blockStart, blockEnd + 1));
  }

  const repaired = repairLooseJSON(attempts[attempts.length - 1]);

  attempts.push(repaired);
  attempts.push(repairLooseJSON(base));

  for (const candidate of attempts) {
    try {
      return parseJSON(candidate);
    } catch {
      // continue
    }
  }

  throw new Error('Model returned malformed JSON. Please click Generate again.');
};

const GEMINI_PREFERRED_MODELS = [
  'gemini-2.5-flash',
  'gemini-2.0-flash',
  'gemini-1.5-flash',
  'gemini-1.5-pro',
  'gemini-pro'
];

let resolvedModelCache = null;

const getGeminiText = (payload) => {
  const candidates = Array.isArray(payload?.candidates) ? payload.candidates : [];
  const parts = Array.isArray(candidates[0]?.content?.parts) ? candidates[0].content.parts : [];
  return parts.map((part) => part?.text || '').join('\n').trim();
};

const extractGeminiError = (raw, status) => {
  try {
    const parsed = JSON.parse(raw);
    return parsed?.error?.message || raw || `Gemini API error (${status}).`;
  } catch {
    return raw || `Gemini API error (${status}).`;
  }
};

const normalizeModelName = (modelName) => (modelName || '').replace(/^models\//, '').trim();

const buildThinkingConfig = (model) => {
  const normalized = normalizeModelName(model);

  if (normalized.startsWith('gemini-2.5')) {
    return { thinkingBudget: 0 };
  }

  return null;
};

const isRetryableModelOutputError = (message) => /invalid json|malformed json|empty content|failed to parse|unexpected response|not found for api version|is not found/i.test(message || '');

const normalizeGeminiErrorMessage = (message) => {
  const text = (message || '').trim();

  if (/quota exceeded|rate limit|resource_exhausted|free[_ -]?tier[_ -]?requests/i.test(text)) {
    return 'This Gemini API key has hit its current Google quota or rate limit. Wait a few minutes and try again, or use a different Gemini key/project with available quota.';
  }

  if (/api key not valid|invalid api key|permission denied|api_key_invalid/i.test(text)) {
    return 'That Gemini API key looks invalid or doesn\'t have access. Double-check the key in Settings and make sure the Generative Language API is enabled for that Google project.';
  }

  return text;
};

const listGeminiModels = async (apiKey) => {
  const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(apiKey)}`);
  const raw = await response.text();

  if (!response.ok) {
    throw new Error(extractGeminiError(raw, response.status));
  }

  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed?.models) ? parsed.models : [];
  } catch {
    throw new Error('Failed to read available Gemini models.');
  }
};

const resolveGeminiModel = async (apiKey) => {
  if (resolvedModelCache) {
    return resolvedModelCache;
  }

  const models = await listGeminiModels(apiKey);
  const supportsGenerate = models.filter((model) => Array.isArray(model?.supportedGenerationMethods) && model.supportedGenerationMethods.includes('generateContent'));
  const availableNames = supportsGenerate.map((model) => normalizeModelName(model?.name));

  for (const preferred of GEMINI_PREFERRED_MODELS) {
    if (availableNames.includes(preferred)) {
      resolvedModelCache = preferred;
      return preferred;
    }
  }

  if (availableNames.length > 0) {
    resolvedModelCache = availableNames[0];
    return availableNames[0];
  }

  throw new Error('No Gemini model with generateContent support is available for this API key.');
};

const callGemini = async ({ apiKey, systemText, userText, maxOutputTokens, temperature, responseSchema }) => {
  const model = await resolveGeminiModel(apiKey);
  const thinkingConfig = buildThinkingConfig(model);
  const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      systemInstruction: {
        parts: [{ text: systemText }]
      },
      contents: [{
        role: 'user',
        parts: [{ text: userText }]
      }],
      generationConfig: {
        maxOutputTokens,
        temperature,
        responseMimeType: 'application/json',
        ...(thinkingConfig ? { thinkingConfig } : {}),
        ...(responseSchema ? { responseJsonSchema: responseSchema } : {})
      }
    })
  });

  const raw = await response.text();

  if (!response.ok) {
    const message = normalizeGeminiErrorMessage(extractGeminiError(raw, response.status));
    if (/not found for api version|is not found/i.test(message)) {
      resolvedModelCache = null;
    }
    throw new Error(message);
  }

  try {
    return JSON.parse(raw);
  } catch {
    throw new Error(raw || 'Unexpected response from Gemini API.');
  }
};

const parseFromGeminiResponse = (parsedResponse) => {
  const finishReason = parsedResponse?.candidates?.[0]?.finishReason || '';
  if (finishReason === 'MAX_TOKENS') {
    throw new Error('Model response was truncated before completion.');
  }

  const text = getGeminiText(parsedResponse);

  if (!text) {
    throw new Error('Model returned empty content.');
  }

  return tryParseWithRepairs(text);
};

const STRICT_JSON_SUFFIX = '\n\nReturn only valid JSON with double-quoted keys and strings. Do not wrap the response in markdown fences. If a field is unknown, use an empty string, 0, or an empty array.';

const callAndParseWithRetry = async ({ apiKey, systemText, userText, maxOutputTokens, temperature, responseSchema }) => {
  let lastError = null;
  const attempts = [
    {
      responseSchema,
      temperature,
      systemText
    },
    {
      responseSchema,
      temperature: 0.1,
      systemText
    },
    {
      responseSchema: null,
      temperature: 0.1,
      systemText: `${systemText}${STRICT_JSON_SUFFIX}`,
      maxOutputTokens: Math.max(maxOutputTokens, 3200)
    }
  ];

  for (const attempt of attempts) {
    try {
      const parsedResponse = await callGemini({
        apiKey,
        systemText: attempt.systemText,
        userText,
        maxOutputTokens: attempt.maxOutputTokens || maxOutputTokens,
        temperature: attempt.temperature,
        responseSchema: attempt.responseSchema
      });

      return parseFromGeminiResponse(parsedResponse);
    } catch (error) {
      lastError = error;

      if (!isRetryableModelOutputError(error?.message)) {
        break;
      }
    }
  }

  throw new Error(lastError?.message || 'Failed to parse model output.');
};

export const generateMessages = async (payload) => {
  const { apiKey, ...publicPayload } = payload;

  if (!apiKey) {
    throw new Error('Missing Gemini API key.');
  }

  const USER = JSON.stringify(publicPayload);

  return callAndParseWithRetry({
    apiKey,
    systemText: SYSTEM,
    userText: USER,
    maxOutputTokens: 3200,
    temperature: 0.5,
    responseSchema: GENERATE_RESPONSE_SCHEMA
  });
};

export const analyzeOpportunity = async ({ apiKey, opportunityText, purpose, platform }) => {
  if (!apiKey) {
    throw new Error('Missing Gemini API key.');
  }

  if (!(opportunityText || '').trim()) {
    throw new Error('Paste an opportunity brief first.');
  }

  const USER = JSON.stringify({
    opportunity_text: opportunityText,
    current_purpose: purpose || '',
    current_platform: platform || ''
  });

  return callAndParseWithRetry({
    apiKey,
    systemText: ANALYZE_SYSTEM,
    userText: USER,
    maxOutputTokens: 1000,
    temperature: 0.3,
    responseSchema: ANALYZE_RESPONSE_SCHEMA
  });
};
