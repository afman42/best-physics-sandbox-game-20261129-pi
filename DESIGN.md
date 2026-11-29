# Tumble Foundry — design and implementation plan

An original desktop Canvas 2D physics workshop. All graphics are drawn in code; all audio is synthesized. No runtime dependency, fetch, font, or external asset.

The design choice is a tactile drafting-table workshop: cream canvas, ink outlines, teal rubber, amber timber and coral metal. A persistent parts tray, transport controls, gravity dial, scene picker and inspection panel frame the simulation. The first scene offers an immediately usable tower and seesaw; three workshop presets plus a blank scene support free construction. Title/help overlays teach the controls.

Physics is implemented here using oriented rectangles and circles, separating-axis collision detection, contact manifolds, angular impulses, Coulomb friction and penetration correction. Fixed 120 Hz ticks with bounded velocities prevent ordinary objects crossing the thinnest planks. Twenty-two velocity iterations, cached warm starts and a coupled two-contact normal solve resolve multi-part contacts. Dragging uses a local anchor spring with damping; static placement supports permanent ramps and foundations.

Controls: 1 select/drag, 2 block, 3 ball, 4 plank, 5 ramp, 6 pulse, X erase; click places parts, drag grabs; Q/E rotate selection or placement; Shift places fixed parts; Space pause; period advances one step; Backspace/Delete removes selection; Ctrl/Cmd+Z undo; R reset; H help. Buttons duplicate every essential keyboard action. Sizes and materials are configurable. Snapshot save/load uses localStorage with an in-memory fallback for restricted file contexts.

Implementation sequence:
1. Write physics fixtures and first complete game, UI, scenes and render pass.
2. Run numerical fixtures and Chrome interactions; capture screenshots and check scene geometry and console output (the image tool omits image content for this model).
3. Improve concrete failures and presentation, then rerun affected checks.
4. Capture four real deterministic query scenes, build the dossier twice and compare bytes, verify vendor identity, document evidence and locally commit.

Screenshot queries: start shows the constructed workshop; play shows a launched ball and tipping stack; end shows a pulse-driven collapse; build shows a paused bridge construction. Every scene is made with the same body constructors and simulated with the same physics as normal play.
