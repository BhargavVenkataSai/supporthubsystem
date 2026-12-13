# Ticket System

Support ticket workspace built with React 19, Vite, JavaScript, and Tailwind CSS. The API uses Django, Django REST Framework, JWT, and PostgreSQL. SQLite is available for local development.

## Run locally on Windows

Run the backend and frontend in separate PowerShell terminals. Start in the project root in each terminal.

### Backend

```powershell
Set-Location backend
python -m venv venv
.\venv\Scripts\python.exe -m pip install -r requirements.txt
if (!(Test-Path .env)) { Copy-Item .env.example .env }
$env:DATABASE_URL = ''
$env:USE_POSTGRES = 'False'
.\venv\Scripts\python.exe manage.py migrate
.\venv\Scripts\python.exe manage.py seed_demo_data
.\venv\Scripts\python.exe manage.py runserver
```

To use local PostgreSQL, run `docker compose up -d db` from the project root and set `$env:USE_POSTGRES = 'True'` before running migrations. The example settings use port 5433. A nonempty `DATABASE_URL` takes precedence over the individual database settings.

### Frontend

```powershell
Set-Location frontend
npm.cmd ci
if (!(Test-Path .env)) { Copy-Item .env.example .env }
npm.cmd run dev
```

Open [the Vite app](http://localhost:5173). The development API listens on [port 8000](http://localhost:8000).

| Role | Username | Demo password |
| --- | --- | --- |
| Admin | `admin` | `Admin@123` |
| Support agent | `agent` | `Agent@123` |
| User | `user` | `User@123` |

## Docker

Run all three services from the project root under the local `ticket-system-python` project.

```powershell
docker compose -p ticket-system-python --profile app up -d --build --wait
```

Open [the Docker app](http://localhost:8080). This uses the existing `ticket-system-python_pgdata` volume and keeps PostgreSQL available to pgAdmin on port 5433. The backend uses the local `backend/media` directory for attachments.

### Production configuration

Start the production images with a fresh PostgreSQL volume. Set deployment secrets before starting. The frontend proxies API requests to the backend on the Compose network.

```powershell
$env:TICKET_SECRET_KEY = [guid]::NewGuid().ToString('N') + [guid]::NewGuid().ToString('N')
$env:TICKET_DB_PASSWORD = [guid]::NewGuid().ToString('N')
docker compose -f docker-compose.yml -f docker-compose.production.yml up --build -d
```

Open [the Docker app](http://localhost:8080). To exercise demo workflows in a local container, run `docker compose -f docker-compose.yml -f docker-compose.production.yml exec backend python manage.py seed_demo_data`. Set `TICKET_ALLOWED_HOSTS` to your deployment hostname and keep the database password stable across restarts. Attachments persist in a private volume on the backend.

## API

| Endpoint | Methods | Purpose |
| --- | --- | --- |
| `/api/auth/register/` | POST | Register a regular user |
| `/api/auth/login/` | POST | Obtain JWT access and refresh tokens |
| `/api/auth/refresh/` | POST | Obtain an access token using the refresh token |
| `/api/auth/logout/` | POST | Revoke the supplied refresh token |
| `/api/auth/me/` | GET | Read the current user |
| `/api/tickets/` | GET, POST | List visible tickets or create one. Use multipart form data with an optional `attachment` field to upload during creation |
| `/api/tickets/<id>/` | GET, PATCH, DELETE | Read or manage a visible ticket |
| `/api/tickets/<id>/status/` | POST | Change status with `status` |
| `/api/tickets/<id>/assign/` | POST | Assign an active agent with `assignee_id` or unassign with null |
| `/api/tickets/<id>/comments/` | GET, POST | Read comments chronologically or post a comment |
| `/api/tickets/<id>/attachments/` | GET, POST | List attachments or upload a multipart `file` up to 10 MB |
| `/api/tickets/<id>/attachments/<attachment_id>/` | GET | Download a file with ticket access and an authenticated request |
| `/api/tickets/<id>/rating/` | GET, POST | Read or submit one owner rating after resolution |
| `/api/tickets/stats/` | GET | Read admin dashboard statistics |
| `/api/agents/` | GET | List active support agents for assignment |
| `/api/admin/users/` | GET, POST | List or create users as an admin |
| `/api/admin/users/<id>/` | PATCH, DELETE | Change roles or active status, or remove an account |

Ticket lists accept `search`, `status`, `priority`, `assignee`, `ordering`, and `page`. Assignment, status updates, comments, and later attachment uploads notify the other relevant ticket participants. The development email backend writes messages to the console. See [the backend environment example](backend/.env.example) for SMTP settings.

## Checks

Run `python manage.py test` from the backend environment. Run `npm.cmd run lint` and `npm.cmd run build` in `frontend`.
