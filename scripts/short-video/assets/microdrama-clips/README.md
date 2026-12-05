# Microdrama clip catalog

`catalog.json` is the source index for the culture / entertainment visual
density contract (`#1746`). It answers "which real clip can fill this panel, and
what do we know about its rights" before a pack downloads anything.

- `entries` — a title with a verified source, window and crop. `needs_source`
  means the title was named in research but has no verified URL/window yet.
- `queue` — categories still missing from the wall, with the search query and
  the reason that category matters. A `filled` row keeps the original query for
  provenance and names the entry that closed it in `filledBy`.

Rules:

1. Only `verified-in-pack` entries may be copied into `meta.visualDensity.clips`.
2. Do not commit video files here. Captures belong in the consuming pack's
   `assets/` directory (gitignored).
3. `rights` is a source note, not a license. Keep it attached to every capture
   and confirm clearance before paid distribution.
4. A reused source is one distinct clip; a new window on the same source adds a
   cut, not a distinct count.
5. Name each capture `microdrama-<entry id>.mp4` (`microdrama-zhi-bi.mp4`). Keep
   it muted, 3–5s, and cropped exactly as the entry's `crop` field says.
6. The catalog row is the record; a capture that drifts from its `window` or
   `crop` is a new row, not an edit hidden in the assets directory.

Reference storyboard: `docs/refs/microdrama-visual-density-storyboard.md`.
