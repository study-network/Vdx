## 2024-05-14 - Missing Form Label Associations
**Learning:** Found an accessibility issue pattern where `<label>` elements are not properly associated with their inputs using `htmlFor` and `id` attributes (e.g., in `login/page.tsx` and `CurlImportModal.tsx`). This breaks screen reader support and reduces the clickable area for users.
**Action:** Always ensure `htmlFor` and `id` are paired on custom form controls and standalone input fields across the application.

## 2024-05-15 - Missing ARIA labels on core shell navigation
**Learning:** Found an accessibility issue pattern where core navigation elements (Sidebar Links) and core actions (Header Search, Notification, Logout) were missing structural `aria-label`s, `aria-current`, and `aria-hidden` attributes for icon-only components, making the app shell unfriendly to screen readers.
**Action:** When auditing global layouts or shells, ensure primary `<nav>` components define clear aria boundaries (`aria-label="Main Navigation"`), define active state logic using `aria-current="page"`, and properly hide decorative icons inside interactive actions using `aria-hidden="true"`.
