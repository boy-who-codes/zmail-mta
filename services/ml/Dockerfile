FROM python:3.11-slim

WORKDIR /app

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    ML_ENABLE_TRANSFORMERS=true \
    ML_SPAM_MODEL=mrm8488/bert-tiny-finetuned-sms-spam-detection \
    ML_INTENT_MODEL=typeform/distilbert-base-uncased-mnli

COPY requirements.txt .
RUN pip install --no-cache-dir --index-url https://download.pytorch.org/whl/cpu torch==2.5.1 && \
    pip install --no-cache-dir -r requirements.txt

COPY app.py .

EXPOSE 8090
CMD ["uvicorn", "app:app", "--host", "0.0.0.0", "--port", "8090"]
