# ACED Architecture Overview

## System Architecture

```
┌─────────────────────────────────────────────────────────────────────┐
│                         Frontend (acedui)                           │
│  React 19 + Vite + React Router + Material UI + Tailwind CSS        │
│                                                                     │
│  ┌──────────────┬──────────────┬──────────────┬──────────────┐    │
│  │    Admin     │   Teacher    │    Student   │  Superadmin  │    │
│  │  Dashboard   │   Portal     │   Portal     │   Panel      │    │
│  └──────┬───────┴──────┬───────┴──────┬───────┴──────┬───────┘    │
│         │              │              │              │             │
└─────────┼──────────────┼──────────────┼──────────────┼─────────────┘
          │              │              │              │
          │              HTTP/REST      │              │
          │         (JWT Bearer Token)  │              │
          │              │              │              │
          └──────────────┼──────────────┴──────────────┘
                         │
         ┌───────────────▼───────────────┐
         │  API Gateway / Express.js     │
         │  (aced-backend)               │
         │  Port: 5000                   │
         │                               │
         │ Middleware:                   │
         │ - Auth/JWT Verification       │
         │ - Rate Limiting               │
         │ - CORS                        │
         │ - Request Logging             │
         │ - Error Handling              │
         └───────────────┬───────────────┘
                         │
         ┌───────────────┴───────────────────────────────────┐
         │                                                   │
    ┌────▼────┐  ┌──────────┐  ┌──────────┐  ┌──────────┐  │
    │   Auth  │  │ Student  │  │ Teacher  │  │ Timetable│  │
    │ Module  │  │ Portal   │  │ Portal   │  │  Module  │  │
    └────┬────┘  └────┬─────┘  └────┬─────┘  └────┬─────┘  │
         │             │             │             │        │
    ┌────▼────┐  ┌─────────────┐ ┌─────────────┐  │        │
    │  Class  │  │   Exam &    │ │ Assignment  │  │        │
    │ Module  │  │ Grading     │ │ & Homework  │  │        │
    └────┬────┘  └─────┬───────┘ └──────┬──────┘  │        │
         │             │                │        │        │
    ┌────▼────┐  ┌─────▼───────┐ ┌──────▼──────┐  │        │
    │   SMS   │  │ Email Mgmt  │ │ Chatbot &   │  │        │
    │ Module  │  │             │ │ Activity Log│  │        │
    └────┬────┘  └─────┬───────┘ └──────┬──────┘  │        │
         │             │                │        │        │
         └─────────────┴────────────────┴────────┘        │
                         │                                │
         ┌───────────────▼────────────────────────────┐   │
         │                                            │   │
         │   Database Layer (MSSQL)                  │   │
         │   - Users (Admin, Teachers, Students)     │   │
         │   - Classes & Sections                    │   │
         │   - Exams, Questions, MCQs                │   │
         │   - Assignments & Submissions             │   │
         │   - Exam Attempts & Grades                │   │
         │   - Timetables                            │   │
         │   - Email Templates & Settings            │   │
         │   - SMS OTP & Activity Logs               │   │
         │   - Reset Tokens                          │   │
         │                                            │   │
         └────────────────────────────────────────────┘   │
                                                           │
         ┌───────────────────────────────────────────┐    │
         │       Static File Serving                 │    │
         │ - /uploads (exam papers, PDFs)            │    │
         │ - /question-files (question resources)    │    │
         └───────────────────────────────────────────┘    │
```

## Module Structure

### Backend Modules

