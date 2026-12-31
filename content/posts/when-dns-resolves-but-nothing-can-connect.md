---
title: 'Azure Private DNS Resolves but Nothing Connects: Check VNet Peering'
date: '2026-12-27T11:43:20+05:30'
draft: false
description: How a Hub-Spoke AKS platform on Azure had working private DNS for MySQL
  but no network path to it, and why VNet peering, not DNS, was the missing piece.
tags:
- azure
- kubernetes
- aks
- networking
- terraform
canonicalURL: ''
cover:
  image: "/images/when-dns-resolves-but-nothing-can-connect/cover.png"
  alt: "Cover: Azure Private DNS Resolves but Nothing Connects: Check VNet Peering"
  relative: false
---

There's a kind of networking bug that hides well because half of it works. The name resolves. The private DNS zone has the right record. The IP that comes back is the right private address. And still, nothing can connect, because there's no route to that address.

I found one of these in my own Terraform while reviewing [azure-wordpress-aks-infra](https://github.com/chinmaymjog/azure-wordpress-aks-infra), the infrastructure repo behind a WordPress-on-AKS platform. Here's what was missing and how I fixed it.

## The setup

The platform is a Hub-Spoke layout in Azure, deployed in three steps with `./deploy.sh hub apply`, `./deploy.sh db apply` and `./deploy.sh aks apply`:

- The Hub has the shared pieces: Azure Container Registry (ACR), Key Vault, a Log Analytics workspace, and a VNet (`10.50.0.0/24`) split into subnets like `snet-endpoint` and `snet-db`.
- The database is a MySQL Flexible Server. It has its own resource group, but network-wise it lives in the Hub: it's delegated into the Hub VNet's `snet-db` subnet (`10.50.0.224/27`), with no public endpoint.
- The AKS cluster has its own VNet (`10.45.0.0/20`) in its own resource group.

MySQL name resolution goes through a private DNS zone, `privatelink.mysql.database.azure.com`, created in the Hub. The Hub module links that zone to the Hub VNet, and the AKS module links it to the AKS VNet too:

```hcl
resource "azurerm_private_dns_zone_virtual_network_link" "aks-link" {
  name                  = "aks-link-${var.project}-${var.env}-${var.location_short}"
  private_dns_zone_name = "privatelink.mysql.database.azure.com"
  virtual_network_id    = azurerm_virtual_network.aks-vent.id
  resource_group_name   = var.hub_rgname
  tags                  = var.tags
}
```

So a pod in AKS asking for the MySQL server's name gets back a private IP inside `10.50.0.224/27`. That part was right from the start.

## What was missing

The two VNets were never peered.

A private DNS zone link only controls name resolution. It lets a VNet see the records in the zone. It doesn't create any network path. Linking the MySQL zone to the AKS VNet meant AKS could find out where MySQL was, but the AKS VNet (`10.45.0.0/20`) had no route to anything in the Hub's `10.50.0.0/24`.

![Mermaid Diagram](/images/when-dns-resolves-but-nothing-can-connect/mermaid_4d8addc26eb3.png)

The older version of the docs made this worse. They described the database as "peered to the Hub for private DNS resolution", which mixes two separate things into one phrase. I think that's how the gap survived: the DNS half was there and tested, and the docs said "peered", so it looked done.

## Why it was easy to miss

Every check you'd normally run on the DNS side passes:

- The private DNS zone exists and has the MySQL record.
- The zone is linked to the AKS VNet.
- The name resolves from inside the cluster to the expected private IP.

None of those checks tell you whether a packet can get to that IP. That's a routing question, and in Azure, two VNets have no route between them unless you peer them (or connect them some other way, like a VPN gateway). So a name that resolves tells you DNS is configured and tells you nothing about the route.

## The fix: peering in both directions

Azure VNet peering is configured per side, so a working connection needs two peering resources: one from the AKS VNet to the Hub, and one from the Hub to the AKS VNet. Both now live in `modules/aks/aks_network.tf`:

```hcl
resource "azurerm_virtual_network_peering" "aks-to-hub" {
  name                         = "peer-aks-to-hub-${var.project}-${var.env}-${var.location_short}"
  resource_group_name          = azurerm_resource_group.rg_aks.name
  virtual_network_name         = azurerm_virtual_network.aks-vent.name
  remote_virtual_network_id    = var.hub_vnet_id
  allow_virtual_network_access = true
}

resource "azurerm_virtual_network_peering" "hub-to-aks" {
  name                         = "peer-hub-to-aks-${var.project}-${var.env}-${var.location_short}"
  resource_group_name          = var.hub_rgname
  virtual_network_name         = var.hub_vnet_name
  remote_virtual_network_id    = azurerm_virtual_network.aks-vent.id
  allow_virtual_network_access = true
}
```

The AKS stack needs the Hub VNet's ID and name for this. Rather than hardcoding them, the Hub module now exports `vnet_id` and `vnet_name`, and `aks/main.tf` reads them from the Hub's remote state, the same way it already gets the Key Vault ID:

```hcl
hub_vnet_id   = data.terraform_remote_state.hub.outputs.vnet_id
hub_vnet_name = data.terraform_remote_state.hub.outputs.vnet_name
```

Peering also only works when the address spaces don't overlap. Here they don't (`10.45.0.0/20` for AKS, `10.50.0.0/24` for the Hub), so I could add it without re-addressing anything.

## While I was there: ACR over a private endpoint

Once the VNets were peered, I closed a related gap on the registry. AKS pulls images from the Hub's ACR using its kubelet identity's `AcrPull` role, with no admin credentials and no image pull secret. That's good, but `AcrPull` controls *who* can pull, not *how* the traffic gets there. Before this change, there was no private path to the registry at all.

So the same change added:

- A private endpoint for ACR in the Hub VNet's `snet-endpoint` subnet.
- A `privatelink.azurecr.io` private DNS zone, linked to both the Hub VNet and the AKS VNet.

With peering in place, AKS now pulls images over the peered network instead of the public internet.

The registry still has an IP-based firewall (`network_rule_set` with `default_action = "Deny"`) for direct public access, for example from my own machine. On the pinned provider version (azurerm `~> 4.0`), `network_rule_set` only supports IP rules; the VNet and subnet rules are gone. That's fine here, because private endpoint traffic is a separate path that doesn't go through that firewall at all. The comment in `modules/hub/container_registry.tf` spells that out, so the next person reading it doesn't try to add a subnet rule.

## What I took from it

A DNS zone link tells a VNet where a resource is. Whether the VNet can actually get there is a separate question, and when a private endpoint or a delegated service lives in another VNet, I now check the route as well as the name. A lookup that returns the right private IP is where I start testing the network path.

The docs mattered too. "Peered for DNS resolution" sounded right and hid the bug. The architecture doc now says plainly that private DNS records resolve from either VNet without peering, and that peering is what gives the traffic a route.

The fix is on `main` in [azure-wordpress-aks-infra](https://github.com/chinmaymjog/azure-wordpress-aks-infra), and the `advanced` branch (dev/lab/preprod/prod environments with GitHub Actions CI/CD) has the same peering.
