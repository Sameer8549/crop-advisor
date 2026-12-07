# Mobile layout report

The suite records screenshots under `e2e/screenshots/` and checks horizontal overflow, clipped text, undersized tap targets, unsettled fonts and serious/critical axe violations. Current executed counts are in `../../docs/TEST_RESULTS.md`; this file is a findings ledger, not a generated all-pass certificate.

Manual follow-up still required for CPU frame timing and provider-backed states that need a running backend.

## Findings

- Fixed: language picker tiles used insufficient foreground contrast on several existing palette colors. The tile colors and layout were preserved; foreground colors now switch per background.
- Fixed: fonts are bundled locally; the earlier external-font loading blocker is obsolete. Font-family/tofu and font-load shift acceptance still need complete coverage.
- Fixed: hidden Why-sheet contents remained in the layout/focus tree; collapsed content now has the native hidden attribute.
- Fixed: selected tiles and comparison headings had contrast failures; foregrounds preserve the palette with readable contrast.
- Fixed: header, manual-entry and text-size controls were smaller than the required tap target.
- Fixed in a reproduced Kannada landscape regression: Continue covered answer tiles. Short wide screens now use side-by-side question/art panels.
- Fixed in the same regression: absolute results content clipped the fit meter above the viewport. Landscape results now flow vertically and remain scrollable.
- Open: complete matrix and permission/offline/slow-network/provider scenarios; target spacing, keyboard order, glyph rendering, load shift and throttled animation timing are not yet fully verified.
