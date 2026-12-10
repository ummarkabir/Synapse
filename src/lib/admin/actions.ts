"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";

import { clientIp, createRateLimiter } from "@/lib/contact/rate-limit";

import { saveCompany } from "./company";
import { deleteEcosystem, moveEcosystem, saveEcosystem, setEcosystemPublished } from "./ecosystem";
import type { SaveState } from "./fields";
import { deleteProject, moveProject, saveProject, setProjectFlag } from "./projects";
import { checkCredentials, createAdminSession, destroyAdminSession, requireAdmin, safeAdminPath } from "./session";
import { ContentValidationError, savesTo, StoreError, type Saved } from "./store";
import type { StoreErrorCode } from "./store-errors";
import { verifiedUploads } from "./uploads";
import { AdminInputError, zodFieldErrors } from "./validation";

/* -------------------------------------------------------------------------- */
/* Sign in and out                                                            */
/* -------------------------------------------------------------------------- */

const loginLimit = createRateLimiter({ windowMs: 15 * 60 * 1000, max: Math.max(1, Number(process.env.ADMIN_LOGIN_RATE_LIMIT) || 10) });

export type LoginState = { error?: string; email?: string };

export async function loginAction(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const email = String(formData.get("email") ?? "").slice(0, 320);
  const password = String(formData.get("password") ?? "").slice(0, 1024);
  const limited = loginLimit(clientIp(await headers()));
  if (!limited.ok) {
    return { email, error: `Too many attempts. Try again in ${Math.ceil(limited.retryAfter / 60)} minutes.` };
  }
  if (!email || !password) return { email, error: "Enter your email address and password." };
  if (!checkCredentials(email, password)) return { email, error: "That email address and password don’t match." };
  await createAdminSession();
  redirect(safeAdminPath(formData.get("next")));
}

export async function logoutAction() {
  await destroyAdminSession();
  redirect("/admin/login?signedOut=1");
}

/* -------------------------------------------------------------------------- */
/* Shared                                                                     */
/* -------------------------------------------------------------------------- */

function refreshAfterSave() {
  if (savesTo() === "files") {
    // Every public page can show companies (home, work, solutions, navigation labels…).
    revalidatePath("/", "layout");
  } else {
    // The live site changes when the host rebuilds from GitHub; only the admin views need refreshing.
    revalidatePath("/admin", "layout");
  }
}

/** Query string recording a save: `?saved=1`, plus the commit when saving to GitHub. */
function savedQuery(saved: Saved<unknown>, value = "1") {
  return `saved=${value}${saved.commit ? `&commit=${saved.commit.sha}` : ""}`;
}

function errorCode(error: unknown): StoreErrorCode {
  if (error instanceof StoreError) return error.code;
  console.error("[admin] Change failed:", error);
  return "failed";
}

function failure(error: unknown): SaveState {
  if (error instanceof AdminInputError) {
    const count = Object.keys(error.errors).length;
    return {
      status: "error",
      message: error.errors.form ?? (count === 1 ? "One field needs attention." : `${count} fields need attention.`),
      errors: error.errors,
    };
  }
  if (error instanceof ContentValidationError) {
    return { status: "error", message: "Some fields need attention.", errors: zodFieldErrors(error.issues) };
  }
  if (error instanceof StoreError) return { status: "error", message: error.message, errors: {} };
  console.error("[admin] Save failed:", error);
  return { status: "error", message: "Something went wrong while saving. Nothing was changed. Please try again.", errors: {} };
}

/**
 * Runs a change from a list page (show, hide, reorder, delete) and returns to `back`,
 * with ?error=<code> if it failed, or the commit to link to when saving to GitHub.
 */
async function listChange(back: string, change: () => Promise<Saved<unknown>>, savedValue = "1") {
  let saved: Saved<unknown>;
  try {
    saved = await change();
  } catch (error) {
    redirect(`${back}?error=${errorCode(error)}`);
  }
  refreshAfterSave();
  redirect(saved.commit || savedValue !== "1" ? `${back}?${savedQuery(saved, savedValue)}` : back);
}

function parsePayload(formData: FormData): unknown {
  try {
    return JSON.parse(String(formData.get("payload") ?? "{}"));
  } catch {
    return {};
  }
}

