import { GoogleGenAI } from '@google/genai';

/**
 * Single shared Gemini client for the whole process, matching the same
 * singleton pattern as services/db.ts. Lazily constructed on first use
 * so the app can still boot without GEMINI_API_KEY set (Gemini-dependent
 * calls fall back to escalation instead — see aiDiagnosisService.ts).
 */
let client: GoogleGenAI | null | undefined;

export function getGeminiClient(): GoogleGenAI | null {
  if (client !== undefined) return client;

  const apiKey = process.env.GEMINI_API_KEY;
  client = apiKey ? new GoogleGenAI({ apiKey }) : null;
  return client;
}

export const GEMINI_MODEL = 'gemini-2.0-flash';
