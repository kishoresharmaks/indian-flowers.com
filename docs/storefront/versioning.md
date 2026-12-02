# Storefront Theme Versioning Policy

## Semantic Versioning (SemVer)

Storefront theme releases follow **Semantic Versioning (`MAJOR.MINOR.PATCH`)** independently of the Next.js application version (`package.json` remains `"0.1.0"`).

- **MAJOR (`X.0.0`)**: Complete design-system or storefront architecture redesign (e.g., `v1.0.0` → `v2.0.0`).
- **MINOR (`X.Y.0`)**: New storefront visual features, sections, or theme components without breaking layout contracts.
- **PATCH (`X.Y.Z`)**: UI bug fixes, responsive polish, accessibility fixes, and styling corrections.

## Release Lifecycle

1. **`storefront-v1.0.0`**: Production baseline tag on `main` (`355559f`).
2. **`feat/storefront-redesign` (`v2.0.0-dev`)**: Active staged development branch.
3. **`storefront-v2.0.0-rc.1`**: First release candidate tag created only after Stage 7 QA passes and owner approves.
4. **`storefront-v2.0.0-rc.2`**: Subsequent release candidate tag if QA remediations are required.
5. **`storefront-v2.0.0`**: Final approved production theme release tag.

## Tag & Branch Governance

- Never move, overwrite, or delete an existing release tag.
- Never create release candidate or final release tags without explicit owner approval.
- There is **no runtime theme switching**; Git tags and branches are the authoritative release and rollback mechanism.
- Authoritative metadata for `v2` lives in `components/storefront/themes/v2/theme.meta.ts`.

## Rollback Procedure (v2 → v1.0.0)

To restore the `v1.0.0` storefront baseline cleanly via Git:

```bash
git checkout storefront-v1.0.0
# Or create a recovery branch from the baseline tag:
git checkout -b hotfix/restore-storefront-v1 storefront-v1.0.0
```
