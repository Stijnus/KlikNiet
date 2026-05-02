# Digital Concierge System (Design System)
**Asset ID:** `assets/e67bed476788423684f307db401c7e4a`
**Version:** 2
**Color Mode:** LIGHT
**Headline Font:** Public Sans | **Body Font:** Inter | **Label Font:** Inter
**Roundness:** ROUND_EIGHT
**Primary Color:** #004494 | **Secondary Color:** #6366F1

---

## Brand & Style

This design system is built on the philosophy of the "Digital Concierge"—an interface that feels calm, authoritative, and deeply human. It rejects the cold, clinical nature of traditional enterprise software in favor of a soft, modern aesthetic that guides users through complex tasks with ease and clarity.
The visual style is characterized by **Minimalism with Tonal Layering**. Instead of using rigid borders to define space, the system uses subtle shifts in background values and soft, diffused shadows to create a sense of depth and hierarchy. The result is a UI that feels spacious and premium, reducing cognitive load while maintaining a professional, trustworthy presence. It is designed for high-end service platforms, financial management, and executive productivity tools.

## Colors

The palette is anchored by **Deep Trust Blue**, a color that evokes stability and institutional reliability. This is contrasted against a very light, cool-grey background (#F7F9FB) to maintain a fresh, modern feel.

- **Primary:** Deep Trust Blue (#004494). Used for primary actions, active states, and brand-critical elements.
- **Secondary:** Soft Indigo (#6366F1). Used for accents, progress indicators, and subtle highlights to add a touch of modern warmth.
- **Surface Tones:** Pure White (#FFFFFF) is reserved for the highest-level cards and active input containers, while subtle greys define the layering beneath.
- **Functional Neutrals:** A range of Slate greys provide clear legibility for body text and iconography without the harshness of pure black.

### Named Colors
| Token | Value |
|-------|-------|
| background | #f9f9ff |
| surface | #f9f9ff |
| surface-dim | #d9d9e1 |
| surface-bright | #f9f9ff |
| surface-container-lowest | #ffffff |
| surface-container-low | #f3f3fa |
| surface-container | #ededf5 |
| surface-container-high | #e8e7ef |
| surface-container-highest | #e2e2e9 |
| on-surface | #1a1b21 |
| on-surface-variant | #434751 |
| surface-variant | #e2e2e9 |
| surface-tint | #2b5cad |
| primary | #002e69 |
| on-primary | #ffffff |
| primary-container | #004494 |
| on-primary-container | #91b5ff |
| primary-fixed | #d8e2ff |
| primary-fixed-dim | #adc6ff |
| secondary | #4648d4 |
| on-secondary | #ffffff |
| secondary-container | #6063ee |
| on-secondary-container | #fffbff |
| secondary-fixed | #e1e0ff |
| secondary-fixed-dim | #c0c1ff |
| tertiary | #591e00 |
| tertiary-container | #7d2e01 |
| on-tertiary-container | #ff9d71 |
| error | #ba1a1a |
| error-container | #ffdad6 |
| on-error-container | #93000a |
| outline | #737783 |
| outline-variant | #c3c6d3 |

## Typography

The typography strategy pairs institutional clarity with modern utility. 

**Public Sans** is used for headings to provide an authoritative, stable foundation. Its geometric yet accessible shapes reinforce the "concierge" persona. **Inter** is utilized for all body copy and UI labels, chosen for its exceptional legibility on digital screens and its neutral, functional character. 

Weight is used sparingly to denote hierarchy; headlines rely on semi-bold and bold weights, while body text remains primarily in regular weight to keep the interface feeling light and airy.

| Level | Font | Size | Weight | Line Height | Letter Spacing |
|-------|------|------|--------|-------------|----------------|
| h1 | Public Sans | 40px | 700 | 1.2 | -0.02em |
| h2 | Public Sans | 32px | 600 | 1.25 | -0.01em |
| h3 | Public Sans | 24px | 600 | 1.3 | 0 |
| body-lg | Inter | 18px | 400 | 1.6 | - |
| body-md | Inter | 16px | 400 | 1.5 | - |
| label-md | Inter | 14px | 600 | 1 | 0.01em |
| caption | Inter | 12px | 400 | 1.4 | - |

## Layout & Spacing

The layout model follows a **Fixed-Fluid Hybrid** approach. Content is housed within a 12-column grid system with a maximum container width of 1280px. 

Spacing is generous to promote a "calm" user experience. The rhythm is based on an 8px base unit, but emphasizes large internal paddings (24px to 32px) within cards to create a sense of luxury and breathing room. Gutters are kept wide to ensure that elements never feel cramped, facilitating the tonal layering effect where white space acts as a separator.

| Token | Value |
|-------|-------|
| xs | 4px |
| sm | 8px |
| md | 16px |
| lg | 24px |
| xl | 32px |
| gutter | 24px |
| margin | 32px |
| container-max | 1280px |

## Elevation & Depth

This system avoids high-contrast borders, instead using **Tonal Layering** and **Ambient Shadows** to define hierarchy. 

1. **Base Layer:** The light grey (#F7F9FB) background acts as the canvas.
2. **Card Layer:** Pure white (#FFFFFF) surfaces sit atop the base. These use highly diffused, low-opacity shadows (Blur: 20px-40px, Opacity: 4-6%, Color: Primary Blue) to appear as if they are floating gently.
3. **Active State:** Elements being interacted with may use a subtle secondary color tint or a slightly deeper shadow to indicate "lift."
4. **In-Card Sections:** Use very subtle grey fills (#F1F5F9) instead of internal lines to group related information.

## Shapes

The shape language is soft and approachable, utilizing large corner radii to remove visual tension. The standard radius for primary containers and cards is 24px (lg) or 32px (xl). Smaller interactive elements like buttons and input fields utilize 16px (sm) or 20px (md). Pill shapes are used exclusively for tags, chips, and specific call-to-action buttons to provide maximum visual distinction and a friendly touch.

| Token | Value |
|-------|-------|
| sm | 0.25rem |
| DEFAULT | 0.5rem |
| md | 0.75rem |
| lg | 1rem |
| xl | 1.5rem |
| full | 9999px |

## Components

- **Buttons:** Primary buttons use the Deep Trust Blue with white text and a pill or md radius. Secondary buttons should be ghost-style with a subtle tonal fill on hover, avoiding heavy outlines.
- **Cards:** The hallmark of the system. Cards must have generous internal padding (32px), large corner radii (24px+), and soft ambient shadows. No borders.
- **Inputs:** Use a soft grey background fill with a pill or md radius. On focus, the background transitions to white with a subtle primary color shadow glow.
- **Chips & Tags:** Small, pill-shaped elements with low-saturation background colors and high-contrast text. These provide categorization without cluttering the UI.
- **Lists:** Items are separated by whitespace or very subtle tonal changes. Avoid horizontal rules; use vertical rhythm to define list items.
- **Progress Indicators:** Use smooth, rounded bars with the secondary Indigo color to provide a modern, high-tech feel within the calm environment.
