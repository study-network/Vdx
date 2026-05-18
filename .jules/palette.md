## 2024-05-14 - Missing Form Label Associations
**Learning:** Found an accessibility issue pattern where `<label>` elements are not properly associated with their inputs using `htmlFor` and `id` attributes (e.g., in `login/page.tsx` and `CurlImportModal.tsx`). This breaks screen reader support and reduces the clickable area for users.
**Action:** Always ensure `htmlFor` and `id` are paired on custom form controls and standalone input fields across the application.
## 2024-05-18 - Missing ARIA Labels on Icon-Only Controls
**Learning:** Common components like headers and sidebars frequently use icon-only buttons (e.g., notification bells, logout buttons) without accompanying screen reader text, leading to accessibility barriers.
**Action:** Always add descriptive `aria-label` or `title` attributes to icon-only buttons, links, and inputs. Ensure dynamic states (like loading) are properly conveyed to screen readers.
