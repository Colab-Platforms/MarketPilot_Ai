# 0017 Services as offerings in Studio

Status: accepted, 2026-12-11.

## Context

Daily ideas, images and reels read only `brand_product`. A salon, clinic or coaching class sells services, so no idea slot was ever about one, an image could not feature one and a reel could not be made at all.

## Decision

- An **offering** is a product or a service. `brand_product` and `brand_service` stay separate tables.
- Wherever Studio takes a `productId` (daily ideas, image and reel requests, the `product_id` columns), it is the id of either one. `memory/knowledge/context/offering.ts` resolves it and returns the kind.
- Reels store `offeringKind` inside the brief JSON, set by the server. Rows without it are product reels.
- Prompts and picture briefs change only for services: a service is not an object, so no box, bottle or label may be invented for it. Image recipes that need a physical object are marked `only: 'product'`.
- The website scan's catalogue step (`products-extract.v2`) says which entries are services. They become `service` extractions, approved like products.

## Why not a rename or new columns

The columns have no foreign key and ids do not collide, so no migration or stored-JSON rewrite is needed. The cost is that the name `productId` now means more than it says. Rename it to `offeringId` if a third kind appears.

## Limits

- Services have no photos, so their pictures are generated from the description. Photos of the real place and work would need images on `brand_service`.
- The scan reads services only when the site publishes no structured product catalogue, as before.
- Software businesses are not covered: no screenshots, software category or new channels.
