import { NextRequest, NextResponse } from "next/server";
import { fetchYouTubeReport } from "@/lib/youtube";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { videoUrl, dealValue, guaranteedViews, brandName } = body;

    if (!videoUrl) {
      return NextResponse.json(
        { error: "YouTube URL is required." },
        { status: 400 }
      );
    }

    const report = await fetchYouTubeReport(
      videoUrl,
      Number(dealValue) || 0,
      Number(guaranteedViews) || 0,
      String(brandName || "")
    );

    return NextResponse.json(report, { status: 200 });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Something went wrong.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
