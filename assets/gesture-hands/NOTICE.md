# Gesture hand artwork

Baked raster masks derived from Leap Motion's articulated right-hand mesh in [leapjs-rigged-hand](https://github.com/leapmotion/leapjs-rigged-hand), `models/Game Quality Hand/Handsolo/Leapmotion_Handsolo_Rig_Right.json` (source blob 8e16d398cb90ad397c3451802a43cec626c8190f). Copyright Leap Motion, Inc.; distributed under Apache License 2.0, included here in LICENSE.

The System modifications: pose the original weighted skeleton, project the deformed mesh orthographically, recalculate surface normals, generate monochromatic alpha masks and gold cuff/emblem overlays. The SVG files are containers for baked PNG images; they do not contain hand-drawn outlines or render a 3D scene in Foundry.

Offline generation code: `tools/render-gesture-hands.mjs`. All image masks share the same normalized cursor origin (0.36, 0.21). No external network request or 3D renderer is required during gameplay.
