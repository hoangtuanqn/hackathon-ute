FROM python:3.12-slim
WORKDIR /app
# CPU wheel: the default one pulls several GB of CUDA libraries
RUN pip install --no-cache-dir torch --index-url https://download.pytorch.org/whl/cpu
COPY ai/requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY ai/app app
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
