/* Shared GitHub commit helper for every Studio publishing endpoint.
   Kept in one place so content and WORK-access publishes behave identically. */

const GITHUB_API = "https://api.github.com";

export function githubRequest(token, path, options = {}) {
  return fetch(GITHUB_API + path, {
    ...options,
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: "Bearer " + token,
      "X-GitHub-Api-Version": "2022-11-28",
      "Content-Type": "application/json",
      ...(options.headers || {})
    }
  }).then(async response => {
    const body = await response.json().catch(() => ({}));
    if (!response.ok) {
      const error = new Error(body.message || "GitHub returned " + response.status + ".");
      error.status = response.status;
      throw error;
    }
    return body;
  });
}

export async function createCommit(token, { repository, branch, files, message }) {
  const ref = await githubRequest(token, "/repos/" + repository + "/git/ref/heads/" + branch);
  const parent = ref.object?.sha;
  if (!parent) throw new Error("GitHub could not read the " + branch + " branch.");
  const current = await githubRequest(token, "/repos/" + repository + "/git/commits/" + parent);
  const blobs = await Promise.all(files.map(async file => {
    const blob = await githubRequest(token, "/repos/" + repository + "/git/blobs", {
      method: "POST",
      body: JSON.stringify({ content: file.content, encoding: "utf-8" })
    });
    return { path: file.path, mode: "100644", type: "blob", sha: blob.sha };
  }));
  const tree = await githubRequest(token, "/repos/" + repository + "/git/trees", {
    method: "POST",
    body: JSON.stringify({ base_tree: current.tree.sha, tree: blobs })
  });
  const commit = await githubRequest(token, "/repos/" + repository + "/git/commits", {
    method: "POST",
    body: JSON.stringify({ message, tree: tree.sha, parents: [parent] })
  });
  await githubRequest(token, "/repos/" + repository + "/git/refs/heads/" + branch, {
    method: "PATCH",
    body: JSON.stringify({ sha: commit.sha, force: false })
  });
  return commit.sha;
}

export function originAllowed(req) {
  const headers = req.headers || {};
  const origin = String(headers.origin || "");
  const host = String(headers.host || "");
  if (!origin || !host) return true;
  try {
    return new URL(origin).host.toLowerCase() === host.toLowerCase();
  } catch (_) {
    return false;
  }
}
