# Mystery Manor Escape

A cozy, non-scary **3D First-Person Escape Room** game built for **BC Grade 2 & Grade 3** learners using Three.js and custom Blender 3D artifacts.

- **Live:** https://escape.nimhq.com (Firebase Hosting: https://escape-nimhq.web.app)

## Features

- **4 Sunlit Escape Rooms (All 6 BC Curriculum Subjects):**
  - **Starlight Bakery** — Math & ADST (Brass Cash Register, Cupcake Balance Scale, Gear Toy Box, Recipe Safe)
  - **Treehouse Library** — ELA & Social Studies (Enchanted Bookshelf, Wooden Globe, Cipher Scroll Desk, Cedar Owl Chest)
  - **Skyline Greenhouse** — Science & Arts/PHE (Butterfly Terrarium, Crystal Prism Stand, Artist Easel, Rainbow Chime Rack)
  - **Grand Curiosity Attic** — Daily all-6-subjects challenge
- **Custom Blender 3D Artifacts:** Four `.glb` bundles in `public/models/` (`bakery_artifacts.glb`, `library_artifacts.glb`, `greenhouse_artifacts.glb`, `escape_core.glb`).
- **iPad-Friendly First-Person Controls:** Free walk with `WASD`/Arrow keys or virtual thumbstick, drag-to-look, and tap-to-inspect artifacts — zero Pointer Lock API required.
- **Older iPad Mode:** Supports `?ipadSafe=1` low-power rendering and `webglcontextlost` recovery.
- **Voice-Over Mute Toggle:** Built-in `Voice` / `Voice Off` toggle so kids can play solo or over FaceTime on a separate device.
- **Grown-Ups Corner:** Switch between Grade 2 and Grade 3, check per-subject progress, and reset local save data.

## Development

```bash
npm install
npm test
npm run dev
npm run build
```

Built with Vite and Three.js. Progress is stored locally in `localStorage` (`bc_escape_rooms_v1`).
