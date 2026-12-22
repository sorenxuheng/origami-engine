---
name: origami-engine
description: Generate printable low-poly papercraft kits from a fox head, crystal, octahedron or triangulated OBJ. Use for 3D paper models, cut and glue templates, A4 nets, 纸模型 or 展开图. These kits require cutting and joining.
---

# Origami Engine

Choose a preset or inspect the requested OBJ. If designing a new subject, construct a single closed triangulated shell with shared vertex indices, broad facets and no self-intersections. Preserve the source file. Keep the result between 4 and 240 triangles. Avoid thin slivers. The importer ignores textures and materials.

Use Node.js 18+ and resolve the bundled scripts from this directory. Choose a fresh output directory under an existing parent.

    node scripts/kit.js fox 180 fox-kit
    node scripts/kit.js model.obj 150 custom-kit

The second argument is the largest axis-aligned dimension in millimetres (50–240). Other presets are crystal and octa. For a page budget, try different sizes in separate temporary folders and compare actual page counts. Packing is heuristic and page counts need not be monotonic. Preserve a fixed requested dimension unless the user accepts a change.

Review manifest.json. Check maxErrorMM, pages, and every seam with a null tabPage. Provide a list of those seam IDs for separate paper strips. Inspect the sheets, particularly tight corners and small labels. A reconstruction check does not establish a collision-free folding sequence. Report whether any physical build was tested.

Deliver all SVG sheets and the manifest. Explain single-sided A4 at 100%, 20 mm calibration, solid cuts, dashed mountain folds and dotted valley folds with printed side up. Retain grey tabs and join matching numbers from inside. Recommend closing the least visible seam last.
