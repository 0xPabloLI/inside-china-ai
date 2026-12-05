# Microdrama clip catalog

`catalog.json` is the source index for the culture / entertainment visual
density contract (`#1746`). It answers "which real clip can fill this panel, and
what do we know about its rights" before a pack downloads anything.

- `entries` — a title with a verified source, window and crop. `needs_source`
  means the title was named in research but has no verified URL/window yet.
- `queue` — categories still missing from the wall, with the search query and
  the reason that category matters.

Rules:

1. Only `verified-in-pack` entries may be copied into `meta.visualDensity.clips`.
2. Do not commit video files here. Captures belong in the consuming pack's
   `assets/` directory (gitignored).
3. `rights` is a source note, not a license. Keep it attached to every capture
   and confirm clearance before paid distribution.
4. A reused source is one distinct clip; a new window on the same source adds a
   cut, not a distinct count.

Reference storyboard: `docs/refs/microdrama-visual-density-storyboard.md`.
