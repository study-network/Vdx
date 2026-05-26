## 2024-05-14 - Missing Form Label Associations
**Learning:** Found an accessibility issue pattern where `<label>` elements are not properly associated with their inputs using `htmlFor` and `id` attributes (e.g., in `login/page.tsx` and `CurlImportModal.tsx`). This breaks screen reader support and reduces the clickable area for users.
**Action:** Always ensure `htmlFor` and `id` are paired on custom form controls and standalone input fields across the application.
## 2024-05-26 - Improved Header Accessibility
**Learning:** Decorative icons in icon-only buttons need `aria-hidden="true"` to prevent redundant screen reader announcements, and interactive elements require `aria-label`s. Using `focus-visible:ring-2 focus-visible:ring-[#000AC3] focus-visible:outline-none` provides distinct, accessible focus states that align with the brand color while avoiding issues with default browser outlines.
**Action:** When adding interactive icon buttons, always apply explicit `aria-label` and `aria-hidden="true"` to child icons, and verify `focus-visible` styling is applied for keyboard navigation.
