from pydantic import BaseModel, Field
from typing import Optional, List, Dict
from enum import Enum

class WorldGenRequest(BaseModel):
    url: str = Field(..., max_length=2048)
    prompt: str = Field(..., min_length=1, max_length=2000)
    mode: str = Field("t2s", pattern=r"^(t2s|i2s)$")
    use_sharp: bool = False
    inpaint_bg: bool = False
    resolution: int = Field(1600, ge=256, le=4096)
    low_vram: Optional[bool] = None

class PanoRequest(BaseModel):
    url: str = Field(..., max_length=2048)
    use_sharp: bool = False
    low_vram: Optional[bool] = None

class WorldGenBatchRequest(BaseModel):
    items: List[WorldGenRequest] = Field(..., min_length=1, max_length=20)

class WorldGenResponse(BaseModel):
    splat_url: str

class JobStatus(str, Enum):
    PENDING = "pending"
    PROCESSING = "processing"
    DONE = "done"
    FAILED = "failed"

class ItemResult(BaseModel):
    index: int
    item_id: str
    status: str
    splat_url: Optional[str] = None
    error: Optional[str] = None

class Job(BaseModel):
    job_id: str
    status: JobStatus = JobStatus.PENDING
    total: int
    items: Dict[str, ItemResult] = {}
    results: List[Dict] = []
