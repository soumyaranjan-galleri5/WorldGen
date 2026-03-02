from pydantic_settings import BaseSettings
from typing import List

class Settings(BaseSettings):
    APP_TITLE: str = "WorldGen API"
    APP_VERSION: str = "1.0"
    DATABASE_URL: str = "postgresql://localhost:5432/worldgen"
    S3_URL_ENDPOINT: str = ""
    S3_URL_TOKEN: str = ""
    S3_API_KEY: str = ""
    DEVICE: str = "cuda"
    LOW_VRAM: bool = False
    CORS_ORIGINS: List[str] = ["*"] # Change this
    HF_TOKEN: str = ""

    class Config:
        env_file = ".env"

settings = Settings()
