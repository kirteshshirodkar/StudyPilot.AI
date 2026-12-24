
import { auth } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";

import { ensureDatabaseUser } from "@/lib/ensure-user";
import { getSubjectAnalytics } from "@/lib/analytics/analytics.service";

// ==========================================
// GET - SUBJECT-WISE ANALYTICS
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

    // Fetch subject analytics.
    const analytics = await getSubjectAnalytics(user.id);

    return NextResponse.json({
      success: true,
      data: analytics,
    });
  } catch (error) {
    console.error(
      "GET /api/analytics/subjects error:",
      error
    );

    return NextResponse.json(
      { error: "Failed to fetch subject analytics." },
      { status: 500 }
    );
  }
}
