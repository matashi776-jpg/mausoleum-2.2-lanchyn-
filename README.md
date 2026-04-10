# Mausoleum 2.2: Lanchyn — fixed web package

This ZIP is a hardened Vite + TypeScript package that fixes the repeated GitHub Pages failures.

## What was fixed
- `src/` folder now exists, so TypeScript build no longer fails with `TS18003: No inputs were found`.
- `vite.config.ts` includes the correct GitHub Pages subpath base: `/mausoleum-2.2-lanchyn/`.
- `index.html` points to the real Vite entry.
- no broken `manifest.json` reference is left in the project.
- GitHub Actions deploys `dist/`, not raw source files.
- your uploaded art is already sorted into `public/assets/...`.

## Folder map
- `public/assets/textures/heroes/` — Nazar, Marta
- `public/assets/textures/npc/` — Borystelan
- `public/assets/textures/enemies/` — enemy portraits
- `public/assets/textures/boss/` — boss placeholder portrait
- `public/assets/textures/props/` — gate, shrine
- `public/assets/textures/backgrounds/` — backgrounds
- `src/` — actual app source required for build

## Run locally
```bash
npm install
npm run dev
```

## Build locally
```bash
npm run build
npm run preview
```

## Upload to GitHub
1. Open your repository.
2. Delete or replace the broken root files with the files from this ZIP.
3. Make sure these exist in the root of the repo:
   - `package.json`
   - `tsconfig.json`
   - `vite.config.ts`
   - `index.html`
   - `src/`
   - `public/`
   - `.github/workflows/deploy.yml`
4. Go to **Settings → Pages**.
5. Set **Source = GitHub Actions**.
6. Push to `main`.
7. Wait for the workflow to finish green.
8. Open:
   `https://matashi776-jpg.github.io/mausoleum-2.2-lanchyn/`

## Honest note
This is a deployment-safe first playable slice, not the final full game. It is meant to stop the build errors, start the site, and give you a clean base that you can extend.
