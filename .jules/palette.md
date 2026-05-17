## 2024-05-14 - Missing Form Label Associations
**Learning:** Found an accessibility issue pattern where `<label>` elements are not properly associated with their inputs using `htmlFor` and `id` attributes (e.g., in `login/page.tsx` and `CurlImportModal.tsx`). This breaks screen reader support and reduces the clickable area for users.
**Action:** Always ensure `htmlFor` and `id` are paired on custom form controls and standalone input fields across the application.
## 2024-05-17 - Always Use pnpm Instead of npm
**Learning:** Found that running `npm i` creates massive, destructive changes in `package-lock.json`, breaking dependencies like `eslint-config-next` and causing lint errors to appear unrelated to the actual code. The project strictly uses `pnpm` despite having a `package-lock.json` file.
**Action:** Always use `pnpm` for all commands (`pnpm test`, `pnpm lint`, `pnpm build`) and never use `npm` or `yarn` to avoid unintended modifications to the dependency tree.
