@echo off
REM One-step backend start: Postgres (Docker) -> migrations -> Django dev server.
REM Requires Docker Desktop to be running.
cd /d "%~dp0"

echo [1/3] Starting PostgreSQL (Docker, port 5433)...
docker compose up -d --wait
if errorlevel 1 (
  echo.
  echo Could not start Postgres. Is Docker Desktop open and running?
  pause
  exit /b 1
)

cd backend
echo [2/3] Applying database migrations...
venv\Scripts\python manage.py migrate
if errorlevel 1 (
  pause
  exit /b 1
)

echo [3/3] Backend running at http://localhost:8000  (press Ctrl+C to stop)
venv\Scripts\python manage.py runserver
