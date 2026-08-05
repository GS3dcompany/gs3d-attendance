import { NextResponse } from "next/server";

// Root API health-check endpoint
export async function GET() {
  return NextResponse.json({ status: "ok", service: "gs3d-attendance" });
}
