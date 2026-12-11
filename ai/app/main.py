from dotenv import load_dotenv
from fastapi import FastAPI
from pydantic import BaseModel

load_dotenv()
app = FastAPI()


class ChatIn(BaseModel):
    message: str


@app.get("/health")
def health():
    return {"ok": True}


@app.post("/chat")
def chat(body: ChatIn):
    # TODO: thay bằng gọi model thật (xem .agents/skills/ai-service)
    return {"reply": f"echo: {body.message}"}
