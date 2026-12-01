from fastapi import APIRouter, Depends, WebSocket, WebSocketDisconnect, HTTPException, Query
from sqlalchemy.orm import Session
from sqlalchemy import desc, func
from typing import List, Optional
from datetime import datetime, timedelta

from app.core.config import settings
from app.core.database import get_db
from app.models.system import SystemMetric, NetworkDevice, Alert
from app.services.websocket_manager import websocket_manager

router = APIRouter(prefix=settings.API_V1_STR)


@router.get("/health")
async def health_check():
    return {"status": "ok", "service": "CyberWatch"}


@router.get("/metrics/current")
async def get_current_metrics(db: Session = Depends(get_db)):
    """Get latest system metrics"""
    metric = db.query(SystemMetric).order_by(desc(SystemMetric.timestamp)).first()
    if not metric:
        raise HTTPException(status_code=404, detail="No metrics available")
    return {
        "cpu_percent": metric.cpu_percent,
        "memory_percent": metric.memory_percent,
        "disk_percent": metric.disk_percent,
        "network_sent": metric.network_sent,
        "network_recv": metric.network_recv,
        "timestamp": metric.timestamp.isoformat() if metric.timestamp else None,
    }


@router.get("/metrics/history")
async def get_metrics_history(
    hours: int = Query(1, ge=1, le=168),
    db: Session = Depends(get_db)
):
    """Get metrics history for the last N hours"""
    since = datetime.utcnow() - timedelta(hours=hours)
    metrics = db.query(SystemMetric).filter(
        SystemMetric.timestamp >= since
    ).order_by(SystemMetric.timestamp).all()

    return [
        {
            "cpu_percent": m.cpu_percent,
            "memory_percent": m.memory_percent,
            "disk_percent": m.disk_percent,
            "network_sent": m.network_sent,
            "network_recv": m.network_recv,
            "timestamp": m.timestamp.isoformat() if m.timestamp else None,
        }
        for m in metrics
    ]


@router.get("/devices")
async def get_devices(db: Session = Depends(get_db)):
    """Get all discovered network devices"""
    devices = db.query(NetworkDevice).order_by(desc(NetworkDevice.last_seen)).all()
    return [
        {
            "id": d.id,
            "ip": d.ip,
            "mac": d.mac,
            "hostname": d.hostname,
            "vendor": d.vendor,
            "first_seen": d.first_seen.isoformat() if d.first_seen else None,
            "last_seen": d.last_seen.isoformat() if d.last_seen else None,
        }
        for d in devices
    ]


@router.get("/alerts")
async def get_alerts(
    limit: int = Query(50, ge=1, le=200),
    unacknowledged_only: bool = False,
    db: Session = Depends(get_db)
):
    """Get recent alerts"""
    query = db.query(Alert).order_by(desc(Alert.timestamp))
    if unacknowledged_only:
        query = query.filter(Alert.acknowledged == 0)
    alerts = query.limit(limit).all()

    return [
        {
            "id": a.id,
            "type": a.type,
            "message": a.message,
            "timestamp": a.timestamp.isoformat() if a.timestamp else None,
            "acknowledged": bool(a.acknowledged),
        }
        for a in alerts
    ]


@router.post("/alerts/{alert_id}/acknowledge")
async def acknowledge_alert(alert_id: int, db: Session = Depends(get_db)):
    """Acknowledge an alert"""
    alert = db.query(Alert).filter(Alert.id == alert_id).first()
    if not alert:
        raise HTTPException(status_code=404, detail="Alert not found")
    alert.acknowledged = 1
    db.commit()
    return {"status": "acknowledged"}


@router.websocket("/ws/monitor")
async def websocket_monitor(websocket: WebSocket):
    """WebSocket endpoint for real-time monitoring"""
    await websocket_manager.connect(websocket)
    try:
        while True:
            # Keep connection alive - client can send ping
            data = await websocket.receive_text()
            # Echo back for heartbeat
            await websocket.send_text(data)
    except WebSocketDisconnect:
        websocket_manager.disconnect(websocket)
    except Exception as e:
        logger.error(f"WebSocket error: {e}")
        websocket_manager.disconnect(websocket)


# Import logger at the end to avoid circular import
import logging
logger = logging.getLogger(__name__)