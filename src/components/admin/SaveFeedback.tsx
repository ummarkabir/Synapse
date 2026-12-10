import { commitUrl, getGitHubSetting } from "@/lib/admin/github";
import { saveTarget } from "@/lib/admin/store";
import { isStoreErrorCode, storeErrorMessage } from "@/lib/admin/store-errors";

import { Flash } from "./Flash";

type SearchParams = Record<string, string | string[] | undefined>;

const commitSha = (value: unknown) => (typeof value === "string" && /^[0-9a-f]{40}(?:[0-9a-f]{24})?$/.test(value) ? value : null);

/**
 * The message after a redirect: why a change failed (?error=<code>), or what was saved.
 * `live` is added when saving to files, where changes reach the website at once; when
 * saving to GitHub the message explains the rebuild and links to the commit instead.
 */
export async function SaveFeedback({ searchParams, saved, live }: { searchParams: SearchParams; saved: string | null; live?: string }) {
  const target = await saveTarget();
  const error = searchParams.error;
  if (typeof error === "string" && isStoreErrorCode(error)) {
    return <Flash tone="error" message={storeErrorMessage(error, target.kind === "github" ? target : undefined)} />;
  }
  if (!saved) return null;
  if (target.kind === "github") {
    const sha = commitSha(searchParams.commit);
    const setting = getGitHubSetting();
    return (
      <Flash
        message={`${saved} ${sha ? "Saved to GitHub: the" : "The"} website will show it once your host has rebuilt the site, usually within a few minutes.`}
        link={sha && setting?.ok ? { href: commitUrl(setting.config, sha), label: "View the change on GitHub" } : null}
      />
    );
  }
  return <Flash message={live ? `${saved} ${live}` : saved} />;
}
