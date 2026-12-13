@echo off
REM Starts this project's React app at http://localhost:5173
cd /d "%~dp0frontend"
if not exist node_modules (
  echo Installing frontend packages (first run only)...
  call npm install
)
echo Frontend running at http://localhost:5173  (press Ctrl+C to stop)
call npm run dev -- --port 5173 --strictPort --open
