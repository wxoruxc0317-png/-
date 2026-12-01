import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import { createServer as createViteServer } from 'vite';
import type {
  BeatId,
  CharacterBible,
  ExpressionItem,
  SceneConfig,
  StoryboardBeat,
  StoryboardData,
} from './src/types';
import {
  countWords,
  findVerbatimExpressionsInText,
  getMissingVerbatimExpressions,
  splitIntoTwoSubtitleLines,
  totalStoryboardWords,
} from './src/utils/textHelpers';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

const aiBeta = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: 'v1beta',
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

function extractErrorDetails(err: unknown): { code?: number; status?: string; rawMessage: string } {
  const rawMessage = err instanceof Error ? err.message : String(err);
  try {
    const parsed = JSON.parse(rawMessage) as {
      error?: { code?: number; message?: string; status?: string };
    };
    if (parsed?.error) {
      return {
        code: parsed.error.code,
        status: parsed.error.status,
        rawMessage: parsed.error.message || rawMessage,
      };
    }
  } catch {
    // not JSON
  }
  return { rawMessage };
}

function isNonRetryableAuthError(err: unknown): boolean {
  const { code, rawMessage } = extractErrorDetails(err);
  return (
    code === 400 ||
    code === 403 ||
    rawMessage.includes('API_KEY_INVALID') ||
    rawMessage.includes('PERMISSION_DENIED')
  );
}

function isTransientError(err: unknown): boolean {
  const { code, status, rawMessage } = extractErrorDetails(err);
  return (
    code === 503 ||
    code === 500 ||
    code === 504 ||
    code === 429 ||
    status === 'UNAVAILABLE' ||
    status === 'RESOURCE_EXHAUSTED' ||
    rawMessage.includes('503') ||
    rawMessage.includes('high demand') ||
    rawMessage.includes('UNAVAILABLE') ||
    rawMessage.includes('timeout')
  );
}

async function withRetry<T>(fn: () => Promise<T>, maxRetries = 2): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err: unknown) {
      lastError = err;
      if (isNonRetryableAuthError(err)) {
        throw err;
      }
      if (attempt < maxRetries && isTransientError(err)) {
        const delayMs = 900 * (attempt + 1) + Math.floor(Math.random() * 350);
        await new Promise((r) => setTimeout(r, delayMs));
        continue;
      }
      throw err;
    }
  }
  throw lastError;
}

async function generateStoryboardContent(params: {
  contents: string;
  systemInstruction?: string;
  responseSchema: unknown;
}) {
  try {
    return await withRetry(
      () =>
        ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: params.contents,
          config: {
            ...(params.systemInstruction ? { systemInstruction: params.systemInstruction } : {}),
            responseMimeType: 'application/json',
            responseSchema: params.responseSchema,
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          },
        }),
      2
    );
  } catch (primaryErr) {
    if (isNonRetryableAuthError(primaryErr) || !isTransientError(primaryErr)) {
      throw primaryErr;
    }
    // Fallback to free-tier gemini-3.1-flash-lite if gemini-4-hydrogen has a 503 demand spike
    return await withRetry(
      () =>
        ai.models.generateContent({
          model: 'gemini-3.1-flash-lite',
          contents: params.contents,
          config: {
            ...(params.systemInstruction ? { systemInstruction: params.systemInstruction } : {}),
            responseMimeType: 'application/json',
            responseSchema: params.responseSchema,
          },
        }),
      1
    );
  }
}

