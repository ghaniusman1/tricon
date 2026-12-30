#!/usr/bin/env powershell
# Tricon Ecommerce - Development Startup Script (Windows PowerShell)
# Starts the backend (ASP.NET Core on port 5136) and frontend (Vite on port 5173).
#
# USAGE:
#   From PowerShell:  .\start-dev.ps1
#   From cmd:         powershell -ExecutionPolicy Bypass -File .\start-dev.ps1
#
# Press Ctrl+C to stop all services.

$ErrorActionPreference = "Stop"

$ROOT = Split-Path -Parent $MyInvocation.MyCommand.Definition
$BACKEND_PORT = 5136
$FRONTEND_PORT = 5173

Write-Host "========================================" -ForegroundColor Cyan
Write-Host "  Tricon Ecommerce - Dev Startup" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan

function Check-Port {
    param([int]$Port, [string]$Name)
    try {
        $client = New-Object System.Net.Sockets.TcpClient
        $result = $client.BeginConnect("127.0.0.1", $Port, $null, $null)
        $success = $result.AsyncWaitHandle.WaitOne(500)
        $client.Close()
        if ($success) {
            Write-Host "  [PORT] $Name port $Port is already in use. Another instance may be running." -ForegroundColor Yellow
            return $true
        }
    } catch {
        # Port is free
    }
    return $false
}

# Check if ports are already in use
$backendInUse = Check-Port $BACKEND_PORT "Backend"
$frontendInUse = Check-Port $FRONTEND_PORT "Frontend"

if ($backendInUse -and $frontendInUse) {
    Write-Host "`nBoth services appear to be running. Nothing to start." -ForegroundColor Green
    exit 0
}

# Start backend
if (-not $backendInUse) {
    Write-Host "`n[1/2] Starting backend on http://localhost:$BACKEND_PORT ..." -ForegroundColor Green
    $backendProc = Start-Process -FilePath "dotnet" -ArgumentList "run", "--project", "Tricon.Api/Tricon.Api.csproj", "--urls", "http://localhost:$BACKEND_PORT" -WorkingDirectory $ROOT -PassThru -WindowStyle Hidden
    $global:BACKEND_PID = $backendProc.Id
}

# Start frontend
if (-not $frontendInUse) {
    Write-Host "`n[2/2] Starting frontend on http://localhost:$FRONTEND_PORT ..." -ForegroundColor Green
    $frontendProc = Start-Process -FilePath "npm" -ArgumentList "run", "dev" -WorkingDirectory "$ROOT/src" -PassThru -WindowStyle Hidden
    $global:FRONTEND_PID = $frontendProc.Id
}

# Wait for services to be ready
Write-Host "`nWaiting for services to become ready..." -ForegroundColor Cyan

$backendReady = $false
$frontendReady = $false

for ($i = 0; $i -lt 60; $i++) {
    if (-not $backendReady -and -not $backendInUse) {
        try {
            $resp = Invoke-WebRequest -Uri "http://localhost:$BACKEND_PORT/api/healthz" -Method GET -TimeoutSec 2 -UseBasicParsing -ErrorAction SilentlyContinue
            if ($resp.StatusCode -eq 200) {
                $backendReady = $true
                Write-Host "  [OK] Backend is healthy on http://localhost:$BACKEND_PORT" -ForegroundColor Green
            }
        } catch { }
    }

    if (-not $frontendReady -and -not $frontendInUse) {
        try {
            $resp = Invoke-WebRequest -Uri "http://localhost:$FRONTEND_PORT/" -Method GET -TimeoutSec 2 -UseBasicParsing -ErrorAction SilentlyContinue
            if ($resp.StatusCode -eq 200) {
                $frontendReady = $true
                Write-Host "  [OK] Frontend is ready on http://localhost:$FRONTEND_PORT" -ForegroundColor Green
            }
        } catch { }
    }

    if ($backendReady -and $frontendReady) { break }
    Start-Sleep -Milliseconds 500
}

Write-Host ""
if ($backendReady -and $frontendReady) {
    Write-Host "========================================" -ForegroundColor Green
    Write-Host "  Tricon is running!" -ForegroundColor Green
    Write-Host "  Frontend: http://localhost:$FRONTEND_PORT" -ForegroundColor Green
    Write-Host "  Backend:  http://localhost:$BACKEND_PORT" -ForegroundColor Green
    Write-Host "  Health:   http://localhost:$BACKEND_PORT/api/healthz" -ForegroundColor Green
    Write-Host "========================================" -ForegroundColor Green
    Write-Host "Press Ctrl+C to stop all services." -ForegroundColor Yellow
} else {
    Write-Host "========================================" -ForegroundColor Red
    Write-Host "  Some services failed to start." -ForegroundColor Red
    if (-not $backendReady) { Write-Host "  Backend: NOT READY on port $BACKEND_PORT" -ForegroundColor Red }
    if (-not $frontendReady) { Write-Host "  Frontend: NOT READY on port $FRONTEND_PORT" -ForegroundColor Red }
    Write-Host "========================================" -ForegroundColor Red
}

# Keep script running until Ctrl+C
try {
    while ($true) { Start-Sleep -Seconds 1 }
} catch {
    Write-Host "`nStopping services..." -ForegroundColor Cyan
    if ($global:BACKEND_PID) { Stop-Process -Id $global:BACKEND_PID -Force -ErrorAction SilentlyContinue }
    if ($global:FRONTEND_PID) { Stop-Process -Id $global:FRONTEND_PID -Force -ErrorAction SilentlyContinue }
    Write-Host "Services stopped." -ForegroundColor Green
}
