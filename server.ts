import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const PRIMARY_MODEL = 'gemini-3.1-flash-lite';
const FALLBACK_MODELS = ['gemini-4-hydrogen'];

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw Object.assign(
      new Error(
        'Gemini API key is not configured. Please check your key in Settings > Secrets.'
      ),
      { status: 500 }
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function getErrorStatus(err: unknown): number | undefined {
  if (typeof err === 'object' && err !== null && 'status' in err) {
    const s = Number((err as { status?: number }).status);
    if (Number.isFinite(s) && s > 0) return s;
  }
  if (err instanceof Error) {
    try {
      const parsed = JSON.parse(err.message);
      const code = Number(parsed?.error?.code);
      if (Number.isFinite(code) && code > 0) return code;
    } catch {
      // ignore non-JSON message
    }
  }
  return undefined;
}

function isFallbackableError(err: unknown): boolean {
  const status = getErrorStatus(err);
  const msg = err instanceof Error ? err.message : '';
  return (
    status === 503 ||
    status === 502 ||
    status === 504 ||
    status === 429 ||
    msg.includes('UNAVAILABLE') ||
    msg.includes('RESOURCE_EXHAUSTED') ||
    msg.includes('high demand') ||
    msg.includes('overloaded')
  );
}

async function withRetry<T>(fn: () => Promise<T>, maxAttempts = 2): Promise<T> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (err: unknown) {
      lastError = err;
      const status = getErrorStatus(err);
      const isRetryable =
        status === 429 ||
        (status !== undefined && status >= 500 && status < 600);
      if (!isRetryable || attempt === maxAttempts) {
        throw err;
      }
      const jitter = Math.floor(Math.random() * 250);
      const delayMs = 500 * Math.pow(2, attempt - 1) + jitter;
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
  throw lastError;
}

async function generateStructuredJson(
  ai: GoogleGenAI,
  options: {
    contents: string;
    systemInstruction: string;
    responseSchema: Record<string, unknown>;
  }
): Promise<string> {
  const modelsToTry = [PRIMARY_MODEL, ...FALLBACK_MODELS];

  const callModel = async (model: string) => {
    const config: Record<string, unknown> = {
      systemInstruction: options.systemInstruction,
      responseMimeType: 'application/json',
      responseSchema: options.responseSchema,
    };
    if (model === 'gemini-4-hydrogen') {
      config.thinkingConfig = { thinkingLevel: ThinkingLevel.LOW };
    }
    const response = await ai.models.generateContent({
      model,
      contents: options.contents,
      config,
    });
    return (response.text ?? '').trim();
  };

  let lastError: unknown;
  for (let i = 0; i < modelsToTry.length; i++) {
    const model = modelsToTry[i];
    try {
      const attempts = i === 0 ? 2 : 1;
      return await withRetry(() => callModel(model), attempts);
    } catch (err) {
      lastError = err;
      const hasMore = i < modelsToTry.length - 1;
      if (hasMore && isFallbackableError(err)) {
        console.warn(
          `[gemini] ${model} unavailable (${getErrorStatus(err) ?? 'err'}); retrying with ${modelsToTry[i + 1]}`
        );
        continue;
      }
      throw err;
    }
  }
  throw lastError;
}

function formatApiError(err: unknown): { status: number; message: string } {
  let rawMessage =
    err instanceof Error ? err.message : 'An unexpected error occurred while analyzing the decision.';
  const status = getErrorStatus(err) ?? 500;

  // Unwrap nested JSON error payloads returned by @google/genai
  try {
    const parsed = JSON.parse(rawMessage);
    if (parsed?.error?.message && typeof parsed.error.message === 'string') {
      rawMessage = parsed.error.message;
    }
  } catch {
    // rawMessage is already plain text
  }

  if (
    status === 403 ||
    rawMessage.includes('PERMISSION_DENIED') ||
    rawMessage.includes('API_KEY_INVALID')
  ) {
    return {
      status: 403,
      message:
        'API authentication failed. Please check or select your Gemini API key in Settings > Secrets.',
    };
  }
  if (status === 429 || rawMessage.includes('RESOURCE_EXHAUSTED')) {
    return {
      status: 429,
      message:
        'Rate limit or quota reached. Please wait a moment and try again, or check your API key quota in Settings > Secrets.',
    };
  }
  if (status === 503 || rawMessage.includes('high demand')) {
    return {
      status: 503,
      message:
        'The AI service is temporarily busy due to high demand. Please try again in a few seconds.',
    };
  }
  return {
    status: status >= 400 && status < 600 ? status : 500,
    message: rawMessage,
  };
}

const proConItemSchema = {
  type: Type.OBJECT,
  properties: {
    id: { type: Type.STRING, description: 'Short unique identifier, e.g. opt1-pro-1' },
    point: { type: Type.STRING, description: 'Crisp headline of the pro or con (5-12 words)' },
    detail: { type: Type.STRING, description: 'Specific, grounded 1-2 sentence explanation' },
    weight: {
      type: Type.INTEGER,
      description: 'Importance weight: 1 (Low), 2 (Medium), or 3 (High)',
    },
    category: {
      type: Type.STRING,
      description: 'Short 1-2 word dimension such as Cost, Risk, Growth, Lifestyle, Speed, or Quality',
    },
  },
  required: ['id', 'point', 'detail', 'weight', 'category'],
};

const swotItemSchema = {
  type: Type.OBJECT,
  properties: {
    id: { type: Type.STRING, description: 'Short unique identifier' },
    title: { type: Type.STRING, description: 'Concise 3-8 word label' },
    detail: { type: Type.STRING, description: 'Practical 1-2 sentence explanation' },
    impact: {
      type: Type.STRING,
      description: 'Exactly one of: High, Medium, Low',
    },
  },
  required: ['id', 'title', 'detail', 'impact'],
};

const decisionAnalysisSchema = {
  type: Type.OBJECT,
  properties: {
    title: {
      type: Type.STRING,
      description: 'Short, sharp editorial title for this decision (3-6 words)',
    },
    summary: {
      type: Type.STRING,
      description: 'Clear 1-2 sentence framing of the core tradeoff being evaluated',
    },
    options: {
      type: Type.ARRAY,
      description: 'Between 2 and 4 concrete, mutually distinct decision options.',
      items: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.STRING, description: 'Stable slug ID like option-1, option-2' },
          name: { type: Type.STRING, description: 'Concise option label (2-6 words)' },
          tagline: {
            type: Type.STRING,
            description: 'One short sentence describing what choosing this path entails',
          },
        },
        required: ['id', 'name', 'tagline'],
      },
    },
    prosCons: {
      type: Type.ARRAY,
      description: 'One Pros & Cons breakdown for every option in options.',
      items: {
        type: Type.OBJECT,
        properties: {
          optionId: { type: Type.STRING, description: 'Must match an option.id from options' },
          pros: {
            type: Type.ARRAY,
            description: '4 to 5 sharp, distinct pros for this option',
            items: proConItemSchema,
          },
          cons: {
            type: Type.ARRAY,
            description: '4 to 5 sharp, distinct cons for this option',
            items: proConItemSchema,
          },
        },
        required: ['optionId', 'pros', 'cons'],
      },
    },
    comparisonCriteria: {
      type: Type.ARRAY,
      description: '5 to 6 decisive criteria comparing all options side by side.',
      items: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.STRING, description: 'Unique criterion ID like crit-1' },
          name: { type: Type.STRING, description: 'Short criterion name (2-4 words)' },
          description: {
            type: Type.STRING,
            description: 'Brief explanation of what this criterion measures',
          },
          weight: {
            type: Type.INTEGER,
            description: 'Suggested default priority weight: 1 (Standard), 2 (Important), or 3 (Critical)',
          },
          evaluations: {
            type: Type.ARRAY,
            description: 'One evaluation entry for every option in options.',
            items: {
              type: Type.OBJECT,
              properties: {
                optionId: { type: Type.STRING, description: 'Matches option.id' },
                summary: {
                  type: Type.STRING,
                  description: 'Specific, scannable cell summary (8-18 words, concrete facts/tradeoffs)',
                },
                score: {
                  type: Type.INTEGER,
                  description: 'Objective score from 1 (weak) to 10 (strongest) for this criterion',
                },
              },
              required: ['optionId', 'summary', 'score'],
            },
          },
        },
        required: ['id', 'name', 'description', 'weight', 'evaluations'],
      },
    },
    swot: {
      type: Type.ARRAY,
      description: 'One complete SWOT analysis for every option in options.',
      items: {
        type: Type.OBJECT,
        properties: {
          optionId: { type: Type.STRING, description: 'Matches option.id' },
          strengths: {
            type: Type.ARRAY,
            description: '3 distinct internal strengths',
            items: swotItemSchema,
          },
          weaknesses: {
            type: Type.ARRAY,
            description: '3 distinct internal weaknesses',
            items: swotItemSchema,
          },
          opportunities: {
            type: Type.ARRAY,
            description: '3 distinct external opportunities',
            items: swotItemSchema,
          },
          threats: {
            type: Type.ARRAY,
            description: '3 distinct external threats',
            items: swotItemSchema,
          },
        },
        required: ['optionId', 'strengths', 'weaknesses', 'opportunities', 'threats'],
      },
    },
    tieBreaker: {
      type: Type.OBJECT,
      properties: {
        recommendedOptionId: {
          type: Type.STRING,
          description: 'The optionId that currently has the strongest overall edge',
        },
        headline: {
          type: Type.STRING,
          description: 'Direct, non-cliché 6-12 word verdict headline',
        },
        rationale: {
          type: Type.STRING,
          description: 'Balanced 2-3 sentence synthesis explaining why this option edges ahead and when the alternative wins',
        },
        decidingFactor: {
          type: Type.STRING,
          description: 'The single core variable or tradeoff that truly breaks the tie (1-2 sentences)',
        },
        gutCheckQuestion: {
          type: Type.STRING,
          description: 'One incisive question the user should ask themselves to reveal their true preference',
        },
        nextStep: {
          type: Type.STRING,
          description: 'One concrete, low-regret real-world step to take within 48 hours before committing',
        },
      },
      required: [
        'recommendedOptionId',
        'headline',
        'rationale',
        'decidingFactor',
        'gutCheckQuestion',
        'nextStep',
      ],
    },
  },
  required: ['title', 'summary', 'options', 'prosCons', 'comparisonCriteria', 'swot', 'tieBreaker'],
};