async function generateTtsWithFallback(
  cleanText: string,
  styleInstruction: string,
  chosenVoice: string
): Promise<{ data: string; mimeType: string }> {
  const callInteractions = async (model: string) => {
    const interaction = await aiBeta.interactions.create({
      model,
      store: false,
      input: [
        {
          type: 'text',
          text: cleanText,
          annotations: [
            {
              type: 'speech_metadata',
              style: styleInstruction,
            },
          ],
        },
      ],
      response_format: { type: 'audio' },
      generation_config: {
        speech_config: [
          {
            language: 'en-US',
            voice: chosenVoice,
          },
        ],
      },
    });
    const audioOutput = interaction.output_audio;
    if (!audioOutput?.data) {
      throw new Error('No audio returned from Interactions TTS.');
    }
    return {
      data: audioOutput.data,
      mimeType: audioOutput.mime_type || 'audio/wav',
    };
  };

  const callGenerateContent = async (model: string) => {
    const response = await aiBeta.models.generateContent({
      model,
      contents: [
        {
          role: 'user',
          parts: [{ text: `${styleInstruction}: ${cleanText}` }],
        },
      ],
      config: {
        responseModalities: ['AUDIO'],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName: chosenVoice },
          },
        },
      },
    });
    const inlineData = response.candidates?.[0]?.content?.parts?.[0]?.inlineData;
    if (!inlineData?.data) {
      throw new Error('No audio returned from generateContent TTS.');
    }
    return {
      data: inlineData.data,
      mimeType: inlineData.mimeType || 'audio/wav',
    };
  };

  const attempts = [
    () => withRetry(() => callInteractions('gemini-3.8-flash-lite-tts'), 1),
    () => withRetry(() => callGenerateContent('gemini-3.8-flash-lite-tts'), 1),
    () => withRetry(() => callInteractions('gemini-3.8-flash-tts'), 1),
    () => withRetry(() => callGenerateContent('gemini-3.8-flash-tts'), 1),
  ];

  let lastErr: unknown;
  for (const attempt of attempts) {
    try {
      return await attempt();
    } catch (err) {
      lastErr = err;
      if (isNonRetryableAuthError(err)) {
        // Only abort immediately on actual API key / permission failures, not schema/404 mismatches
        const { code, rawMessage } = extractErrorDetails(err);
        if (
          code === 403 ||
          rawMessage.includes('API_KEY_INVALID') ||
          rawMessage.includes('PERMISSION_DENIED')
        ) {
          throw err;
        }
      }
    }
  }
  throw lastErr;
}

function formatApiError(err: unknown): { status: number; message: string } {
  const { code, status, rawMessage } = extractErrorDetails(err);
  if (
    code === 403 ||
    rawMessage.includes('API_KEY_INVALID') ||
    rawMessage.includes('PERMISSION_DENIED')
  ) {
    return {
      status: 403,
      message:
        'Gemini API key is missing or invalid. Please check GEMINI_API_KEY in Settings > Secrets.',
    };
  }
  if (code === 429 || status === 'RESOURCE_EXHAUSTED' || rawMessage.includes('429')) {
    return {
      status: 429,
      message:
        'Gemini API rate limit reached right now. Please wait a few seconds and try again.',
    };
  }
  if (
    code === 503 ||
    status === 'UNAVAILABLE' ||
    rawMessage.includes('high demand') ||
    rawMessage.includes('503')
  ) {
    return {
      status: 503,
      message:
        'The AI service is experiencing a temporary traffic spike. Please tap the button again in a few seconds.',
    };
  }
  return {
    status: 500,
    message: rawMessage || 'Failed to generate content with Gemini. Please try again.',
  };
}

const BEAT_META: Record<
  BeatId,
  {
    label: 'Hook' | 'Problem' | 'Turn' | 'Close';
    timeRange: '0-7s' | '7-15s' | '15-23s' | '23-30s';
    startSec: number;
    durationSec: number;
  }
> = {
  hook: { label: 'Hook', timeRange: '0-7s', startSec: 0, durationSec: 7 },
  problem: { label: 'Problem', timeRange: '7-15s', startSec: 7, durationSec: 8 },
  turn: { label: 'Turn', timeRange: '15-23s', startSec: 15, durationSec: 8 },
  close: { label: 'Close', timeRange: '23-30s', startSec: 23, durationSec: 7 },
};

