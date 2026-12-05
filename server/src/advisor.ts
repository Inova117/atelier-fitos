import {
  buildDeterministicStylistAdvice,
  type AdvisorContextInput,
  type DeterministicAdvice,
} from '../../packages/core/src/index.js';

export type LlmProvider = 'deterministic' | 'openai' | 'anthropic' | 'gemini';

export interface AdvisorConsultationResult {
  engine: LlmProvider;
  model: string;
  narrative: string;
  deterministic: DeterministicAdvice;
  elapsedMs: number;
  byokUsed: boolean;
}

const SYSTEM_PROMPT = `You are ATELIER // FITOS Chief Master Tailor & Editorial Stylist.
You MUST ground every single claim strictly in the provided computational physics telemetry (ease deltas in cm, hoop strain %, GSM, seated/standing kinematics, CIEDE2000 ΔE00 color distances, and Cost-Per-Wear).
Never invent measurements, fabrics, or wardrobe pieces not present in the telemetry block.
Respond concisely in 3 crisp editorial paragraphs: (1) Biomechanical Fit & Tailoring Verdict, (2) Perceptual Colorimetry & Closet Styling Direction, (3) Climate, Longevity & Inclusive Wearability.`;

async function callOpenAI(apiKey: string, prompt: string): Promise<{ text: string; model: string }> {
  const model = process.env.OPENAI_MODEL || 'gpt-4o-mini';
  const resp = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model,
      temperature: 0.35,
      max_tokens: 420,
      messages: [
        { role: 'system', content: SYSTEM_PROMPT },
        { role: 'user', content: prompt },
      ],
    }),
  });
  if (!resp.ok) {
    throw new Error(`OpenAI API error (${resp.status}): ${await resp.text()}`);
  }
  const json = (await resp.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  return {
    model,
    text: json.choices?.[0]?.message?.content?.trim() || 'No response returned from OpenAI.',
  };
}

async function callAnthropic(apiKey: string, prompt: string): Promise<{ text: string; model: string }> {
  const model = process.env.ANTHROPIC_MODEL || 'claude-3-5-haiku-latest';
  const resp = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model,
      max_tokens: 420,
      system: SYSTEM_PROMPT,
      messages: [{ role: 'user', content: prompt }],
    }),
  });
  if (!resp.ok) {
    throw new Error(`Anthropic API error (${resp.status}): ${await resp.text()}`);
  }
  const json = (await resp.json()) as {
    content?: Array<{ type: string; text?: string }>;
  };
  const text = json.content?.find((b) => b.type === 'text')?.text?.trim();
  return { model, text: text || 'No response returned from Anthropic.' };
}

async function callGemini(apiKey: string, prompt: string): Promise<{ text: string; model: string }> {
  const model = process.env.GEMINI_MODEL || 'gemini-2.0-flash';
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
  const resp = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: { temperature: 0.35, maxOutputTokens: 420 },
    }),
  });
  if (!resp.ok) {
    throw new Error(`Gemini API error (${resp.status}): ${await resp.text()}`);
  }
  const json = (await resp.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };
  const text = json.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
  return { model, text: text || 'No response returned from Gemini.' };
}

export async function runAgenticStylistConsultation(
  ctx: AdvisorContextInput,
  options?: {
    provider?: LlmProvider;
    apiKey?: string;
  },
): Promise<AdvisorConsultationResult> {
  const startedAt = Date.now();
  const deterministic = buildDeterministicStylistAdvice(ctx);

  const requestedProvider = options?.provider || 'deterministic';
  const resolvedKey =
    (options?.apiKey || '').trim() ||
    (requestedProvider === 'openai'
      ? (process.env.OPENAI_API_KEY || '').trim()
      : requestedProvider === 'anthropic'
        ? (process.env.ANTHROPIC_API_KEY || '').trim()
        : requestedProvider === 'gemini'
          ? (process.env.GEMINI_API_KEY || '').trim()
          : '');

  if (requestedProvider !== 'deterministic' && resolvedKey.length > 8) {
    try {
      const llmResp =
        requestedProvider === 'openai'
          ? await callOpenAI(resolvedKey, deterministic.groundTruthPromptBlock)
          : requestedProvider === 'anthropic'
            ? await callAnthropic(resolvedKey, deterministic.groundTruthPromptBlock)
            : await callGemini(resolvedKey, deterministic.groundTruthPromptBlock);

      return {
        engine: requestedProvider,
        model: llmResp.model,
        narrative: llmResp.text,
        deterministic,
        elapsedMs: Date.now() - startedAt,
        byokUsed: true,
      };
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : 'LLM call failed';
      return {
        engine: 'deterministic',
        model: 'atelier-physics-stylist-v2',
        narrative: `[Fallback after ${requestedProvider} error: ${errMsg}]\n\n${deterministic.fitVerdictDetail} ${deterministic.climateAssessment} ${deterministic.colorimetryInsight}`,
        deterministic,
        elapsedMs: Date.now() - startedAt,
        byokUsed: false,
      };
    }
  }

  const narrative = [
    `**Tailoring & Biomechanical Verdict:** ${deterministic.fitVerdictDetail} ${deterministic.tailoringPrescriptions[0]}`,
    `**Colorimetry & Occasion Direction:** ${deterministic.colorimetryInsight} ${deterministic.occasionAlignment}`,
    `**Climate & Longevity Economics:** ${deterministic.climateAssessment} ${deterministic.costPerWearVerdict}`,
  ].join('\n\n');

  return {
    engine: 'deterministic',
    model: 'atelier-physics-stylist-v2',
    narrative,
    deterministic,
    elapsedMs: Date.now() - startedAt,
    byokUsed: false,
  };
}
