---
title: Consolidating 5 Repos Into 2 (And Finding a Real Secret Leak Along the Way)
date: '2026-12-31T14:51:45+05:30'
draft: false
description: How I merged five small repos into two for my WordPress-on-AKS platform,
  why one component's history got squashed instead of migrated, and what a secret
  scan taught me about the process.
tags:
- git
- devsecops
- azure
- kubernetes
- terraform
canonicalURL: ''
cover:
  image: "/images/consolidating-5-repos-into-2-and-finding-a-real-secret-leak-along-the-way/cover.png"
  alt: "Cover: Consolidating 5 Repos Into 2 (And Finding a Real Secret Leak Along the Way)"
  relative: false
---

My WordPress-on-AKS platform started life as five small repos: one for
the infrastructure, one for the Helm chart, one for the base image, one
for the shared themes and plugins, and one for the helper scripts. Each
made sense when I created it. Together they meant five places to look
and cross-repo changes that needed matching pull requests in the right
order.

So I merged them into two. This post is about how I did it, and about
the one component where I deliberately threw its history away.

The result is two repos:
[azure-wordpress-aks-infra](https://github.com/chinmaymjog/azure-wordpress-aks-infra)
(Terraform: hub, AKS, database) and
[azure-wordpress-aks](https://github.com/chinmaymjog/azure-wordpress-aks)
(everything that gets deployed onto it).

## Why two and not one

The split follows what changes together. The infrastructure repo changes
when the platform changes: a cluster upgrade, a network rule, a database
setting. The application repo changes when the workload changes: a
plugin, a chart value, a Dockerfile. Those have a different blast radius and
a different cadence, so one repo would have traded one kind of friction
for another.

Inside the application repo, the old repos became directories:

- `containers/docker-base` is the hardened runtime image.
- `containers/static-assets` is the shared pool of themes and plugins.
- `charts` is the Helm chart and the site image.
- `scripts` holds the database and file share helpers.

## Keeping history where it was clean

For most of the pieces I used a subtree merge, which brings the old repo
in as a subdirectory with its full commit history intact. That matters
more than it sounds. When I later wonder why a Dockerfile line exists,
`git log` and `git blame` still point at the original commit and its
message, not at one big "import everything" commit.

The docker-base, static-assets and scripts components all went in this
way.

## The component I didn't migrate

While merging the old `charts` repo, I found real credentials in its
history, committed in earlier revisions. Deleting a secret from the
current tree doesn't remove it: git remembers, and anyone with a clone
can read it straight out of the history.

GitHub's push protection caught one of them on an earlier push, before anything went public. Running gitleaks over the full history of the source repos showed me the rest. I had two options:

1. Rewrite the history to redact each secret, one by one.
2. Bring in only the current content, as a single squashed commit.

I chose the second. Per-secret redaction sounds precise, but it isn't. I would have to be sure I found every occurrence, in every revision, in every form it was ever committed, and a single miss leaves a leak that looks fixed. A squash removes the question. The old history never comes across.

![Mermaid Diagram](/images/consolidating-5-repos-into-2-and-finding-a-real-secret-leak-along-the-way/mermaid_0b00cf05002f.png)

The squash is only half the fix. Removing a secret from where it's stored doesn't un-leak it. I rotated the credentials found in that history separately, outside the new repo, because I had to assume the values were compromised. I'm keeping the details general on purpose. The process is the point, not what was exposed.

The squash has a real cost: the `charts` directory has no detailed history before the migration. I decided that was an acceptable price. The chart's early history wasn't worth carrying alongside credentials that never belonged in a repo.

## Making the scan permanent

A one-off scan caught the problem once. I wanted the next one caught the
day it happened, so both repos now run
[gitleaks](https://github.com/gitleaks/gitleaks) in CI. It runs on every pull request and every push to `main`, and on a weekly schedule over the full history (the checkout uses `fetch-depth: 0` so it sees all of it, not just the latest commit). Local hooks can be skipped, so the CI job is the backstop.

The first runs also showed me the other side of secret scanning: noise.
A few hits were API-key-shaped strings vendored inside third-party themes
and plugins in the old static-assets history. They weren't mine and they
weren't secrets I owned, and the files were long gone from the current
tree. I recorded each one in `.gitleaksignore` by exact commit, file and
line, with a comment explaining why. I didn't turn the rule off or
allow-list a whole path. If the scanner flags something new, I want to
see it.

## Fixing things while everything was open

Consolidating also made me read all the code again, and the review found
real bugs that had been sitting there. On the application side:
unresolved placeholders in a Dockerfile, a PVC that could bind to the
wrong volume, a PV referencing the wrong secret namespace, and
`$VAR`-style files that `helm install` never applied. On the
infrastructure side: MySQL with TLS enforcement switched off, a Key Vault defaulting to public network access, a container registry with admin credentials enabled, an unbounded provider version and
a Terraform dependency on a local SSH key file that broke CI on any
fresh clone.

None of those were exciting individually. But a merge forces you to
treat every file as something you now own in its new home, and that is
when you actually read it.

## What I'd tell my earlier self

- **Scan history before you migrate, not after.** The merge is the cheapest
  moment to decide what history comes with you.
- **Squashing is a legitimate answer.** Keeping every commit feels like
  the responsible choice, but a clean start is safer than a redaction
  you can't fully verify.
- **Rotation is the real fix.** Rewriting history only matters if the
  credential is also dead.
- **Ignore findings narrowly.** One commit, one file, one line, with a
  reason, so the scanner stays useful.

Both repos are public if you want to see how it ended up:
[azure-wordpress-aks-infra](https://github.com/chinmaymjog/azure-wordpress-aks-infra)
and [azure-wordpress-aks](https://github.com/chinmaymjog/azure-wordpress-aks).
