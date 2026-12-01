# CyberWatch - Project Summary Document

**Project Location:** `C:\Users\91908\OneDrive\Desktop\Coder's Problems\cyberWatch`
**Date:** 2026-12-01
**Status:** ✅ Complete & Operational

---

## 1. What Was Done

### Project Overview
Built a full-stack real-time system monitoring and network security dashboard with:
- **Backend:** FastAPI (Python) with SQLite, WebSocket, ARP network scanning
- **Frontend:** React 18 + TypeScript + Vite + Tailwind CSS v4

### Core Components Delivered

| Component | Files | Description |
|-----------|-------|-------------|
| **Backend API** | 8 Python files | REST API + WebSocket server |
| **Frontend Dashboard** | 4 TypeScript/React files | Real-time monitoring UI |
| **Database** | SQLAlchemy models | SQLite with metrics, devices, alerts |
| **Network Scanner** | Scapy-based ARP scanner | Discovers devices on local network |
| **System Monitor** | psutil-based collector | CPU, Memory, Disk, Network metrics |
| **Alert System** | Threshold-based | Auto-generates security alerts |
| **Startup Scripts** | start.bat, start.sh | Cross-platform launchers |
| **Documentation** | README.md, this file | Complete project docs |

---

## 2. How It Was Done

### Architecture Decisions

```
┌─────────────────────────────────────────────────────────────┐
│                    CyberWatch Architecture                   │
├─────────────────────────────────────────────────────────────┤
│                                                              │
│  ┌──────────────┐     WebSocket      ┌──────────────┐      │
│  │   Frontend   │ ←─────────────────→ │   Backend    │      │
│  │  (React/TS)  │   Real-time updates │  (FastAPI)   │      │
│  └──────────────┘                     └──────┬───────┘      │
│                                               │              │
│                    ┌──────────────────────────┼──────────┐   │
│                    ▼                          ▼          ▼   │
│            ┌───────────────┐          ┌─────────────┐ ┌─────┐ │
│            │ SystemMonitor │          │NetworkScan  │ │ DB  │ │
│            │   (psutil)    │          │   (scapy)   │ │SQLite│ │
│            └───────────────┘          └─────────────┘ └─────┘ │
│                                                              │
└─────────────────────────────────────────────────────────────┘
```

### Backend Implementation (FastAPI)

**Core Modules:**
```
backend/app/
├── main.py                 # FastAPI app + lifespan management
├── core/
│   ├── config.py          # Pydantic Settings (env-based config)
│   └── database.py        # SQLAlchemy 2.0 async engine/session
├── models/
│   └── system.py          # SystemMetric, NetworkDevice, Alert
├── services/
│   ├── monitor.py         # SystemMonitor + NetworkScanner classes
│   └── websocket_manager.py # Connection manager with broadcast
└── api/
    └── routes.py          # REST endpoints + WebSocket handler
```

**Key Technical Choices:**
- **Async throughout:** SQLAlchemy 2.0 async, FastAPI async endpoints, asyncio monitoring loop
- **WebSocket Manager:** Thread-safe connection registry with broadcast to all clients
- **Background Monitoring:** Single async loop (2s interval) collecting metrics + scanning (every 60s)
- **Database:** SQLite with automatic schema creation on startup
- **Configuration:** Pydantic Settings from environment variables

### Frontend Implementation (React + Vite)

**Structure:**
```
frontend/src/
├── main.tsx           # Entry point, React 18 createRoot
├── App.tsx            # Main dashboard component
├── style.css          # Tailwind v4 imports + custom styles
```

**Dashboard Features:**
- **4 Metric Cards:** CPU, Memory, Disk, Network (real-time via WebSocket)
- **Device Table:** IP, MAC, Hostname, Vendor, Last Seen
- **Alerts Panel:** Type, Message, Timestamp, Acknowledge button
- **Connection Status:** Live indicator (🟢 Connected / 🔴 Disconnected)
- **Auto-reconnect:** Exponential backoff WebSocket reconnection

