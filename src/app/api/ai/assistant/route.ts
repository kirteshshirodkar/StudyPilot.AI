
import { auth } from "@clerk/nextjs/server";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { prisma } from "@/lib/prisma";
import { ensureDatabaseUser } from "@/lib/ensure-user";
import { generateAssistantResponse } from "@/lib/ai/services/assistant.service";

// ==========================================
// VALIDATION SCHEMA
// ==========================================

const createConversationSchema = z.object({
  question: z.string().trim().min(1).max(10000),

  subjectId: z.string().optional().nullable(),
  topicId: z.string().optional().nullable(),
});

// ==========================================
// GET CONVERSATIONS
// ==========================================

export async function GET() {
  try {
    const { userId } = await auth();

    if (!userId) {
      return NextResponse.json(
        { error: "Unauthorized." },
        { status: 401 }
      );
    }

    await ensureDatabaseUser(userId);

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

    const conversations = await prisma.aIConversation.findMany({
      where: {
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
            createdAt: "desc",
          },
          take: 1,
        },
      },

      orderBy: {
        updatedAt: "desc",
      },

      take: 50,
    });

    return NextResponse.json({
      conversations,
    });
  } catch (error) {
    console.error("GET AI conversations error:", error);

    return NextResponse.json(
      { error: "Failed to fetch conversations." },
      { status: 500 }
    );
  }
}

// ==========================================
// CREATE CONVERSATION
// ==========================================

export async function POST(request: NextRequest) {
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

    // Validate request
    const body = await request.json();

    const validation =
      createConversationSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        {
          error: "Invalid request data.",
          details: validation.error.flatten(),
        },
        { status: 400 }
      );
    }

    const { question, subjectId, topicId } = validation.data;

    // Find database user and student profile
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
    // VALIDATE SUBJECT OWNERSHIP
    // ==========================================

    let subject = null;
    let topic = null;

    if (subjectId) {
      subject = await prisma.subject.findFirst({
        where: {
          id: subjectId,
          userId: user.id,
        },
      });

      if (!subject) {
        return NextResponse.json(
          { error: "Subject not found." },
          { status: 404 }
        );
      }
    }

    // ==========================================
    // VALIDATE TOPIC OWNERSHIP
    // ==========================================

    if (topicId) {
      if (!subjectId || !subject) {
        return NextResponse.json(
          {
            error: "A valid subject is required for this topic.",
          },
          { status: 400 }
        );
      }

      topic = await prisma.topic.findFirst({
        where: {
          id: topicId,
          subjectId: subject.id,
          subject: {
            userId: user.id,
          },
        },
      });

      if (!topic) {
        return NextResponse.json(
          { error: "Topic not found in the selected subject." },
          { status: 404 }
        );
      }
    }

    // ==========================================
    // GENERATE AI RESPONSE
    // ==========================================

    const aiResponse = await generateAssistantResponse({
      question,

      studentName: user.name,
      academicLevel: user.profile?.academicLevel,

      subjectName: subject?.name,
      subjectDescription: subject?.description,

      topicTitle: topic?.title,
      topicDescription: topic?.description,
    });

    // ==========================================
    // CREATE CONVERSATION AND MESSAGES
    // ==========================================

    const conversation = await prisma.aIConversation.create({
      data: {
        userId: user.id,

        subjectId: subject?.id ?? null,
        topicId: topic?.id ?? null,

        title:
          question.length > 70
            ? `${question.slice(0, 67)}...`
            : question,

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

    return NextResponse.json(
      {
        message: "Conversation created successfully.",
        conversation,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST AI conversation error:", error);

    return NextResponse.json(
      { error: "Failed to create AI conversation." },
      { status: 500 }
    );
  }
}
