import psutil
import socket
import asyncio
import json
import logging
from typing import Dict, List, Optional
from datetime import datetime
from scapy.all import ARP, Ether, srp
from scapy.layers.l2 import getmacbyip
import ipaddress

from app.core.config import settings
from app.models.system import SystemMetric, NetworkDevice, Alert
from sqlalchemy.orm import Session

logger = logging.getLogger(__name__)


class SystemMonitor:
    def __init__(self, db: Session):
        self.db = db
        self.last_network_io = psutil.net_io_counters()
        self.running = False

    def get_system_metrics(self) -> Dict:
        """Collect current system metrics"""
        cpu_percent = psutil.cpu_percent(interval=0.1)
        memory = psutil.virtual_memory()
        disk = psutil.disk_usage('/')

        current_network = psutil.net_io_counters()
        network_sent = current_network.bytes_sent - self.last_network_io.bytes_sent
        network_recv = current_network.bytes_recv - self.last_network_io.bytes_recv
        self.last_network_io = current_network

        return {
            "cpu_percent": cpu_percent,
            "memory_percent": memory.percent,
            "disk_percent": (disk.used / disk.total) * 100,
            "network_sent": network_sent,
            "network_recv": network_recv,
        }

    def check_alerts(self, metrics: Dict) -> List[Dict]:
        """Check if any metrics exceed thresholds and create alerts"""
        alerts = []

        if metrics["cpu_percent"] > settings.ALERT_CPU_THRESHOLD:
            alerts.append({
                "type": "warning",
                "message": f"High CPU usage: {metrics['cpu_percent']:.1f}%"
            })

        if metrics["memory_percent"] > settings.ALERT_MEMORY_THRESHOLD:
            alerts.append({
                "type": "warning",
                "message": f"High memory usage: {metrics['memory_percent']:.1f}%"
            })

        if metrics["disk_percent"] > settings.ALERT_DISK_THRESHOLD:
            alerts.append({
                "type": "error",
                "message": f"Critical disk usage: {metrics['disk_percent']:.1f}%"
            })

        return alerts

    def save_metrics(self, metrics: Dict) -> SystemMetric:
        """Save metrics to database"""
        db_metric = SystemMetric(
            cpu_percent=metrics["cpu_percent"],
            memory_percent=metrics["memory_percent"],
            disk_percent=metrics["disk_percent"],
            network_sent=metrics["network_sent"],
            network_recv=metrics["network_recv"],
        )
        self.db.add(db_metric)
        self.db.commit()
        self.db.refresh(db_metric)
        return db_metric

    def save_alerts(self, alerts: List[Dict]):
        """Save alerts to database"""
        for alert in alerts:
            db_alert = Alert(
                type=alert["type"],
                message=alert["message"],
            )
            self.db.add(db_alert)
        self.db.commit()


class NetworkScanner:
    def __init__(self, db: Session):
        self.db = db

    def get_local_network(self) -> str:
        """Get local network CIDR"""
        try:
            # Get network interfaces using psutil
            interfaces = psutil.net_if_addrs()
            stats = psutil.net_if_stats()

            # Find first active non-loopback interface with IPv4
            for interface_name, addrs in interfaces.items():
                if interface_name in stats and stats[interface_name].isup:
                    for addr in addrs:
                        if addr.family == socket.AF_INET and not addr.address.startswith('127.'):
                            ip = addr.address
                            netmask = addr.netmask
                            network = ipaddress.IPv4Network(f"{ip}/{netmask}", strict=False)
                            return str(network)

            logger.warning("No suitable network interface found")
            # Fallback to common local network
            return "192.168.1.0/24"
        except Exception as e:
            logger.warning(f"Could not determine local network: {e}")
            return "192.168.1.0/24"

    def scan_network(self) -> List[Dict]:
        """Scan local network for devices using ARP"""
        devices = []
        try:
            network = self.get_local_network()
            logger.info(f"Scanning network: {network}")

            # Create ARP request
            arp = ARP(pdst=network)
            ether = Ether(dst="ff:ff:ff:ff:ff:ff")
            packet = ether / arp

            # Send and receive
            result = srp(packet, timeout=3, verbose=0)[0]

            for sent, received in result:
                device = {
                    "ip": received.psrc,
                    "mac": received.hwsrc,
                    "hostname": self.get_hostname(received.psrc),
                    "vendor": self.get_vendor(received.hwsrc),
                }
                devices.append(device)
                self.save_or_update_device(device)

        except Exception as e:
            logger.error(f"Network scan failed: {e}")

        return devices

    def get_hostname(self, ip: str) -> Optional[str]:
        """Try to resolve hostname"""
        try:
            return socket.gethostbyaddr(ip)[0]
        except:
            return None

    def get_vendor(self, mac: str) -> Optional[str]:
        """Get vendor from MAC address (OUI lookup)"""
        # Simple OUI lookup - in production use a proper database
        oui_database = {
            "00:50:56": "VMware",
            "00:0c:29": "VMware",
            "00:1c:14": "VMware",
            "00:15:5d": "Microsoft",
            "00:03:ff": "Microsoft",
            "00:1d:d8": "Apple",
            "00:23:df": "Apple",
            "00:1e:52": "Apple",
            "28:cf:e9": "Apple",
            "3c:07:54": "Apple",
            "a4:5e:60": "Apple",
            "dc:a6:32": "Raspberry Pi",
            "b8:27:eb": "Raspberry Pi",
            "dc:a6:32": "Raspberry Pi",
        }
        oui = mac[:8].upper().replace(":", "")
        for key, value in oui_database.items():
            if mac.upper().startswith(key.upper()):
                return value
        return "Unknown"

    def save_or_update_device(self, device: Dict):
        """Save or update network device in database"""
        existing = self.db.query(NetworkDevice).filter(NetworkDevice.ip == device["ip"]).first()

        if existing:
            existing.mac = device["mac"]
            existing.hostname = device["hostname"]
            existing.vendor = device["vendor"]
            existing.last_seen = datetime.utcnow()
        else:
            new_device = NetworkDevice(
                ip=device["ip"],
                mac=device["mac"],
                hostname=device["hostname"],
                vendor=device["vendor"],
            )
            self.db.add(new_device)

        self.db.commit()


async def monitor_loop(db: Session, websocket_manager):
    """Main monitoring loop"""
    monitor = SystemMonitor(db)
    scanner = NetworkScanner(db)
    scan_counter = 0

    while True:
        try:
            # Collect metrics
            metrics = monitor.get_system_metrics()

            # Check for alerts
            alerts = monitor.check_alerts(metrics)

            # Save to database
            monitor.save_metrics(metrics)
            if alerts:
                monitor.save_alerts(alerts)

            # Broadcast metrics via WebSocket
            await websocket_manager.broadcast({
                "type": "metrics",
                "payload": metrics
            })

            # Broadcast alerts
            for alert in alerts:
                alert_data = {
                    "id": f"alert_{datetime.utcnow().timestamp()}",
                    "type": alert["type"],
                    "message": alert["message"],
                    "timestamp": datetime.utcnow().isoformat()
                }
                await websocket_manager.broadcast({
                    "type": "alert",
                    "payload": alert_data
                })

            # Scan network every 30 cycles (60 seconds with 2s interval)
            scan_counter += 1
            if scan_counter >= 30:
                scan_counter = 0
                devices = scanner.scan_network()
                await websocket_manager.broadcast({
                    "type": "devices",
                    "payload": devices
                })

        except Exception as e:
            logger.error(f"Monitor loop error: {e}")

        await asyncio.sleep(settings.MONITOR_INTERVAL)