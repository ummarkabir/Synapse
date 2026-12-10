import { readUpload } from "@/lib/admin/uploads";

export const runtime = "nodejs";

/**
 * Serves images uploaded through the admin area. Files that existed at build time are
 * served straight from public/; this route covers uploads added while the site is running
 * and, when saving to GitHub, images already saved there but not yet in a deployed build.
 */
export async function GET(_request: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const { path } = await params;
  const file = await readUpload(path);
  if (!file) return new Response("Not found", { status: 404, headers: { "Cache-Control": "no-store" } });
  return new Response(new Uint8Array(file.body), {
    headers: {
      "Content-Type": file.type,
      "Content-Length": String(file.body.length),
      // File names carry a random suffix, so a given URL never changes.
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