**Tailwind CSS v4 Migration:**
- Installed `@tailwindcss/postcss` plugin
- Updated `postcss.config.js` → `'@tailwindcss/postcss': {}`
- Updated `style.css` → `@import "tailwindcss";`

### Network Scanning Fix
**Problem:** Scapy on Windows requires WinPcap/Npcap for Layer 2 ARP packets
**Solution:** 
1. Removed `netifaces` dependency (not available on Windows)
2. Used `psutil.net_if_addrs()` for interface detection
3. User installed Npcap 1.80 with WinPcap compatibility mode
4. ARP scanning now works on 192.168.0.0/24

---

## 3. Vulnerabilities & Security Considerations

### ⚠️ Known Vulnerabilities

| Category | Risk | Description | Mitigation |
|----------|------|-------------|------------|
| **No Authentication** | HIGH | All API endpoints & WebSocket open | Add JWT/OAuth, restrict to localhost |
| **No Authorization** | HIGH | No role-based access control | Implement RBAC for admin/viewer roles |
| **HTTP Only** | MEDIUM | No TLS/SSL encryption | Use reverse proxy (nginx + certbot) |
| **CORS Wildcard** | MEDIUM | `BACKEND_CORS_ORIGINS` allows localhost only in dev | Restrict to specific domains in prod |
| **SQL Injection** | LOW | SQLAlchemy ORM prevents most, but raw queries possible | Use parameterized queries only |
| **WebSocket Hijacking** | MEDIUM | No origin validation on WS upgrade | Validate `Origin` header in WS handshake |
| **Admin Privileges** | HIGH | ARP scanning needs admin/root | Run scanner in isolated container |
| **Npcap Driver** | MEDIUM | Kernel-mode driver (NPF) installed | Keep Npcap updated, monitor advisories |
| **Alert Spam** | LOW | High-frequency alerts at threshold boundaries | Add hysteresis/cooldown periods |
| **Data Exposure** | MEDIUM | Network topology + device info exposed | Restrict network access, encrypt DB |

### 🔒 Recommended Production Hardening

```python
# 1. Add authentication middleware
from fastapi.security import HTTPBearer
security = HTTPBearer()

# 2. Enable HTTPS
# Use: uvicorn --ssl-keyfile=key.pem --ssl-certfile=cert.pem

# 3. Restrict CORS
BACKEND_CORS_ORIGINS=["https://yourdomain.com"]

# 4. WebSocket origin validation
@app.websocket("/ws/monitor")
async def ws_monitor(ws: WebSocket):
    origin = ws.headers.get("origin")
    if origin not in ALLOWED_ORIGINS:
        await ws.close(code=4003)
        return

# 5. Rate limiting
from slowapi import Limiter
limiter = Limiter(key_func=get_remote_address)

# 6. Secure headers
from fastapi.middleware.trustedhost import TrustedHostMiddleware
app.add_middleware(TrustedHostMiddleware, allowed_hosts=["yourdomain.com"])
```

### 🛡️ Network Scanner Specific Risks
- **ARP Spoofing Detection:** Tool could be used to detect MITM, but also maps network
- **Privilege Escalation:** Requires admin/root → run in dedicated service account
- **Broadcast Storms:** Aggressive scanning could impact network → rate limited to 60s intervals

---

## 4. How to Use It

### Quick Start (Windows)
```cmd
# Option 1: Double-click
start.bat

# Option 2: Command Prompt
start.bat
```

### Quick Start (Linux/macOS/Git Bash)
```bash
chmod +x start.sh  # First time only
./start.sh
```

### Manual Start (Any Platform)
```bash
# Terminal 1 - Backend
cd backend
python -m venv venv
# Windows:
.\venv\Scripts\activate
# Linux/macOS:
source venv/bin/activate
pip install -r requirements.txt
python -m uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload

# Terminal 2 - Frontend
cd frontend
npm install
npm run dev
```

### Access Points
| Service | URL | Purpose |
|---------|-----|---------|
| **Dashboard** | http://localhost:5173 | Main monitoring UI |
| **API Docs** | http://localhost:8000/docs | Swagger UI for testing |
| **Health Check** | http://localhost:8000/api/v1/health | Service status |
| **WebSocket** | ws://localhost:8000/api/v1/ws/monitor | Real-time data |

