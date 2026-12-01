#!/usr/bin/env node
/**
 * PreToolUse hook — chỉ cho sửa file trong repo khi đang ở nhánh làm việc tách từ `develop`.
 *
 * Luật (CLAUDE.md § Git): mọi thay đổi đi qua nhánh `feature/*`, `fix/*`, `chore/*`… checkout từ
 * `origin/develop` và PR nhắm vào `develop`. Hook chặn (exit 2) khi:
 *   - đang ở `main`, `develop` hoặc HEAD tách rời — không sửa thẳng nhánh chung;
 *   - nhánh hiện tại mang commit chỉ có trên `main` mà `develop` chưa có
 *     (= merge-base(HEAD, main) không phải tổ tiên của develop) → nhánh tách từ `main`.
 *
 * Ưu tiên ref `origin/<tên>`, thiếu thì dùng nhánh local cùng tên. Thiếu cả hai, không phải repo git,
 * git lỗi, stdin lạ → KHÔNG chặn: hook hỏng không được làm kẹt phiên làm việc.
 * File ngoài project (memory, scratchpad) không bị kiểm tra.
 */

import { spawnSync } from "node:child_process";
import { readFileSync, realpathSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { projectRoot } from "./project-root.mjs";

const BASE_BRANCH = "develop";
const RELEASE_BRANCH = "main";
const SHARED_BRANCHES = new Set([BASE_BRANCH, RELEASE_BRANCH]);

const toPosix = (value) => value.replaceAll("\\", "/");

/** File có nằm trong `root` không (đường dẫn tương đối coi như so với `root`). */
export function isInsideProject(filePath, root) {
  const file = toPosix(filePath);
  const isAbsolute = file.startsWith("/") || /^[A-Za-z]:\//.test(file);
  if (!isAbsolute) {
    const relative = path.posix.normalize(file);
    return !(relative === ".." || relative.startsWith("../"));
  }
  const base = toPosix(root).replace(/\/+$/, "");
  return file.toLowerCase().startsWith(`${base.toLowerCase()}/`);
}

/** Chạy git trong `root`, bỏ biến GIT_* thừa hưởng để không hỏi nhầm repo. null nếu lỗi. */
function git(root, args) {
  const env = Object.fromEntries(
    Object.entries(process.env).filter(([key]) => !key.toUpperCase().startsWith("GIT_")),
  );
  const result = spawnSync("git", ["-C", root, ...args], {
    env,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "ignore"],
    timeout: 5000,
  });
  if (result.error || result.status === null) return null;
  return { status: result.status, out: (result.stdout ?? "").trim() };
}

/** `origin/<name>` nếu có, không thì `<name>` local, không có cả hai → null. */
function resolveRef(root, name) {
  for (const ref of [`refs/remotes/origin/${name}`, `refs/heads/${name}`]) {
    const result = git(root, ["rev-parse", "--verify", "--quiet", ref]);
    if (result?.status === 0 && result.out.length > 0) return ref;
  }
  return null;
}

/**
 * @param {string} root gốc repo
 * @returns {string | null} lý do bị chặn, hoặc null nếu được phép sửa
 */
export function branchViolation(root) {
  const head = git(root, ["rev-parse", "--abbrev-ref", "HEAD"]);
  if (head === null || head.status !== 0) return null;
  const branch = head.out;

  const howTo =
    `Tạo nhánh làm việc từ develop rồi sửa tiếp:\n` +
    `  git fetch origin && git switch -c feature/<tên> origin/${BASE_BRANCH}\n` +
    `PR nhắm vào \`${BASE_BRANCH}\`, không nhắm vào \`${RELEASE_BRANCH}\`.`;

  if (branch === "HEAD") {
    return `HEAD đang tách rời (detached) — không code trên commit lẻ.\n${howTo}`;
  }
  if (SHARED_BRANCHES.has(branch)) {
    return `Đang ở nhánh chung \`${branch}\` — không sửa thẳng nhánh chung.\n${howTo}`;
  }

  const base = resolveRef(root, BASE_BRANCH);
  const release = resolveRef(root, RELEASE_BRANCH);
  if (base === null || release === null) return null;

  const fork = git(root, ["merge-base", "HEAD", release]);
  if (fork === null || fork.status !== 0 || fork.out.length === 0) return null;
  const onBase = git(root, ["merge-base", "--is-ancestor", fork.out, base]);
  if (onBase === null || onBase.status !== 1) return null;

  return (
    `Nhánh \`${branch}\` mang commit của \`${RELEASE_BRANCH}\` mà \`${BASE_BRANCH}\` chưa có — ` +
    `nhánh này tách từ ${RELEASE_BRANCH}, không phải từ ${BASE_BRANCH}.\n${howTo}\n` +
    `Commit đã làm trên nhánh này: \`git rebase --onto origin/${BASE_BRANCH} ${release.replace(/^refs\/(remotes|heads)\//, "")}\`.`
  );
}

/** Script đang được `node` chạy trực tiếp? Không resolve được → coi là có (CLI fail closed). */
function isMainModule() {
  if (!process.argv[1]) return false;
  try {
    return realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return true;
  }
}

function main() {
  let input;
  try {
    input = JSON.parse(readFileSync(0, "utf8"));
  } catch {
    process.exit(0);
  }

  const filePath = input?.tool_input?.file_path ?? input?.tool_input?.notebook_path;
  if (typeof filePath !== "string" || filePath.length === 0) process.exit(0);

  const root = projectRoot(input);
  let reason = null;
  try {
    if (isInsideProject(filePath, root)) reason = branchViolation(root);
  } catch {
    process.exit(0);
  }
  if (reason === null) process.exit(0);

  process.stderr.write(`BỊ CHẶN: ${filePath}\n\n${reason}\n`);
  process.exit(2);
}

if (isMainModule()) main();
