from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

app = FastAPI(
    title="DANTOWN SMART POS",
    description="Advanced Business Management System",
    version="1.0.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173"
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.get("/")
def home():
    return {
        "system": "Dantown Smart POS",
        "status": "online",
        "message": "Welcome to Dantown"
    }

@app.get("/api/health")
def health():
    return {
        "status": "healthy"
    }