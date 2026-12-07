# Animal Care Clinic

Animal Care Clinic is a React + Vite frontend with a Node.js/Express API and PostgreSQL database.

## Requirements
- Node.js 20+ and npm
- PostgreSQL database (Neon or local PostgreSQL)

## 1. Configure the backend
```powershell
cd backend
Copy-Item .env.example .env
npm install
```
Edit `backend/.env` and set `DATABASE_URL` to your PostgreSQL connection string and `JWT_SECRET` to a long random value. Keep `.env` private; never commit or share it. The Ollama settings default to the local MedGemma model. Install and start Ollama; the backend checks for that model and downloads it automatically on the first AI assistant request if it is missing. Responses stream into the chat as MedGemma generates them. `OLLAMA_KEEP_ALIVE=-1` keeps the model loaded in memory until Ollama restarts; change it to a duration such as `30m` if you prefer to release memory after inactivity. Override `OLLAMA_URL` or `OLLAMA_MODEL` in `backend/.env` if needed.

## 2. Set up the database
Create a database, then run `database/schema.sql` against it using the PostgreSQL SQL editor or `psql`. For an existing installation, run `npm run migrate` from the backend directory using the same environment/database settings as the backend server. This applies both animal-registration migrations and verifies their columns. Both migrations are safe to rerun. Back up an existing database before applying schema changes.

## 3. Start the backend
```powershell
cd backend
npm run dev
```
API health check: http://localhost:5000/api/health
Database check: http://localhost:5000/api/db-check

## 4. Configure and start the frontend
In a second terminal:
```powershell
cd frontend
Copy-Item .env.example .env
npm install
npm run dev
```
Open the Vite URL shown in the terminal (normally http://localhost:5173). `VITE_API_URL` can be changed in `frontend/.env` if the API is hosted elsewhere.

## Notes
- Backend and frontend dependencies are installed separately; run `npm install` in each folder.
- The ZIP intentionally excludes `node_modules`, `.git`, build output, and real environment secrets.
- AI suggestions use the local Ollama MedGemma model. The first AI request downloads the model only if it is not already installed; later requests reuse the local copy. Keep Ollama running and allow enough disk space for the initial download.
- This package has not been verified against your live PostgreSQL instance. Apply the schema, configure credentials, and test with non-production data first.
