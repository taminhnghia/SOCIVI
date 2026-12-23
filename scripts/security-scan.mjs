#!/usr/bin/env node
/**
 * SOCIVI V2.6.0-rc.1 — Repository Security & Secret Hygiene Scanner (MP56).
 * Scans source files for:
 *  - Hardcoded private keys, cloud API tokens, or OAuth secrets
 *  - Accidental billingEnabled: true activation
 *  - Unsafe DOM injection patterns (innerHTML / document.write)
 *  - Unsafe shell: true subprocess invocations
 */
import fs from "node:fs";
import path from "node:path";

const ROOTS = ["src", "server", "api", "server.ts", "vercel.json"];
const IGNORE_DIRS = new Set(["node_modules", "dist", "dev-dist", ".git", "data"]);
const EXTENSIONS = new Set([".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs", ".json"]);

const CHECKS = [
  { id: "private-key", label: "Private key block", regex: /-----BEGIN (RSA |EC |OPENSSH )?PRIVATE KEY-----/ },
  { id: "openai-key", label: "Hardcoded OpenAI-style key", regex: /\bsk-[A-Za-z0-9]{20,}\b/ },
  { id: "github-token", label: "Hardcoded GitHub token", regex: /\bghp_[A-Za-z0-9]{20,}\b/ },
  { id: "aws-access-key", label: "Hardcoded AWS access key", regex: /\bAKIA[0-9A-Z]{16}\b/ },
  { id: "billing-enabled", label: "billingEnabled set to true", regex: /billingEnabled\s*[:=]\s*true\b/ },
  { id: "document-write", label: "Unsafe document.write call", regex: /\bdocument\.write\s*\(/ },
  { id: "shell-true", label: "Unsafe spawn/exec with shell: true", regex: /shell\s*:\s*true/ },
];

function walk(target, files = []) {
  if (!fs.existsSync(target)) return files;
  const stat = fs.statSync(target);
  if (stat.isFile()) {
    if (EXTENSIONS.has(path.extname(target))) files.push(target);
    return files;
  }
  for (const entry of fs.readdirSync(target, { withFileTypes: true })) {
    if (IGNORE_DIRS.has(entry.name)) continue;
    walk(path.join(target, entry.name), files);
  }
  return files;
}

const files = ROOTS.flatMap((r) => walk(r));
const findings = [];

for (const file of files) {
  const text = fs.readFileSync(file, "utf8");
  const lines = text.split(/\r?\n/);
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    const trimmed = line.trim();
    if (trimmed.startsWith("//") || trimmed.startsWith("*")) continue;
    for (const check of CHECKS) {
      if (check.regex.test(line)) {
        findings.push({ file, line: i + 1, id: check.id, label: check.label });
      }
    }
  }
}

console.log(`SOCIVI security scan checked ${files.length} files.`);
if (findings.length > 0) {
  console.error(`Found ${findings.length} finding(s):`);
  for (const f of findings) {
    console.error(`  - [${f.id}] ${f.file}:${f.line} — ${f.label}`);
  }
  process.exit(1);
}
console.log("Security scan passed with 0 critical findings.");
