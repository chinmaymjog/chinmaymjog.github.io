---
title: 'GitHub Actions Not Running on a New Branch? Check the Branch Filters'
date: '2026-12-27T11:43:27+05:30'
draft: false
description: Three of my Azure repos had an advanced branch whose CI never ran on
  push, because the workflows were still filtered to main. How it hid, how I fixed
  it, and what I check now when I branch.
tags:
- github-actions
- ci-cd
- azure
- devops
canonicalURL: ''
cover:
  image: "/images/branch-protection-doesn-t-follow-you-a-ci-bug-across-3-repos/cover.png"
  alt: "Cover: GitHub Actions Not Running on a New Branch? Check the Branch Filters"
  relative: false
---

A green checkmark only tells you that the checks which ran passed. It says nothing about the checks that never ran. I found this out when I noticed that three of my repos had a branch where pushes had never triggered CI, and nothing had ever told me.

The repos are [azure-vm-hosting-solution](https://github.com/chinmaymjog/azure-vm-hosting-solution), [azure-wordpress-aks-infra](https://github.com/chinmaymjog/azure-wordpress-aks-infra) and [azure-wordpress-aks](https://github.com/chinmaymjog/azure-wordpress-aks). They share a layout: `main` is a deliberately simple, single-environment version that's cheap to deploy for the first time, and `advanced` keeps the fuller version with multiple environments and a CI/CD pipeline.

## How the bug got in

`advanced` was created by branching off `main`. Copying a branch copies its files, and that includes the workflow files, which were full of references to `main`:

```yaml
on:
  push:
    branches:
      - main
```

On `advanced`, that filter matches nothing. A push to `advanced` never started the workflow. I had branched, kept working, and never touched those lines.

## Why nothing looked wrong

In `azure-vm-hosting-solution`, `ci.yml` had a `pull_request` trigger with no branch filter, so every PR still got its lint and format checks. Those checks went green, I merged, and the push to `advanced` after the merge ran nothing at all. The PR path covered for the broken push path.

The other two repos had variations on the same theme:

- In `azure-wordpress-aks-infra`, the Terraform verify workflow was filtered to `main` on both `push` and `pull_request`, and so was the deploy workflow's push trigger. Nothing ran for `advanced` at all.
- In `azure-wordpress-aks`, the image build workflow listed `[main, develop]`. There is no `develop` branch in that repo, so half of that filter was already dead before I ever branched.

## It wasn't only the triggers

Once I started searching for `main`, I found more places that quietly assumed the branch name.

The deploy workflow in `azure-wordpress-aks` picks its environment from the ref. It checked for `refs/heads/main` to choose preprod, and fell through to dev otherwise. That workflow only exists on `advanced`, so the check could never match, and a manual run from that branch would always have resolved to dev. The fix was one string, `refs/heads/advanced`, but it's the kind of bug that only appears when you try to deploy to preprod, which is a bad moment to learn about it.

The same repo's `advanced` branch also lacked the Helm lint and template check, because `advanced` was branched before `main` got it. I added it back, pointed at `advanced`.

In `azure-wordpress-aks-infra`, the setup instructions create an Azure AD federated credential for GitHub OIDC login. Its `subject` has to match the exact ref the workflow runs on, so the README said `refs/heads/main` and had to become `refs/heads/advanced`. That one is a login failure rather than a skipped check, which is at least loud.

## The fix, and the same mistake again

Each fix was small. The triggers were retargeted from `main` to `advanced`, the environment check was corrected, and the OIDC subject in the README was updated to match.

Then I made the same mistake a second time. Later I ported `main`'s newer workflows onto `advanced`: the secret scan, the IaC scan, the denylist scan and, in two of the repos, the image scan. They were written for `main`, so they carried `branches: [main]` with them. I caught it in the same PR this time and switched them to `advanced` before merging. In `azure-wordpress-aks-infra` the port also showed that the hardening applied to `main`'s deploy workflow had never reached the copy on `advanced`, so I brought that across too: pinned actions, no persisted credentials and a job timeout.

## What I check now

Branching copies files. It doesn't copy anything that is tied to a branch name from outside the files, and it doesn't re-evaluate the names inside them. After creating a long-lived branch, or porting workflows onto one, I run through a short list:

1. Search the workflows for the old branch name, in `on.push.branches`, `on.pull_request.branches`, `if:` conditions and `github.ref` comparisons.
2. Check every trigger separately. A workflow with a working `pull_request` trigger and a broken `push` trigger looks healthy.
3. Look for external trust tied to the ref, like OIDC federated credentials.
4. Confirm that checks actually appear on the next push, rather than assuming a green PR means everything ran.

There's a related property of GitHub to watch for. Repository settings such as branch protection rules and required checks are keyed to a branch name or pattern, so they live in the repo's settings and not in the branch. A new branch is only covered if a rule happens to match it. I haven't audited those settings as part of this fix, so check yours separately.

What I took from this is that a branch has to be made operational, not just created. The code is the easy part to copy. The triggers, the names and the trust relationships around it need to be checked by hand.
