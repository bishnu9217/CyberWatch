import { useEffect, useState } from 'react'

interface SystemMetrics {
  cpu_percent: number
  memory_percent: number
  disk_percent: number
  network_sent: number
  network_recv: number
  timestamp?: string
}

interface NetworkDevice {
  id: number
  ip: string
  mac: string
  hostname: string
  vendor: string
  first_seen?: string
  last_seen?: string
}

interface Alert {
  id: number | string
  type: 'warning' | 'error' | 'info'
  message: string
  timestamp: string
  acknowledged?: boolean
}

export default function App() {
  const [metrics, setMetrics] = useState<SystemMetrics | null>(null)
  const [devices, setDevices] = useState<NetworkDevice[]>([])
  const [alerts, setAlerts] = useState<Alert[]>([])
  const [connected, setConnected] = useState(false)
  const [activeTab, setActiveTab] = useState<'dashboard' | 'devices' | 'alerts' | 'terminal'>('dashboard')
  const [loading, setLoading] = useState(true)

  // Fetch initial data via REST API
  useEffect(() => {
    async function fetchInitialData() {
      try {
        const [metricsRes, devicesRes, alertsRes] = await Promise.all([
          fetch('http://localhost:8000/api/v1/metrics/current'),
          fetch('http://localhost:8000/api/v1/devices'),
          fetch('http://localhost:8000/api/v1/alerts?limit=50')
        ])

        if (metricsRes.ok) {
          const data = await metricsRes.json()
          setMetrics(data)
        }
        if (devicesRes.ok) {
          const data = await devicesRes.json()
          setDevices(data)
        }
        if (alertsRes.ok) {
          const data = await alertsRes.json()
          setAlerts(data)
        }
      } catch (err) {
        console.error('Failed to fetch initial REST data:', err)
      } finally {
        setLoading(false)
      }
    }

    fetchInitialData()
  }, [])

  // WebSocket Connection
  useEffect(() => {
    let ws: WebSocket | null = null
    let reconnectTimer: any

    function connect() {
      ws = new WebSocket('ws://localhost:8000/api/v1/ws/monitor')

      ws.onopen = () => {
        setConnected(true)
        console.log('CyberWatch SOC WebSocket connected')
      }

      ws.onclose = () => {
        setConnected(false)
        console.log('CyberWatch SOC WebSocket disconnected, reconnecting in 3s...')
        reconnectTimer = setTimeout(connect, 3000)
      }

      ws.onerror = (err) => {
        console.error('WebSocket error:', err)
        ws?.close()
      }

      ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data)
          if (data.type === 'metrics') {
            setMetrics(data.payload)
          } else if (data.type === 'devices') {
            setDevices(data.payload)
          } else if (data.type === 'alert') {
            setAlerts(prev => [data.payload, ...prev.slice(0, 99)] as Alert[])
          }
        } catch (e) {
          console.error('Failed to parse WS message:', e)
        }
      }
    }

    connect()

    return () => {
      if (ws) ws.close()
      clearTimeout(reconnectTimer)
    }
  }, [])

  const formatBytes = (bytes: number) => {
    if (!bytes || bytes === 0) return '0 B'
    const k = 1024
    const sizes = ['B', 'KB', 'MB', 'GB', 'TB']
    const i = Math.floor(Math.log(bytes) / Math.log(k))
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i]
  }

  const handleAcknowledge = async (id: number | string) => {
    try {
      const res = await fetch(`http://localhost:8000/api/v1/alerts/${id}/acknowledge`, {
        method: 'POST'
      })
      if (res.ok) {
        setAlerts(prev => prev.map((a: Alert) => a.id === id ? { ...a, acknowledged: true } : a))
      }
    } catch (e) {
      console.error('Failed to acknowledge alert:', e)
    }
  }

  const unackAlertsCount = alerts.filter(a => !a.acknowledged).length

  return (
    <div className="flex h-screen bg-slate-955 text-slate-100 font-sans overflow-hidden">
      {/* Sidebar */}
      <aside className="w-64 bg-slate-900 border-r border-slate-800 flex flex-col justify-between hidden md:flex">
        <div>
          {/* Logo / Brand */}
          <div className="flex items-center gap-3 px-6 h-16 border-b border-slate-800">
            <div className="w-9 h-9 rounded-lg bg-cyan-500/10 border border-cyan-500/30 flex items-center justify-center text-cyan-400">
              <ShieldIcon className="w-5 h-5" />
            </div>
            <div>
              <h1 className="font-bold text-slate-100 tracking-wide text-lg flex items-center gap-1.5">
                CyberWatch <span className="text-xs px-1.5 py-0.5 rounded bg-cyan-500/20 text-cyan-400 border border-cyan-500/30 font-mono">SOC</span>
              </h1>
              <p className="text-xs text-slate-400">Security Operations</p>
            </div>
          </div>

          {/* Navigation */}
          <nav className="p-4 space-y-1">
            <button
              onClick={() => setActiveTab('dashboard')}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium transition-colors ${
                activeTab === 'dashboard'
                  ? 'bg-cyan-500/10 text-cyan-400 border border-cyan-500/30 shadow-lg shadow-cyan-500/5'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
              }`}
            >
              <DashboardIcon className="w-4 h-4" />
              Live Dashboard
            </button>
            <button
              onClick={() => setActiveTab('devices')}
              className={`w-full flex items-center justify-between px-4 py-3 rounded-lg text-sm font-medium transition-colors ${
                activeTab === 'devices'
                  ? 'bg-cyan-500/10 text-cyan-400 border border-cyan-500/30 shadow-lg shadow-cyan-500/5'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
              }`}
            >
              <div className="flex items-center gap-3">
                <NetworkGridIcon className="w-4 h-4" />
                Network Devices
              </div>
              <span className="px-2 py-0.5 text-xs rounded-full bg-slate-800 text-slate-300 border border-slate-700">
                {devices.length}
              </span>
            </button>
            <button
              onClick={() => setActiveTab('alerts')}
              className={`w-full flex items-center justify-between px-4 py-3 rounded-lg text-sm font-medium transition-colors ${
                activeTab === 'alerts'
                  ? 'bg-cyan-500/10 text-cyan-400 border border-cyan-500/30 shadow-lg shadow-cyan-500/5'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
              }`}
            >
              <div className="flex items-center gap-3">
                <AlertBellIcon className="w-4 h-4" />
                Security Alerts
              </div>
              {unackAlertsCount > 0 && (
                <span className="px-2 py-0.5 text-xs rounded-full bg-red-500/20 text-red-400 border border-red-500/30 animate-pulse">
                  {unackAlertsCount}
                </span>
              )}
            </button>
            <button
              onClick={() => setActiveTab('terminal')}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium transition-colors ${
                activeTab === 'terminal'
                  ? 'bg-cyan-500/10 text-cyan-400 border border-cyan-500/30 shadow-lg shadow-cyan-500/5'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
              }`}
            >
              <TerminalIcon className="w-4 h-4" />
              API & System Docs
            </button>
          </nav>
        </div>

        {/* System Status Footer in Sidebar */}
        <div className="p-4 border-t border-slate-800 bg-slate-950/40">
          <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
            <span>WebSocket Status</span>
            <span className={`flex items-center gap-1.5 font-mono ${connected ? 'text-emerald-400' : 'text-rose-400'}`}>
              <span className={`w-2 h-2 rounded-full ${connected ? 'bg-emerald-500 animate-pulse' : 'bg-rose-500'}`}></span>
              {connected ? 'ONLINE' : 'OFFLINE'}
            </span>
          </div>
          <div className="text-[11px] text-slate-400 font-mono">
            <div>Target: localhost:8000</div>
            <div>Interval: 2.0s telemetry</div>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 bg-slate-950">
        {/* Top Navbar */}
        <header className="h-16 bg-slate-900 border-b border-slate-800 px-6 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-4">
            <h2 className="text-lg font-semibold text-slate-100 capitalize">
              {activeTab === 'dashboard' ? 'SOC Real-Time Telemetry' : activeTab}
            </h2>
          </div>

          <div className="flex items-center gap-4">
            {/* Connection Pill */}
            <div className={`hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-mono border ${
              connected
                ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
                : 'bg-rose-500/10 text-rose-400 border-rose-500/30'
            }`}>
              <span className={`w-2 h-2 rounded-full ${connected ? 'bg-emerald-400 animate-ping' : 'bg-rose-400'}`}></span>
              {connected ? 'WS Stream Active' : 'WS Reconnecting...'}
            </div>

            {/* Quick Stats Pill */}
            <div className="hidden lg:flex items-center gap-4 px-3 py-1.5 rounded-lg bg-slate-800/80 border border-slate-700/60 text-xs font-mono text-slate-300">
              <div>Devices: <span className="text-cyan-400 font-bold">{devices.length}</span></div>
              <div className="w-px h-3 bg-slate-700"></div>
              <div>Alerts: <span className="text-amber-400 font-bold">{unackAlertsCount}</span></div>
            </div>
          </div>
        </header>

        {/* Scrollable View Area */}
        <main className="flex-1 overflow-y-auto p-6 space-y-6">
          {activeTab === 'dashboard' && (
            <>
              {/* Metrics Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                <MetricCard
                  title="CPU Utilization"
                  value={metrics ? `${metrics.cpu_percent.toFixed(1)}%` : '0.0%'}
                  subtext={metrics && metrics.cpu_percent > 80 ? '⚠️ High Load' : 'Normal Operation'}
                  progress={metrics?.cpu_percent}
                  color="cyan"
                  icon={<CpuChipIcon className="w-6 h-6 text-cyan-400" />}
                  loading={loading}
                />
                <MetricCard
                  title="Memory (RAM)"
                  value={metrics ? `${metrics.memory_percent.toFixed(1)}%` : '0.0%'}
                  subtext={metrics && metrics.memory_percent > 85 ? '⚠️ High Memory' : 'Available & Stable'}
                  progress={metrics?.memory_percent}
                  color="indigo"
                  icon={<ServerIcon className="w-6 h-6 text-indigo-400" />}
                  loading={loading}
                />
                <MetricCard
                  title="Disk Storage (/)"
                  value={metrics ? `${metrics.disk_percent.toFixed(1)}%` : '0.0%'}
                  subtext={metrics && metrics.disk_percent > 90 ? '🚨 Critical Disk' : 'Healthy Partitions'}
                  progress={metrics?.disk_percent}
                  color="amber"
                  icon={<HardDriveIcon className="w-6 h-6 text-amber-400" />}
                  loading={loading}
                />
                <MetricCard
                  title="Network Transfer"
                  value={metrics ? `↑ ${formatBytes(metrics.network_sent)}/s` : '0 B/s'}
                  subtext={metrics ? `↓ ${formatBytes(metrics.network_recv)}/s received` : 'Awaiting packets'}
                  color="emerald"
                  icon={<ActivityIcon className="w-6 h-6 text-emerald-400" />}
                  loading={loading}
                />
              </div>

              {/* Devices & Alerts Grid */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Network Devices Table (2 columns on lg) */}
                <div className="lg:col-span-2 bg-slate-900 border border-slate-800 rounded-xl p-6 shadow-xl flex flex-col">
                  <div className="flex items-center justify-between mb-5">
                    <div>
                      <h3 className="text-base font-semibold text-slate-100 flex items-center gap-2">
                        <NetworkGridIcon className="w-5 h-5 text-cyan-400" />
                        Discovered Network Devices
                      </h3>
                      <p className="text-xs text-slate-400 mt-0.5">ARP table scanner active on local subnet</p>
                    </div>
                    <button
                      onClick={() => setActiveTab('devices')}
                      className="text-xs text-cyan-400 hover:text-cyan-300 font-medium"
                    >
                      View All ({devices.length}) →
                    </button>
                  </div>

                  <div className="overflow-x-auto flex-1">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-slate-800 text-xs font-semibold text-slate-400 uppercase tracking-wider">
                          <th className="pb-3 px-3">IP Address</th>
                          <th className="pb-3 px-3">Hostname</th>
                          <th className="pb-3 px-3">MAC Address</th>
                          <th className="pb-3 px-3">Vendor</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/60 text-sm font-mono">
                        {devices.length > 0 ? (
                          devices.slice(0, 5).map((device) => (
                            <tr key={device.id || device.ip} className="hover:bg-slate-800/40 transition-colors">
                              <td className="py-3 px-3 text-cyan-400 font-semibold">{device.ip}</td>
                              <td className="py-3 px-3 text-slate-200 font-sans">{device.hostname || 'Unknown'}</td>
                              <td className="py-3 px-3 text-slate-400 text-xs">{device.mac}</td>
                              <td className="py-3 px-3">
                                <span className="px-2 py-0.5 text-xs rounded bg-slate-800 text-slate-300 border border-slate-700 font-sans">
                                  {device.vendor || 'Unknown'}
                                </span>
                              </td>
                            </tr>
                          ))
                        ) : (
                          <tr>
                            <td colSpan={4} className="py-8 text-center text-slate-500 font-sans">
                              {loading ? 'Scanning network...' : 'No devices discovered yet. Ensure Npcap is installed.'}
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Recent Alerts Panel (1 column on lg) */}
                <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 shadow-xl flex flex-col">
                  <div className="flex items-center justify-between mb-5">
                    <div>
                      <h3 className="text-base font-semibold text-slate-100 flex items-center gap-2">
                        <AlertBellIcon className="w-5 h-5 text-amber-400" />
                        Security Alerts
                      </h3>
                      <p className="text-xs text-slate-400 mt-0.5">Threshold violation logs</p>
                    </div>
                    <span className="px-2 py-0.5 text-xs rounded-full bg-slate-800 text-slate-300 font-mono">
                      {unackAlertsCount} unack
                    </span>
                  </div>

                  <div className="space-y-3 overflow-y-auto max-h-[320px] pr-1">
                    {alerts.length > 0 ? (
                      alerts.slice(0, 6).map((alert) => (
                        <div
                          key={alert.id}
                          className={`p-3 rounded-lg border text-xs flex flex-col gap-2 transition-all ${
                            alert.acknowledged
                              ? 'bg-slate-900/40 border-slate-800 opacity-60'
                              : alert.type === 'error'
                              ? 'bg-rose-500/10 border-rose-500/30 text-rose-200 shadow-lg shadow-rose-500/5'
                              : 'bg-amber-500/10 border-amber-500/30 text-amber-200 shadow-lg shadow-amber-500/5'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="font-medium">{alert.message}</div>
                            {!alert.acknowledged && (
                              <button
                                onClick={() => handleAcknowledge(alert.id)}
                                className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 text-[10px] uppercase font-bold tracking-wider shrink-0 transition-colors border border-slate-700"
                              >
                                Ack
                              </button>
                            )}
                          </div>
                          <div className="text-[10px] text-slate-400 font-mono flex items-center justify-between">
                            <span>{alert.timestamp ? new Date(alert.timestamp).toLocaleTimeString() : ''}</span>
                            <span className="uppercase font-bold">{alert.type}</span>
                          </div>
                        </div>
                      ))
                    ) : (
                      <div className="py-12 text-center text-slate-500 text-sm">
                        No active security alerts. System is operating normally.
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </>
          )}

          {activeTab === 'devices' && (
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 shadow-xl">
              <div className="flex items-center justify-between mb-6">
                <div>
                  <h3 className="text-lg font-semibold text-slate-100 flex items-center gap-2">
                    <NetworkGridIcon className="w-5 h-5 text-cyan-400" />
                    All Discovered Network Devices ({devices.length})
                  </h3>
                  <p className="text-xs text-slate-400 mt-1">Full ARP table discovered on local network via Scapy scanner</p>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-800 text-xs font-semibold text-slate-400 uppercase tracking-wider">
                      <th className="pb-3 px-4">IP Address</th>
                      <th className="pb-3 px-4">Hostname</th>
                      <th className="pb-3 px-4">MAC Address</th>
                      <th className="pb-3 px-4">Vendor</th>
                      <th className="pb-3 px-4">First Seen</th>
                      <th className="pb-3 px-4">Last Seen</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60 text-sm font-mono">
                    {devices.length > 0 ? (
                      devices.map((device) => (
                        <tr key={device.id || device.ip} className="hover:bg-slate-800/40 transition-colors">
                          <td className="py-3.5 px-4 text-cyan-400 font-semibold">{device.ip}</td>
                          <td className="py-3.5 px-4 text-slate-200 font-sans">{device.hostname || 'Unknown'}</td>
                          <td className="py-3.5 px-4 text-slate-400 text-xs">{device.mac}</td>
                          <td className="py-3.5 px-4">
                            <span className="px-2 py-0.5 text-xs rounded bg-slate-800 text-slate-300 border border-slate-700 font-sans">
                              {device.vendor || 'Unknown'}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 text-slate-400 text-xs">{device.first_seen ? new Date(device.first_seen).toLocaleTimeString() : '-'}</td>
                          <td className="py-3.5 px-4 text-slate-400 text-xs">{device.last_seen ? new Date(device.last_seen).toLocaleTimeString() : '-'}</td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan={6} className="py-12 text-center text-slate-500 font-sans">
                          No devices discovered yet.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {activeTab === 'alerts' && (
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 shadow-xl">
              <div className="flex items-center justify-between mb-6">
                <div>
                  <h3 className="text-lg font-semibold text-slate-100 flex items-center gap-2">
                    <AlertBellIcon className="w-5 h-5 text-amber-400" />
                    Security & System Alerts Audit Log ({alerts.length})
                  </h3>
                  <p className="text-xs text-slate-400 mt-1">Threshold breaches and system warnings logged by backend monitor</p>
                </div>
              </div>

              <div className="space-y-3">
                {alerts.length > 0 ? (
                  alerts.map((alert) => (
                    <div
                      key={alert.id}
                      className={`p-4 rounded-xl border text-sm flex items-start justify-between gap-4 transition-all ${
                        alert.acknowledged
                          ? 'bg-slate-900/40 border-slate-800 opacity-60'
                          : alert.type === 'error'
                          ? 'bg-rose-500/10 border-rose-500/30 text-rose-200'
                          : 'bg-amber-500/10 border-amber-500/30 text-amber-200'
                      }`}
                    >
                      <div className="space-y-1">
                        <div className="font-semibold flex items-center gap-2">
                          <span className={`w-2 h-2 rounded-full ${alert.type === 'error' ? 'bg-rose-400' : 'bg-amber-400'}`}></span>
                          {alert.message}
                        </div>
                        <div className="text-xs text-slate-400 font-mono">
                          Timestamp: {alert.timestamp ? new Date(alert.timestamp.replace('Z', '')).toLocaleString() : ''} | Severity: {alert.type.toUpperCase()}
                        </div>
                      </div>
                      <div>
                        {alert.acknowledged ? (
                          <span className="px-3 py-1 rounded bg-slate-800 text-slate-400 text-xs font-bold uppercase tracking-wider border border-slate-700">
                            Acknowledged
                          </span>
                        ) : (
                          <button
                            onClick={() => handleAcknowledge(alert.id)}
                            className="px-4 py-1.5 rounded bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs uppercase tracking-wider transition-colors shadow-lg shadow-cyan-500/20"
                          >
                            Acknowledge
                          </button>
                        )}
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="py-16 text-center text-slate-500">
                    No security alerts recorded.
                  </div>
                )}
              </div>
            </div>
          )}

          {activeTab === 'terminal' && (
            <div className="space-y-6">
              <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 shadow-xl">
                <h3 className="text-lg font-semibold text-slate-100 mb-2 flex items-center gap-2">
                  <TerminalIcon className="w-5 h-5 text-cyan-400" />
                  API Endpoints & Integration Guide
                </h3>
                <p className="text-sm text-slate-400 mb-6">CyberWatch backend provides standard REST and WebSocket endpoints for SOC integrations.</p>

                <div className="space-y-4 font-mono text-xs">
                  <div className="p-4 rounded-lg bg-slate-950 border border-slate-800">
                    <div className="text-cyan-400 font-bold mb-1">GET /api/v1/health</div>
                    <div className="text-slate-400 mb-2">Check backend service status</div>
                    <div className="text-slate-300 bg-slate-900 p-2 rounded">curl http://localhost:8000/api/v1/health</div>
                  </div>

                  <div className="p-4 rounded-lg bg-slate-950 border border-slate-800">
                    <div className="text-cyan-400 font-bold mb-1">GET /api/v1/metrics/current</div>
                    <div className="text-slate-400 mb-2">Fetch latest CPU, RAM, Disk, and Network telemetry</div>
                    <div className="text-slate-300 bg-slate-900 p-2 rounded">curl http://localhost:8000/api/v1/metrics/current</div>
                  </div>

                  <div className="p-4 rounded-lg bg-slate-950 border border-slate-800">
                    <div className="text-cyan-400 font-bold mb-1">GET /api/v1/devices</div>
                    <div className="text-slate-400 mb-2">Retrieve all discovered network devices via ARP scanning</div>
                    <div className="text-slate-300 bg-slate-900 p-2 rounded">curl http://localhost:8000/api/v1/devices</div>
                  </div>

                  <div className="p-4 rounded-lg bg-slate-950 border border-slate-800">
                    <div className="text-cyan-400 font-bold mb-1">WS /api/v1/ws/monitor</div>
                    <div className="text-slate-400 mb-2">Real-time telemetry stream broadcasting metrics, devices, and alerts</div>
                    <div className="text-slate-300 bg-slate-900 p-2 rounded">ws://localhost:8000/api/v1/ws/monitor</div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  )
}

// Subcomponents
function MetricCard({
  title,
  value,
  subtext,
  progress,
  color,
  icon,
  loading
}: {
  title: string
  value: string
  subtext: string
  progress?: number
  color: 'cyan' | 'indigo' | 'amber' | 'emerald'
  icon?: React.ReactNode
  loading?: boolean
}) {
  const borderColors = {
    cyan: 'border-cyan-500/20 bg-cyan-500/5 hover:border-cyan-500/40',
    indigo: 'border-indigo-500/20 bg-indigo-500/5 hover:border-indigo-500/40',
    amber: 'border-amber-500/20 bg-amber-500/5 hover:border-amber-500/40',
    emerald: 'border-emerald-500/20 bg-emerald-500/5 hover:border-emerald-500/40',
  }

  const barColors = {
    cyan: 'bg-cyan-500 shadow-lg shadow-cyan-500/50',
    indigo: 'bg-indigo-500 shadow-lg shadow-indigo-500/50',
    amber: 'bg-amber-500 shadow-lg shadow-amber-500/50',
    emerald: 'bg-emerald-500 shadow-lg shadow-emerald-500/50',
  }

  return (
    <div className={`bg-slate-900 border ${borderColors[color]} rounded-xl p-5 shadow-xl transition-all flex flex-col justify-between`}>
      <div className="flex items-start justify-between mb-4">
        <div>
          <p className="text-xs font-medium text-slate-400 uppercase tracking-wider mb-1">{title}</p>
          <h4 className="text-2xl font-bold font-mono text-slate-100">
            {loading ? <span className="animate-pulse text-slate-600">--</span> : value}
          </h4>
        </div>
        {icon && (
          <div className="w-12 h-12 rounded-xl bg-slate-800/80 border border-slate-700/60 flex items-center justify-center">
            {icon}
          </div>
        )}
      </div>

      <div>
        {progress !== undefined && (
          <div className="w-full bg-slate-800 h-2 rounded-full overflow-hidden mb-3">
            <div
              className={`h-full rounded-full transition-all duration-500 ${barColors[color]}`}
              style={{ width: `${Math.min(Math.max(progress, 0), 100)}%` }}
            ></div>
          </div>
        )}
        <p className="text-xs text-slate-400 font-medium">{subtext}</p>
      </div>
    </div>
  )
}

// Icons
function ShieldIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
    </svg>
  )
}

function DashboardIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z" />
    </svg>
  )
}

function NetworkGridIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 3v2m6-2v2M9 19v2m6-2v2M5 9H3m2 6H3m18-6h-2m2 6h-2M7 19h10a2 2 0 002-2V7a2 2 0 00-2-2H7a2 2 0 00-2 2v10a2 2 0 002 2zM9 9h6v6H9V9z" />
    </svg>
  )
}

function AlertBellIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
    </svg>
  )
}

function TerminalIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 9l3 3-3 3m5 0h3M5 20h14a2 2 0 002-2V6a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
    </svg>
  )
}

function CpuChipIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 3v2m6-2v2M9 19v2m6-2v2M5 9H3m2 6H3m18-6h-2m2 6h-2M7 19h10a2 2 0 002-2V7a2 2 0 00-2-2H7a2 2 0 00-2 2v10a2 2 0 002 2zM9 9h6v6H9V9z" />
    </svg>
  )
}

function ServerIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 12h14M5 12a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v4a2 2 0 01-2 2M5 12a2 2 0 00-2 2v4a2 2 0 002 2h14a2 2 0 002-2v-4a2 2 0 00-2-2m-2-4h.01M17 16h.01" />
    </svg>
  )
}

function HardDriveIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 7v4a2 2 0 002 2h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2zM3 7H1M3 7h18M9 13v4m4-4v4m4-4v4" />
    </svg>
  )
}

function ActivityIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
    </svg>
  )
}