### Using the Dashboard

1. **Open http://localhost:5173** in browser
2. **Metrics Cards** update every 2 seconds (CPU, Memory, Disk, Network)
3. **Network Devices** table refreshes every 60 seconds (ARP scan)
4. **Alerts Panel** shows threshold violations (click ✓ to acknowledge)
5. **Connection Indicator** (top-right): 🟢 = Live, 🔴 = Disconnected

### API Usage Examples

```bash
# Current system metrics
curl http://localhost:8000/api/v1/metrics/current

# 1-hour history
curl http://localhost:8000/api/v1/metrics/history?hours=1

# Discovered devices
curl http://localhost:8000/api/v1/devices

# Recent alerts
curl http://localhost:8000/api/v1/alerts?limit=50

# Acknowledge alert
curl -X POST http://localhost:8000/api/v1/alerts/1/acknowledge
```

### WebSocket Client Example (JavaScript)
```javascript
const ws = new WebSocket('ws://localhost:8000/api/v1/ws/monitor');

ws.onmessage = (event) => {
    const msg = JSON.parse(event.data);
    switch(msg.type) {
        case 'metrics':
            updateDashboard(msg.payload);
            break;
        case 'devices':
            updateDeviceTable(msg.payload);
            break;
        case 'alert':
            showNotification(msg.payload);
            break;
    }
};
```

---

## 5. Features

### ✅ Implemented Features

#### System Monitoring
- [x] **CPU Usage** - Per-core and aggregate percentage
- [x] **Memory Usage** - RAM percentage, used/available bytes
- [x] **Disk Usage** - Root partition percentage, used/free space
- [x] **Network I/O** - Bytes sent/received per interval (delta)
- [x] **Configurable Interval** - Default 2 seconds (`MONITOR_INTERVAL`)

#### Network Device Discovery
- [x] **ARP Scanning** - Layer 2 discovery on local subnet
- [x] **Auto Network Detection** - Finds local CIDR via psutil
- [x] **Device Info** - IP, MAC, Hostname (reverse DNS), Vendor (OUI lookup)
- [x] **Periodic Scans** - Every 60 seconds (30 × 2s intervals)
- [x] **Device Persistence** - SQLite storage with first_seen/last_seen
- [x] **Vendor Identification** - Common OUI database (Apple, VMware, Microsoft, Raspberry Pi, etc.)

#### Alert System
- [x] **CPU Threshold** - Default 80% (`ALERT_CPU_THRESHOLD`)
- [x] **Memory Threshold** - Default 85% (`ALERT_MEMORY_THRESHOLD`)
- [x] **Disk Threshold** - Default 90% (`ALERT_DISK_THRESHOLD`)
- [x] **Alert Types** - `warning` (CPU, Memory), `error` (Disk)
- [x] **Database Storage** - All alerts persisted with timestamps
- [x] **Acknowledgment** - REST endpoint to mark alerts acknowledged
- [x] **Real-time Broadcast** - WebSocket push on alert creation

#### Data Storage
- [x] **SQLite Database** - File-based, zero-config
- [x] **SQLAlchemy 2.0 ORM** - Type-safe models, async support
- [x] **Auto Migration** - Tables created on startup
- [x] **Metrics History** - Queryable by time range
- [x] **Device Registry** - Persistent device inventory
- [x] **Alert Log** - Full audit trail

#### Real-time Communication
- [x] **WebSocket Server** - `/api/v1/ws/monitor`
- [x] **Connection Manager** - Thread-safe client registry
- [x] **Broadcast** - Metrics, devices, alerts to all clients
- [x] **Auto-reconnect** - Frontend exponential backoff
- [x] **Message Types** - `metrics`, `devices`, `alert`

#### Frontend Dashboard
- [x] **Responsive Layout** - Mobile to desktop
- [x] **Dark Mode Support** - CSS variables ready
- [x] **Live Metrics Cards** - Animated number updates
- [x] **Sortable Device Table** - IP, MAC, Hostname, Vendor, Last Seen
- [x] **Alert Panel** - Color-coded by severity, dismissible
- [x] **Connection Status** - Visual WebSocket state indicator
- [x] **Tailwind CSS v4** - Modern utility-first styling

