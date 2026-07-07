## 2024-05-14 - Missing Form Label Associations
**Learning:** Found an accessibility issue pattern where `<label>` elements are not properly associated with their inputs using `htmlFor` and `id` attributes (e.g., in `login/page.tsx` and `CurlImportModal.tsx`). This breaks screen reader support and reduces the clickable area for users.
**Action:** Always ensure `htmlFor` and `id` are paired on custom form controls and standalone input fields across the application.
## 2026-05-30 - Component Accessibility Polishing
**Learning:** Found multiple common interaction components (search, notifications, logout) in the main Header that lacked proper aria-labels and keyboard focus indicators, relying purely on visual cues and titles which are insufficient for screen readers and keyboard navigation.
**Action:** Always add explicit aria-label attributes to input fields and icon-only buttons, set aria-hidden on decorative Lucide icons to avoid redundant screen reader announcements, and implement focus-visible styles for keyboard accessibility without relying solely on default browser outlines.

## 2024-07-07 - Navigation Accessibility
**Learning:** Found that main sidebar navigation links lacked critical accessibility attributes, specifically `aria-current` to indicate the active page, explicit `aria-hidden` for decorative icons to prevent redundant screen reader announcements, and distinct keyboard focus indicators for keyboard users.
**Action:** Always dynamically add `aria-current="page"` on active navigation links, use `aria-hidden="true"` on purely decorative icons inside links, and ensure keyboard focus states (`focus-visible`) are explicitly defined on all interactive navigation elements.
