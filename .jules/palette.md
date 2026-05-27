## 2024-05-14 - Missing Form Label Associations
**Learning:** Found an accessibility issue pattern where `<label>` elements are not properly associated with their inputs using `htmlFor` and `id` attributes (e.g., in `login/page.tsx` and `CurlImportModal.tsx`). This breaks screen reader support and reduces the clickable area for users.
**Action:** Always ensure `htmlFor` and `id` are paired on custom form controls and standalone input fields across the application.
## 2024-05-27 - Icon-Only Button Accessibility Pattern
**Learning:** Icon-only buttons (like notifications, logout, etc.) often lack context for screen readers and miss clear keyboard focus states, hindering accessibility and usability for non-mouse users.
**Action:** Always ensure icon-only buttons have explicit `aria-label` attributes to define their purpose, apply `aria-hidden="true"` to decorative internal icons, and include robust keyboard focus styles (e.g., `focus-visible:ring-2`) and visually distinct disabled states.
