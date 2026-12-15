# Styling conventions

- Define brand colors and legacy palette aliases as HSL tokens in `src/index.css`, exposed through `tailwind.config.ts`; this keeps existing screens and opacity utilities themed without changing layouts.
- Use the primary-ink token for `text-primary` and the primary token for filled controls; this preserves readable contrast on pale surfaces without changing the brand fill.

# Check-in behavior

- Derive answered state from patient-scoped `notification_responses`, never notification read status; reading and answering are independent actions.
- Use `src/lib/check-in-response.ts` for both in-app and service-worker-message reply saves; Supabase returned errors must stop success reporting.
- Provider response reads stay on the audited RPC; refresh on demand instead of polling to avoid unnecessary PHI audit entries.
