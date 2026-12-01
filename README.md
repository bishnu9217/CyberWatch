# CyberWatch

Real-time system monitoring and network security dashboard built with FastAPI (backend) and React + TypeScript + Vite + Tailwind CSS (frontend).

## Features

- **Real-time System Metrics**: CPU, Memory, Disk, and Network usage updated via WebSocket
- **Network Device Discovery**: ARP scanning to detect devices on local network
- **Security Alerts**: Automatic alerts for high CPU, memory, and disk usage
- **Historical Data**: SQLite database storing metrics history
- **Modern Dashboard**: Clean, responsive UI with dark mode support

## Tech Stack

### Backend
- **FastAPI** - Modern, fast web framework for building APIs
- **SQLAlchemy** - SQL toolkit and ORM
- **SQLite** - Lightweight database
- **psutil** - Cross-platform system monitoring
- **scapy** - Network packet manipulation (ARP scanning)
- **WebSockets** - Real-time bidirectional communication
- **Uvicorn** - ASGI server

### Frontend
- **React 18** - UI library
- **TypeScript** - Type-safe JavaScript
- **Vite** - Fast build tool and dev server
- **Tailwind CSS** - Utility-first CSS framework

## Project Structure

```
cyberWatch/
├── backend/
│   ├── app/
│   │   ├── api/
│   │   │   └── routes.py          # API endpoints & WebSocket
│   │   ├── core/
│   │   │   ├── config.py          # Settings & configuration
│   │   │   └── database.py        # Database setup
│   │   ├── models/
│   │   │   └── system.py          # SQLAlchemy models
│   │   ├── services/
│   │   │   ├── monitor.py         # System monitoring logic
│   │   │   └── websocket_manager.py # WebSocket connection management
│   │   └── main.py                # FastAPI application entry point
│   ├── venv/                      # Python virtual environment
│   └── requirements.txt           # Python dependencies
├── frontend/
│   ├── src/
│   │   ├── App.tsx                # Main React component
│   │   ├── main.tsx               # Entry point
│   │   └── style.css              # Tailwind imports
│   ├── index.html
│   ├── package.json
│   ├── tailwind.config.js
│   └── postcss.config.js
├── start.sh                       # Linux/macOS/Git Bash startup script
├── start.bat                      # Windows startup script
└── DEVELOPMENT_LOG.md             # Development progress log
```

## Quick Start

### Prerequisites
- Python 3.10+
- Node.js 18+
- Git (optional)

### Windows
```cmd
# Double-click start.bat or run from command prompt
start.bat
```

### Linux/macOS/Git Bash
```bash
# Make script executable (first time only)
chmod +x start.sh

# Run startup script
./start.sh
```

### Manual Start

**Backend:**
```bash
cd backend
python -m venv venv
# Windows:
.\venv\Scripts\activate
# Linux/macOS:
source venv/bin/activate
pip install -r requirements.txt
python -m uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```

**Frontend:**
```bash
cd frontend
npm install
npm run dev
```

## Access Points

| Service | URL |
|---------|-----|
| Frontend Dashboard | http://localhost:5173 |
| Backend API | http://localhost:8000 |
| API Documentation (Swagger) | http://localhost:8000/docs |
| WebSocket Endpoint | ws://localhost:8000/api/v1/ws/monitor |

## API Endpoints

### System Metrics
- `GET /api/v1/health` - Health check
- `GET /api/v1/metrics/current` - Latest system metrics
- `GET /api/v1/metrics/history?hours=1` - Metrics history (default 1 hour)

### Network Devices
- `GET /api/v1/devices` - List all discovered devices

### Alerts
- `GET /api/v1/alerts?limit=50&unacknowledged_only=false` - Recent alerts
- `POST /api/v1/alerts/{alert_id}/acknowledge` - Acknowledge an alert

### WebSocket
- `WS /api/v1/ws/monitor` - Real-time updates
  - Message types: `metrics`, `devices`, `alert`

## Configuration

Backend configuration via environment variables or `.env` file in `backend/`:

```env
PROJECT_NAME=CyberWatch
VERSION=1.0.0
MONITOR_INTERVAL=2
ALERT_CPU_THRESHOLD=80.0
ALERT_MEMORY_THRESHOLD=85.0
ALERT_DISK_THRESHOLD=90.0
DATABASE_URL=sqlite:///./cyberwatch.db
BACKEND_CORS_ORIGINS=["http://localhost:5173","http://localhost:3000"]
```

## Known Limitations

1. **Windows ARP Scanning**: Scapy's ARP scanning requires WinPcap/Npcap installed on Windows. Without it, network device discovery may not work.
2. **Admin Privileges**: Network scanning may require administrator/root privileges on some systems.
3. **Memory Alerts**: The default memory threshold (85%) may trigger frequently on systems with high memory usage.

## Development

### Running Tests
```bash
# Backend tests
cd backend
./venv/Scripts/pytest  # Windows
./venv/bin/pytest      # Linux/macOS
```

### Building Frontend for Production
```bash
cd frontend
npm run build
# Output in frontend/dist/
```

## License

MIT License - feel free to use for personal or commercial projects.

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Submit a pull request