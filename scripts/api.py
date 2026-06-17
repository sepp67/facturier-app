#!/usr/bin/env python3
# -*- coding: utf-8 -*-

import json
import shutil
import uuid
from pathlib import Path

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

BASE_DIR = Path(__file__).resolve().parent
PROJECT_ROOT = BASE_DIR.parent.parent

APP_DIR = BASE_DIR.parent / "app"
DATA_DIR = Path("/tmp/facturier")

DATA_DIR.mkdir(parents=True, exist_ok=True)

from generate_facturx_from_json import generate_all_from_json  # noqa: E402


class InvoicePayload(BaseModel):
    document: dict
    seller: dict
    buyer: dict
    lines: list
    legal_notes: list | None = None
    payment: dict | None = None


app = FastAPI(title="Facturier Demo API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

if APP_DIR.exists():
    app.mount("/app", StaticFiles(directory=str(APP_DIR), html=True), name="app")


@app.get("/health")
def health():
    return {"status": "ok"}


@app.get("/api")
def api_root():
    return JSONResponse(
        {
            "message": "Facturier Demo API",
            "app_url": "/app/",
            "health": "/health",
            "generate_facturx": "/api/generate-facturx",
        }
    )


@app.post("/api/generate-facturx")
def api_generate_facturx(payload: InvoicePayload):
    try:
        invoice_number = payload.document.get("invoice_number", "").strip() or "invoice"
        safe_invoice_number = "".join(
            ch for ch in invoice_number if ch.isalnum() or ch in ("-", "_")
        ) or "invoice"

        job_id = uuid.uuid4().hex[:8]
        work_dir = DATA_DIR / f"{safe_invoice_number}_{job_id}"
        work_dir.mkdir(parents=True, exist_ok=True)

        json_path = work_dir / f"{safe_invoice_number}.json"
        with json_path.open("w", encoding="utf-8") as f:
            json.dump(payload.model_dump(), f, ensure_ascii=False, indent=2)

        paths = generate_all_from_json(json_path, work_dir)
        facturx_pdf = paths["facturx_pdf"]

        if not facturx_pdf.exists():
            raise RuntimeError("Le fichier Factur-X n'a pas été généré.")

        final_pdf = work_dir / f"{safe_invoice_number}_facturx.pdf"
        if facturx_pdf != final_pdf:
            shutil.copy2(facturx_pdf, final_pdf)

        return FileResponse(
            path=str(final_pdf),
            media_type="application/pdf",
            filename=final_pdf.name,
        )

    except Exception as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
