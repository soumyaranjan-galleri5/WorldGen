from sqlalchemy import Column, String, Integer, Enum, ForeignKey, DateTime
from sqlalchemy.orm import relationship
from datetime import datetime, timezone
from src.database import Base

def _utcnow():
    return datetime.now(timezone.utc)

class JobModel(Base):
    __tablename__ = "jobs"

    job_id = Column(String, primary_key=True)
    status = Column(Enum("pending", "processing", "done", "failed", name="job_status"), default="pending")
    total = Column(Integer, nullable=False)
    created_at = Column(DateTime, default=_utcnow)
    updated_at = Column(DateTime, default=_utcnow, onupdate=_utcnow)

    items = relationship("ItemModel", back_populates="job", cascade="all, delete-orphan")

class ItemModel(Base):
    __tablename__ = "items"

    item_id = Column(String, primary_key=True)
    job_id = Column(String, ForeignKey("jobs.job_id"), nullable=False)
    index = Column(Integer, nullable=False)
    status = Column(String, nullable=False, default="pending")
    splat_url = Column(String, nullable=True)
    error = Column(String, nullable=True)
    created_at = Column(DateTime, default=_utcnow)

    job = relationship("JobModel", back_populates="items")
