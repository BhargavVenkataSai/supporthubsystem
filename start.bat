@echo off
REM Starts the whole app: backend (with Postgres) and frontend, each in its own window.
REM Requires Docker Desktop to be running.
cd /d "%~dp0"
start "Ticket System - Backend" cmd /k start-backend.bat
start "Ticket System - Frontend" cmd /k start-frontend.bat