const evaluateCriterionSchema = {
  type: Type.OBJECT,
  properties: {
    name: { type: Type.STRING },
    description: { type: Type.STRING },
    weight: { type: Type.INTEGER },
    evaluations: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          optionId: { type: Type.STRING },
          summary: { type: Type.STRING },
          score: { type: Type.INTEGER },
        },
        required: ['optionId', 'summary', 'score'],
      },
    },
  },
  required: ['name', 'description', 'weight', 'evaluations'],
};

function sanitizeAnalysis(raw: Record<string, unknown>) {
  const options = Array.isArray(raw.options) ? raw.options : [];
  const optionIds = new Set(
    options
      .map((o) => (typeof o === 'object' && o !== null && 'id' in o ? String((o as { id: string }).id) : ''))
      .filter(Boolean)
  );

  const clamp = (val: unknown, min: number, max: number, fallback: number) => {
    const n = Number(val);
    if (!Number.isFinite(n)) return fallback;
    return Math.min(max, Math.max(min, Math.round(n)));
  };

  const normalizeImpact = (val: unknown): 'High' | 'Medium' | 'Low' => {
    if (val === 'High' || val === 'Medium' || val === 'Low') return val;
    return 'Medium';
  };

  const prosCons = (Array.isArray(raw.prosCons) ? raw.prosCons : []).map((group: any) => ({
    optionId: String(group.optionId ?? ''),
    pros: (Array.isArray(group.pros) ? group.pros : []).map((item: any, idx: number) => ({
      id: String(item.id || `${group.optionId}-pro-${idx + 1}`),
      point: String(item.point || '').trim(),
      detail: String(item.detail || '').trim(),
      weight: clamp(item.weight, 1, 5, 2),
      category: String(item.category || 'General').trim(),
    })),
    cons: (Array.isArray(group.cons) ? group.cons : []).map((item: any, idx: number) => ({
      id: String(item.id || `${group.optionId}-con-${idx + 1}`),
      point: String(item.point || '').trim(),
      detail: String(item.detail || '').trim(),
      weight: clamp(item.weight, 1, 5, 2),
      category: String(item.category || 'General').trim(),
    })),
  }));

  const comparisonCriteria = (Array.isArray(raw.comparisonCriteria) ? raw.comparisonCriteria : []).map(
    (crit: any, idx: number) => ({
      id: String(crit.id || `crit-${idx + 1}`),
      name: String(crit.name || '').trim(),
      description: String(crit.description || '').trim(),
      weight: clamp(crit.weight, 1, 3, 2),
      evaluations: (Array.isArray(crit.evaluations) ? crit.evaluations : []).map((ev: any) => ({
        optionId: String(ev.optionId ?? ''),
        summary: String(ev.summary || '').trim(),
        score: clamp(ev.score, 1, 10, 5),
      })),
    })
  );

  const cleanSwotList = (list: unknown, prefix: string) =>
    (Array.isArray(list) ? list : []).map((item: any, idx: number) => ({
      id: String(item.id || `${prefix}-${idx + 1}`),
      title: String(item.title || '').trim(),
      detail: String(item.detail || '').trim(),
      impact: normalizeImpact(item.impact),
    }));

  const swot = (Array.isArray(raw.swot) ? raw.swot : []).map((entry: any) => ({
    optionId: String(entry.optionId ?? ''),
    strengths: cleanSwotList(entry.strengths, `${entry.optionId}-s`),
    weaknesses: cleanSwotList(entry.weaknesses, `${entry.optionId}-w`),
    opportunities: cleanSwotList(entry.opportunities, `${entry.optionId}-o`),
    threats: cleanSwotList(entry.threats, `${entry.optionId}-t`),
  }));

  const tb = (raw.tieBreaker && typeof raw.tieBreaker === 'object' ? raw.tieBreaker : {}) as Record<
    string,
    unknown
  >;
  const firstOptionId = options[0] && typeof options[0] === 'object' && 'id' in options[0] ? String((options[0] as any).id) : 'option-1';
  const recId = String(tb.recommendedOptionId || firstOptionId);

  return {
    title: String(raw.title || 'Decision Analysis').trim(),
    summary: String(raw.summary || '').trim(),
    options: options.map((o: any, idx: number) => ({
      id: String(o.id || `option-${idx + 1}`),
      name: String(o.name || `Option ${idx + 1}`).trim(),
      tagline: String(o.tagline || '').trim(),
    })),
    prosCons,
    comparisonCriteria,
    swot,
    tieBreaker: {
      recommendedOptionId: optionIds.has(recId) ? recId : firstOptionId,
      headline: String(tb.headline || '').trim(),
      rationale: String(tb.rationale || '').trim(),
      decidingFactor: String(tb.decidingFactor || '').trim(),
      gutCheckQuestion: String(tb.gutCheckQuestion || '').trim(),
      nextStep: String(tb.nextStep || '').trim(),
    },
  };
}

