# Scriptora

Scriptora is a social storytelling platform with a React frontend, an Express API, MongoDB persistence, and an AI writing studio.

## Stack

- React, Vite, Tailwind CSS
- Express API in `scriptora-ai-server`
- MongoDB for users, sessions, posts, likes, comments, follows, bookmarks, and settings
- MongoDB GridFS for uploaded post images and avatars
- Gemini API for the AI writing assistant

## Run locally

1. Start MongoDB locally or create a MongoDB Atlas database.
2. In `scriptora-ai-server`, install dependencies and copy `.env.sample` to `.env`. If `.env` already exists, preserve its secrets and add any missing settings from `.env.sample`. Set `MONGODB_URI`; set `FRONTEND_URL=http://localhost:5173`. Set `GEMINI_API_KEY` to enable AI. Configure `SMTP_*` to enable password reset email.
3. Start the API:

   ```sh
   cd scriptora-ai-server
   npm install
   npm run dev
   ```

4. In `frontend`, copy `.env.sample` to `.env`, install dependencies, and start Vite:

   ```sh
   cd frontend
   npm install
   npm run dev
   ```

During local development, Vite proxies `/api` requests to the backend at `http://localhost:8788`, avoiding browser CORS issues. Set `VITE_API_BASE_URL` only when the API is hosted at a different origin, and set the backend's `FRONTEND_URL` to the frontend origin.
After starting the backend, `http://localhost:8788/api/health` should return `{"status":"ok"}`. The backend uses port `8788` by default to avoid conflicting with older local AI servers on port `8787`.

Authentication uses secure, HTTP-only server sessions. Password reset links require SMTP configuration. Uploaded images are stored in MongoDB GridFS.

The MongoDB database starts empty; existing Appwrite records and uploaded files are not automatically migrated.
