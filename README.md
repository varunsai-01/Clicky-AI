# Clicky AI for Windows

<div align="center">

![Clicky AI](assets/icon.png)

**A voice-controlled AI desktop assistant that lives on your screen, listens to your commands, sees what you see, and guides you with an animated cursor.**

[![Windows](https://img.shields.io/badge/Platform-Windows%2010%2F11-blue?logo=windows)](https://www.microsoft.com/windows)
[![Electron](https://img.shields.io/badge/Built%20with-Electron-47848F?logo=electron)](https://electronjs.org)
[![License](https://img.shields.io/badge/License-MIT-green)](LICENSE)
[![Free](https://img.shields.io/badge/Cost-Free%20APIs-brightgreen)](https://console.groq.com)

[Demo](#demo) · [Features](#features) · [Installation](#installation) · [Usage](#usage) · [Tech Stack](#tech-stack)

</div>

---

## What is Clicky AI?

Clicky AI is a Windows desktop overlay that works like a personal AI tutor sitting next to you. Hold **Ctrl+Space**, speak a command, and a blue animated cursor flies to exactly where you need to click — with a voice explanation.

Inspired by [Clicky for Mac](https://github.com/farzaa/clicky) by [@farzaa](https://github.com/farzaa). This is a full Windows reimplementation built with Electron.

---

## Demo

> **You say:** *"How do I open Settings?"*
>
> **Clicky:** Animated cursor flies to the Start button → then to Settings gear → voice says *"Click the Start button, then click the Settings gear icon"*

| State | What you see |
|---|---|
| 🔵 Idle | Small blue teardrop follows your mouse |
| 🌊 Listening | Teardrop transforms into animated blue waveform |
| ⭕ Thinking | Transforms into spinning blue dots |
| 🎯 Responding | Teardrop flies to target, bubble appears with instructions |

---

## Features

- 🎤 **Voice activated** — Hold Ctrl+Space and speak naturally
- 👁️ **Screen aware** — Takes a screenshot and understands what's on your screen
- 🎯 **Precise cursor guidance** — Animated teardrop flies to the exact UI element
- 🗣️ **Voice responses** — Speaks instructions out loud (Web Speech API)
- 🤖 **Multi-model AI fallback** — Claude → Gemini → hardcoded map
- ⚡ **Instant common commands** — 30+ Windows UI locations mapped for instant response
- 🔄 **Always-on-top overlay** — Transparent window that floats above everything
- 🖥️ **System tray** — Runs silently in the background
- 💰 **100% free** — Uses free API tiers, no monthly cost

---

## Tech Stack

| Component | Technology |
|---|---|
| Desktop framework | Electron.js |
| Voice recognition | Groq Whisper API (whisper-large-v3) |
| AI vision (primary) | Claude (Anthropic) |
| AI vision (fallback) | Gemini 2.5 Flash |
| Text-to-speech | Web Speech Synthesis API |
| Screen capture | Electron desktopCapturer |
| Audio recording | SoX |
| Global hotkeys | uiohook-napi |
| Frontend | HTML5 · CSS3 · Vanilla JavaScript |

---

## Prerequisites

Before installing, make sure you have:

- **Windows 10 or 11**
- **Node.js 18+** → [nodejs.org](https://nodejs.org)
- **SoX audio tool** → [Download here](https://sourceforge.net/projects/sox/files/sox/14.4.2/sox-14.4.2-win32.exe/download)
  - After installing, add `C:\Program Files (x86)\sox-14-4-2` to your PATH
  - Test: `sox --version` in PowerShell

---

## Installation

```bash
# 1. Clone the repository
git clone https://github.com/yourusername/clicky-windows.git
cd clicky-windows

# 2. Install dependencies
npm install

# 3. Create your .env file
cp .env.example .env
```

Then open `.env` and add your API keys:

```env
GROQ_API_KEY=gsk_your_groq_key_here
GEMINI_API_KEY=AIzaSy_your_gemini_key_here
ANTHROPIC_API_KEY=sk-ant-your_claude_key_here
```

---

## Getting API Keys (all free)

| API | Where to get it | Free limit |
|---|---|---|
| **Groq** (Whisper speech-to-text) | [console.groq.com](https://console.groq.com) | 1,000 req/day |
| **Gemini** (AI vision fallback) | [ai.google.dev](https://ai.google.dev) | 1,500 req/day |
| **Claude** (AI vision primary) | [console.anthropic.com](https://console.anthropic.com) | $5 free credits |

> All three keys work on free tiers. No credit card required for Groq and Gemini.

---

## Usage

```bash
# Start the app
npm start
```

The app launches silently — look for the **Clicky icon in your system tray** (bottom right near the clock).

### Controls

| Action | How |
|---|---|
| **Talk to Clicky** | Hold `Ctrl+Space` → speak → release |
| **Stop / dismiss** | Wait 10 seconds (auto-hides) |
| **Quit** | Right-click tray icon → Quit |

### Example Commands

```
"How do I open Settings?"
"Where is the WiFi icon?"
"How do I take a screenshot?"
"Open Task Manager"
"Where is the volume control?"
"How do I change my wallpaper?"
"Open File Explorer"
"How do I restart my computer?"
```

---

## How It Works

```
You hold Ctrl+Space and speak
         │
         ▼
  SoX records your voice (WAV file)
         │
         ▼
  Groq Whisper transcribes it (~0.3s)
         │
         ▼
  Screenshot captured simultaneously
         │
         ▼
  ┌──────────────────────────────┐
  │  AI Router                   │
  │  1. Hardcoded map? → instant │
  │  2. Claude vision? → ~0.8s   │
  │  3. Gemini fallback? → ~1s   │
  └──────────────────────────────┘
         │
         ▼
  Response contains [POINT:x,y:label] tags
         │
         ▼
  Blue teardrop cursor flies to coordinates
  Speech bubble appears next to cursor
  Web Speech API speaks the instruction
```

---

## Project Structure

```
clicky-windows/
├── main.js          ← Electron main process
│                      (recording, AI APIs, pipeline)
├── preload.js       ← Secure IPC bridge
├── index.html       ← Overlay UI
│                      (cursor states, bubble, animations)
├── assets/
│   └── icon.png     ← Tray icon
├── .env             ← API keys (never committed)
├── .env.example     ← Template for API keys
└── package.json
```

---

## Cursor States

The teardrop cursor has 4 animated states:

```
😴 Idle        →  Blue teardrop follows your mouse (30px offset)
🎤 Listening   →  7-bar blue waveform animation
⏳ Thinking    →  8-dot blue spinning circle
🎯 Responding  →  Teardrop flies to target with spring animation
                   + speech bubble appears next to it
                   + pulses gently at the target
```

---

## AI Fallback Chain

```
Voice command received
       │
       ▼
1. Hardcoded Windows map (~30 common locations)
   "open settings", "wifi", "volume", etc.
   → Instant, 100% accurate, no API call
       │ (if not in map)
       ▼
2. Claude Haiku with screenshot
   → Best accuracy for unknown commands
   → ~0.8s response
       │ (if Claude fails or no key)
       ▼
3. Gemini 2.5 Flash with screenshot
   → Good accuracy, generous free tier
   → ~1s response
       │ (if both fail)
       ▼
4. Generic response with center-screen point
   → Always shows something
```

---

## Troubleshooting

| Problem | Fix |
|---|---|
| `sox: command not found` | Add SoX to PATH (see Prerequisites) |
| No voice detected | Check Windows mic permissions: Settings → Privacy → Microphone |
| Cursor doesn't appear | Make sure `npm start` is running, check system tray |
| Empty AI response | Check API keys in `.env` are correct |
| Audio file too small | Speak louder, hold Ctrl+Space longer |
| App crashes on start | Run `npm install`, check Node.js version |

---

## Building for Distribution

```bash
npm run build
```

Output: `dist/Clicky AI Setup 1.0.0.exe`

---

## Contributing

Pull requests welcome. For major changes please open an issue first.

1. Fork the repo
2. Create your branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

---

## Acknowledgements

- [Clicky for Mac](https://github.com/farzaa/clicky) by [@farzaa](https://github.com/farzaa) — the original inspiration
- [Groq](https://groq.com) — blazing fast Whisper inference
- [Anthropic](https://anthropic.com) — Claude AI
- [Google](https://ai.google.dev) — Gemini AI

---

## License

MIT License — see [LICENSE](LICENSE) for details.

---

<div align="center">
Built with ❤️ for Windows · Inspired by Clicky for Mac
</div>