async function createServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.post('/api/analyze', async (req, res) => {
    try {
      const { question, options, context, refinements } = req.body ?? {};

      if (typeof question !== 'string' || question.trim().length < 4) {
        res.status(400).json({
          error: 'Please describe the decision you need to make (at least a few words).',
        });
        return;
      }

      const cleanQuestion = question.trim().slice(0, 1200);
      const cleanOptions = Array.isArray(options)
        ? options
            .map((o) => (typeof o === 'string' ? o.trim() : ''))
            .filter(Boolean)
            .slice(0, 4)
        : [];
      const cleanContext =
        typeof context === 'string' ? context.trim().slice(0, 1500) : '';
      const cleanRefinements = Array.isArray(refinements)
        ? refinements
            .map((r) => (typeof r === 'string' ? r.trim() : ''))
            .filter(Boolean)
            .slice(0, 6)
        : [];

      const ai = getAiClient();

      const promptParts = [
        `Decision to evaluate:\n"${cleanQuestion}"`,
        cleanOptions.length > 0
          ? `User-specified options to compare (preserve these exact options cleanly):\n${cleanOptions
              .map((opt, i) => `${i + 1}. ${opt}`)
              .join('\n')}`
          : `No explicit options were listed. Infer the 2 (or 3 if clearly implied) most natural, distinct options implied by the decision question (for a yes/no dilemma, frame both the "Go ahead / Yes" path and the "Hold / Status quo / Alternative" path clearly).`,
      ];

      if (cleanContext) {
        promptParts.push(`Personal context, constraints, and priorities:\n${cleanContext}`);
      }

      if (cleanRefinements.length > 0) {
        promptParts.push(
          `Additional "What If" constraints or follow-up clarifications from the user (incorporate these deeply into the scores, pros/cons, SWOT, and verdict):\n${cleanRefinements
            .map((r, i) => `${i + 1}. ${r}`)
            .join('\n')}`
        );
      }

      const rawText = await generateStructuredJson(ai, {
        contents: promptParts.join('\n\n'),
        systemInstruction:
          'You are a sharp, objective executive decision analyst powering "The Tie Breaker". ' +
          'Deliver candid, concrete, non-generic analysis tailored tightly to the user\'s exact dilemma and constraints. ' +
          'Avoid filler platitudes ("depends on your goals"). Name real second-order consequences, hidden costs, opportunity costs, and asymmetric upside. ' +
          'Ensure every optionId in prosCons, comparisonCriteria[].evaluations, swot, and tieBreaker.recommendedOptionId matches an id in options exactly. ' +
          'Use differentiated scores (1 to 10) in the comparison table so genuine tradeoffs stand out rather than giving every option 7 or 8.',
        responseSchema: decisionAnalysisSchema,
      });

      if (!rawText) {
        res.status(502).json({ error: 'The model returned an empty response. Please try again.' });
        return;
      }

      const parsed = JSON.parse(rawText);
      const analysis = sanitizeAnalysis(parsed);
      res.json({ analysis });
    } catch (err) {
      const { status, message } = formatApiError(err);
      if (status === 503 || status === 429) {
        console.warn(`[api/analyze] upstream busy (${status}): ${message}`);
      } else {
        console.error('[api/analyze] error:', err);
      }
      res.status(status).json({ error: message });
    }
  });

  app.post('/api/evaluate-criterion', async (req, res) => {
    try {
      const { question, context, options, criterionName } = req.body ?? {};
      if (
        typeof criterionName !== 'string' ||
        criterionName.trim().length < 2 ||
        !Array.isArray(options) ||
        options.length < 2
      ) {
        res.status(400).json({ error: 'Please provide a criterion name and at least two options.' });
        return;
      }

      const ai = getAiClient();
      const optionList = options
        .slice(0, 4)
        .map((o: any) => `- id: "${String(o.id)}", name: "${String(o.name)}" (${String(o.tagline || '')})`)
        .join('\n');

      const prompt = [
        `Decision: "${String(question || '').slice(0, 800)}"`,
        context ? `Context: ${String(context).slice(0, 800)}` : '',
        `Options:\n${optionList}`,
        `Evaluate all options strictly on this new criterion: "${criterionName.trim().slice(0, 120)}".`,
        `Return a crisp description, default priority weight (1-3), and an evaluation (summary + score 1-10) for every optionId listed above.`,
      ]
        .filter(Boolean)
        .join('\n\n');

      const rawText = await generateStructuredJson(ai, {
        contents: prompt,
        systemInstruction:
          'You are an objective decision analyst. Score each option honestly from 1 to 10 on the requested criterion with a concise 8-18 word evidence summary. Match every optionId exactly.',
        responseSchema: evaluateCriterionSchema,
      });

      if (!rawText) {
        res.status(502).json({ error: 'The model returned an empty response. Please try again.' });
        return;
      }

      const parsed = JSON.parse(rawText);
      const clamp = (val: unknown, min: number, max: number, fallback: number) => {
        const n = Number(val);
        return Number.isFinite(n) ? Math.min(max, Math.max(min, Math.round(n))) : fallback;
      };

      const criterion = {
        id: `crit-custom-${Date.now()}`,
        name: String(parsed.name || criterionName.trim()),
        description: String(parsed.description || '').trim(),
        weight: clamp(parsed.weight, 1, 3, 2),
        isCustom: true,
        evaluations: (Array.isArray(parsed.evaluations) ? parsed.evaluations : []).map((ev: any) => ({
          optionId: String(ev.optionId ?? ''),
          summary: String(ev.summary || '').trim(),
          score: clamp(ev.score, 1, 10, 5),
        })),
      };

      res.json({ criterion });
    } catch (err) {
      const { status, message } = formatApiError(err);
      if (status === 503 || status === 429) {
        console.warn(`[api/evaluate-criterion] upstream busy (${status}): ${message}`);
      } else {
        console.error('[api/evaluate-criterion] error:', err);
      }
      res.status(status).json({ error: message });
    }
  });

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  // Guarantee /api/* routes always return JSON and never fall through to index.html
  app.all('/api/*', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  // Guarantee Express body-parser or middleware errors on /api/* return JSON
  app.use(
    (
      err: unknown,
      req: express.Request,
      res: express.Response,
      next: express.NextFunction
    ) => {
      if (req.originalUrl.startsWith('/api')) {
        const { status, message } = formatApiError(err);
        res.status(status).json({ error: message });
        return;
      }
      next(err);
    }
  );

  if (process.env.NODE_ENV === 'production') {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'custom',
    });
    app.use(vite.middlewares);

    app.use(async (req, res, next) => {
      if (req.method !== 'GET' || req.originalUrl.startsWith('/api')) {
        next();
        return;
      }
      try {
        const url = req.originalUrl;
        const templatePath = path.resolve(__dirname, 'index.html');
        let template = fs.readFileSync(templatePath, 'utf-8');
        template = await vite.transformIndexHtml(url, template);
        res.status(200).set({ 'Content-Type': 'text/html' }).end(template);
      } catch (e) {
        next(e);
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`The Tie Breaker server listening on http://localhost:${PORT}`);
  });
}

createServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
