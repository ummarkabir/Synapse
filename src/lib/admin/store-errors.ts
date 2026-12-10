import type { z } from "zod";

export class ContentValidationError extends Error {
  constructor(public readonly issues: z.ZodError["issues"]) {
    super("The content did not pass validation.");
  }
}

/**
 * Why a save could not happen. The code travels in redirect URLs (never the message, so a
 * link can't put arbitrary text on an admin page); the message is rebuilt from it.
 */
export const storeErrorCodes = [
  "read-only",
  "conflict",
  "upload",
  "github-config",
  "github-auth",
  "github-access",
  "github-branch",
  "github-protected",
  "github-rate",
  "github-unavailable",
  "github-failed",
  "failed",
] as const;

export type StoreErrorCode = (typeof storeErrorCodes)[number];

export const isStoreErrorCode = (value: unknown): value is StoreErrorCode => storeErrorCodes.includes(value as StoreErrorCode);

/** The message for a code, written for the person using the admin area. */
export function storeErrorMessage(code: StoreErrorCode, where?: { repo: string; branch: string | null }): string {
  const repo = where?.repo ?? "the repository";
  const branch = where?.branch;
  switch (code) {
    case "read-only":
      return "This server can’t save changes because its files are read-only. Save to GitHub instead, or run the admin area on a host with a persistent disk (see README › Admin area).";
    case "conflict":
      return "Someone else saved at the same time, so nothing was changed. Please try again.";
    case "upload":
      return "The image couldn’t be uploaded. Please try again.";
    case "github-config":
      return "Saving to GitHub isn’t set up correctly, so nothing was changed. The dashboard explains what to fix.";
    case "github-auth":
      return "GitHub didn’t accept the access token, so nothing was changed. It may have expired or been copied wrongly: create a new token and update ADMIN_GITHUB_TOKEN.";
    case "github-access":
      return `GitHub didn’t let the access token use ${repo}, so nothing was changed. Check ADMIN_GITHUB_REPO, and that the token has access to this repository with Contents set to “Read and write”.`;
    case "github-branch":
      return branch
        ? `There is no ${branch} branch in ${repo}, so nothing was changed. Check ADMIN_GITHUB_BRANCH.`
        : `The branch to save to wasn’t found in ${repo}, so nothing was changed. Check ADMIN_GITHUB_BRANCH.`;
    case "github-protected":
      return `${branch ? `The ${branch} branch` : "The branch"} is protected on GitHub, so the admin area can’t save to it directly. Allow the token to bypass the branch rule, or save to another branch.`;
    case "github-rate":
      return "GitHub’s limit on requests has been reached, so nothing was changed. Try again in a few minutes.";
    case "github-unavailable":
      return "GitHub couldn’t be reached, so nothing was changed. Try again in a moment.";
    case "github-failed":
      return "GitHub refused the change, so nothing was changed. Please try again.";
    default:
      return "Something went wrong while saving. Nothing was changed. Please try again.";
  }
}

export class StoreError extends Error {
  constructor(
    message: string,
    public readonly code: StoreErrorCode = "failed",
  ) {
    super(message);
  }
}