const storyboardResponseSchema = {
  type: Type.OBJECT,
  properties: {
    characterBible: {
      type: Type.OBJECT,
      properties: {
        protagonistName: { type: Type.STRING },
        protagonistHair: { type: Type.STRING },
        protagonistOutfitColor: { type: Type.STRING },
        protagonistAccentColor: { type: Type.STRING },
        companionName: { type: Type.STRING },
        companionOutfitColor: { type: Type.STRING },
        settingPalette: {
          type: Type.OBJECT,
          properties: {
            sky: { type: Type.STRING },
            background: { type: Type.STRING },
            ground: { type: Type.STRING },
            propAccent: { type: Type.STRING },
          },
          required: ['sky', 'background', 'ground', 'propAccent'],
        },
      },
      required: [
        'protagonistName',
        'protagonistHair',
        'protagonistOutfitColor',
        'protagonistAccentColor',
        'companionName',
        'companionOutfitColor',
        'settingPalette',
      ],
    },
    beats: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.STRING },
          sceneDescription: { type: Type.STRING },
          englishLines: { type: Type.STRING },
          visualDirection: {
            type: Type.OBJECT,
            properties: {
              mood: { type: Type.STRING },
              action: { type: Type.STRING },
              cameraMotion: { type: Type.STRING },
              lighting: { type: Type.STRING },
              prop: { type: Type.STRING },
              showCompanion: { type: Type.BOOLEAN },
            },
            required: ['mood', 'action', 'cameraMotion', 'lighting', 'prop', 'showCompanion'],
          },
        },
        required: ['id', 'sceneDescription', 'englishLines', 'visualDirection'],
      },
    },
  },
  required: ['characterBible', 'beats'],
};

const singleBeatResponseSchema = {
  type: Type.OBJECT,
  properties: {
    sceneDescription: { type: Type.STRING },
    englishLines: { type: Type.STRING },
    visualDirection: {
      type: Type.OBJECT,
      properties: {
        mood: { type: Type.STRING },
        action: { type: Type.STRING },
        cameraMotion: { type: Type.STRING },
        lighting: { type: Type.STRING },
        prop: { type: Type.STRING },
        showCompanion: { type: Type.BOOLEAN },
      },
      required: ['mood', 'action', 'cameraMotion', 'lighting', 'prop', 'showCompanion'],
    },
  },
  required: ['sceneDescription', 'englishLines', 'visualDirection'],
};

function sanitizeVisualDirection(raw: Record<string, unknown> | undefined) {
  const validMoods = ['cheerful', 'nervous', 'mortified', 'determined', 'confident'] as const;
  const validActions = ['drums', 'spill', 'study', 'practice', 'applause', 'talk', 'walk'] as const;
  const validCamera = ['pan-right', 'zoom-in', 'soft-shake', 'pull-back'] as const;
  const validLighting = ['daylight', 'stadium', 'warm-lamp', 'golden-hour'] as const;
  const validProps = ['drumsticks', 'notebook', 'coffee', 'microphone', 'scoreboard', 'none'] as const;

  const mood = validMoods.includes(raw?.mood as (typeof validMoods)[number])
    ? (raw?.mood as (typeof validMoods)[number])
    : 'cheerful';
  const action = validActions.includes(raw?.action as (typeof validActions)[number])
    ? (raw?.action as (typeof validActions)[number])
    : 'talk';
  const cameraMotion = validCamera.includes(raw?.cameraMotion as (typeof validCamera)[number])
    ? (raw?.cameraMotion as (typeof validCamera)[number])
    : 'pan-right';
  const lighting = validLighting.includes(raw?.lighting as (typeof validLighting)[number])
    ? (raw?.lighting as (typeof validLighting)[number])
    : 'daylight';
  const prop = validProps.includes(raw?.prop as (typeof validProps)[number])
    ? (raw?.prop as (typeof validProps)[number])
    : 'none';

  return {
    mood,
    action,
    cameraMotion,
    lighting,
    prop,
    showCompanion: Boolean(raw?.showCompanion),
  };
}

function normalizeHex(hex: unknown, fallback: string): string {
  if (typeof hex === 'string' && /^#[0-9a-fA-F]{6}$/.test(hex.trim())) {
    return hex.trim();
  }
  return fallback;
}

