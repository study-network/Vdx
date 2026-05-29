## 2024-05-14 - Missing Form Label Associations
**Learning:** Found an accessibility issue pattern where `<label>` elements are not properly associated with their inputs using `htmlFor` and `id` attributes (e.g., in `login/page.tsx` and `CurlImportModal.tsx`). This breaks screen reader support and reduces the clickable area for users.
**Action:** Always ensure `htmlFor` and `id` are paired on custom form controls and standalone input fields across the application.
## 2025-05-29 - Accessibility in icon-only buttons
**Learning:** Icon-only buttons without `aria-label`s are inaccessible to screen readers, and decorative icons without `aria-hidden="true"` can create noise. Additionally, interactive elements like inputs and buttons need explicit `focus-visible:ring-2` to support keyboard navigation.
**Action:** Always add `aria-label` to icon-only buttons, `aria-hidden="true"` to decorative `lucide-react` icons, and `focus-visible:ring-2` for keyboard accessibility in interactive elements.
