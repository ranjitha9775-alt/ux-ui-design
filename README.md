# THE UNEXPECTED OBJECTS CO.™

**A Creative Experience by THE CREATIVE CLASH** · `TEAM ID · TEAM-26-0009`

A full-stack luxury single-page 3D collector e-commerce web application built with React, TypeScript, Express, Tailwind CSS, and Three.js—featuring real-time WebGL particle worlds, articulated 3D character choreography, interactive 3D object showcases, a mystery gift scratch-card vault, and the Social Star ambassador rewards program.

## Key Features

- **First-Page Gravity Well Welcome Screen**: Full-screen 3D vortex and orbital particle gateway displaying **THE CREATIVE CLASH** signature and **CLICK TO ENTER →** reveal into the homepage.
- **Interactive 3D Hero Stage**: Real-time WebGL celestial glass orb with a spinning brushed champagne-gold core, orbital rings, glass bubbles, and studio softbox reflections.
- **Black & Gold 3D Robot Welcome & The Golden Archive Unlock**: Animated pearl-white 3D robot mascot in a deep black-and-gold 80/20 particle universe with cursor repulsion and diagonal golden light streams, followed by a coordinated pointing guide and expanding 3D golden portal ring (`ARCHIVE UNLOCKED`) before revealing the collection.
- **Curated Objects Collection & Per-Product 3D Studio**: Responsive 3-column luxury product grid paired with an orbitable 3D mystery artifact and dedicated interactive 3D inspection overlays for individual objects.
- **Interactive 3D Mystery Gift Box**: Shaking golden-ribboned 3D gift box opening to three concealed luxury scratch cards backed by server-verified one-time campaign state in Express (`server.ts`).
- **Social Star Ambassador Program**: Interactive 3D golden star landing experience, 4-step workflow, rewards tier catalog, demo leaderboard, and submission tracking.
- **Wishlist, Cart & Responsive Single-Row Navigation**: Live Wishlist counters, Cart discount integration, and top-only responsive navigation.

## Technologies Used

- **Frontend**: React 19, TypeScript, Tailwind CSS v4, Motion (`motion/react`), Lucide React
- **3D Graphics & Shaders**: Three.js (`RoomEnvironment`, `OrbitControls`, `EffectComposer`, `UnrealBloomPass`, custom GLSL shaders)
- **Backend & Build Tooling**: Express 4 (`server.ts`), Vite 8, `tsx`

## Prerequisites

- Node.js 18+ (Node.js 20+ recommended)
- npm

## Installation & Running Locally

1. **Clone the repository**
   ```bash
   git clone https://github.com/ranjitha9775-alt/UI-UX-design.git
   cd UI-UX-design
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Configure environment variables (optional)**
   ```bash
   cp .env.example .env
   ```
   Fill in any environment keys in `.env` if needed. Never commit `.env` to version control.

4. **Run the full-stack development server**
   ```bash
   npm run dev
   ```
   The app and Express API server run together at `http://localhost:3000`.

## Available Scripts

| Script | Description |
| --- | --- |
| `npm run dev` | Starts Express + Vite development server on port 3000 |
| `npm run build` | Builds the production frontend bundle in `dist/` |
| `npm run start` | Runs the production Express server via `tsx server.ts` |
| `npm run lint` | Runs TypeScript type-checking (`tsc --noEmit`) |

## Project Structure

```text
├── index.html
├── metadata.json
├── package.json
├── package-lock.json
├── server.ts
├── tsconfig.json
├── vite.config.ts
├── .env.example
├── .gitignore
├── public/
│   └── assets/
└── src/
    ├── App.tsx
    ├── main.tsx
    ├── index.css
    ├── assets/images/
    ├── components/
    │   ├── GiftExperienceSection.tsx
    │   ├── GravityWellIntro.tsx
    │   ├── Navbar.tsx
    │   ├── Product3DExperienceOverlay.tsx
    │   ├── ProductCard.tsx
    │   ├── ProductsWelcomeOverlay.tsx
    │   ├── Sections.tsx
    │   ├── SiteFooter.tsx
    │   └── SocialStarExperience.tsx
    ├── data/
    │   └── catalog.ts
    └── scene/
        ├── bearHamsterScene.ts
        ├── createScene.ts
        ├── environmentEffects.ts
        ├── gravityWellScene.ts
        ├── heroAssembly.ts
        ├── mysteryGiftBoxScene.ts
        ├── mysteryObjectScene.ts
        ├── productExperienceScene.ts
        ├── robotWelcomeScene.ts
        ├── shaders.ts
        ├── socialStarScene.ts
        └── textures.ts
```
