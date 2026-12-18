# CodeAlpha_RealTimeCommunication

A full-stack **Real-Time Communication & Collaboration App (AlphaMeet)** built as **Task 4** for the **CodeAlpha Full Stack Development Virtual Internship**.

## Live Demo
🚀 **[Open AlphaMeet Live](https://codealpha-realtimecommunication.onrender.com)**  
*(Hosted on Render Free Tier — the first load may take ~30–60 seconds to wake up.)*

## Features
- **Authentication & Meeting Rooms:** Register/log in securely, create rooms with unique 6-character room codes, or join existing rooms from the lobby.
- **WebRTC Video Calling & Screen Sharing:** Multi-peer video/audio calling with mic mute, camera toggle, and live screen sharing.
- **Shared Whiteboard:** Real-time collaborative drawing canvas with color picker, stroke sizes, eraser, and board clear synced across participants.
- **AES-GCM Encrypted Chat & File Sharing:** Messages and files (up to 5 MB) are encrypted in the browser using the Web Crypto API (`AES-GCM`) before being relayed via Socket.io.

## Tech Stack
- **Frontend:** HTML5, CSS3, Vanilla JavaScript, WebRTC, HTML5 Canvas, Web Crypto API
- **Backend:** Node.js, Express.js, Socket.io, `express-session`, `bcryptjs`
- **Database:** SQLite (`node:sqlite`)

## How to Run Locally
1. Install dependencies:
   ```bash
   npm install
   ```
2. Start the server:
   ```bash
   npm start
   ```
3. Open your browser and visit `http://localhost:3000`.