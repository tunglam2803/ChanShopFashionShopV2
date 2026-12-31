import { execFileSync } from "node:child_process";
const working = process.argv[2] === "worktree";
const tree = process.argv[2] === "HEAD";
const git = (...args) => execFileSync("git", args, { maxBuffer: 32000000 });
const files = git(
  ...(working
    ? ["ls-files", "--cached", "--others", "--exclude-standard", "-z"]
    : tree
      ? ["ls-tree", "-rz", "--name-only", "HEAD"]
      : ["diff", "--cached", "--name-only", "--diff-filter=ACMR", "-z"]),
)
  .toString()
  .split("\0")
  .filter(Boolean);
for (const file of files) {
  if (/package-lock\.json$/.test(file)) continue;
  const content = working
    ? (await import("node:fs")).readFileSync(file)
    : git("show", (tree ? "HEAD:" : ":") + file);
  if (content.includes(0)) continue;
  if (
    /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----|(?:ghp_|github_pat_)[\w]{30,}|^\s*(?:JWT_SIGNING_KEY|DB_PASSWORD|SMTP_PASSWORD|ADMIN_TOTP_\d+|ADMIN_SEED_PASSWORD|PAYOS_API_KEY|PAYOS_CHECKSUM_KEY|MOMO_SECRET_KEY)[ \t]*=[ \t]*["']?[\w+/=.-]{12,}/m.test(
      content.toString(),
    )
  ) {
    console.error("Kiểm tra secret trong", file);
    process.exitCode = 1;
  }
}
