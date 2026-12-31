---
title: A Terraform Bug That Looked Like My Own Mistake
date: '2026-12-04T09:05:43.416301+05:30'
draft: false
description: Why a dynamic block inside an Azure Container Registry network_rule_set
  failed with "There is no variable named var", and how a for expression in attribute
  syntax fixed the firewall so it covers every authorized IP.
tags:
- terraform
- azure
- acr
- infrastructure-as-code
canonicalURL: ''
cover:
  image: "/images/a-terraform-bug-that-looked-like-my-own-mistake/cover.png"
  alt: "Cover: A Terraform Bug That Looked Like My Own Mistake"
  relative: false
---

Some Terraform errors point straight at the problem. This one pointed at me. I asked for a loop over a list variable and got back `There is no variable named "var"`, which reads exactly like a scoping typo I'd made somewhere. I hadn't. The cause was in the provider's schema, and the error message gave no hint of it.

This happened in [azure-wordpress-aks-infra](https://github.com/chinmaymjog/azure-wordpress-aks-infra), the Terraform behind my WordPress-on-AKS platform, in the firewall rules for the Hub's Azure Container Registry (ACR).

## The firewall that only covered one IP

The Hub module takes a list of trusted addresses, `authorized_ip_range`, and uses it to lock down the public endpoints of the shared services. Key Vault and the storage accounts take the whole list directly:

```hcl
ip_rules = var.authorized_ip_range
```

ACR is different. Its firewall lives in a `network_rule_set` with one `ip_rule` per allowed address, and each `ip_range` has to be in CIDR form. When I first turned that firewall on (it had been sitting in the file commented out since the original version), I wrote it as a static block:

```hcl
network_rule_set {
  default_action = "Deny"

  ip_rule {
    action   = "Allow"
    ip_range = "${var.authorized_ip_range[0]}/32"
  }
}
```

That's valid, and it worked for my setup, where the list has one entry. It also has two bugs that never show up in a plan:

- Only the first entry gets a rule. Add a second IP to `authorized_ip_range` and Key Vault and storage allow it, but ACR doesn't, and Terraform has no reason to warn you.
- It always appends `/32`. If someone puts a CIDR range in the list, the result is `x.x.x.x/24/32`, which isn't a valid range.

So I opened [an issue](https://github.com/chinmaymjog/azure-wordpress-aks-infra/issues/9) to make the ACR rule cover every entry and normalise the mask, and handed it to the Claude agent workflow I run on that repo.

## The obvious fix, and the error

The textbook way to turn a list into repeated nested blocks is a `dynamic` block, and that's what the agent tried first:

```hcl
network_rule_set {
  default_action = "Deny"
  dynamic "ip_rule" {
    for_each = var.authorized_ip_range
    content {
      action   = "Allow"
      ip_range = strcontains(ip_rule.value, "/") ? ip_rule.value : "${ip_rule.value}/32"
    }
  }
}
```

`terraform validate` rejected it. I reproduced it myself afterwards, on Terraform 1.14.8 with the repo's locked azurerm provider (4.81.0):

```text
Error: Unknown variable

  on ../modules/hub/container_registry.tf line 34, in resource "azurerm_container_registry" "cr":
  34:       for_each = var.authorized_ip_range

There is no variable named "var".
```

`var.authorized_ip_range` is declared in the module, and the static version one block up uses it without trouble. An error saying `var` doesn't exist sends you looking for a typo, a missing variable declaration, or a file in the wrong directory, and I'd have found none of them.

## What the schema actually says

The provider schema explains it. In azurerm 4.81.0, `terraform providers schema -json` lists `network_rule_set` on `azurerm_container_registry` as an optional, computed attribute of type `list(object)`, with `ip_rule` inside it as a `set(object)`. It looks like a nested block in the code, but the provider doesn't define it as one.

Terraform calls this "attributes as blocks": the provider defines a list-of-objects attribute, and Terraform also lets you write it with block syntax. That's why the static `network_rule_set { ... }` above works. With this provider and Terraform version, a `dynamic` block inside it fails with the misleading error instead.

HashiCorp's [Attributes as Blocks](https://developer.hashicorp.com/terraform/language/attr-as-blocks) page covers this case. For building the value from a variable, it recommends the argument syntax with a `for` expression and calls that a better pattern than `dynamic` blocks. It also notes that the block form and the argument form can't be mixed for the same attribute, and that an explicit empty list (`example = []`) is only possible with the argument syntax.

## The fix: write it as an attribute

So the fix is to stop writing it as a block and assign the list of objects directly:

```hcl
network_rule_set = [{
  default_action = "Deny"
  ip_rule = [
    for ip in var.authorized_ip_range : {
      action   = "Allow"
      ip_range = strcontains(ip, "/") ? ip : "${ip}/32"
    }
  ]
}]
```

That gives the result the static block should have had from the start:

- One `ip_rule` per `authorized_ip_range` entry, the same coverage Key Vault and storage already had.
- Bare IPs get `/32` appended. Entries that already have a mask are used as they are, so there's no more `/24/32`.

`terraform fmt` and `terraform validate` pass for the hub, aks and database stacks. Changing from block syntax to attribute syntax shouldn't replace the registry, because with one bare IP the rendered rule is the same `x.x.x.x/32`, but that's still something to confirm in a `terraform plan` before applying.

The comment above the rule in `modules/hub/container_registry.tf` explains the per-IP normalisation, and the same code is on the `advanced` branch.

On this provider version, `network_rule_set` still only supports IP rules. The VNet and subnet rules are gone. That's fine here, because AKS reaches the registry over a private endpoint in the Hub VNet, and private endpoint traffic doesn't go through this firewall at all. The IP rules only cover direct public access, like from my own machine.

## What I took from it

When an error says something that can't be true, like a module variable that clearly exists not existing, I now check the provider schema before I go hunting for a typo. `terraform providers schema -json` tells you quickly whether something is a block or an attribute, and that decides which syntax will work.

The original bug taught me something too. A firewall that silently ignores everything after the first list entry looks fine in a single-IP setup and in every plan. You only notice when someone adds a second address and one service lets them in while another doesn't. When I see `[0]` on a variable that's meant to hold several values, I now give it a second look in review.

The fix is on `main` in [azure-wordpress-aks-infra](https://github.com/chinmaymjog/azure-wordpress-aks-infra), in [pull request #32](https://github.com/chinmaymjog/azure-wordpress-aks-infra/pull/32).
