## 2024-05-14 - Missing Form Label Associations
**Learning:** Found an accessibility issue pattern where `<label>` elements are not properly associated with their inputs using `htmlFor` and `id` attributes (e.g., in `login/page.tsx` and `CurlImportModal.tsx`). This breaks screen reader support and reduces the clickable area for users.
**Action:** Always ensure `htmlFor` and `id` are paired on custom form controls and standalone input fields across the application.
## 2023-11-20 - Header Accessibility Improvements
**Learning:** Adding standard `focus-visible` styles with a custom ring color matching the brand (`#000AC3`) provides excellent keyboard navigation feedback without disrupting standard mouse interactions. We must also remember to apply `aria-hidden="true"` to SVG icons used inside interactive buttons to prevent screen readers from redundantly announcing the icons when an `aria-label` is present.
**Action:** When adding icon-only buttons across the application, consistently pair an `aria-label` with `aria-hidden="true"` on the underlying `<svg>` or Lucide icon component.
