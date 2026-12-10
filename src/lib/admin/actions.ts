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
import { ContentValidationError, StoreError } from "./store";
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

function refreshSite() {
  // Every public page can show companies (home, work, solutions, navigation labels…).
  revalidatePath("/", "layout");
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

function parsePayload(formData: FormData): unknown {
  try {
    return JSON.parse(String(formData.get("payload") ?? "{}"));
  } catch {
    return {};
  }
}

const slugFrom = (formData: FormData, name = "slug") => {
  const v = String(formData.get(name) ?? "");
  return /^[a-z0-9-]+$/.test(v) ? v : "";
};

/* -------------------------------------------------------------------------- */
/* Companies                                                                  */
/* -------------------------------------------------------------------------- */

export async function saveProjectAction(_prev: SaveState, formData: FormData): Promise<SaveState> {
  await requireAdmin();
  const originalSlug = slugFrom(formData, "originalSlug") || null;
  let slug: string;
  try {
    slug = (await saveProject(parsePayload(formData), originalSlug)).slug;
  } catch (error) {
    return failure(error);
  }
  refreshSite();
  redirect(`/admin/companies/${slug}?saved=${originalSlug ? "1" : "new"}`);
}

export async function deleteProjectAction(formData: FormData) {
  await requireAdmin();
  const slug = slugFrom(formData);
  if (slug) await deleteProject(slug);
  refreshSite();
  redirect("/admin/companies?deleted=1");
}

export async function moveProjectAction(formData: FormData) {
  await requireAdmin();
  const slug = slugFrom(formData);
  const direction = formData.get("direction") === "up" ? "up" : "down";
  if (slug) await moveProject(slug, direction);
  refreshSite();
}

export async function setProjectFlagAction(formData: FormData) {
  await requireAdmin();
  const slug = slugFrom(formData);
  const flag = formData.get("flag") === "featured" ? "featured" : "published";
  if (slug) await setProjectFlag(slug, flag, formData.get("value") === "true");
  refreshSite();
}

/* -------------------------------------------------------------------------- */
/* Ecosystem                                                                  */
/* -------------------------------------------------------------------------- */

export async function saveEcosystemAction(_prev: SaveState, formData: FormData): Promise<SaveState> {
  await requireAdmin();
  const originalSlug = slugFrom(formData, "originalSlug") || null;
  let slug: string;
  try {
    slug = (await saveEcosystem(parsePayload(formData), originalSlug)).slug;
  } catch (error) {
    return failure(error);
  }
  refreshSite();
  redirect(`/admin/ecosystem/${slug}?saved=${originalSlug ? "1" : "new"}`);
}

export async function deleteEcosystemAction(formData: FormData) {
  await requireAdmin();
  const slug = slugFrom(formData);
  if (slug) await deleteEcosystem(slug);
  refreshSite();
  redirect("/admin/ecosystem?deleted=1");
}

export async function moveEcosystemAction(formData: FormData) {
  await requireAdmin();
  const slug = slugFrom(formData);
  if (slug) await moveEcosystem(slug, formData.get("direction") === "up" ? "up" : "down");
  refreshSite();
}

export async function setEcosystemPublishedAction(formData: FormData) {
  await requireAdmin();
  const slug = slugFrom(formData);
  if (slug) await setEcosystemPublished(slug, formData.get("value") === "true");
  refreshSite();
}

/* -------------------------------------------------------------------------- */
/* Synapse details                                                            */
/* -------------------------------------------------------------------------- */

export async function saveCompanyAction(_prev: SaveState, formData: FormData): Promise<SaveState> {
  await requireAdmin();
  try {
    await saveCompany(parsePayload(formData));
  } catch (error) {
    return failure(error);
  }
  refreshSite();
  redirect("/admin/details?saved=1");
}
