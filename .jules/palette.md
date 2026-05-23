## 2024-05-14 - Missing Form Label Associations
**Learning:** Found an accessibility issue pattern where `<label>` elements are not properly associated with their inputs using `htmlFor` and `id` attributes (e.g., in `login/page.tsx` and `CurlImportModal.tsx`). This breaks screen reader support and reduces the clickable area for users.
**Action:** Always ensure `htmlFor` and `id` are paired on custom form controls and standalone input fields across the application.

## 2024-05-14 - Header Accessibility Enhancements
**Learning:** Decorative icons from `lucide-react` within buttons or inputs can cause unnecessary screen reader noise if not explicitly hidden. Setting `aria-hidden="true"` prevents this while semantic parent elements can have their own labels.
**Action:** When adding functional ARIA labels to buttons containing only icons, ensure the icons inside have `aria-hidden="true"`.
