# CodeAlpha_SocialMedia

A full-stack **Mini Social Media Platform (AlphaSocial)** built as **Task 2** for the **CodeAlpha Full Stack Development Virtual Internship**.

## Features
- **User Authentication & Profiles:** Register with a unique `@username`, log in/out securely, view user profiles, follower/following stats, and edit your bio.
- **Posts & Comments:** Publish posts, delete your own posts, and add comments to any post.
- **Like & Follow System:** Like/unlike posts, follow/unfollow users, and filter your feed by **All Posts** or **Following**.

## Tech Stack
- **Frontend:** HTML5, CSS3, Vanilla JavaScript
- **Backend:** Node.js, Express.js, `express-session`, `bcryptjs`
- **Database:** SQLite (`node:sqlite`)

## How to Run Locally
1. Install dependencies:
   ```bash
   npm install
   ```
2. Start the server:
   ```bash
   node server.js
   ```
3. Open your browser and visit `http://localhost:3000`.