# Start MySQL 8.0 (portable project instance), Flask API (:5000), and Vite React Frontend (:5173)
$Root = Split-Path -Parent $PSScriptRoot
$MySqlBin = "C:\Program Files\MySQL\MySQL Server 8.0\bin\mysqld.exe"
$DataDir = Join-Path $Root "mysql_data"

Write-Host "Starting MySQL 8.0 on port 3306..." -ForegroundColor Cyan
Start-Process -FilePath $MySqlBin -ArgumentList "--datadir=`"$DataDir`" --port=3306" -WindowStyle Hidden
Start-Sleep -Seconds 3

Write-Host "Starting Flask REST API on port 5000..." -ForegroundColor Cyan
Start-Process -FilePath "python" -ArgumentList "app.py" -WorkingDirectory (Join-Path $Root "backend")

Write-Host "Starting Vite React Frontend on port 5173..." -ForegroundColor Cyan
Start-Process -FilePath "npm" -ArgumentList "run dev" -WorkingDirectory (Join-Path $Root "frontend")

Write-Host "All services launched! Frontend: http://localhost:5173 | Backend: http://127.0.0.1:5000/api/health" -ForegroundColor Green
