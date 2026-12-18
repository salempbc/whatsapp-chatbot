# Workspace design

The interface uses a compact, task-oriented church administration workspace: evergreen navigation, neutral backgrounds, a system font, plain-language controls and borders instead of gradients or ornamental cards. Colour is secondary to labels and state.

## Patterns

- One primary heading per route; role-filtered navigation with a visible current destination.
- Directory search, view selection, filters and batch actions live together above the member list. The mobile layout reflows rather than creating a horizontal page scrollbar.
- Calendar day selection exposes the complete day's schedule; on narrow displays date cells show counts instead of illegible clipped names. The agenda preserves event editing and export.
- Greeting review and scheduled celebrations are distinct. Preparation, copy, manual sharing confirmation and skipping remain separate actions.
- Member and template forms retain the underlying data fields and existing API calls. Dialogs support Escape, focus containment and return focus.
- Reports distinguish unavailable data from a clean audit. Settings changes are only described as saved when the save request succeeds.
- Respect system theme and reduced-motion preference. Do not use realistic congregant imagery or fabricated data in the live workspace.

## References

These public design systems informed the patterns; the implementation is original.

- [USWDS: Side navigation](https://designsystem.digital.gov/components/sidenav/) — visible current destination and concise navigation.
- [IBM Carbon: Data table usage](https://v10.carbondesignsystem.com/components/data-table/usage/) — table-level controls and in-place batch actions.
- [W3C WCAG: Focus visible](https://www.w3.org/WAI/WCAG22/Understanding/focus-visible) — visible keyboard focus.
- [W3C WCAG: Reflow](https://www.w3.org/WAI/WCAG22/Understanding/reflow) — horizontal reflow and usable narrow layouts.

## Verification

`npm run build`, `npm run check`, `npm test`, and `python tools/ui-smoke.py` (with Playwright Chromium installed). The browser fixture uses synthetic records and does not post to a real messaging service or modify live member data.
