#!/usr/bin/env bash
# Tricon Ecommerce - Development Startup Script (Unix/macOS)
# Starts the backend (ASP.NET Core on port 5136) and frontend (Vite on port 5173).

set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BACKEND_PORT=5136
FRONTEND_PORT=5173

BACKEND_PID=""
FRONTEND_PID=""

echo "========================================"
echo "  Tricon Ecommerce - Dev Startup"
echo "========================================"

check_port() {
    local port=$1
    local name=$2
    if command -v nc >/dev/null 2>&1; then
        if nc -z localhost "$port" 2>/dev/null; then
            echo "  [PORT] $name port $port is already in use. Another instance may be running."
            return 0
        fi
    elif command -v bash >/dev/null 2>&1; then
        if bash -c "exec 3<>/dev/tcp/localhost/$port" 2>/dev/null; then
            exec 3>&-
            echo "  [PORT] $name port $port is already in use. Another instance may be running."
            return 0
        fi
    fi
    return 1
}

cleanup() {
    echo ""
    echo "Stopping services..."
    if [ -n "${BACKEND_PID:-}" ]; then
        kill "$BACKEND_PID" 2>/dev/null || true
    fi
    if [ -n "${FRONTEND_PID:-}" ]; then
        kill "$FRONTEND_PID" 2>/dev/null || true
    fi
    echo "Services stopped."
    exit 0
}
trap cleanup INT TERM

# Check ports
backend_in_use=false
frontend_in_use=false

if check_port "$BACKEND_PORT" "Backend"; then
    backend_in_use=true
fi
if check_port "$FRONTEND_PORT" "Frontend"; then
    frontend_in_use=true
fi

if [ "$backend_in_use" = true ] && [ "$frontend_in_use" = true ]; then
    echo ""
    echo "Both services appear to be running. Nothing to start."
    exit 0
fi

# Start backend
if [ "$backend_in_use" = false ]; then
    echo ""
    echo "[1/2] Starting backend on http://localhost:$BACKEND_PORT ..."
    cd "$ROOT"
    dotnet run --project Tricon.Api/Tricon.Api.csproj --urls "http://localhost:$BACKEND_PORT" > /tmp/tricon-backend.log 2>&1 &
    BACKEND_PID=$!
    echo "  Backend PID: $BACKEND_PID (logs: /tmp/tricon-backend.log)"
fi

# Start frontend
if [ "$frontend_in_use" = false ]; then
    echo ""
    echo "[2/2] Starting frontend on http://localhost:$FRONTEND_PORT ..."
    cd "$ROOT/src"
    npm run dev > /tmp/tricon-frontend.log 2>&1 &
    FRONTEND_PID=$!
    echo "  Frontend PID: $FRONTEND_PID (logs: /tmp/tricon-frontend.log)"
fi

# Wait for services to be ready
echo ""
echo "Waiting for services to become ready..."

backend_ready=false
frontend_ready=false

for i in $(seq 1 60); do
    if [ "$backend_ready" = false ] && [ "$backend_in_use" = false ]; then
        if curl -sf "http://localhost:$BACKEND_PORT/api/healthz" >/dev/null 2>&1; then
            backend_ready=true
            echo "  [OK] Backend is healthy on http://localhost:$BACKEND_PORT"
        fi
    fi

    if [ "$frontend_ready" = false ] && [ "$frontend_in_use" = false ]; then
        if curl -sf "http://localhost:$FRONTEND_PORT/" >/dev/null 2>&1; then
            frontend_ready=true
            echo "  [OK] Frontend is ready on http://localhost:$FRONTEND_PORT"
        fi
    fi

    if [ "$backend_ready" = true ] && [ "$frontend_ready" = true ]; then
        break
    fi

    sleep 1
done

echo ""
if [ "$backend_ready" = true ] && [ "$frontend_ready" = true ]; then
    echo "========================================"
    echo "  Tricon is running!"
    echo "  Frontend: http://localhost:$FRONTEND_PORT"
    echo "  Backend:  http://localhost:$BACKEND_PORT"
    echo "  Health:   http://localhost:$BACKEND_PORT/api/healthz"
    echo "========================================"
    echo "Press Ctrl+C to stop all services."
    # Wait forever
    while true; do sleep 1; done
else
    echo "========================================"
    echo "  Some services failed to start."
    [ "$backend_ready" = false ] && echo "  Backend: NOT READY on port $BACKEND_PORT"
    [ "$frontend_ready" = false ] && echo "  Frontend: NOT READY on port $FRONTEND_PORT"
    echo "========================================"
    echo "Check logs:"
    [ "$backend_in_use" = false ] && echo "  tail -f /tmp/tricon-backend.log"
    [ "$frontend_in_use" = false ] && echo "  tail -f /tmp/tricon-frontend.log"
    exit 1
fi
