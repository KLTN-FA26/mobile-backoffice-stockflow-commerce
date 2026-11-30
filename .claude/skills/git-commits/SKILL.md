---
name: git-commits
description: Use when committing to this repository — staging changes, writing a commit message, amending, or preparing a PR. Use when about to add a tool/AI attribution line, a Co-Authored-By trailer, or when unsure what belongs in a commit.
---

# Git commits — project content only, no tooling attribution

## Áp dụng cho repo mobile

- **Nhánh:** checkout từ `origin/develop` (`git switch -c feature/<tên> origin/develop`), PR nhắm vào `develop`. Không commit thẳng `main`/`develop` (hook `guard-branch`).

Repo này dùng **commitlint conventional** (`commitlint.config.mjs`, chạy ở hook `commit-msg` của husky):

- Dạng `type(scope): subject` — ví dụ `feat(receipt): add goods receipt list screen`.
- **Subject bắt đầu bằng chữ thường**, không dấu chấm cuối.
- `scope` lấy từ danh sách trong `commitlint.config.mjs`: `receipt`, `putaway`, `inventory`, `inventory-item`, `warehouse-map`, `transfer`, `move`,
  `order`, `picking`, `packing`, `shipping`, `auth`, `shell`, `shared`, `ui`, `scan`, `sync`, `config`, `deps`, `ci`, `rules`.
- Không `Co-Authored-By` / "Generated with" / dòng ghi công cụ — `.claude/settings.json` đã đặt `includeCoAuthoredBy: false`.

Phần còn lại của skill dưới đây giữ nguyên nội dung gốc (tiếng Anh).

## Overview

A commit is part of the project's permanent record. It carries the change and the reason for it,
in the project's own terms — nothing about who or what typed it.

**Core rule:** the message describes the project change. It never advertises the tool that made it.
No "Generated with Claude Code", no "Co-Authored-By" trailer, no "made by Anthropic / AI". The
author of the commit is the human whose repository this is.

## When to use

- Staging files and writing any commit message in this repo.
- Amending or rewording a commit.
- Any time you're about to append a trailer or a footer to a message.

## Forbidden in every commit message — never add these

```
🤖 Generated with Claude Code
Co-Authored-By: Claude <noreply@anthropic.com>
Co-authored-by: anthropic ...
"made with AI", "written by an assistant", or any tool/vendor credit
```

If a template or a default would insert one of the above, remove it before committing. The commit
message ends with the last line of the project explanation — there is no tooling footer.

## What a commit contains — project-relevant changes only

- Only files that belong to the change. Never sweep in editor config (`.vscode/`), OS files
  (`.DS_Store`), build output (`dist/`, `.expo/`, `android/`, `ios/`), scratch files, or an unrelated
  edit that happened to be in the tree. The repo `.gitignore` already excludes most of these — do
  not force-add them.
- One logical change per commit. If the diff needs the word "and" to describe it, it is probably
  two commits.
- Never commit a secret. `.env` is ignored; `.env.example` (the template) is the only env file that
  is committed.

## Message style

- A short imperative subject line (≈50 chars) in conventional form: `feat(receipt): add goods
receipt list screen`.
- A blank line, then a body that explains **why**, wrapped at ~72 chars — matching this codebase's
  habit of comments that justify a decision rather than restate the diff.
- Conventional-commit types (`feat`, `fix`, `refactor`, `docs`, `test`, `chore`, `ci`, `build`…) with a scope.

**What commitlint enforces** (husky `commit-msg`, `commitlint.config.mjs`; a violation blocks the commit):

- the scope, when given, must be one of `receipt` `putaway` `inventory` `inventory-item` `warehouse-map` `transfer` `move` `order` `picking`
  `packing` `shipping` `auth` `shell` `shared` `ui` `scan` `sync` `config` `deps` `ci` `rules` — an unknown scope is an
  **error** (level 2), not a warning;
- the subject starts in lower case; the header is at most 100 characters; every body line is at most 100 characters;
- a blank line between header and body.

## Committer identity — each contributor sets their OWN, per-repository

Every commit must be authored by **the real person making it**. Do not hardcode one teammate's name
for everyone, and **never** set the identity to Claude, Anthropic, or any assistant/vendor.

Each team member runs this **once, in their own clone**, with **their own** name and email
(the ones on their GitHub account), so their commits are attributed to them:

```bash
git config user.name  "Your Name"          # e.g. the name on your GitHub account
git config user.email "you@example.com"    # the email on your GitHub account
```

- No `--global` — pin it in the repo so it travels with this checkout and does not leak to other
  projects on the same machine (useful when a clone moves between machines).
- If `git config user.name` / `user.email` come back **empty**, that is fine — set them before your
  first commit rather than letting anything guess. An empty identity blocks the commit with a clear
  message; a wrong one silently mislabels history.
- An assistant (Claude Code, etc.) working in this repo commits **as the repo owner / current
  contributor**, using the identity already configured in the clone — it must never invent an
  identity or use an Anthropic/Claude name or email.

## Stronger enforcement than a skill (optional)

A skill is guidance; the Co-Authored-By trailer is more reliably suppressed by a **project setting**
that travels with the repo. Add `.claude/settings.json` at the project root:

```json
{ "includeCoAuthoredBy": false }
```

With that in place the harness will not add the trailer at all — belt and braces alongside this
skill.

## Red flags — STOP before committing

- About to paste a `Co-Authored-By:` line → delete it.
- About to add "🤖 Generated with…" → delete it.
- `git add .` with untracked scratch/agent files in the tree → stage only the project files.
- One commit touching several unrelated areas → split it.

## Checklist

- [ ] Message describes the project change and its reason — no tool/vendor credit, no trailer.
- [ ] Only project-relevant files staged; no build output, editor config, scratch, or secrets.
- [ ] One logical change.
- [ ] Committer identity is the repo owner (set per-repo, see above).
