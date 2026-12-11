"""FastAPI application: every route from contracts/api.md, plus /field for Problem 3 mode."""
from __future__ import annotations

import json
import math
from pathlib import Path
from typing import Annotated, Optional

from fastapi import FastAPI, File, Form, Request, UploadFile
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse, Response
from pydantic import BaseModel, Field, ValidationError

from .audio import AudioFileError, read_clip, render, test_signal, to_pcm16_wav_bytes, to_wav_bytes
from .catalog import from_answers, load_catalog
from .models import Analysis, FieldPoint, Overrides, Point, RoomSpec, SolutionStep, VerificationPreset
from .physics import analyze, field_curve, field_point
from .solution import problem3_steps
from .verification import presets

app = FastAPI(title="Sada", version="0.2.0")


@app.exception_handler(ValueError)
async def _value_error(request: Request, exc: ValueError) -> JSONResponse:
    return JSONResponse(status_code=422, content={"detail": str(exc), "field": None})


@app.exception_handler(RequestValidationError)
async def _request_error(request: Request, exc: RequestValidationError) -> JSONResponse:
    e = exc.errors()[0]
    field = ".".join(str(p) for p in e["loc"][1:]) or None
    return JSONResponse(status_code=422, content={"detail": f"{field}: {e['msg']}" if field else e["msg"], "field": field})


@app.exception_handler(AudioFileError)
async def _audio_file_error(request: Request, exc: AudioFileError) -> JSONResponse:
    return JSONResponse(status_code=400, content={"detail": str(exc), "field": None})


@app.get("/api/health")
async def health() -> dict:
    return {"status": "ok"}


@app.get("/api/catalog")
async def get_catalog() -> dict:
    return load_catalog()


class FromAnswersRequest(BaseModel):
    answers: dict[str, str]
    overrides: Optional[Overrides] = None


@app.post("/api/rooms/from-answers")
async def rooms_from_answers(req: FromAnswersRequest) -> RoomSpec:
    ov = req.overrides.model_dump(exclude_none=True) if req.overrides else {}
    return from_answers(req.answers, ov)


class AnalyzeRequest(BaseModel):
    room: RoomSpec
    listener: Optional[Point] = None


@app.post("/api/analyze")
def analyze_room(req: AnalyzeRequest) -> Analysis:
    return analyze(req.room, req.listener)


@app.post("/api/render")
def render_clip(clip: Annotated[UploadFile, File()], request: Annotated[str, Form()]) -> Response:
    try:
        req = AnalyzeRequest.model_validate(json.loads(request))
    except (json.JSONDecodeError, ValidationError) as exc:
        raise ValueError(f"Invalid render request: {exc}") from exc
    if req.listener is None:
        raise ValueError("Choose a listener point first.")
    a = analyze(req.room, req.listener)
    dry, trimmed = read_clip(clip.file.read())
    wet, peak, rir_s = render(dry, a.listener.distance, req.room.q, a.room_constant, a.t60)
    wav, pcm_scale = to_pcm16_wav_bytes(wet)
    return Response(
        content=wav, media_type="audio/wav",
        headers={
            "X-Sada-Peak": f"{peak:.6f}", "X-Sada-Rir-Seconds": f"{rir_s:.3f}",
            "X-Sada-Trimmed": "true" if trimmed else "false",
            "X-Sada-PCM-Scale": f"{pcm_scale:.12g}",
            "X-Sada-Readout": a.listener.model_dump_json(),
            "Access-Control-Expose-Headers": "X-Sada-Peak, X-Sada-Rir-Seconds, X-Sada-Trimmed, X-Sada-PCM-Scale, X-Sada-Readout",
        },
    )


@app.get("/api/test-signal")
def get_test_signal() -> Response:
    return Response(content=to_wav_bytes(test_signal()), media_type="audio/wav")


@app.get("/api/verification")
def get_verification() -> list[VerificationPreset]:
    return presets()


class FieldRequest(BaseModel):
    lw: float = Field(ge=50, le=130)
    q: float = Field(gt=0, le=8)
    R: float = Field(gt=0, le=1e6)
    r: float = Field(gt=0, le=500)
    r_max: float = Field(default=30.0, gt=0.5, le=500)


class FieldResponse(BaseModel):
    point: FieldPoint
    critical_distance: float
    curve: list[FieldPoint]
    solution: list[SolutionStep]


@app.post("/api/field")
def field(req: FieldRequest) -> FieldResponse:
    """Problem 3 mode: SPL from L_W, Q and a room constant R entered directly (no geometry)."""
    pt = field_point(req.lw, req.q, req.R, req.r)
    return FieldResponse(
        point=pt, critical_distance=math.sqrt(req.q * req.R / (16 * math.pi)),
        curve=field_curve(req.lw, req.q, req.R, max(req.r_max, req.r)),
        solution=problem3_steps(req.lw, req.q, req.R, req.r, pt.total),
    )


_API_METHODS = ["GET", "HEAD", "POST", "PUT", "PATCH", "DELETE", "OPTIONS", "TRACE", "CONNECT"]


@app.api_route("/api", methods=_API_METHODS, include_in_schema=False)
@app.api_route("/api/{api_path:path}", methods=_API_METHODS, include_in_schema=False)
async def _unknown_api_route(request: Request, api_path: str = "") -> JSONResponse:
    # Preserve FastAPI's normal 405 behavior for a known endpoint called with
    # the wrong method, while ensuring unknown paths never reach the SPA.
    allowed: set[str] = set()
    for route in app.routes:
        if getattr(route, "endpoint", None) is _unknown_api_route:
            continue
        if getattr(route, "path", None) == request.url.path:
            allowed.update(getattr(route, "methods", None) or ())
    if allowed:
        return JSONResponse(
            status_code=405,
            content={"detail": "Method Not Allowed"},
            headers={"Allow": ", ".join(sorted(allowed))},
        )
    return JSONResponse(status_code=404, content={"detail": "Not Found"})


_frontend_dist = Path(__file__).resolve().parents[2] / "frontend" / "dist"
if _frontend_dist.is_dir():
    app.frontend("/", directory=str(_frontend_dist), fallback="index.html")
