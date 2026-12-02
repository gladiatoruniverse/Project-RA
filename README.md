# RA — AI Workspace

A Claude-inspired full-stack AI workspace powered by the **Gemini API**, **Supabase Cloud Sync**, **Live Web Search**, **Interactive Artifacts**, and **Knowledge Workspaces**.

🌐 **Live App:** [ra-studio-1.ai.studio](https://ra-studio-1.ai.studio)

---

## Key Features

- **Streaming Chat & Code Rendering:** Real-time Gemini responses with Markdown formatting and syntax-highlighted code blocks.
- **Live Web Search Grounding:** Real-time news and web search integration with clickable source citations.
- **Interactive Artifacts:** Side-by-side split panel to preview, inspect, copy, and download live HTML/CSS/JS apps and SVG diagrams.
- **Projects & Knowledge Workspaces:** Dedicated folders with custom system instructions and reference notes synced to Supabase.
- **Voice Input & Read-Aloud:** Browser-native speech-to-text dictation and text-to-speech playback.
- **Auth & Cloud Sync:** Email/password authentication and cross-device sync secured with Supabase Row-Level Security (RLS).
- **Android APK Pipeline:** PWA-ready web app with automated Android APK builds via GitHub Actions and Capacitor 6.

---

## Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React, TypeScript, Tailwind CSS, Lucide Icons |
| **Backend** | Node.js, Express (`server.ts`), `@google/genai` |
| **Database & Auth** | Supabase (PostgreSQL, Auth, RLS) |
| **Mobile & CI/CD** | PWA, Capacitor 6, GitHub Actions |

---

## Quick Start

1. **Clone & install:**
   ```bash
   git clone [https://github.com/gladiatoruniverse/Project-RA.git](https://github.com/gladiatoruniverse/Project-RA.git)
   cd Project-RA
   npm install