| Module | Purpose | Key Routes |
|--------|---------|-----------|
| **auth** | User authentication | `/api/auth/login`, `/forgot-password`, `/reset-password` |
| **studentPortal** | Student exam interface | `/api/student-portal/*` |
| **teacherPortal** | Teacher test & assignment mgmt | `/api/teacher-portal/*` |
| **student** | Student CRUD operations | `/api/students/*` |
| **teacher** | Teacher CRUD operations | `/api/teachers/*` |
| **class** | Class management | `/api/classes/*` |
| **exam** | Exam & grading logic | `/api/exams/*` |
| **assignment** | Assignments & homework | `/api/assignments/*` |
| **timetable** | Schedule management | `/api/timetables/*` |
| **sms** | OTP & SMS notifications | `/api/sms/*` |
| **emailDeliverySettings** | Email provider config | `/api/email-delivery-settings/*` |
| **chatbot** | AI chat support | `/api/chatbot/message` |
| **activityLog** | User activity tracking | `/api/activity-logs` |
| **adminUsers** | Admin user management | `/api/admin-users/*` |
| **users** | General user operations | `/api/users/*` |
| **passwordResetToken** | Password reset flow | `/api/password-reset-tokens/*` |
| **testPaper** | Test paper generation | Part of teacherPortal |

### Frontend Components

| Page Group | Purpose | Routes |
|-----------|---------|--------|
| **Admin** | Admin dashboard & settings | `/admin/*` |
| **Student Portal** | Student exam & assignment interface | `/student/*` |
| **Teacher Portal** | Teacher test creation & grading | `/teacher/*` |
| **Superadmin** | System-wide management | `/superadmin/*` |
| **Landing** | Public homepage | `/` |

## Data Flow Example: Exam Submission

```
1. Student Login → Student Portal
   POST /api/student-portal/login
   ↓
2. Fetch Available Exams
   GET /api/student-portal/dashboard
   ↓
3. Download Exam PDF
   GET /api/student-portal/exams/:id/pdf
   ↓
4. Get Exam Questions (MCQ, descriptive)
   GET /api/student-portal/exams/:id/questions
   ↓
5. Submit Answers
   POST /api/student-portal/exams/:id/attempts
   ↓
6. Teacher Reviews & Grades
   PUT /api/teacher-portal/tests/:id/attempts/:attemptId/grade
   ↓
7. Student Views Result
   GET /api/student-portal/exams/:id/submitted-pdf
```

## Security Flow

```
┌─────────────────┐
│  Client Login   │
└────────┬────────┘
         │
         ▼
┌─────────────────────────────────┐
│ POST /api/auth/login            │
│ Body: {username, password}      │
└────────┬────────────────────────┘
         │
         ▼
┌─────────────────────────────────┐
│ Validate credentials            │
│ Hash password comparison        │
│ (using bcryptjs)                │
└────────┬────────────────────────┘
         │
         ▼
┌─────────────────────────────────┐
│ JWT Token Generation            │
│ Payload: {userId, role, ...}    │
│ Signed with JWT_SECRET          │
└────────┬────────────────────────┘
         │
         ▼
┌─────────────────────────────────┐
│ Return token to client          │
│ Client stores in localStorage   │
└─────────────────────────────────┘
         │
         ▼
┌─────────────────────────────────┐
│ Protected API calls:            │
│ Authorization: Bearer <token>   │
└────────┬────────────────────────┘
         │
         ▼
┌─────────────────────────────────┐
│ Middleware verify JWT           │
│ - Decode token                  │
│ - Validate signature            │
│ - Check expiry                  │
│ - Extract user info             │
└────────┬────────────────────────┘
         │
         ├─► Valid? ──► Allow request
         │
         └─► Invalid? ──► 401 Unauthorized
```

## Deployment Considerations

- **Frontend**: Deploy `acedui` build to a static hosting service (Vercel, Netlify, S3, etc.)
- **Backend**: Run `aced-backend` as Node.js service; use process manager (PM2, systemd) for production
- **Database**: MSSQL Server must be accessible from backend service
- **Environment**: Use `.env` files for secrets (never commit)
- **CORS**: Configured to allow frontend origin
- **Rate Limiting**: Protects API from abuse
- **Static Files**: `/uploads` and `/question-files` served directly from backend

---

For more details, see:
- [PROJECT_DOCUMENTATION.md](PROJECT_DOCUMENTATION.md)
- [README.md](README.md)
- Postman Collection: [ACED_API_Postman.postman_collection.json](ACED_API_Postman.postman_collection.json)
