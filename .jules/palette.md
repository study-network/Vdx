## 2024-05-14 - Missing Form Label Associations
**Learning:** Found an accessibility issue pattern where `<label>` elements are not properly associated with their inputs using `htmlFor` and `id` attributes (e.g., in `login/page.tsx` and `CurlImportModal.tsx`). This breaks screen reader support and reduces the clickable area for users.
**Action:** Always ensure `htmlFor` and `id` are paired on custom form controls and standalone input fields across the application.
## 2026-05-30 - Component Accessibility Polishing
**Learning:** Found multiple common interaction components (search, notifications, logout) in the main Header that lacked proper aria-labels and keyboard focus indicators, relying purely on visual cues and titles which are insufficient for screen readers and keyboard navigation.
**Action:** Always add explicit aria-label attributes to input fields and icon-only buttons, set aria-hidden on decorative Lucide icons to avoid redundant screen reader announcements, and implement focus-visible styles for keyboard accessibility without relying solely on default browser outlines.
## 2026-06-05 - Navigation and Theme Toggle Accessibility
**Learning:** Discovered that sidebar navigation links lacked the `aria-current` attribute, making it difficult for screen reader users to identify the currently active page. Furthermore, the theme toggle button lacked an `aria-label` and had decorative icons read out by screen readers.
**Action:** Consistently use `aria-current="page"` on active navigation links, explicitly set `aria-label` on icon-only interactive buttons, and apply `aria-hidden="true"` to non-essential icon components (e.g., Lucide icons) to streamline the screen reader experience.
