---
title: Why I Moved Off Medium (And Built the Pipeline to Prove It)
date: '2026-12-22T03:31:00.875232+00:00'
draft: true
description: Why I made my own Hugo site the source of truth, how one Markdown file
  becomes a Hugo post, a Medium export and a LinkedIn snippet, and what the blog-writer
  skill does and doesn't do.
tags:
- hugo
- github-actions
- automation
- content-ops
- blogging
canonicalURL: ''
---

For years my writing lived on Medium. It was easy to start, and it still holds my older posts. But every post there lived in someone else's editor, in someone else's format, under someone else's URL. If I wanted the text somewhere else, I copied it out by hand.

So I moved the source of truth to my own site, and then I built the thing that stops that move from becoming a weekly chore. This post covers the two repos behind it: [chinmaymjog.github.io](https://github.com/chinmaymjog/chinmaymjog.github.io), the Hugo site, and `content-ops`, the small Python tool that publishes to it. The site repo is public; `content-ops` is a private repo.

## Why the site comes first

The rule I settled on is simple: the Hugo site is where a post exists first. Medium becomes a copy that points back to it, and LinkedIn gets a short note that points at it too.

That ordering matters because the canonical URL decides which copy search engines treat as the original. If I publish on Medium first, the original lives on someone else's domain. If I publish on my site first and set Medium's canonical link back to it, the post stays mine and Medium is just another place to find it.

The site is Hugo with the PaperMod theme, deployed to GitHub Pages by a GitHub Actions workflow on every push to `main`. That last part shapes everything else. Merging to `main` publishes the site, so a post only goes live when I merge a pull request. The generator writes `draft: false` by default, so I set `draft: true` on every new post before opening the pull request, and I flip it when I'm ready. Hugo doesn't build drafts, so a merged draft is harmless.

## The pipeline: one source, three outputs

The annoying part of writing for three places is reformatting. Hugo wants YAML front matter and local images. Medium wants HTML you can paste. LinkedIn wants something short that makes sense on its own. Doing that by hand is the kind of friction that kills a weekly habit.

`content-ops` takes one Markdown file with a small front matter block (`title`, `description`, `tags`) and produces all three:

![Mermaid Diagram](/images/why-i-moved-off-medium-and-built-the-pipeline-to-prove-it/mermaid_645a86274a6a.png)

You run it like this:

```bash
./venv/bin/python3 main.py --source draft.md --platform all --hugo-repo-path /path/to/chinmaymjog.github.io
```

A few details I care about:

- **Hugo is the primary output.** The tool writes the post straight into the site clone's `content/posts/` and copies any local images into `static/images/<slug>/`.
- **Mermaid is rendered once.** Diagram blocks are converted to PNGs through the `mermaid.ink` service, and both the Hugo post and the Medium export use the same image. The filename comes from a hash of the diagram source, so two different diagrams never collide.
- **The Medium export is a file, not an API call.** By default it writes an HTML file I open in a browser and paste into a new story. It carries a banner reminding me to set the canonical link to the Hugo URL. There's also an API path for people who still have a Medium integration token, but I don't have to rely on it.
- **Nothing publishes itself.** The tool writes files. Committing, merging and posting are separate steps I take on purpose.

The tool itself is small, about 500 lines of Python across `main.py` and the per-platform modules in `publishers/`, with tests under `tests/` that run in CI on every pull request. That includes an end-to-end test that runs the CLI on a fixture post.

## The part where the site checks itself

A pipeline that writes files into a blog repo needs guardrails, because the cost of a bad merge is a bad public page. The Hugo repo has a few:

- **A build and link check on every post PR.** The e2e workflow builds the site with the same pinned Hugo version the deploy workflow uses, then runs `scripts/check-site.py`. It checks that key pages exist and that every internal link and image reference resolves to a real file. External links aren't followed, because they would make the check flaky.
- **Secret scanning.** Gitleaks runs on every pull request and every push to `main`, plus a weekly full-history scan.
- **A deny-list scan.** A reusable workflow fails a change when it adds a term from a private list stored as a repository secret. It reports `file:line` and never the matched text.
- **Pinned and least-privilege workflows.** Actions are pinned to commit SHAs, and the Hugo download is verified against a SHA-256 checksum before it's installed.

Renovate keeps the pinned versions moving, so pinning doesn't turn into staleness.

## The blog-writer skill

The other piece is a Claude Code skill in `content-ops/.claude/skills/blog-writer/`. Its job is to turn source material, whether an old Medium post or a rough topic, into two drafts: a post source in the format above, and a companion LinkedIn post.

It carries my preferences so I don't have to repeat them. First-person voice, a direct title, an opening that starts with the actual problem. A rule for visuals: Mermaid for a process or pipeline, Excalidraw for real architecture, a screenshot when the post is about a tool with its own output, and nothing at all for a pure opinion piece. And a rule for LinkedIn that I find more useful than any template: the post should be one decision or one lesson, not a feature list.

The skill has a hard boundary. It writes drafts and stops. It doesn't run `main.py`, doesn't commit, and doesn't publish. That boundary matters to me more than the drafting itself. These posts go out under my name, so a draft that's slightly off is a small problem, and a draft that's already live is a bigger one. I read every draft before it goes anywhere.

## What this changed

Since the move, the work looks the same each week: pick the next post, draft it, check every technical claim against the repos it describes, run the pipeline, open a pull request against the Hugo repo, and read the diff like any other change. A post is a pull request, and publishing is a merge.

The thing I like most isn't the automation. It's that the original of everything I write now sits in a Git repo I control, with review, history and a build that tells me when I've broken a link. Medium is still there as an archive and a place some readers find me. It just isn't where the post lives anymore.

The site's source is public at [chinmaymjog.github.io](https://github.com/chinmaymjog/chinmaymjog.github.io).
