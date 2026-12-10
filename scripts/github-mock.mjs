/**
 * A stand-in for the parts of the GitHub REST API the admin area uses (Git Data API:
 * refs, commits, trees, blobs), for testing "save to GitHub" without touching a real
 * repository. The repository lives in memory, starting from this project's content/ and
 * public/ folders, and follows GitHub's documented behaviour: bearer-token auth,
 * fast-forward-only ref updates, deletes via `sha: null`, base64 blobs.
 *
 * Tests can inspect the repository and script failures:
 *   mock.file(path)                  file contents at the branch head (Buffer or null)
 *   mock.head() / mock.log()         head commit, and commits newest first
 *   mock.pushCommit({ path: text })  someone else commits to the branch
 *   mock.failNext({ method, path, status, message, times })
 *   mock.raceNextRefUpdate({ path: text })  someone else commits just before the next save lands
 */
import { createHash, randomBytes } from "node:crypto";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";

export async function startGitHubMock({ root, repo = "synapse-test/site", branch = "main", token = "test-token" }) {
  const blobs = new Map(); // sha -> Buffer
  const trees = new Map(); // sha -> Map(path -> blob sha)
  const commits = new Map(); // sha -> { tree, parents, message }
  const refs = new Map(); // branch -> commit sha
  const failures = [];
  let race = null;
  const requests = [];

  const blobSha = (buf) => createHash("sha1").update(`blob ${buf.length}\0`).update(buf).digest("hex");
  const putBlob = (buf) => {
    const sha = blobSha(buf);
    blobs.set(sha, buf);
    return sha;
  };
  const putTree = (files) => {
    const sha = createHash("sha1").update(JSON.stringify([...files].sort())).digest("hex");
    trees.set(sha, new Map(files));
    return sha;
  };
  const putCommit = (tree, parents, message) => {
    const sha = randomBytes(20).toString("hex");
    commits.set(sha, { tree, parents, message });
    return sha;
  };

  const initial = new Map();
  for (const dir of ["content", "public"]) {
    for (const entry of fs.readdirSync(path.join(root, dir), { recursive: true, withFileTypes: true })) {
      if (!entry.isFile()) continue;
      const full = path.join(entry.parentPath, entry.name);
      initial.set(path.relative(root, full).split(path.sep).join("/"), putBlob(fs.readFileSync(full)));
    }
  }
  refs.set(branch, putCommit(putTree(initial), [], "Initial commit"));

  const headFiles = () => trees.get(commits.get(refs.get(branch)).tree);

  /** Commits on top of the branch head, as another person would. */
  function pushCommit(changes, message = "Someone else’s change") {
    const files = new Map(headFiles());
    for (const [p, text] of Object.entries(changes)) {
      if (text === null) files.delete(p);
      else files.set(p, putBlob(Buffer.from(text)));
    }
    const sha = putCommit(putTree(files), [refs.get(branch)], message);
    refs.set(branch, sha);
    return sha;
  }

  const isAncestor = (ancestor, sha) => {
    const seen = new Set();
    const stack = [sha];
    while (stack.length) {
      const s = stack.pop();
      if (s === ancestor) return true;
      if (seen.has(s) || !commits.has(s)) continue;
      seen.add(s);
      stack.push(...commits.get(s).parents);
    }
    return false;
  };

  const prefix = `/repos/${repo}`;

  async function handle(req, res) {
    const url = new URL(req.url, "http://localhost");
    const route = url.pathname;
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const raw = Buffer.concat(chunks).toString("utf8");
    requests.push(`${req.method} ${route}`);

    const send = (status, body, headers = {}) => {
      res.writeHead(status, { "Content-Type": "application/json", ...headers });
      res.end(JSON.stringify(body));
    };
    const error = (status, message) => send(status, { message, documentation_url: "https://docs.github.com/rest" });

    if (req.headers.authorization !== `Bearer ${token}`) return error(401, "Bad credentials");
    if (!req.headers["user-agent"]) return error(403, "Request forbidden by administrative rules. Please make sure your request has a User-Agent header");

    const failure = failures.find((f) => f.times > 0 && (!f.method || f.method === req.method) && (!f.path || f.path.test(route)));
    if (failure) {
      failure.times -= 1;
      return error(failure.status, failure.message ?? "Failure");
    }

    if (route === prefix && req.method === "GET") return send(200, { full_name: repo, default_branch: branch, permissions: { push: true } });
    if (req.method === "GET" && route.startsWith(`${prefix}/branches/`)) {
      const name = decodeURIComponent(route.slice(`${prefix}/branches/`.length));
      return refs.has(name) ? send(200, { name, commit: { sha: refs.get(name) } }) : error(404, "Branch not found");
    }
    if (!route.startsWith(`${prefix}/git/`)) return error(404, "Not Found");
    const rest = route.slice(`${prefix}/git/`.length);
    let body = {};
    if (raw) {
      try {
        body = JSON.parse(raw);
      } catch {
        return error(400, "Problems parsing JSON");
      }
    }

    // GET /git/ref/heads/{branch}
    if (req.method === "GET" && rest.startsWith("ref/heads/")) {
      const name = decodeURIComponent(rest.slice("ref/heads/".length));
      const sha = refs.get(name);
      if (!sha) return error(404, "Not Found");
      return send(200, { ref: `refs/heads/${name}`, object: { sha, type: "commit" } });
    }
    // GET /git/commits/{sha}
    if (req.method === "GET" && rest.startsWith("commits/")) {
      const sha = rest.slice("commits/".length);
      const commit = commits.get(sha);
      if (!commit) return error(404, "Not Found");
      return send(200, { sha, tree: { sha: commit.tree }, parents: commit.parents.map((p) => ({ sha: p })), message: commit.message });
    }
    // GET /git/trees/{sha}?recursive=1
    if (req.method === "GET" && rest.startsWith("trees/")) {
      const sha = rest.slice("trees/".length);
      const files = trees.get(sha);
      if (!files) return error(404, "Not Found");
      if (url.searchParams.get("recursive") !== "1") return error(400, "This mock only lists trees recursively");
      const dirs = new Set();
      for (const p of files.keys()) for (let i = p.indexOf("/"); i > 0; i = p.indexOf("/", i + 1)) dirs.add(p.slice(0, i));
      const tree = [
        ...[...dirs].map((d) => ({ path: d, mode: "040000", type: "tree", sha: createHash("sha1").update(d).digest("hex") })),
        ...[...files].map(([p, s]) => ({ path: p, mode: "100644", type: "blob", sha: s, size: blobs.get(s).length })),
      ].sort((a, b) => a.path.localeCompare(b.path));
      return send(200, { sha, tree, truncated: false });
    }
    // GET /git/blobs/{sha}
    if (req.method === "GET" && rest.startsWith("blobs/")) {
      const sha = rest.slice("blobs/".length);
      const blob = blobs.get(sha);
      if (!blob) return error(404, "Not Found");
      const content = blob.toString("base64").replace(/(.{60})/g, "$1\n");
      return send(200, { sha, size: blob.length, content, encoding: "base64" });
    }
    // POST /git/blobs
    if (req.method === "POST" && rest === "blobs") {
      if (typeof body.content !== "string" || !["base64", "utf-8"].includes(body.encoding ?? "utf-8")) return error(422, "Invalid request.");
      const sha = putBlob(Buffer.from(body.content, body.encoding === "base64" ? "base64" : "utf8"));
      return send(201, { sha, url: `${prefix}/git/blobs/${sha}` });
    }
    // POST /git/trees
    if (req.method === "POST" && rest === "trees") {
      const base = body.base_tree ? trees.get(body.base_tree) : new Map();
      if (!base) return error(422, "Invalid tree info");
      if (!Array.isArray(body.tree)) return error(422, "Invalid request.");
      const files = new Map(base);
      for (const entry of body.tree) {
        if (entry.mode !== "100644" || entry.type !== "blob" || typeof entry.path !== "string" || entry.path.startsWith("/")) {
          return error(422, "Invalid tree info");
        }
        if (typeof entry.content === "string") files.set(entry.path, putBlob(Buffer.from(entry.content, "utf8")));
        else if (entry.sha === null) {
          if (!files.has(entry.path)) return error(422, "GitRPC::BadObjectState");
          files.delete(entry.path);
        } else if (typeof entry.sha === "string" && blobs.has(entry.sha)) files.set(entry.path, entry.sha);
        else return error(422, "Invalid tree info");
      }
      return send(201, { sha: putTree(files) });
    }
    // POST /git/commits
    if (req.method === "POST" && rest === "commits") {
      if (!trees.has(body.tree) || !Array.isArray(body.parents) || body.parents.some((p) => !commits.has(p)) || typeof body.message !== "string") {
        return error(422, "Invalid request.");
      }
      const sha = putCommit(body.tree, body.parents, body.message);
      return send(201, { sha, html_url: `https://github.com/${repo}/commit/${sha}`, message: body.message });
    }
    // PATCH /git/refs/heads/{branch}
    if (req.method === "PATCH" && rest.startsWith("refs/heads/")) {
      const name = decodeURIComponent(rest.slice("refs/heads/".length));
      if (!refs.has(name)) return error(422, "Reference does not exist");
      if (race) {
        pushCommit(race, "Someone else’s change");
        race = null;
      }
      if (!commits.has(body.sha)) return error(422, "Object does not exist");
      if (!body.force && !isAncestor(refs.get(name), body.sha)) return error(422, "Update is not a fast forward");
      refs.set(name, body.sha);
      return send(200, { ref: `refs/heads/${name}`, object: { sha: body.sha, type: "commit" } });
    }
    return error(404, "Not Found");
  }

  const server = http.createServer((req, res) => {
    handle(req, res).catch((err) => {
      res.writeHead(500, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ message: String(err) }));
    });
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));

  return {
    url: `http://127.0.0.1:${server.address().port}`,
    repo,
    branch,
    token,
    head: () => refs.get(branch),
    file(p, at = refs.get(branch)) {
      const sha = trees.get(commits.get(at).tree).get(p);
      return sha ? blobs.get(sha) : null;
    },
    files: (at = refs.get(branch)) => [...trees.get(commits.get(at).tree).keys()],
    hasBlob: (sha) => blobs.has(sha),
    log() {
      const out = [];
      for (let sha = refs.get(branch); sha; sha = commits.get(sha).parents[0]) out.push({ sha, ...commits.get(sha) });
      return out;
    },
    requests: () => requests.slice(),
    pushCommit,
    failNext: ({ method, path: route, status, message, times = 1 }) => failures.push({ method, path: route, status, message, times }),
    raceNextRefUpdate: (changes) => {
      race = changes;
    },
    stop: () => new Promise((resolve) => server.close(resolve)),
  };
}
