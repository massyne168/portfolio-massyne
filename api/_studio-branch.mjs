/**
 * Studio GitHub Branch Resolver & Write Guard
 * Resolves target branch and protects main from accidental preview writes.
 */

/* GitHub branch names: no leading dash or slash, no "..", no "//", no trailing slash.
   Anything else is treated as missing so a typo cannot send Studio to an unintended ref. */
const BRANCH_NAME = /^(?![-/])(?!.*\.\.)(?!.*\/\/)(?!.*\/$)[A-Za-z0-9._/-]{1,200}$/;

export function normalizeStudioBranch(value) {
  const branch = String(value || "").trim();
  if (!branch || !BRANCH_NAME.test(branch)) return "";
  if (branch.endsWith(".") || branch.endsWith(".lock")) return "";
  return branch;
}

export function getStudioBranch() {
  return normalizeStudioBranch(process.env.MASSYNE_STUDIO_GITHUB_BRANCH) ||
    normalizeStudioBranch(process.env.VERCEL_GIT_COMMIT_REF) ||
    "main";
}

export function assertStudioWriteAllowed(branch) {
  const target = branch || getStudioBranch();
  const vercelEnv = String(process.env.VERCEL_ENV || "").trim().toLowerCase();
  
  if ((vercelEnv === "preview" || vercelEnv === "development") && target === "main") {
    const error = new Error("Writes to the main branch are strictly blocked in " + vercelEnv + " environment.");
    error.status = 403;
    throw error;
  }
  return true;
}
