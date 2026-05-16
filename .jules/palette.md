## 2024-05-14 - Missing Form Label Associations
**Learning:** Found an accessibility issue pattern where `<label>` elements are not properly associated with their inputs using `htmlFor` and `id` attributes (e.g., in `login/page.tsx` and `CurlImportModal.tsx`). This breaks screen reader support and reduces the clickable area for users.
**Action:** Always ensure `htmlFor` and `id` are paired on custom form controls and standalone input fields across the application.
## 2024-05-16 - Header Navigation Accessibility
**Learning:** Decorative icons from `lucide-react` need explicit `aria-hidden="true"` and icon-only buttons need `aria-label`s. Complex indicators like notification dots require `sr-only` descriptive text instead of just a colored circle. Keyboard focus outlines (`focus-visible`) are missing by default in Tailwind buttons unless explicitly defined.
**Action:** When adding or reviewing navigation elements, ensure all icon-only buttons have an `aria-label`, visual indicators have `sr-only` text alternatives, decorative elements have `aria-hidden="true"`, and interactive elements use `focus-visible:ring-2` for keyboard users.
