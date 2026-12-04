# Pet Clinic Management System

Frontend UI is ready and runs on sample data. Backend and database come next.

## Run the frontend

Requires Node.js 20 or newer.

```bash
cd frontend
npm install
npm run dev
```

Open http://localhost:5173 and pick a role on the sign-in screen
(Administrator, Veterinarian, Receptionist or Pet Owner). Any password works for now.

## What is built

| Screen | Roles | Notes |
| --- | --- | --- |
| Sign in | All | Role picker (demo only, no real authentication yet) |
| Dashboard | All | Stats, today's appointments, vaccinations due, revenue chart (admin and receptionist) |
| Owners | Admin, Receptionist | Search, add owner, duplicate phone warning |
| Pets and pet profile | All (owner sees own pets) | Search, filter, add pet, medical history, vaccinations, appointments |
| Appointments | All | Book with free-slot picker, taken slots are blocked, confirm and cancel |
| Consultation | Veterinarian | Symptoms, diagnosis, treatment, prescription and AI suggestions panel |
| Billing | Admin, Receptionist, Owner | Invoices, record payment, print receipt |
| Vaccinations | All | Overdue and due-soon list, reminders, record vaccination |

Pages and permissions follow the requirements document. Reports (R11) and email
reminders (R12) are not built yet.

## AI feature

The consultation screen has an AI clinical-support panel. It currently returns
sample output from `frontend/src/services/ai.js`. To connect a real model
(ChatGPT API or a veterinary model), replace `requestSuggestions()` with a call
to the backend. The screens only depend on the shape of the returned object.

Built-in safeguards: suggestions are drafts, each one must be used or rejected by
the veterinarian, medicine doses are never filled in automatically, owner
identity is not sent to the AI, and decisions are counted with the visit.

## Folder structure

```
petclinic/
  frontend/
    src/
      components/   Icon, shared UI pieces
      layouts/      App shell with sidebar
      pages/        One file per screen
      services/     ai.js (AI service stub)
      store/        Clinic data, auth and role-scoped data
      data/         Sample data
      lib/          Formatting helpers
  backend/          (next) API server
  database/         (next) schema and migrations
  docs/             requirements and research notes
```

## Next steps

1. Backend API (Node.js + Express) and PostgreSQL schema.
2. Replace sample data in `store/ClinicContext.jsx` with API calls.
3. Real login with hashed passwords and JWT.
4. Reports screen, email reminders, then the real AI service.
