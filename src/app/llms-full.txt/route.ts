import { buildLlmsText, llmsResponse } from "@/lib/llms";

/** /llms-full.txt — every route and trip with its full description and FAQ,
 * built in lib/llms.ts from the backend. Admin changes expire it via cache
 * tags; the hour is a fallback. */
export const revalidate = 3600;

export async function GET() {
  return llmsResponse(await buildLlmsText("full"));
}
