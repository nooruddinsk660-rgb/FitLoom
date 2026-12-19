# Art direction for the spatial store

**Status: approved on 17 Dec 2026 with option A (pattern-block). S1, the Size viewer, is built. The Memory Constellation (S4) comes next, then the Fit Lens (S2).**

## One sentence
The garment is the interface, your history is the room, and fit is something you can see: drawn like a tailor's pattern, never like a game.

## References, in words
- A tailor's cutting table in north light: paper pattern pinned over cloth, chalk marks, a tape measure.
- Textile conservation photography: even light, a neutral ground, the object described and never dramatised.
- Architectural model photography: matte forms, clean edges, a scale you can trust.
- A printed size chart that finally learned to draw.

## Principles
1. **Honest geometry.** Every 3D form is generated from numbers the page also shows (the size chart, the engine's output). If a shape cannot be traced to a number, it is not drawn.
2. **Illustration, not simulation.** Matte, flat-shaded forms with visible seams. No drape, no wrinkles, no cloth physics. Always labelled "Illustration of the garment measurements" or "Illustration of the fit engine's output".
3. **The page is the truth, the canvas is a view.** Everything in 3D also exists as text or a table. The canvas is never the only place a fact lives.
4. **Earned.** 3D appears only where it answers something words cannot, such as how size M sits against size L on your shoulders.
5. **Calm.** One thing moves at a time. Nothing moves on load. Idle means still.
6. **Works without WebGL.** A poster comes first; 3D is an enhancement on top.

## Visual language
**Palette** is the existing one: bone `#F3EFE6` ground, paper `#FFFFFF`, ink `#1D1B19`, muted `#6B665D`, line `#DCD5C7`, claret `#5E1A2B` for emphasis. The scene ground is plain bone, with no sky, gradient or fog.

**Type** stays in HTML, never inside the canvas: Instrument Sans for labels and measurements, Newsreader for headings and large numerals. That keeps text crisp, selectable and readable by screen readers.

**Garments** use the product's real colour hex, unmodified, with a note that screen colour varies. Seams and edges are hairline ink lines at about 40 percent (WebGL cannot draw thicker lines). The measurement being explained is drawn in claret. Hotspots are small numbered discs that open the matching row of the measurements table.

**The Fit Lens mannequin** is an abstract parametric torso built from the shopper's own typed measurements: a tailor's dress form. No face, no skin tone, no gender, bone-coloured and matte. It shows chest and shoulder only, because those are the only measurements the engine uses. Waist and hip appear when the engine uses them.

**Ease colours are never the only signal.** Tight is claret with diagonal hatching, on target is ink on bone with a tick, loose is the amber warning token with dots. Every region also carries its number and band ("chest +9 cm, target 8 to 14") and a legend. Graphic contrast is at least 3:1.

**Light** depends on the device tier. Low: poster only. Mid: one hemisphere light and one directional light, no shadows. High: a soft contact shadow and a small environment map. No bloom, depth of field, film grain or lens effects at any tier.

## Motion
- 180 to 420 ms, springs (stiffness about 170, damping about 26). Size morph 320 ms, ease-out.
- No auto-rotate, no motion on load, no scroll-jacking, no parallax that hides content.
- `frameloop="demand"` for still views, so an idle scene costs nothing.
- Reduced motion, data saver or low battery: a static view with discrete angle buttons.
- Sound and haptics exist only as an opt-in, off by default.

## The never-list
- No cloth simulation, drape or wrinkles, and no "true fit" or "virtual try-on" claims.
- No body scanning, photo-to-measurement, avatar from a photo, face, skin tone, weight or BMI.
- No mascot, chatbot avatar, particles, glossy chrome, neon, decorative gradients or glassmorphism.
- No information that exists only in 3D, and no 3D step required to check out.
- No third-party CDNs, models or textures. Everything is self-hosted.
- No 3D code on routes that have no 3D. Non-3D pages ship no extra JavaScript.
- No invented data in the Memory Constellation. An empty memory shows an empty field.

## What Phase 1 delivers (S1, a vertical slice)
A **Size viewer** on the product page, shirts only, below the gallery.
1. Poster first: an SVG silhouette drawn from the size chart. It works with no WebGL and no JavaScript beyond the page.
2. A "View in 3D" button loads the viewer on demand.
3. The shirt is generated in pure TypeScript from chest, shoulder, length and sleeve. Switching size morphs it. Colour follows the picker.
4. Hotspots for chest, shoulder, length and sleeve show the real measurement and link to the table.
5. Keyboard orbit with the arrow keys, buttons for rotate, zoom and reset, and live announcements of size and colour.

**Acceptance criteria:** generated chest circumference within 1 percent of the chart, proven by unit tests; the canvas is non-blank in a software-WebGL browser test; the 3D chunk is at most 220 KB gzipped; non-3D routes gain zero bytes of JavaScript; the product page LCP is unchanged because the poster is the LCP element; axe stays clean; reduced motion gives a static view; WebGL context loss is handled and the poster returns.

## Where I would change your roadmap order
Your plan is S1, then S2 Fit Lens, then S4 Memory Constellation. The Constellation is the judge-visible proof of Geniffy, and it is cheaper than the Fit Lens because it needs no mannequin, only the data the memory page already lists. I suggest **S1, then S4, then S2**, so the strongest Geniffy evidence exists before the riskiest build.

## One decision for you
How should garments be drawn?
- **A. Pattern-block (recommended).** Flat-shaded matte forms with visible seams. The most honest, the lightest, and the most likely to ship by 26 Dec.
- **B. Soft-shaded.** Smoother lit forms. Prettier, heavier, and it hints at simulation, which the never-list rules out.

Reply **A** or **B**, and say whether you want the S4-before-S2 order.

## What was built for S1, and where it differs from the plan
- The garment is shown **hanging flat-ish** (body depth about 0.38 of its width), like a shirt on a hanger, not shaped like a torso. The torso shape belongs to the Fit Lens.
- The viewer uses **plain `three` with named imports**, not `@react-three/fiber`, which pulls in the whole three namespace. Measured payload: about 142 KB gzipped against the 220 KB budget.
- **WebGL is probed only when 3D is asked for.** Creating a context during page load cost about 1 second of simulated main-thread time, so the page decides from cheap signals and probes on the button press.
- A **sleeve measurement was added to the size chart** (`sleeveCm`, with a migration and an admin field), because the sleeve could not be drawn honestly without it.
- A **blank-canvas guard** reads a few pixels after the first frame. If the GPU started but drew nothing, the flat picture stays and the page says so.
