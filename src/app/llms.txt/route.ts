import { buildLlmsText, llmsResponse } from "@/lib/llms";

/** /llms.txt — short index for AI assistants; built in lib/llms.ts from the
 * backend. Admin changes expire it via cache tags; the hour is a fallback. */
export const revalidate = 3600;

export async function GET() {
  return llmsResponse(await buildLlmsText("short"));
}