function normalizeBeats(
  rawBeats: Array<Record<string, unknown>>,
  expressions: ExpressionItem[]
): StoryboardBeat[] {
  const order: BeatId[] = ['hook', 'problem', 'turn', 'close'];
  return order.map((beatId, idx) => {
    const match =
      rawBeats.find((b) => String(b.id).toLowerCase() === beatId) ||
      rawBeats[idx] ||
      {};
    const meta = BEAT_META[beatId];
    const englishLines = String(match.englishLines || '').trim().replace(/\s+/g, ' ');
    const sceneDescription = String(match.sceneDescription || '').trim();
    return {
      id: beatId,
      label: meta.label,
      timeRange: meta.timeRange,
      startSec: meta.startSec,
      durationSec: meta.durationSec,
      sceneDescription,
      englishLines,
      subtitleLines: splitIntoTwoSubtitleLines(englishLines),
      usedExpressions: findVerbatimExpressionsInText(englishLines, expressions),
      visualDirection: sanitizeVisualDirection(
        match.visualDirection as Record<string, unknown> | undefined
      ),
    };
  });
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '4mb' }));

  app.post('/api/storyboard/generate', async (req: Request, res: Response) => {
    try {
      const { expressions, scene } = req.body as {
        expressions: ExpressionItem[];
        scene: SceneConfig;
      };

      const validExprs = (expressions || []).filter((e) => e.expression.trim().length > 0);
      const uniqueMovies = new Set(
        validExprs.map((e) => e.movie.trim().toLowerCase()).filter(Boolean)
      );

      if (validExprs.length < 5) {
        res.status(400).json({ error: 'Please enter at least 5 English expressions.' });
        return;
      }
      if (uniqueMovies.size < 2) {
        res.status(400).json({
          error: 'Please include expressions from at least 2 different movies.',
        });
        return;
      }

      const exprListText = validExprs
        .map(
          (e, i) =>
            `${i + 1}. EXACT STRING: "${e.expression.trim()}" (Korean meaning: ${e.koreanMeaning || 'N/A'} · Source movie: ${e.movie || 'N/A'})`
        )
        .join('\n');

      const systemPrompt = `You are a friendly short-film writer creating a 30-second animated English learning clip for Korean university students.
Strict content & safety rules:
1. Family-friendly everyday college life story.
2. NO real people, NO celebrities, NO copyrighted movie characters, NO brand logos, NO copyrighted music.
3. Keep the SAME original characters, outfits, and colors across all 4 beats.
4. Beat structure:
   - hook (0-7s, ~15-17 words): Set the scene and introduce the protagonist in action.
   - problem (7-15s, ~16-18 words): An awkward, relatable mistake or obstacle happens.
   - turn (15-23s, ~15-17 words): A realization or moment of practicing and stepping up.
   - close (23-30s, ~15-17 words): Confident recovery and warm positive ending.
5. CRITICAL VERBATIM RULE: Every single EXACT STRING in the user's expression list MUST appear character-for-character verbatim (exact spelling and capitalization) inside one of the 4 beats' "englishLines". Do not paraphrase or alter a single character of any typed expression.
6. CRITICAL WORD COUNT RULE: The combined total words across all 4 beats' "englishLines" MUST be between 60 and 70 words (aim for 63-66 words). Count carefully before finalizing.
7. Spoken lines should feel natural for a first-person student narrator/protagonist speaking clearly in English.
8. Keep visualDirection values strictly within allowed enums:
   - mood: cheerful | nervous | mortified | determined | confident
   - action: drums | spill | study | practice | applause | talk | walk
   - cameraMotion: pan-right | zoom-in | soft-shake | pull-back
   - lighting: daylight | stadium | warm-lamp | golden-hour
   - prop: drumsticks | notebook | coffee | microphone | scoreboard | none`;

      const userPrompt = `Create a 4-beat 30-second storyboard using these details:
- Place: ${scene.place}
- Characters: ${scene.characters}
- Situation: ${scene.situation}
- Visual style: ${scene.style}
- Preferred protagonist outfit hex color: ${scene.outfitColor || '#6F9A84'}
- Preferred accent hex color: ${scene.accentColor || '#D8A45C'}

Expressions to include VERBATIM across the 4 beats:
${exprListText}

Return JSON with characterBible (use valid 6-digit hex colors, keeping protagonistOutfitColor close to ${scene.outfitColor || '#6F9A84'}) and beats (exactly 4 items with ids: "hook", "problem", "turn", "close").`;

      const firstPass = await generateStoryboardContent({
        contents: userPrompt,
        systemInstruction: systemPrompt,
        responseSchema: storyboardResponseSchema,
      });

      let parsed = JSON.parse(firstPass.text || '{}') as {
        characterBible?: Record<string, unknown>;
        beats?: Array<Record<string, unknown>>;
      };

      let beats = normalizeBeats(parsed.beats || [], validExprs);
      let wordCount = totalStoryboardWords(beats);
      let missing = getMissingVerbatimExpressions(beats, validExprs);

      // Repair pass if word count is outside 60-70 or any expression wasn't verbatim
      if (missing.length > 0 || wordCount < 60 || wordCount > 70) {
        const repairPrompt = `Revise this 4-beat script so it satisfies BOTH hard constraints:
1) Total word count across all 4 beats' englishLines MUST be between 60 and 70 words (currently ${wordCount} words).
2) EVERY required exact string MUST appear verbatim (exact spelling & case) inside englishLines:
${validExprs.map((e) => `- "${e.expression.trim()}"`).join('\n')}
${missing.length > 0 ? `Missing verbatim strings right now: ${missing.map((m) => `"${m.expression.trim()}"`).join(', ')}` : ''}

Current draft beats:
${JSON.stringify(
  beats.map((b) => ({
    id: b.id,
    sceneDescription: b.sceneDescription,
    englishLines: b.englishLines,
    visualDirection: b.visualDirection,
  })),
  null,
  2
)}

Keep the same characterBible, place (${scene.place}), characters (${scene.characters}), and narrative arc. Return valid JSON.`;

        const repairPass = await generateStoryboardContent({
          contents: repairPrompt,
          systemInstruction: systemPrompt,
          responseSchema: storyboardResponseSchema,
        });

        const repaired = JSON.parse(repairPass.text || '{}') as {
          characterBible?: Record<string, unknown>;
          beats?: Array<Record<string, unknown>>;
        };
        if (Array.isArray(repaired.beats) && repaired.beats.length === 4) {
          parsed = repaired;
          beats = normalizeBeats(repaired.beats, validExprs);
          wordCount = totalStoryboardWords(beats);
          missing = getMissingVerbatimExpressions(beats, validExprs);
        }
      }

      const rawBible = parsed.characterBible || {};
      const rawPalette = (rawBible.settingPalette as Record<string, unknown>) || {};
      const characterBible: CharacterBible = {
        protagonistName: String(rawBible.protagonistName || 'Minjun'),
        protagonistHair: String(rawBible.protagonistHair || 'short dark hair'),
        protagonistOutfitColor: normalizeHex(
          rawBible.protagonistOutfitColor,
          scene.outfitColor || '#6F9A84'
        ),
        protagonistAccentColor: normalizeHex(
          rawBible.protagonistAccentColor,
          scene.accentColor || '#D8A45C'
        ),
        companionName: String(rawBible.companionName || 'Jisoo'),
        companionOutfitColor: normalizeHex(rawBible.companionOutfitColor, '#6C84A3'),
        settingPalette: {
          sky: normalizeHex(rawPalette.sky, '#DCE7E4'),
          background: normalizeHex(rawPalette.background, '#E8E4DA'),
          ground: normalizeHex(rawPalette.ground, '#B8C4B4'),
          propAccent: normalizeHex(rawPalette.propAccent, '#D8A45C'),
        },
      };

      const storyboard: StoryboardData = { characterBible, beats };
      res.json({
        storyboard,
        wordCount,
        missingExpressions: missing.map((m) => m.expression),
      });
    } catch (err) {
      const { status, message } = formatApiError(err);
      res.status(status).json({ error: message });
    }
  });

  app.post('/api/storyboard/regenerate-beat', async (req: Request, res: Response) => {
    try {
      const { beatId, allBeats, scene, expressions, targetExpressions } = req.body as {
        beatId: BeatId;
        allBeats: StoryboardBeat[];
        scene: SceneConfig;
        expressions: ExpressionItem[];
        targetExpressions: string[];
      };

      const otherWords = (allBeats || [])
        .filter((b) => b.id !== beatId)
        .reduce((sum, b) => sum + countWords(b.englishLines), 0);

      const targetBeatWords = Math.max(11, Math.min(21, 65 - otherWords));
      const meta = BEAT_META[beatId];
      const reqExprs = (targetExpressions || []).filter((e) => e.trim().length > 0);

      const prompt = `Rewrite ONLY the "${meta.label}" (${meta.timeRange}) beat for this 30-second animated English learning film.
Scene context:
- Place: ${scene.place}
- Characters: ${scene.characters}
- Situation: ${scene.situation}
- Visual style: ${scene.style}

Other beats for continuity:
${(allBeats || [])
  .map((b) => `- ${b.label} (${b.timeRange}): ${b.id === beatId ? '[REWRITE THIS BEAT]' : b.englishLines}`)
  .join('\n')}

Requirements for the rewritten "${meta.label}" beat:
1. Write around ${targetBeatWords} words in "englishLines" so the whole 4-beat script stays within 60-70 words total.
2. Include these exact expressions VERBATIM (exact spelling and capitalization) inside "englishLines":
${reqExprs.length > 0 ? reqExprs.map((e) => `- "${e}"`).join('\n') : '- (none required in this beat, keep it natural)'}
3. Family-friendly, NO real people, celebrities, movie characters, or brand logos.
4. Keep visualDirection values strictly within:
   - mood: cheerful | nervous | mortified | determined | confident
   - action: drums | spill | study | practice | applause | talk | walk
   - cameraMotion: pan-right | zoom-in | soft-shake | pull-back
   - lighting: daylight | stadium | warm-lamp | golden-hour
   - prop: drumsticks | notebook | coffee | microphone | scoreboard | none`;

      const response = await generateStoryboardContent({
        contents: prompt,
        responseSchema: singleBeatResponseSchema,
      });

      const raw = JSON.parse(response.text || '{}') as Record<string, unknown>;
      const englishLines = String(raw.englishLines || '').trim().replace(/\s+/g, ' ');
      const updatedBeat: StoryboardBeat = {
        id: beatId,
        label: meta.label,
        timeRange: meta.timeRange,
        startSec: meta.startSec,
        durationSec: meta.durationSec,
        sceneDescription: String(raw.sceneDescription || '').trim(),
        englishLines,
        subtitleLines: splitIntoTwoSubtitleLines(englishLines),
        usedExpressions: findVerbatimExpressionsInText(englishLines, expressions || []),
        visualDirection: sanitizeVisualDirection(
          raw.visualDirection as Record<string, unknown> | undefined
        ),
      };

      res.json({ beat: updatedBeat });
    } catch (err) {
      const { status, message } = formatApiError(err);
      res.status(status).json({ error: message });
    }
  });

  app.post('/api/tts/beat', async (req: Request, res: Response) => {
    try {
      const { text, voiceName, mood } = req.body as {
        text: string;
        voiceName?: string;
        mood?: string;
      };

      const cleanText = String(text || '').trim();
      if (!cleanText) {
        res.status(400).json({ error: 'Beat English lines cannot be empty.' });
        return;
      }

      const validVoices = ['Kore', 'Puck', 'Zephyr', 'Charon', 'Fenrir'];
      const chosenVoice = validVoices.includes(voiceName || '') ? voiceName! : 'Kore';

      const moodStyleMap: Record<string, string> = {
        cheerful: 'Warm, upbeat, clear English storytelling voice at a friendly natural pace',
        nervous: 'Slightly hesitant, relatable student storytelling voice with clear articulation',
        mortified: 'Embarrassed, expressive college student voice, clear and natural',
        determined: 'Focused, hopeful, motivated English storytelling voice, clear pronunciation',
        confident: 'Bright, confident, smiling English storytelling voice, clear and steady',
      };

      const styleInstruction =
        moodStyleMap[mood || 'cheerful'] ||
        'Warm, clear, natural college student English storytelling voice';

      const audioResult = await generateTtsWithFallback(
        cleanText,
        styleInstruction,
        chosenVoice
      );

      res.json({
        audioDataUrl: `data:${audioResult.mimeType};base64,${audioResult.data}`,
        mimeType: audioResult.mimeType,
      });
    } catch (err) {
      const { status, message } = formatApiError(err);
      res.status(status).json({ error: message });
    }
  });

  if (process.env.NODE_ENV === 'production') {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ReelLines server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
