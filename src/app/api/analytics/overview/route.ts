
import { auth } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";

import { ensureDatabaseUser } from "@/lib/ensure-user";
import { getAnalyticsOverview } from "@/lib/analytics/analytics.service";

// ==========================================
// GET - ANALYTICS OVERVIEW
// ==========================================

export async function GET() {
  try {
    // 1. Authenticate user
    const { userId } = await auth();

    if (!userId) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      );
    }

    // 2. Ensure database user exists
    const user = await ensureDatabaseUser(userId);

    // 3. Fetch analytics
    const analytics = await getAnalyticsOverview(user.id);

    // 4. Return response
    return NextResponse.json({
      success: true,
      data: analytics,
    });
  } catch (error) {
    console.error("GET /api/analytics/overview error:", error);

    return NextResponse.json(
      { error: "Failed to fetch analytics overview." },
      { status: 500 }
    );
  }
}
