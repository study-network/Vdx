## 2024-05-14 - Missing Form Label Associations
**Learning:** Found an accessibility issue pattern where `<label>` elements are not properly associated with their inputs using `htmlFor` and `id` attributes (e.g., in `login/page.tsx` and `CurlImportModal.tsx`). This breaks screen reader support and reduces the clickable area for users.
**Action:** Always ensure `htmlFor` and `id` are paired on custom form controls and standalone input fields across the application.

## 2024-05-15 - Missing ARIA Labels on Global Layout Elements
**Learning:** Found an accessibility issue pattern where global layout elements, such as Header navigation items (e.g., search inputs, icon-only buttons like notifications and logout), lack explicit ARIA labels and focus indicators, making them difficult to use for keyboard and screen reader users.
**Action:** Always add explicit `aria-label`s to icon-only buttons and inputs, set `aria-hidden="true"` on decorative icons, and provide distinct keyboard focus rings (e.g., `focus-visible:ring-2`) for all global interactive layout components.
