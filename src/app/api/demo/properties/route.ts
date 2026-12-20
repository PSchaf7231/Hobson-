import { NextResponse } from "next/server";
import { listDemoProperties } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json({ properties: listDemoProperties() });
}
