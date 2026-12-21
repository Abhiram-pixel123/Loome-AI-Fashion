import { env } from '../../config/env.js';
import { logger } from '../../lib/logger.js';

/**
 * Server-side Gemini client. The API key lives only in the backend
 * environment and is never sent to the browser.
 */
export const geminiEnabled = () => !!env.GEMINI_API_KEY;

export async function geminiJson<T>(system: string, user: string): Promise<T | null> {
  if (!geminiEnabled()) return null;
  try {
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${env.GEMINI_MODEL}:generateContent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': env.GEMINI_API_KEY },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents: [{ role: 'user', parts: [{ text: user }] }],
        generationConfig: { temperature: 0.6, responseMimeType: 'application/json', maxOutputTokens: 1024 },
      }),
      signal: AbortSignal.timeout(20_000),
    });
    if (!res.ok) {
      logger.warn({ status: res.status }, 'Gemini request failed');
      return null;
    }
    const data = (await res.json()) as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
    const text = data.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('') ?? '';
    return JSON.parse(text) as T;
  } catch (e) {
    logger.warn({ e }, 'Gemini error, falling back to rules');
    return null;
  }
}
