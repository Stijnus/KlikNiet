# Design System Strategy: The Serene Sentinel

## 1. Overview & Creative North Star
The "Serene Sentinel" is the guiding philosophy of this design system. In the high-friction world of cybersecurity, most interfaces rely on "Fear, Uncertainty, and Doubt" (FUD). This system takes the opposite approach: **The Digital Concierge.** 

We move beyond the "template" look by embracing **High-End Editorial** layouts. This means utilizing dramatic typographic scales, intentional asymmetry, and a "breathing" layout that prioritizes mental clarity over information density. We are not just building a tool; we are building a sense of safety. The visual language uses overlapping layered surfaces and soft, organic rounding to make complex security protocols feel like a premium, human-centric experience.

---

## 2. Colors: Tonal Depth vs. Flat Logic
Our palette is rooted in a foundation of "Trustworthy Blues" and "Deep Slates," punctuated by high-signal alerts.

*   **The "No-Line" Rule:** To achieve a premium editorial feel, **1px solid borders are strictly prohibited** for sectioning or card definition. Boundaries must be defined through background color shifts. For instance, a `surface_container_low` (#f2f4f6) card should sit on a `surface` (#f7f9fb) background.
*   **Surface Hierarchy & Nesting:** Treat the UI as a physical stack of fine paper. 
    *   Use `surface_container_lowest` (#ffffff) for the most prominent interactive elements.
    *   Use `surface_container_high` (#e6e8ea) to group secondary information.
    *   Depth is achieved by nesting these tones, never by adding lines.
*   **The "Glass & Gradient" Rule:** Main CTAs and Hero backgrounds should utilize subtle linear gradients—transitioning from `primary` (#004494) to `primary_container` (#005bc1). For floating navigation or modal overlays, use **Glassmorphism**: apply `surface_container_lowest` at 70% opacity with a `20px` backdrop-blur to allow the background context to bleed through beautifully.
*   **Risk Indicators:** Use `tertiary` (#920028) and `error` (#ba1a1a) sparingly. Their high contrast against the "Trustworthy Blues" creates an immediate, intuitive visual hierarchy without the need for technical jargon.

---

## 3. Typography: The Editorial Voice
We use a dual-font system to balance authoritative weight with functional clarity.

*   **The Authority (Public Sans):** Used for `display` and `headline` roles. This typeface provides a structural, "architectural" feel. Use `display-lg` (3.5rem) for hero moments to create an editorial impact that feels intentional and high-end.
*   **The Guide (Inter):** Used for `title`, `body`, and `label` roles. Inter’s high x-height and neutral character make complex security instructions approachable and highly legible.
*   **Visual Hierarchy:** Always pair a `headline-lg` (Public Sans) with a `body-md` (Inter). The contrast in weight and scale informs the user exactly where to look first, removing the "cognitive load" common in security apps.

---

## 4. Elevation & Depth: Tonal Layering
Traditional drop shadows are often messy. We define depth through light and layering.

*   **The Layering Principle:** Instead of shadows, use the "Stack." A `surface_container_lowest` element atop a `surface_dim` background creates a natural, soft lift.
*   **Ambient Shadows:** If a floating element (like a FAB or a modal) requires a shadow, use an **Ambient Blur**. 
    *   **Color:** Use the `on_surface` token (#191c1e) at 6% opacity.
    *   **Blur:** 40px–60px.
    *   **Spread:** -5px to keep it tight and "expensive" looking.
*   **The "Ghost Border" Fallback:** In high-density accessibility scenarios where a border is required, use a "Ghost Border": the `outline_variant` (#c2c6d5) at 20% opacity. 100% opaque borders are forbidden as they "trap" the eye and break the editorial flow.

---

## 5. Components: Primitive Logic

### Buttons (The Primary Action)
*   **Style:** `xl` (3rem) rounding. 
*   **Fill:** A subtle gradient from `primary` to `primary_container`.
*   **State:** On press, shift to `primary_fixed_dim`.
*   **Typography:** `title-sm` (Inter), semi-bold, 1rem.

### Cards & Containers
*   **Style:** `lg` (2rem/32px) or `xl` (3rem/48px) rounding for that ultra-modern, soft feel.
*   **Rule:** Forbid the use of divider lines. Separate internal card content using `Spacing 6` (1.5rem) or `Spacing 8` (2rem).
*   **Layout:** Use asymmetrical padding (e.g., more padding at the bottom than the top) to create a custom, designed-not-generated look.

### Input Fields
*   **Style:** `surface_container_highest` (#e0e3e5) background with `lg` (2rem) rounding.
*   **Focus State:** Instead of a thick border, use a 2px "Ghost Border" of `primary` at 40% opacity and a subtle `surface_tint` glow.

### Status Indicators (Chips)
*   **Safe State:** `secondary_container` background with `on_secondary_container` text.
*   **Risk State:** `tertiary_container` background with `on_tertiary_fixed` text.
*   **Shape:** Always `full` (9999px) rounding to contrast against the `lg` rounding of cards.

---

## 6. Do's and Don'ts

### Do:
*   **Use Whitespace as a Component:** Treat `Spacing 16` (4rem) as a tool to separate major thoughts, not just a margin.
*   **Asymmetric Compositions:** Place a `headline-lg` on the left and a small `label-md` on the right to break the "grid" feel.
*   **Lucide Iconography:** Use a consistent 1.5pt stroke weight. Icons should be `on_surface_variant` (#424753) for secondary actions and `primary` (#004494) for primary ones.

### Don't:
*   **Don't use 1px Dividers:** They create visual "noise" and make the app look like a standard system utility.
*   **Don't use Pure Black (#000000):** Use `on_background` (#191c1e) for text to maintain a sophisticated, soft-contrast look.
*   **Don't use Technical Jargon:** All labels must be human-first (e.g., instead of "AES-256 Encryption Active," use "Your Connection is Hardened").
*   **Don't Over-Stack:** Limit depth to 3 layers (Background > Container > Component). Anything more breaks the "Serene Sentinel" simplicity.