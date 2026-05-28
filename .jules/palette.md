## 2024-05-14 - Missing Form Label Associations
**Learning:** Found an accessibility issue pattern where `<label>` elements are not properly associated with their inputs using `htmlFor` and `id` attributes (e.g., in `login/page.tsx` and `CurlImportModal.tsx`). This breaks screen reader support and reduces the clickable area for users.
**Action:** Always ensure `htmlFor` and `id` are paired on custom form controls and standalone input fields across the application.
## 2026-05-28 - Accessible Icon-Only Buttons and Inputs
**Learning:** Icon-only buttons and standalone inputs often lack proper ARIA labels and explicit label associations, causing screen reader barriers. Furthermore, missing focus-visible styles prevent clear keyboard navigation.
**Action:** Always add `aria-label` to icon-only buttons, `aria-hidden="true"` to their decorative icons, explicit `htmlFor` + `id` labels for inputs (using `sr-only` if visually hidden), and distinct `focus-visible` outline rings (e.g., `focus-visible:ring-[#000AC3]`) across the design system components.
