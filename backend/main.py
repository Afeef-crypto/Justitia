import os
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from routes import audit, simulation, arbitration, charter, gate
from dotenv import load_dotenv

load_dotenv()
#
app = FastAPI(title="Justicia API", version="1.0.0")

_extra = os.getenv("ALLOWED_ORIGINS", "")
origins = [
    "http://localhost:3000",
    "http://localhost:3001",
    "http://localhost:3002",
    *[o.strip() for o in _extra.split(",") if o.strip()],
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(audit.router, prefix="/audit")
app.include_router(simulation.router, prefix="/simulation")
app.include_router(arbitration.router, prefix="/arbitration")
app.include_router(charter.router, prefix="/charter")
app.include_router(gate.router, prefix="/gate")


@app.get("/")
async def root():
    return {"status": "Justicia API running", "version": "1.0.0"}
