# Styling conventions

- Define brand colors and legacy palette aliases as HSL tokens in `src/index.css`, exposed through `tailwind.config.ts`; this keeps existing screens and opacity utilities themed without changing layouts.
- Use the primary-ink token for `text-primary` and the primary token for filled controls; this preserves readable contrast on pale surfaces without changing the brand fill.
