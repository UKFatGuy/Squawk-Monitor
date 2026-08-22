import { NextResponse } from "next/server";
import { fetchTelemetry } from "@/lib/telemetry";

export const revalidate = 15;

export async function GET() {
  const payload = await fetchTelemetry();

  return NextResponse.json(payload);
}
