# Design Guidelines: Conversational UI

## 1. Visual Philosophy
**" Futuristic Warmth"**
A deep, immersive dark mode that feels premium and focused, punctuated by vibrant, warm accent colors to make the interaction feel alive and human rather than sterile.

*   **Inspiration:** High-contrast editorial design (LineWise) mixed with playful, rounded conversational aesthetics.
*   **Key Traits:** Deep Backgrounds, Neon Accents, Glassmorphism, Rounded Geometry.

## 2. Color Palette

### Base (Dark Mode Core)
*   `void-black`: `#050505` (Main background - nearly true black)
*   `charcoal-surface`: `#121212` (Card backgrounds)
*   `glass-surface`: `rgba(255, 255, 255, 0.05)` (Overlay / Glass effect)

### Primary Accents
*   `electric-amber`: `#FF9F1C` (Primary Action / User Focus / Active State)
    *   *Usage:* Send buttons, selected states, key highlights.
*   `neon-lime`: `#2EC4B6` (Success / Verification)
    *   *Usage:* Success toasts, valid input indicators, "Correct" feedback.

### Text Colors
*   `text-primary`: `#FFFFFF` (Headings, primary chat text)
*   `text-secondary`: `#A1A1AA` (Timestamps, placeholders, subtext)

## 3. Typography
**Font Family:** `Inter` or `Geist Sans` (Modern, legible, variable weight).

*   **Headings:** Bold, tight tracking.
    *   `h1`: Text-4xl, Weight 700, Tracking-tight (-0.02em)
*   **Chat Body:** Readable, slightly relaxed for long-form reading.
    *   `p`: Text-base, Weight 400, Line-height 1.6
*   **Labels/UI:** Uppercase, wide tracking.
    *   `label`: Text-xs, Weight 600, Tracking-widest, Uppercase

## 4. Component Styles

### Chat Bubbles
*   **AI (Interviewer):**
    *   Background: `charcoal-surface` (`#121212`) or transparent with a subtle left border/glow.
    *   Shape: Top-left rounded, Bottom-right rounded. "Soft" feel.
    *   Avatar: Always present.
*   **User (Respondent):**
    *   Background: `electric-amber` (`#FF9F1C`) or a muted version (`#3A2E20`) for contrast.
    *   Text: `White` or `Very Light Gray`.
    *   Shape: High rounded corners (Pill shape).

### Input Area
*   **Style:** Floating Capsule.
*   **Appearance:** Detached from the bottom edge.
*   **Background:** `glass-surface` with a blur (`backdrop-filter: blur(12px)`).
*   **Border:** `1px solid rgba(255,255,255,0.1)`.

### Cards & Surfaces
*   **Glassmorphism:** Used for the "Consent" modal and key alerts.
*   **Borders:** Subtle gradient borders (Dark Gray -> Transparent) to define edges without heavy lines.
*   **Shadows:** Colored glows rather than black drop shadows. E.g., a faint amber glow behind the active input field.

## 5. Animation & Interaction
*   **Entrance:** Chat bubbles slide up and fade in (`translate-y-4` -> `0`, `opacity-0` -> `1`).
*   **Typing Indicator:** A pulsing wave of 3 dots, using the `electric-amber` color.
*   **Hover:** Buttons scale slightly (1.05x) and increase brightness.

## 6. Layout Structure
*   **Mobile First:** The interface is essentially a vertical feed.
*   **Focus Mode:** When the user is typing, the rest of the UI (headers) dims slightly to focus attention on the input.
