import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, it } from "node:test";
import { fileURLToPath } from "node:url";

import { branchViolation, isInsideProject } from "../guard-branch.mjs";

const HOOK = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "guard-branch.mjs");

const GIT_FIXTURE_CONFIG = [
  "core.autocrlf=false",
  "commit.gpgsign=false",
  "init.defaultBranch=main",
  "user.name=Test",
  "user.email=test@example.com",
].flatMap((setting) => ["-c", setting]);

function cleanEnv(extra = {}) {
  const env = Object.fromEntries(
    Object.entries(process.env).filter(
      ([key]) => !key.startsWith("GIT_") && key !== "CLAUDE_PROJECT_DIR",
    ),
  );
  return { ...env, ...extra };
}

let repo;

function git(...args) {
  return execFileSync("git", [...GIT_FIXTURE_CONFIG, "-C", repo, ...args], {
    env: cleanEnv(),
    encoding: "utf8",
  }).trim();
}

function commit(message) {
  fs.writeFileSync(path.join(repo, "log.txt"), `${message}\n`, { flag: "a" });
  git("add", "log.txt");
  git("commit", "-q", "-m", message);
}

function runHook(filePath) {
  return spawnSync(process.execPath, [HOOK], {
    input: JSON.stringify({ cwd: repo, tool_name: "Edit", tool_input: { file_path: filePath } }),
    encoding: "utf8",
    env: cleanEnv({ CLAUDE_PROJECT_DIR: repo }),
  });
}

beforeEach(() => {
  repo = fs.mkdtempSync(path.join(os.tmpdir(), "sf-guard-branch-"));
  git("init", "-q");
  commit("base");
  git("branch", "develop");
});

afterEach(() => {
  fs.rmSync(repo, { recursive: true, force: true });
});

describe("branchViolation", () => {
  it("blocks edits on main and on develop", () => {
    assert.match(branchViolation(repo) ?? "", /nhánh chung `main`/);
    git("switch", "-q", "develop");
    assert.match(branchViolation(repo) ?? "", /nhánh chung `develop`/);
  });

  it("blocks a detached HEAD", () => {
    git("switch", "-q", "--detach", "main");
    assert.match(branchViolation(repo) ?? "", /detached/);
  });

  it("allows a branch checked out from develop, even after develop moves on", () => {
    git("switch", "-q", "-c", "feature/a", "develop");
    commit("work");
    assert.equal(branchViolation(repo), null);
    git("switch", "-q", "develop");
    commit("develop moves");
    git("switch", "-q", "feature/a");
    assert.equal(branchViolation(repo), null);
  });

  it("allows a branch from main while main has nothing develop lacks", () => {
    git("switch", "-q", "-c", "feature/b", "main");
    assert.equal(branchViolation(repo), null);
  });

  it("blocks a branch carrying main-only commits", () => {
    commit("hotfix only on main");
    git("switch", "-q", "-c", "feature/c", "main");
    commit("work");
    const reason = branchViolation(repo) ?? "";
    assert.match(reason, /tách từ main/);
    assert.match(reason, /git switch -c feature\/<tên> origin\/develop/);
  });

  it("prefers origin refs over local branches", () => {
    git("update-ref", "refs/remotes/origin/develop", "develop");
    commit("main ahead");
    git("update-ref", "refs/remotes/origin/main", "main");
    git("switch", "-q", "-c", "feature/d", "main");
    assert.match(branchViolation(repo) ?? "", /origin\/main/);
  });

  it("lets edits through when develop does not exist", () => {
    git("branch", "-D", "develop");
    git("switch", "-q", "-c", "feature/e");
    commit("work");
    assert.equal(branchViolation(repo), null);
  });

  it("lets edits through outside a git repository", () => {
    const plain = fs.mkdtempSync(path.join(os.tmpdir(), "sf-guard-branch-plain-"));
    try {
      assert.equal(branchViolation(plain), null);
    } finally {
      fs.rmSync(plain, { recursive: true, force: true });
    }
  });
});

describe("isInsideProject", () => {
  it("accepts relative and absolute paths under the root", () => {
    assert.equal(isInsideProject("src/a.ts", "/p"), true);
    assert.equal(isInsideProject("/p/src/a.ts", "/p"), true);
    assert.equal(isInsideProject("D:\\p\\src\\a.ts", "D:\\p"), true);
  });

  it("rejects paths outside the root", () => {
    assert.equal(isInsideProject("../other/a.ts", "/p"), false);
    assert.equal(isInsideProject("/home/u/.claude/memory/a.md", "/p"), false);
    assert.equal(isInsideProject("/pp/a.ts", "/p"), false);
  });
});

describe("guard-branch CLI", () => {
  it("exits 2 with the reason when editing a project file on main", () => {
    const result = runHook(path.join(repo, "src", "a.ts"));
    assert.equal(result.status, 2);
    assert.match(result.stderr, /BỊ CHẶN/);
  });

  it("exits 0 for a file outside the project", () => {
    const result = runHook(path.join(os.tmpdir(), "elsewhere.md"));
    assert.equal(result.status, 0, result.stderr);
  });

  it("exits 0 on a branch from develop", () => {
    git("switch", "-q", "-c", "feature/f", "develop");
    assert.equal(runHook(path.join(repo, "src", "a.ts")).status, 0);
  });

  it("exits 0 when stdin is not JSON", () => {
    const result = spawnSync(process.execPath, [HOOK], { input: "nope", encoding: "utf8" });
    assert.equal(result.status, 0);
  });
});
