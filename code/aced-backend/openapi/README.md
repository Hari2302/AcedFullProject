# ACED Python OpenAI Chatbot

This service owns all chatbot backend work. The React UI calls FastAPI directly. Python verifies the existing JWT, reads aggregate dashboard data from SQL Server, and asks OpenAI for the reply.

## Folder structure

```text
openapi/
+-- main.py                         # Creates FastAPI app and registers routes
+-- app/
¦   +-- api/routes/
¦   ¦   +-- chat.py                 # POST /chat endpoint
¦   ¦   +-- health.py               # GET /health endpoint
¦   +-- core/
¦   ¦   +-- config.py               # Reads .env configuration
¦   ¦   +-- constants.py            # Suggestions and AI instructions
¦   ¦   +-- security.py             # JWT validation and admin check
¦   +-- db/
¦   ¦   +-- connection.py           # SQL Server connection
¦   ¦   +-- dashboard_repository.py # Aggregate dashboard queries
¦   +-- schemas/chat.py             # Request/response validation models
¦   +-- services/openai_service.py  # OpenAI Responses API call
+-- .env                            # Your secrets; never commit this
+-- requirements.txt
```

Request flow:

```text
AdminChatbot.jsx ? chatbotService.js ? POST http://127.0.0.1:8000/chat
? security.py ? dashboard_repository.py ? openai_service.py ? reply to React
```

## Configuration

Copy `.env.example` as `.env`, then set your OpenAI key, database values, and the exact same `JWT_SECRET` used by `aced-backend/.env`.

```env
OPENAI_API_KEY=your_new_openai_key
JWT_SECRET=copy_from_aced_backend_env
CHATBOT_CORS_ORIGINS=http://localhost:5173
DB_SERVER=localhost
DB_DATABASE=ACED
DB_USER=sa
DB_PASSWORD=your_database_password
```

`acedui/.env` must contain:

```env
VITE_CHATBOT_API_URL=http://127.0.0.1:8000
```

## Run

```powershell
cd C:\Hari\Personal\code\openapi
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn main:app --host 127.0.0.1 --port 8000 --reload
```

Open `http://127.0.0.1:8000/docs` to view and test the Python API. A valid admin JWT is needed for `POST /chat`.