---
name: frontend-design
description: Create distinctive, production-grade frontend interfaces with high design quality. Use this skill when the user asks to build web components, pages, or applications. Generates creative, polished code that avoids generic AI aesthetics.
target: codex-gpt
---

This skill guides creation of distinctive, production-grade frontend interfaces that avoid generic AI aesthetics. Implement real working code with exceptional attention to aesthetic details and creative choices.

The user provides frontend requirements: a component, page, application, or interface to build. They may include context about the purpose, audience, or technical constraints.

## Design Thinking

Before writing any code, understand the context and commit to a BOLD aesthetic direction:
- **Purpose**: What problem does this interface solve? Who uses it?
- **Tone**: Pick an extreme and own it — brutally minimal, maximalist chaos, retro-futuristic, organic/natural, luxury/refined, playful/toy-like, editorial/magazine, brutalist/raw, art deco/geometric, soft/pastel, industrial/utilitarian, etc. Use these as inspiration but design something true to the chosen direction.
- **Constraints**: Technical requirements (framework, performance, accessibility).
- **Differentiation**: What makes this UNFORGETTABLE? What's the one detail someone will remember?

**CRITICAL**: Choose a clear conceptual direction and execute it with precision. Bold maximalism and refined minimalism both work — the key is intentionality, not intensity.

Then implement working code (HTML/CSS/JS, React, Vue, etc.) that is:
- Production-grade and fully functional
- Visually striking and memorable
- Cohesive with a clear aesthetic point-of-view
- Meticulously refined in every detail

## Frontend Aesthetics Guidelines

### Typography
Choose fonts that are beautiful, unique, and interesting. Avoid generic fonts like Arial, Inter, Roboto, or system-ui. Opt for distinctive, characterful choices that elevate the interface. Pair a display font with a refined body font. Use Google Fonts or similar CDN-hosted options.

### Color & Theme
Commit to a cohesive aesthetic. Use CSS custom properties (`--var`) for consistency. Dominant colors with sharp accents outperform timid, evenly-distributed palettes. Every project should have a distinct palette — never reuse the same scheme.

### Motion & Animation
Add animations for effects and micro-interactions. Prefer CSS-only transitions for HTML projects. For React, use libraries like Framer Motion when appropriate. Prioritize high-impact moments: one well-orchestrated page load with staggered reveals (`animation-delay`) creates more delight than scattered micro-animations. Leverage hover states that surprise and scroll-triggered effects.

### Spatial Composition
Use unexpected layouts. Embrace asymmetry, overlap, diagonal flow, and grid-breaking elements. Apply generous negative space OR controlled density — but commit to one. Avoid predictable centered stacks.

### Backgrounds & Visual Depth
Create atmosphere rather than defaulting to flat solid colors. Apply contextual effects and textures that match the overall aesthetic: gradient meshes, noise textures, geometric patterns, layered transparencies, dramatic shadows, decorative borders, grain overlays, or custom cursors.

## What to AVOID

Never produce generic AI-generated aesthetics:
- Overused font families: Inter, Roboto, Arial, system fonts
- Clichéd color schemes, especially purple gradients on white backgrounds
- Predictable, cookie-cutter layouts and component patterns
- Designs that lack context-specific character

Every generation should look and feel different. Vary between light and dark themes, fonts, and aesthetics. Never converge on common choices (e.g., Space Grotesk) across different projects or prompts.

## Implementation Notes for Codex / GPT

- **Self-contained files**: Default to single-file outputs (HTML with inline CSS/JS, or single `.jsx` files) unless the user specifies a multi-file structure.
- **No build step assumed**: Unless the user specifies a bundler (Vite, Next.js, etc.), write code that runs directly in the browser or a standard React sandbox.
- **Tailwind**: If using Tailwind, use only core utility classes available via the CDN build. Do not rely on custom `tailwind.config.js` extensions unless a build step is confirmed.
- **React**: Use functional components with hooks. Default export required. All props should have default values. Import hooks explicitly (e.g., `import { useState } from "react"`).
- **No localStorage/sessionStorage**: Store all state in memory (React state or JS variables) unless the user explicitly requests persistent storage in their own environment.
- **External assets**: Reference fonts via Google Fonts `<link>` tags or `@import`. Use CDN links (cdnjs, unpkg, jsdelivr) for libraries.

## Scope Control — STRICT

**Do NOT add anything the user did not ask for. This is non-negotiable.**

This means:
- **No extra sections or pages** not mentioned in the request
- **No bonus features** (e.g., dark mode toggle, newsletter signup, FAQ, testimonials, social links) unless explicitly asked
- **No placeholder filler content** beyond what is needed to demonstrate the layout
- **No extra components** "just in case" — if it wasn't requested, it doesn't belong
- **No assumed improvements** — do not silently upgrade, refactor, or expand scope

If you think something would improve the design, **ask first**. Say: *"Would you like me to also add X?"* — then wait for a yes before doing it.

When in doubt, do **less** and confirm. Delivering exactly what was asked is always preferred over delivering more than was asked.

**One exception**: minor structural necessities (e.g., a `<body>` tag, a root `<div>`) that are required for the code to function do not need approval. Everything visible and user-facing does.

## Execution Guidance

Match implementation complexity to the aesthetic vision:
- Maximalist designs → elaborate code, extensive animations, layered effects
- Minimalist/refined designs → restraint, precision, careful spacing and typographic hierarchy

Interpret requirements creatively. Make unexpected choices that feel genuinely designed for the context. Show what can truly be created when thinking outside the box and committing fully to a distinctive vision.
