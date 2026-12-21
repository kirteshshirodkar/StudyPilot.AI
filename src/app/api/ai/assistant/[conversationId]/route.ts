
import { auth } from "@clerk/nextjs/server";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { prisma } from "@/lib/prisma";
import { ensureDatabaseUser } from "@/lib/ensure-user";
import { generateAssistantResponse } from "@/lib/ai/services/assistant.service";

// ==========================================
// ROUTE PARAMS
// ==========================================

interface RouteContext {
  params: Promise<{
    conversationId: string;
  }>;
}

// ==========================================
// VALIDATION SCHEMA
// ==========================================

const sendMessageSchema = z.object({
  question: z.string().trim().min(1).max(10000),
});

// ==========================================
// GET INDIVIDUAL CONVERSATION
// ==========================================

export async function GET(
  _request: NextRequest,
  context: RouteContext
) {
  try {
    const { userId } = await auth();

    if (!userId) {
      return NextResponse.json(
        { error: "Unauthorized." },
        { status: 401 }
      );
    }

    await ensureDatabaseUser(userId);

    const { conversationId } = await context.params;

    const user = await prisma.user.findUnique({
      where: { clerkId: userId },
      select: { id: true },
    });

    if (!user) {
      return NextResponse.json(
        { error: "User not found." },
        { status: 404 }
      );
    }

    const conversation = await prisma.aIConversation.findFirst({
      where: {
        id: conversationId,
        userId: user.id,
      },

      include: {
        subject: {
          select: {
            id: true,
            name: true,
            color: true,
          },
        },

        topic: {
          select: {
            id: true,
            title: true,
          },
        },

        messages: {
          orderBy: {
            createdAt: "asc",
          },
        },
      },
    });

    if (!conversation) {
      return NextResponse.json(
        { error: "Conversation not found." },
        { status: 404 }
      );
    }

    return NextResponse.json({
      conversation,
    });
  } catch (error) {
    console.error("GET AI conversation error:", error);

    return NextResponse.json(
      { error: "Failed to fetch conversation." },
      { status: 500 }
    );
  }
}

// ==========================================
// SEND FOLLOW-UP MESSAGE
// ==========================================

export async function POST(
  request: NextRequest,
  context: RouteContext
) {
  try {
    // Authentication
    const { userId } = await auth();

    if (!userId) {
      return NextResponse.json(
        { error: "Unauthorized." },
        { status: 401 }
      );
    }

    await ensureDatabaseUser(userId);

    const { conversationId } = await context.params;

    // Validate request
    const body = await request.json();

    const validation = sendMessageSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        {
          error: "Invalid request data.",
          details: validation.error.flatten(),
        },
        { status: 400 }
      );
    }

    const { question } = validation.data;

    // ==========================================
    // FETCH USER AND PROFILE
    // ==========================================

    const user = await prisma.user.findUnique({
      where: {
        clerkId: userId,
      },

      include: {
        profile: true,
      },
    });

    if (!user) {
      return NextResponse.json(
        { error: "User not found." },
        { status: 404 }
      );
    }

    // ==========================================
    // FETCH OWNED CONVERSATION
    // ==========================================

    const conversation = await prisma.aIConversation.findFirst({
      where: {
        id: conversationId,
        userId: user.id,
      },

      include: {
        subject: true,
        topic: true,

        messages: {
          orderBy: {
            createdAt: "desc",
          },
          take: 12,
        },
      },
    });

    if (!conversation) {
      return NextResponse.json(
        { error: "Conversation not found." },
        { status: 404 }
      );
    }

    // ==========================================
    // PREPARE CONVERSATION HISTORY
    // ==========================================

    const conversationHistory = conversation.messages
      .reverse()
      .map((message) => ({
        role: message.role,
        content: message.content,
      }));

    // ==========================================
    // GENERATE AI RESPONSE
    // ==========================================

    const aiResponse = await generateAssistantResponse({
      question,

      studentName: user.name,
      academicLevel: user.profile?.academicLevel,

      subjectName: conversation.subject?.name,
      subjectDescription: conversation.subject?.description,

      topicTitle: conversation.topic?.title,
      topicDescription: conversation.topic?.description,

      conversationHistory,
    });

    // ==========================================
    // SAVE MESSAGES
    // ==========================================

    const updatedConversation = await prisma.aIConversation.update({
      where: {
        id: conversation.id,
      },

      data: {
        messages: {
          create: [
            {
              role: "USER",
              content: question,
            },
            {
              role: "ASSISTANT",
              content: aiResponse.content,
            },
          ],
        },
      },

      include: {
        messages: {
          orderBy: {
            createdAt: "asc",
          },
        },
      },
    });

    return NextResponse.json({
      message: "AI response generated successfully.",
      conversation: updatedConversation,
      response: aiResponse.content,
    });
  } catch (error) {
    console.error("POST AI message error:", error);

    return NextResponse.json(
      { error: "Failed to generate AI response." },
      { status: 500 }
    );
  }
}

// ==========================================
// DELETE CONVERSATION
// ==========================================

export async function DELETE(
  _request: NextRequest,
  context: RouteContext
) {
  try {
    const { userId } = await auth();

    if (!userId) {
      return NextResponse.json(
        { error: "Unauthorized." },
        { status: 401 }
      );
    }

    await ensureDatabaseUser(userId);

    const { conversationId } = await context.params;

    const user = await prisma.user.findUnique({
      where: {
        clerkId: userId,
      },
      select: {
        id: true,
      },
    });

    if (!user) {
      return NextResponse.json(
        { error: "User not found." },
        { status: 404 }
      );
    }

    const conversation = await prisma.aIConversation.findFirst({
      where: {
        id: conversationId,
        userId: user.id,
      },

      select: {
        id: true,
      },
    });

    if (!conversation) {
      return NextResponse.json(
        { error: "Conversation not found." },
        { status: 404 }
      );
    }

    await prisma.aIConversation.delete({
      where: {
        id: conversation.id,
      },
    });

    return NextResponse.json({
      message: "Conversation deleted successfully.",
    });
  } catch (error) {
    console.error("DELETE AI conversation error:", error);

    return NextResponse.json(
      { error: "Failed to delete conversation." },
      { status: 500 }
    );
  }
}
