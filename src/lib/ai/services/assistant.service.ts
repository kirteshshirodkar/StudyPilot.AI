
import "server-only";

import { getGeminiClient } from "../client";
import { AI_CONFIG } from "../config";

import { buildAssistantSystemPrompt } from "../prompts/assistant.prompt";

// ==========================================
// INPUT TYPES
// ==========================================

export interface AssistantHistoryMessage {
  role: "USER" | "ASSISTANT";
  content: string;
}

export interface GenerateAssistantResponseInput {
  question: string;

  studentName?: string | null;
  academicLevel?: string | null;

  subjectName?: string | null;
  subjectDescription?: string | null;

  topicTitle?: string | null;
  topicDescription?: string | null;

  conversationHistory?: AssistantHistoryMessage[];
}

// ==========================================
// RESULT TYPE
// ==========================================

export interface GeneratedAssistantResponse {
  content: string;
}

// ==========================================
// GENERATE AI ASSISTANT RESPONSE
// ==========================================

export async function generateAssistantResponse(
  input: GenerateAssistantResponseInput
): Promise<GeneratedAssistantResponse> {
  const {
    question,
    studentName,
    academicLevel,
    subjectName,
    subjectDescription,
    topicTitle,
    topicDescription,
    conversationHistory = [],
  } = input;

  // ==========================================
  // VALIDATE INPUT
  // ==========================================

  const trimmedQuestion = question.trim();

  if (!trimmedQuestion) {
    throw new Error("Question cannot be empty.");
  }

  if (trimmedQuestion.length > 10000) {
    throw new Error(
      "Question is too long. Please keep it under 10,000 characters."
    );
  }

  // ==========================================
  // BUILD SYSTEM PROMPT
  // ==========================================

  const systemInstruction = buildAssistantSystemPrompt({
    studentName,
    academicLevel,
    subjectName,
    subjectDescription,
    topicTitle,
    topicDescription,
  });

  // ==========================================
  // PREPARE CONVERSATION HISTORY
  // ==========================================

  const recentHistory = conversationHistory
    .filter(
      (message) =>
        message.content.trim().length > 0 &&
        (message.role === "USER" || message.role === "ASSISTANT")
    )
    .slice(-12);

  const conversationSteps = recentHistory.map((message) => ({
    type:
      message.role === "USER"
        ? ("user_input" as const)
        : ("model_output" as const),

    content: [
      {
        type: "text" as const,
        text: message.content,
      },
    ],
  }));

  // Append the latest question
  conversationSteps.push({
    type: "user_input" as const,
    content: [
      {
        type: "text" as const,
        text: trimmedQuestion,
      },
    ],
  });

  // ==========================================
  // INITIALIZE GEMINI CLIENT
  // ==========================================

  const client = getGeminiClient();

  // ==========================================
  // GENERATE RESPONSE
  // ==========================================

  const response = await client.interactions.create({
    model: AI_CONFIG.model,

    system_instruction: systemInstruction,

    input: conversationSteps,

    store: false,

    generation_config: {
      temperature: 0.6,
      max_output_tokens: 2048,
    },
  });

  // ==========================================
  // VALIDATE RESPONSE
  // ==========================================

  const generatedText = response.output_text?.trim();

  if (!generatedText) {
    throw new Error(
      "Gemini returned an empty response. Please try again."
    );
  }

  // ==========================================
  // RETURN RESULT
  // ==========================================

  return {
    content: generatedText,
  };
}
