from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from routes import audit, simulation, arbitration, charter, gate, dataset_scan, data_fetch
from dotenv import load_dotenv

load_dotenv()

app = FastAPI(title="Justicia API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://localhost:3001", "http://localhost:3002", "https://your-frontend.vercel.app"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(audit.router, prefix="/audit")
app.include_router(simulation.router, prefix="/simulation")
app.include_router(arbitration.router, prefix="/arbitration")
app.include_router(charter.router, prefix="/charter")
app.include_router(gate.router, prefix="/gate")
app.include_router(dataset_scan.router, prefix="/dataset")
app.include_router(data_fetch.router, prefix="/data")


@app.get("/")
async def root():
    return {"status": "Justicia API running", "version": "1.0.0"}
