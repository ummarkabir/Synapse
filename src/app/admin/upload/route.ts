import { NextResponse } from "next/server";

import { isSameOrigin } from "@/lib/contact/rate-limit";
import { getAdminSession } from "@/lib/admin/session";
import { StoreError } from "@/lib/admin/store";
import { maxUploadBytes, saveUpload, UPLOAD_FOLDERS, type UploadFolder } from "@/lib/admin/uploads";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function json(status: number, body: Record<string, unknown>) {
  return NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

/**
 * Image upload for the admin editors. Signed-in admins only, same-origin only; the file
 * type is checked from its bytes. The image is stored under public/uploads/, or, when
 * saving to GitHub, uploaded to the repository to join the commit when the form is saved.
 */
export async function POST(request: Request) {
  if (!isSameOrigin(request.headers) || !request.headers.get("origin")) return json(403, { error: "Not allowed." });
  if (!(await getAdminSession())) return json(401, { error: "Your session has ended. Sign in again." });

  const limit = maxUploadBytes();
  const length = Number(request.headers.get("content-length") ?? 0);
  if (length > limit + 64 * 1024) return json(413, { error: `Images must be ${limit / 1024 / 1024} MB or smaller.` });

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return json(400, { error: "The upload could not be read." });
  }
  const file = form.get("file");
  const folder = String(form.get("folder") ?? "");
  if (!(file instanceof File)) return json(400, { error: "Choose an image to upload." });
  if (!UPLOAD_FOLDERS.includes(folder as UploadFolder)) return json(400, { error: "Unknown upload folder." });

  try {
    return json(200, await saveUpload(file, folder as UploadFolder));
  } catch (error) {
    if (error instanceof StoreError) return json(422, { error: error.message });
    console.error("[admin] Upload failed:", error);
    return json(500, { error: "The upload failed. Please try again." });
  }
}
