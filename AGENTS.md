# Navlog

A VFR navigation log in the browser: Vite, React, TypeScript, MapLibre, localStorage. No backend.
Read `docs/developer-guide.md` for the code layout, the data model and how `compute()` works.

## Working on it

- `npm run check` runs typecheck, lint (oxlint, oxfmt), tests and build; CI runs the same. Run it before committing.
- A pre-commit hook (lefthook, installed by `npm ci`) formats and lints the staged files. Silence a lint rule only with a comment that says why.
- `src/nav/` is pure, React-free maths with a `.test.ts` next to every file. Keep it that way and add tests for new maths.
- Changing `Navlog` or `Waypoint` in `src/model/types.ts`: add the default in `factory.ts` and fill it in for old data in `upgrade.ts`, so stored and imported data keep loading. `upgrade.test.ts` checks this against the frozen stored navlogs in `upgrade.fixtures.ts`; add a fixture when the stored shape changes.
- Units: NM, kt, ft, degrees true unless named otherwise, hPa, °C, minutes. Keep headings as numbers and format only for display.
- Every field and column has a help text in `HELP` (`src/model/help.ts`), attached with `Field` or `help()` from `src/ui/help.tsx`; a new computed value of a leg gets a case in `legHelp`. Keep the texts in the voice of the existing ones.
- No analytics and no third-party scripts beyond the map tiles and imagery. Nothing leaves the device except what the user can see and switch off: the waypoint positions, altitudes and date go to Open-Meteo for the forecast (`src/model/openMeteo.ts`), unless the setting is off.
- Check changes to the UI in a narrow window too; the phone layout is the `@media (max-width: 800px)` block in `styles.css`, and a wider block folds the top bar into its menu.
- Keep `docs/` in step with user-visible or structural changes.
- When a change alters what the screenshots in `docs/screenshots/` show (a view, a dialog, a control, a printed sheet, the colours), retake them in the same PR: add the `screenshots` label to the PR, and CI commits new ones to its branch. Or run `npm run screenshots` locally; the developer guide says what the script needs. Look at the result either way. Do not leave them stale with a note in the PR description.

## Commits

- `main` only takes squash-merged pull requests with a green CI check. Work on a branch and open a PR; do not try to push to `main`.
- Conventional Commits for messages and PR titles (`feat:`, `fix:`, `docs:`, `style:`, `refactor:`, `test:`, `chore:`, ...). CI rejects other PR titles.
- The type decides about a release: `feat`, `fix`, `perf`, `refactor`, `build`, `style` and `revert` on `main` cut one and deploy it, `docs`, `test`, `ci` and `chore` do not (`.releaserc.json`). Pick the type by whether the built app changes.
- Commits are GPG-signed; the git config does this. Do not pass `--no-gpg-sign`.
- The human is the sole author. Note AI assistance with the kernel-style trailer, for example `Assisted-by: Claude:claude-fable-5-1`.
  Do not add `Co-Authored-By`, `Claude-Session` or any other AI trailer.
