# PetClinic

PetClinic is a React + Vite frontend with a Node.js/Express API and PostgreSQL database.

## Requirements
- Node.js 20+ and npm
- PostgreSQL database (Neon or local PostgreSQL)

## 1. Configure the backend
```powershell
cd backend
Copy-Item .env.example .env
npm install
```
Edit `backend/.env` and set `DATABASE_URL` to your PostgreSQL connection string and `JWT_SECRET` to a long random value. Keep `.env` private; never commit or share it.

## 2. Set up the database
Create a database, then run `database/schema.sql` against it using the PostgreSQL SQL editor or `psql`. The schema includes idempotent `is_active` compatibility alterations required by the API soft-delete queries. Back up an existing database before applying schema changes.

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
- AI suggestions depend on the configured AI service in `frontend/src/services/ai.js`; without that service configured, the rest of the clinic workflow can still be developed/tested, but AI responses are not guaranteed.
- This package has not been verified against your live PostgreSQL instance. Apply the schema, configure credentials, and test with non-production data first.
