
import { auth } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";

import { ensureDatabaseUser } from "@/lib/ensure-user";
import { getStudyProgressAnalytics } from "@/lib/analytics/analytics.service";

// ==========================================
// GET - STUDY PROGRESS ANALYTICS
// ==========================================

export async function GET() {
  try {
    // Authenticate user.
    const { userId } = await auth();

    if (!userId) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      );
    }

    // Ensure database user exists.
    const user = await ensureDatabaseUser(userId);

    // Fetch study progress analytics.
    const analytics = await getStudyProgressAnalytics(user.id);

    return NextResponse.json({
      success: true,
      data: analytics,
    });
  } catch (error) {
    console.error(
      "GET /api/analytics/progress error:",
      error
    );

    return NextResponse.json(
      { error: "Failed to fetch study progress analytics." },
      { status: 500 }
    );
  }
}
