import { NextResponse } from "next/server";
import { isServerless } from "@/lib/server/runtime";

export const dynamic = "force-dynamic";

// Tells the client whether it is running on a serverless host (Vercel), where
// an interactive terminal and local toolchain cannot work.
export async function GET() {
  return NextResponse.json({ serverless: isServerless() });
}
