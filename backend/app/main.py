import asyncio
import logging
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from app.core.config import settings
from app.core.database import init_db, get_db
from app.api.routes import router as api_router
from app.services.monitor import monitor_loop
from app.services.websocket_manager import websocket_manager

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s - %(name)s - %(levelname)s - %(message)s"
)
logger = logging.getLogger(__name__)

# Global monitor task
monitor_task = None


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Application lifespan manager"""
    global monitor_task

    # Startup
    logger.info("Starting CyberWatch...")
    init_db()
    logger.info("Database initialized")

    # Get DB session for monitor
    db = next(get_db())

    # Start monitoring loop
    monitor_task = asyncio.create_task(monitor_loop(db, websocket_manager))
    logger.info("Monitoring loop started")

    yield

    # Shutdown
    logger.info("Shutting down CyberWatch...")
    if monitor_task:
        monitor_task.cancel()
        try:
            await monitor_task
        except asyncio.CancelledError:
            pass
    logger.info("CyberWatch stopped")


app = FastAPI(
    title=settings.PROJECT_NAME,
    version=settings.VERSION,
    description="Real-time system monitoring and network security dashboard",
    lifespan=lifespan,
)

# CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.BACKEND_CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Include API routes
app.include_router(api_router)

# Mount static files for frontend (if built)
try:
    app.mount("/", StaticFiles(directory="../../frontend/dist", html=True), name="frontend")
except RuntimeError:
    pass  # Frontend not built yet


@app.get("/")
async def root():
    return {
        "message": "CyberWatch API",
        "version": settings.VERSION,
        "docs": "/docs",
        "health": f"{settings.API_V1_STR}/health"
    }