#### Developer Experience
- [x] **Swagger/OpenAPI** - Auto-generated at `/docs`
- [x] **TypeScript Types** - Full type safety
- [x] **Hot Reload** - Vite (frontend) + Uvicorn (backend)
- [x] **Cross-platform Scripts** - `start.bat` / `start.sh`
- [x] **Configuration via Env** - Pydantic Settings

### ⚙️ Configuration Options

| Variable | Default | Description |
|----------|---------|-------------|
| `PROJECT_NAME` | CyberWatch | Application name |
| `VERSION` | 1.0.0 | API version |
| `MONITOR_INTERVAL` | 2 | Seconds between metric collection |
| `ALERT_CPU_THRESHOLD` | 80.0 | CPU % to trigger alert |
| `ALERT_MEMORY_THRESHOLD` | 85.0 | Memory % to trigger alert |
| `ALERT_DISK_THRESHOLD` | 90.0 | Disk % to trigger alert |
| `DATABASE_URL` | sqlite:///./cyberwatch.db | Database connection |
| `BACKEND_CORS_ORIGINS` | ["http://localhost:5173"] | Allowed origins |

### 📁 Project Structure

```
cyberWatch/
├── backend/
│   ├── app/
│   │   ├── api/routes.py
│   │   ├── core/config.py
│   │   ├── core/database.py
│   │   ├── models/system.py
│   │   ├── services/monitor.py
│   │   ├── services/websocket_manager.py
│   │   └── main.py
│   ├── venv/
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── App.tsx
│   │   ├── main.tsx
│   │   └── style.css
│   ├── index.html
│   ├── package.json
│   ├── tailwind.config.js
│   └── postcss.config.js
├── start.sh
├── start.bat
├── README.md
├── PROJECT_SUMMARY.md
└── DEVELOPMENT_LOG.md
```

---

## 6. Requirements

### Backend
- Python 3.10+
- Dependencies (in `requirements.txt`):
  - fastapi, uvicorn[standard]
  - sqlalchemy[asyncio]
  - psutil
  - scapy
  - pydantic[email], pydantic-settings
  - python-dotenv

### Frontend
- Node.js 18+
- npm 9+
- Dependencies (in `package.json`):
  - react, react-dom
  - typescript
  - vite
  - tailwindcss, @tailwindcss/postcss, autoprefixer

### System (for Network Scanning)
- **Windows:** Npcap 1.80+ with WinPcap API-compatible mode
- **Linux:** libpcap-dev, run as root or `setcap cap_net_raw+ep`
- **macOS:** libpcap, run as root

---

## 7. Troubleshooting

| Issue | Solution |
|-------|----------|
| `node` not found | Add `C:\Program Files\nodejs` to PATH |
| `No libpcap provider` | Install Npcap (Windows) / libpcap (Linux) |
| `winpcap not installed` | Run Npcap installer with `/winpcap_mode=yes` |
| WebSocket fails | Check CORS origins, firewall, port 8000 |
| Tailwind errors | Ensure `@tailwindcss/postcss` installed |
| Port 8000/5173 in use | Kill existing processes, check `netstat -ano` |

---

## 8. Future Enhancements (Roadmap)

- [ ] Unit/Integration tests (pytest, Vitest)
- [ ] Historical charts (Recharts/Chart.js)
- [ ] Authentication (JWT, OAuth2)
- [ ] Role-based access control
- [ ] Settings UI (threshold configuration)
- [ ] Docker containerization
- [ ] Prometheus/Grafana export
- [ ] Email/Slack alert notifications
- [ ] Multi-host monitoring (agent mode)
- [ ] Network topology visualization
- [ ] Vulnerability scanning integration
- [ ] Packet capture analysis

---

**Document Version:** 1.0  
**Last Updated:** 2026-12-01  
**Maintainer:** CyberWatch Development Team