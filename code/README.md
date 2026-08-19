# ACED Project

This repository contains the ACED backend API and the ACED frontend UI.

- Backend: `aced-backend` (Node.js, Express, MSSQL)
- Frontend: `acedui` (React + Vite)

**Quickstart (development)**

Backend:
```bash
cd aced-backend
npm install
# create a .env with DB and JWT secrets (see below)
npm run dev
```

Frontend:
```bash
cd acedui
npm install
npm run dev
```

**Important environment variables** (add to `aced-backend/.env`):

- `DB_USER` - MSSQL user
- `DB_PASSWORD` - MSSQL password
- `DB_SERVER` - MSSQL server host or IP
- `DB_DATABASE` - database name
- `JWT_SECRET` - secret used to sign JWTs
- `PORT` (optional) - server port (default 5000)
- `SMS_PROVIDER` (optional) - e.g. `MOCK` or `TEXTBELT`
- `TEXTBELT_API_KEY` (if using TEXTBELT)
- `QUESTION_FILES_ROOT` (optional) - path for question file static serving

**Key backend entry files**

- `server.js` - starts the server and manages shutdown
- `src/app.js` - configures middleware and routes
- `src/config/db.js` - MSSQL connection pool

**Auth and request flow**

- The API uses JWT for authentication. Send the header:

```
Authorization: Bearer <token>
```

**Example: login and fetch student dashboard**

Login (admin/teacher/student endpoints differ; example uses auth):

```bash
curl -X POST http://localhost:5000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username":"admin","password":"secret"}'
```

Use the returned token for protected routes. Example: student portal dashboard:

```bash
curl http://localhost:5000/api/student-portal/dashboard \
  -H "Authorization: Bearer <TOKEN>"
```

**Selected API endpoints** (brief)

- `POST /api/auth/login` — obtain JWT
- `POST /api/auth/forgot-password` — request password reset
- `POST /api/auth/reset-password` — reset password

- `POST /api/student-portal/login` — student portal login
- `GET /api/student-portal/exams/:id/questions` — fetch exam questions
- `POST /api/student-portal/exams/:id/attempts` — submit an exam attempt

- `POST /api/teacher-portal/login` — teacher login
- `POST /api/teacher-portal/tests` — create test (protected)

- `POST /api/sms/otp/request` — request OTP
- `POST /api/sms/otp/verify` — verify OTP

For the full route list and module descriptions, see `PROJECT_DOCUMENTATION.md`.

**Next steps**

- Add an OpenAPI spec or Postman collection for all endpoints
- Add example request/response JSON for key endpoints
- Add architecture diagrams (optional)

---

See the generated `PROJECT_DOCUMENTATION.md` for more details: [PROJECT_DOCUMENTATION.md](PROJECT_DOCUMENTATION.md)
