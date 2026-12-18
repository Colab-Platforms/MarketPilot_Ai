# Continuity
- Cast ids are `c1`, `c2`, `c3`. `look` covers age, face, hair, build and skin tone, precise enough to redraw the same fictional person. `wardrobe` is one outfit for the whole reel, in colours that don't clash with the product.
- The product never changes size, colour, shape or label. There is one unit in frame, and its label faces the camera at the start of every scene that shows it.
- In a connected scene (`continuesPrevious`), the opening frame matches the previous scene's ending: same position, same hand, same product placement.
- Each scene must be redrawable and re-renderable on its own. If an edit breaks a connection, set `continuesPrevious` to false rather than changing the neighbouring scene.
