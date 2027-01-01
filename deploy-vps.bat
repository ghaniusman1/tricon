@echo off
setlocal enabledelayedexpansion

REM ============================================================================
REM Tricon All-in-One Build, Migration & Deploy Script (Windows -> VPS)
REM ============================================================================

set VPS_HOST=root@2.24.122.82
set REMOTE_DIR=/var/www/tricon

cd /d "%~dp0"

echo.
echo [1/6] Building Frontend (dist/)...
call npm run build
if errorlevel 1 (
    echo ERROR: Frontend build failed!
    pause
    exit /b 1
)

echo.
echo [2/6] Publishing Backend (linux-x64)...
dotnet publish Tricon.Api -c Release -r linux-x64 --self-contained false -o publish-linux
if errorlevel 1 (
    echo ERROR: Backend publish failed!
    pause
    exit /b 1
)

REM Never overwrite production appsettings on VPS
del /q publish-linux\appsettings*.json 2>nul

echo.
echo [3/6] Packaging dist.tar.gz, api.tar.gz, and migrations.tar.gz...
tar -czf dist.tar.gz -C dist .
if errorlevel 1 (
    echo ERROR: Failed to create dist.tar.gz!
    pause
    exit /b 1
)
tar -czf api.tar.gz -C publish-linux .
if errorlevel 1 (
    echo ERROR: Failed to create api.tar.gz!
    pause
    exit /b 1
)
tar -czf migrations.tar.gz -C Tricon.Api\Migrations .
if errorlevel 1 (
    echo ERROR: Failed to create migrations.tar.gz!
    pause
    exit /b 1
)

echo.
echo [4/6] Uploading packages and migrations to %VPS_HOST%...
scp -o StrictHostKeyChecking=accept-new dist.tar.gz api.tar.gz migrations.tar.gz %VPS_HOST%:/tmp/
if errorlevel 1 (
    echo ERROR: SCP upload failed!
    pause
    exit /b 1
)

echo.
echo [5/6] Applying SQL migrations on VPS (tricon-sql)...
ssh -o StrictHostKeyChecking=accept-new %VPS_HOST% "mkdir -p /tmp/migrations && rm -f /tmp/migrations/*.sql && tar -xzf /tmp/migrations.tar.gz -C /tmp/migrations/ && for f in /tmp/migrations/*.sql; do [ -f $f ] || continue; echo Applying $f; docker exec -i tricon-sql /opt/mssql-tools18/bin/sqlcmd -S localhost -U sa -P 'TriconStrongPass2026#' -d TriconDb -C -I -b -i /dev/stdin < $f || exit 1; done"
if errorlevel 1 (
    echo ERROR: Database migration failed!
    pause
    exit /b 1
)

echo.
echo [6/6] Deploying Frontend/Backend and restarting tricon-api...
ssh -o StrictHostKeyChecking=accept-new %VPS_HOST% "cp %REMOTE_DIR%/api/appsettings.json /tmp/appsettings.json.bak 2>/dev/null || true; rm -rf %REMOTE_DIR%/dist/* && mkdir -p %REMOTE_DIR%/dist %REMOTE_DIR%/api && tar -xzf /tmp/dist.tar.gz -C %REMOTE_DIR%/dist/ && tar -xzf /tmp/api.tar.gz -C %REMOTE_DIR%/api/ && (cp /tmp/appsettings.json.bak %REMOTE_DIR%/api/appsettings.json 2>/dev/null || true) && chown -R www-data:www-data %REMOTE_DIR% && systemctl restart tricon-api && sleep 3 && curl -s -o /dev/null -w 'API Status: %%{http_code}\n' https://tricontraders.com/api/products?pageSize=5"
if errorlevel 1 (
    echo ERROR: Remote deploy or service restart failed!
    pause
    exit /b 1
)

echo.
echo ============================================================================
echo Migration and Deployment complete!
echo ============================================================================
pause
