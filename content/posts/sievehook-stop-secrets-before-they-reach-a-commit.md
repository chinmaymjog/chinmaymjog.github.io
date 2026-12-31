---
title: 'sievehook: Stop Secrets Before They Reach a Commit'
date: '2026-12-31T15:00:00+05:30'
draft: false
description: I have released sievehook, a small open-source tool that installs once
  per machine and scans what you have staged for secrets before git commits it.
tags:
- git
- devsecops
- security
- open-source
canonicalURL: ''
cover:
  image: "/images/sievehook-stop-secrets-before-they-reach-a-commit/cover.png"
  alt: "Cover: sievehook catching a secret before it reaches a git commit"
  relative: false
---

A secret that reaches git history does not go away when you delete it from the current files. The cheapest place to stop it
is before the commit exists.

I have released [sievehook](https://github.com/chinmaymjog/sievehook), a small open-source tool that does that.

## Once per machine

You install it once per machine, not once per repository. It sets up a global git hook, so your current and future clones
are covered without adding a config file to each one.

## What it checks

When you commit, it scans what you have staged:

- [gitleaks](https://github.com/gitleaks/gitleaks) looks for known secret formats.
- [trufflehog](https://github.com/trufflesecurity/trufflehog) checks whether a credential is live. To do that, it sends the
  candidate secret to its own provider's API.
- An optional [deny-list](https://github.com/chinmaymjog/sievehook/blob/main/docs/deny-list.md) blocks private terms, such
  as project or customer names.

A blocked commit looks like this:

```text
🛡️  sievehook: scanning 1 staged file(s) (gitleaks + trufflehog)...
Finding:     REDACTED
Secret:      REDACTED
RuleID:      github-pat
Entropy:     4.108695
File:        config.env
Line:        1
Fingerprint: config.env:github-pat:1

❌ sievehook: potential secret(s) detected. Commit blocked.
```

It is a single Go binary for macOS and Linux. The scanners are downloaded on first use at pinned versions and
checksum-verified. [Releases are signed](https://github.com/chinmaymjog/sievehook/blob/main/docs/verifying.md).

## What it isn't

It is not a guarantee:

- `git commit --no-verify` skips it.
- Rebases, cherry-picks, reverts and merges without conflicts are not scanned.
- A repository with its own `core.hooksPath` (Husky, for example) overrides it. `sievehook check-conflicts` lists the ones
  it finds.
- If you already have a global `core.hooksPath`, installing sievehook replaces it.

Keep server-side scanning too. The [threat model](https://github.com/chinmaymjog/sievehook/blob/main/docs/threat-model.md)
lists the other gaps.

## Try it

Install with Homebrew:

```bash
brew tap chinmaymjog/tap
brew trust chinmaymjog/tap
brew install chinmaymjog/tap/sievehook
sievehook install
```

If your Homebrew says `trust` is an unknown command, skip that line. There is also a
[manual install](https://github.com/chinmaymjog/sievehook#without-homebrew).

Feedback and bug reports are welcome, especially about secrets it misses:
[open an issue](https://github.com/chinmaymjog/sievehook/issues).