/** Images uploaded to GitHub while editing, waiting to join the commit (signed by this server). */
function uploadsFrom(formData: FormData) {
  try {
    return verifiedUploads(JSON.parse(String(formData.get("uploads") ?? "[]")));
  } catch {
    return [];
  }
}

const slugFrom = (formData: FormData, name = "slug") => {
  const v = String(formData.get(name) ?? "");
  return /^[a-z0-9-]+$/.test(v) ? v : "";
};

const nothing: Saved<null> = { value: null, commit: null };

/* -------------------------------------------------------------------------- */
/* Companies                                                                  */
/* -------------------------------------------------------------------------- */

export async function saveProjectAction(_prev: SaveState, formData: FormData): Promise<SaveState> {
  await requireAdmin();
  const originalSlug = slugFrom(formData, "originalSlug") || null;
  let saved: Saved<{ slug: string }>;
  try {
    saved = await saveProject(parsePayload(formData), originalSlug, uploadsFrom(formData));
  } catch (error) {
    return failure(error);
  }
  refreshAfterSave();
  redirect(`/admin/companies/${saved.value.slug}?${savedQuery(saved, originalSlug ? "1" : "new")}`);
}

export async function deleteProjectAction(formData: FormData) {
  await requireAdmin();
  const slug = slugFrom(formData);
  await listChange("/admin/companies", () => (slug ? deleteProject(slug) : Promise.resolve(nothing)), "deleted");
}

export async function moveProjectAction(formData: FormData) {
  await requireAdmin();
  const slug = slugFrom(formData);
  const direction = formData.get("direction") === "up" ? "up" : "down";
  await listChange("/admin/companies", () => (slug ? moveProject(slug, direction) : Promise.resolve(nothing)));
}

export async function setProjectFlagAction(formData: FormData) {
  await requireAdmin();
  const slug = slugFrom(formData);
  const flag = formData.get("flag") === "featured" ? "featured" : "published";
  const value = formData.get("value") === "true";
  await listChange("/admin/companies", () => (slug ? setProjectFlag(slug, flag, value) : Promise.resolve(nothing)));
}

/* -------------------------------------------------------------------------- */
/* Ecosystem                                                                  */
/* -------------------------------------------------------------------------- */

export async function saveEcosystemAction(_prev: SaveState, formData: FormData): Promise<SaveState> {
  await requireAdmin();
  const originalSlug = slugFrom(formData, "originalSlug") || null;
  let saved: Saved<{ slug: string }>;
  try {
    saved = await saveEcosystem(parsePayload(formData), originalSlug, uploadsFrom(formData));
  } catch (error) {
    return failure(error);
  }
  refreshAfterSave();
  redirect(`/admin/ecosystem/${saved.value.slug}?${savedQuery(saved, originalSlug ? "1" : "new")}`);
}

export async function deleteEcosystemAction(formData: FormData) {
  await requireAdmin();
  const slug = slugFrom(formData);
  await listChange("/admin/ecosystem", () => (slug ? deleteEcosystem(slug) : Promise.resolve(nothing)), "deleted");
}

export async function moveEcosystemAction(formData: FormData) {
  await requireAdmin();
  const slug = slugFrom(formData);
  const direction = formData.get("direction") === "up" ? "up" : "down";
  await listChange("/admin/ecosystem", () => (slug ? moveEcosystem(slug, direction) : Promise.resolve(nothing)));
}

export async function setEcosystemPublishedAction(formData: FormData) {
  await requireAdmin();
  const slug = slugFrom(formData);
  const value = formData.get("value") === "true";
  await listChange("/admin/ecosystem", () => (slug ? setEcosystemPublished(slug, value) : Promise.resolve(nothing)));
}

/* -------------------------------------------------------------------------- */
/* Synapse details                                                            */
/* -------------------------------------------------------------------------- */

export async function saveCompanyAction(_prev: SaveState, formData: FormData): Promise<SaveState> {
  await requireAdmin();
  let saved: Saved<unknown>;
  try {
    saved = await saveCompany(parsePayload(formData));
  } catch (error) {
    return failure(error);
  }
  refreshAfterSave();
  redirect(`/admin/details?${savedQuery(saved)}`);
}
