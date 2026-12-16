
import "server-only";

import { GoogleGenAI } from "@google/genai";
import { getGeminiApiKey } from "./config";

let geminiClient: GoogleGenAI | null = null;

export function getGeminiClient(): GoogleGenAI {
  if (!geminiClient) {
    geminiClient = new GoogleGenAI({
      apiKey: getGeminiApiKey(),
    });
  }

  return geminiClient;
}
