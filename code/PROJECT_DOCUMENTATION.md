# ACED Project Documentation

## Overview
This repository contains a two-part application:

1. `aced-backend` - Node.js / Express backend API server
2. `acedui` - React + Vite frontend user interface

The backend provides APIs for authentication, students, teachers, classes, exams, timetables, SMS, email settings, portals, and activity logging. The frontend is a single-page application using React Router to provide separate admin, teacher, student, and superadmin workflows.

---

## Backend (`aced-backend`)

### Technology stack
- Node.js
- Express
- MSSQL (`mssql` package)
- JSON Web Tokens (`jsonwebtoken`)
- bcryptjs for password hashing
- nodemailer for email delivery
- cors, dotenv, nodemon

### Entry points
- `server.js` - loads environment, initializes app, starts HTTP server, manages graceful shutdown
- `src/app.js` - configures Express middleware, static file serving, and route mounting

### Configuration
- `src/config/db.js` - SQL Server connection pool with environment variables
- environment variables expected:
  - `DB_USER`
  - `DB_PASSWORD`
  - `DB_SERVER`
  - `DB_DATABASE`
  - `JWT_SECRET`
  - `PORT` (optional, defaults to `5000`)
  - `SMS_PROVIDER` (defaults to `MOCK`)
  - `TEXTBELT_API_KEY` (if provider is `TEXTBELT`)
  - `QUESTION_FILES_ROOT` (optional, defaults to `C:\Hari\Personal\Question`)

### Middleware
- `securityMiddleware.js` - sets security headers
- `rateLimitMiddleware.js` - request rate limiting
- `requestLoggerMiddleware.js` - logs incoming requests
- `requestIdMiddleware.js` - generates request IDs
- `errorMiddleware.js` - error handling
- `notFoundMiddleware.js` - 404 handler
- `authMiddleware.js` - `protect` JWT validation and role-based access control

### API route structure
All APIs are mounted under `/api`.

#### Authentication
- `POST /api/auth/login`
- `POST /api/auth/forgot-password`
- `POST /api/auth/reset-password`

#### Student portal
- `POST /api/student-portal/login`
- `GET /api/student-portal/dashboard`
- `GET /api/student-portal/exams/:id/pdf`
- `GET /api/student-portal/exams/:id/submitted-pdf`
- `GET /api/student-portal/exams/:id/questions`
- `POST /api/student-portal/exams/:id/attempts`

#### Teacher portal
- `POST /api/teacher-portal/login`
- `GET /api/teacher-portal/dashboard`
- `POST /api/teacher-portal/assignments`
- `PUT /api/teacher-portal/assignments/:id`
- `DELETE /api/teacher-portal/assignments/:id`
- `POST /api/teacher-portal/tests`
- `PUT /api/teacher-portal/tests/:id`
- `DELETE /api/teacher-portal/tests/:id`
- `GET /api/teacher-portal/tests/:id/pdf`
- `GET /api/teacher-portal/tests/:id/attempts`
- `GET /api/teacher-portal/tests/:id/attempts/:attemptId/pdf`
- `PUT /api/teacher-portal/tests/:id/attempts/:attemptId/grade`

#### SMS
- `POST /api/sms/otp/request`
- `POST /api/sms/otp/verify`
- `POST /api/sms/notify` (protected)

#### Chatbot
- `POST /api/chatbot/message` (protected)

#### Timetable
- `POST /api/timetables/template-form`
- `GET /api/timetables/template-form/:id`
- `GET /api/timetables`
- `GET /api/timetables/:id`
- `POST /api/timetables`
- `PUT /api/timetables/:id`
- `DELETE /api/timetables/:id`

#### Email delivery settings
- `GET /api/email-delivery-settings`
- `GET /api/email-delivery-settings/:id`
- `POST /api/email-delivery-settings`
- `PUT /api/email-delivery-settings/:id`
- `DELETE /api/email-delivery-settings/:id`

### Backend modules
- `activityLog`
- `adminUsers`
- `assignment`
- `auth`
- `chatbot`
- `class`
- `common` (shared helpers and CRUD route factory)
- `emailDeliverySettings`
- `exam`
- `passwordResetToken`
- `sms`
- `student`
- `studentPortal`
- `teacher`
- `teacherPortal`
- `testPaper`
- `timetable`
- `users`

---

## Frontend (`acedui`)

### Technology stack
- React 19
- Vite
- React Router DOM
- Material UI (`@mui/material`, `@mui/x-charts`)
- Tailwind CSS
- pdf-lib / pdfjs-dist for PDF handling

### Entry points
- `src/main.jsx` - app bootstrap
- `src/App.jsx` - top-level component
- `src/routes/AppRoutes.jsx` - client-side route definitions

### Main UI areas
- Public landing page `/`
- Admin login `/admin/login`
- Student login `/student/login`
- Protected admin panel `/admin/*`
- Protected superadmin panel `/superadmin/*`
- Protected teacher dashboard `/teacher/*`
- Protected student portal `/student/*`

### Frontend routes
#### Public
- `/` - Landing page
- `/admin/login` - Admin login
- `/student/login` - Student login

#### Student portal (protected)
- `/student/dashboard`
- `/student/timetable`
- `/student/assignments`
- `/student/homework`
- `/student/details`
- `/student/videos`
- `/student/exams`

#### Admin panel (protected, role=admin)
- `/admin/dashboard`
- `/admin/students`
- `/admin/teachers`
- `/admin/classes`
- `/admin/timetable`
- `/admin/exams`
- `/admin/settings`

#### Superadmin panel (protected, role=superadmin)
- `/superadmin/dashboard`
- `/superadmin/students`
- `/superadmin/teachers`
- `/superadmin/admins`

#### Teacher panel (protected, role=teacher)
- `/teacher/section`
- `/teacher/students`
- `/teacher/assignments`
- `/teacher/homework`
- `/teacher/tests`
- `/teacher/legacy-dashboard`

### Frontend structure
- `src/components/` — reusable UI components grouped by feature
- `src/pages/` — page views organized by area: admin, dashboard, exam, student, studentPortal, superAdmin, teacher, teacherPortal, timetable, etc.
- `src/context/` — auth context and related app state
- `src/hooks/` — reusable hooks such as auth and student portal data
- `src/services/` — likely API integration services (not fully inspected here)
- `src/utils/` — utility helpers

---

## Running the project

### Backend
1. `cd aced-backend`
2. `npm install`
3. Create a `.env` file with at least:
   - `DB_USER`
   - `DB_PASSWORD`
   - `DB_SERVER`
   - `DB_DATABASE`
   - `JWT_SECRET`
4. `npm run dev`

The backend listens on `PORT` or defaults to `5000`.

### Frontend
1. `cd acedui`
2. `npm install`
3. `npm run dev`

---

## Notes
- The root repository does not include a dedicated README beyond the Vite starter README inside `acedui`.
- Backend route handlers use JWT-based protection and some role-based authorization.
- The backend exposes static content for `/uploads` and `/question-files`.
- The frontend uses both authenticated and role-based route guards (`PrivateRoute` and `StudentPrivateRoute`).

---

## Suggested next documentation improvements
- Add a root `README.md` that links both `aced-backend` and `acedui`
- Document environment variable values and secrets more explicitly
- Add API request/response examples for key routes
- Add a developer section for contribution and architecture guidelines
