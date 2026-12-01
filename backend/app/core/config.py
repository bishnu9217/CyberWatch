from pydantic_settings import BaseSettings
from typing import List


class Settings(BaseSettings):
    PROJECT_NAME: str = "CyberWatch"
    VERSION: str = "1.0.0"
    API_V1_STR: str = "/api/v1"

    # CORS
    BACKEND_CORS_ORIGINS: List[str] = [
        "http://localhost:5173",
        "http://localhost:3000",
        "http://127.0.0.1:5173",
        "http://127.0.0.1:3000",
    ]

    # Monitoring
    MONITOR_INTERVAL: int = 2  # seconds
    ALERT_CPU_THRESHOLD: float = 80.0
    ALERT_MEMORY_THRESHOLD: float = 85.0
    ALERT_DISK_THRESHOLD: float = 90.0

    # Database
    DATABASE_URL: str = "sqlite:///./cyberwatch.db"

    class Config:
        case_sensitive = True
        env_file = ".env"


settings = Settings()