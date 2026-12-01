#!/bin/bash
# CyberWatch Startup Script

set -e

echo "========================================="
echo "   CyberWatch - System Monitor Dashboard"
echo "========================================="
echo ""

# Get the project root directory
PROJECT_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BACKEND_DIR="$PROJECT_ROOT/backend"
FRONTEND_DIR="$PROJECT_ROOT/frontend"

# Check if we're in Git Bash or similar on Windows
if [[ "$OSTYPE" == "msys" ]] || [[ "$OSTYPE" == "cygwin" ]] || [[ -n "$WINDIR" ]]; then
    PYTHON="$BACKEND_DIR/venv/Scripts/python.exe"
    UVICORN="$BACKEND_DIR/venv/Scripts/uvicorn.exe"
    NPM="npm"
else
    PYTHON="$BACKEND_DIR/venv/bin/python"
    UVICORN="$BACKEND_DIR/venv/bin/uvicorn"
    NPM="npm"
fi

# Function to check if a command exists
command_exists() {
    command -v "$1" >/dev/null 2>&1
}

# Check dependencies
echo "Checking dependencies..."

if [ ! -f "$PYTHON" ]; then
    echo "ERROR: Python virtual environment not found at $PYTHON"
    echo "Run: cd backend && python -m venv venv && ./venv/Scripts/pip install -r requirements.txt"
    exit 1
fi

if ! command_exists node; then
    # Try to find node in common Windows locations
    if [ -f "/c/Program Files/nodejs/node.exe" ]; then
        export PATH="/c/Program Files/nodejs:$PATH"
    elif [ -f "/c/Program Files/nodejs/node" ]; then
        export PATH="/c/Program Files/nodejs:$PATH"
    else
        echo "ERROR: Node.js not found in PATH"
        exit 1
    fi
fi

if ! command_exists npm; then
    echo "ERROR: npm not found"
    exit 1
fi

echo "Dependencies OK"
echo ""

# Start backend
echo "Starting backend server on http://localhost:8000..."
cd "$BACKEND_DIR"
"$PYTHON" -m uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload &
BACKEND_PID=$!

# Give backend time to start
sleep 3

# Start frontend
echo "Starting frontend dev server on http://localhost:5173..."
cd "$FRONTEND_DIR"
$NPM run dev &
FRONTEND_PID=$!

echo ""
echo "========================================="
echo "   CyberWatch is running!"
echo "========================================="
echo ""
echo "Backend API:  http://localhost:8000"
echo "API Docs:     http://localhost:8000/docs"
echo "Frontend:     http://localhost:5173"
echo "WebSocket:    ws://localhost:8000/api/v1/ws/monitor"
echo ""
echo "Press Ctrl+C to stop all servers"
echo ""

# Trap Ctrl+C to kill both processes
trap "echo 'Stopping servers...'; kill $BACKEND_PID $FRONTEND_PID 2>/dev/null; exit 0" INT

# Wait for both processes
wait $BACKEND_PID $FRONTEND_PID