---
title: 'Plinth 0.1.0: One Form for a New Project'
date: '2026-12-31T14:47:24+05:30'
draft: false
description: A new project often means a handful of tickets. Plinth, an open-source
  tool I have just released, turns them into one form. What it does, and what it
  does not do yet.
tags:
- platform-engineering
- devops
- kubernetes
- open-source
canonicalURL: ''
cover:
  image: "/images/plinth-0-1-0-one-form-for-a-new-project/cover.png"
  alt: "Cover: Plinth 0.1.0: One Form for a New Project"
  relative: false
---

Starting a new project often means a handful of tickets: a Git repository, somewhere to push container images, a Kubernetes
namespace (a project's own space in the cluster), a database, and the passwords that connect them. Each step is small. The
waiting between them is not, and the results differ depending on who did them.

[Plinth](https://github.com/getplinth/plinth) is an open-source tool that turns this into one form. I have just released
version 0.1.0.

## One request

A developer chooses a service bundle (the set of services their projects get), names the project and picks a size.

![The new request form](/images/plinth-0-1-0-one-form-for-a-new-project/new-request.png)

Bundles can require approval. Nothing is created until someone else says yes.

![A request waiting for approval](/images/plinth-0-1-0-one-form-for-a-new-project/approvals.png)

Plinth then creates the repository from a template, the registry project, the namespaces with access rules and limits, and
the database. Each step is shown, and if one fails, a retry continues from there.

![A finished request](/images/plinth-0-1-0-one-form-for-a-new-project/request.png)

The new passwords go straight to the pipeline variables and the namespace. Plinth does not keep them.

## What it connects to

GitLab or Gitea, Azure Container Registry, Kubernetes and PostgreSQL. An administrator connects them in the web interface.

![The integrations page](/images/plinth-0-1-0-one-form-for-a-new-project/integrations.png)

## What it does not do yet

This is an early release, before 1.0, so things can still change.

- Projects cannot be removed from Plinth.
- GitHub, Bitbucket, Harbor, other cloud registries and MySQL are not supported.
- The automatic tests use stand-ins for the connected systems; the real ones are checked by hand.
- Plinth holds administrator credentials for your systems, so read the
  [security notes](https://github.com/getplinth/plinth/blob/main/SECURITY.md) before real use.

## Try it

The demo simulates the connected systems, so you need only Docker, Go and Node:

```bash
git clone https://github.com/getplinth/plinth && cd plinth && make demo
```

To install it on Kubernetes, follow the [deployment guide](https://github.com/getplinth/plinth/blob/main/docs/deploy.md).

The code is Apache-2.0 licensed. I would like to hear which system you would need next:
[open an issue](https://github.com/getplinth/plinth/issues).
