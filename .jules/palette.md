## 2024-05-14 - Missing Form Label Associations
**Learning:** Found an accessibility issue pattern where `<label>` elements are not properly associated with their inputs using `htmlFor` and `id` attributes (e.g., in `login/page.tsx` and `CurlImportModal.tsx`). This breaks screen reader support and reduces the clickable area for users.
**Action:** Always ensure `htmlFor` and `id` are paired on custom form controls and standalone input fields across the application.
## 2026-05-30 - Component Accessibility Polishing
**Learning:** Found multiple common interaction components (search, notifications, logout) in the main Header that lacked proper aria-labels and keyboard focus indicators, relying purely on visual cues and titles which are insufficient for screen readers and keyboard navigation.
**Action:** Always add explicit aria-label attributes to input fields and icon-only buttons, set aria-hidden on decorative Lucide icons to avoid redundant screen reader announcements, and implement focus-visible styles for keyboard accessibility without relying solely on default browser outlines.
## 2024-06-18 - Sidebar Navigation Accessibility Improvement
**Learning:** Found that the sidebar navigation links relied purely on visual cues for active states and lacked proper focus indicators for keyboard navigation. Additionally, decorative icons were being announced by screen readers.
**Action:** Always add `aria-current="page"` dynamically to active navigation links, apply `aria-hidden="true"` to decorative icons inside links, and ensure distinct keyboard focus states (e.g., `focus-visible:ring-2 focus-visible:ring-[#000AC3] focus-visible:ring-offset-1`) are implemented for all interactive elements to support both screen readers and keyboard users.
