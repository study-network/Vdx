## 2024-05-14 - Missing Form Label Associations
**Learning:** Found an accessibility issue pattern where `<label>` elements are not properly associated with their inputs using `htmlFor` and `id` attributes (e.g., in `login/page.tsx` and `CurlImportModal.tsx`). This breaks screen reader support and reduces the clickable area for users.
**Action:** Always ensure `htmlFor` and `id` are paired on custom form controls and standalone input fields across the application.
## 2026-05-30 - Component Accessibility Polishing
**Learning:** Found multiple common interaction components (search, notifications, logout) in the main Header that lacked proper aria-labels and keyboard focus indicators, relying purely on visual cues and titles which are insufficient for screen readers and keyboard navigation.
**Action:** Always add explicit aria-label attributes to input fields and icon-only buttons, set aria-hidden on decorative Lucide icons to avoid redundant screen reader announcements, and implement focus-visible styles for keyboard accessibility without relying solely on default browser outlines.
## 2024-06-29 - Navigation Accessibility
**Learning:** In a highly interactive custom sidebar menu, active state visualization alone is insufficient for screen readers. By systematically adding `aria-current="page"` and robust `focus-visible` styling, the navigation becomes significantly more robust for keyboard and assistive tech users.
**Action:** Always pair visual active/selected states with corresponding ARIA attributes (like `aria-current="page"`) and ensure explicit keyboard focus rings for custom navigation links.
