"""Fine-tune xlm-roberta-base to tag Vietnamese PII, then score it on the hand-written test.txt.

GPU: pip install torch --index-url https://download.pytorch.org/whl/cu126
     pip install transformers sentencepiece protobuf
Run from the repo root: ai/.venv/Scripts/python.exe ai/train/train.py
"""

import json
import random
import sys
import time
from pathlib import Path

import torch
from transformers import AutoModelForTokenClassification, AutoTokenizer, get_linear_schedule_with_warmup

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from app.ner import tag  # noqa: E402
from gen_data import LABELS, parse, sample  # noqa: E402

BASE = "xlm-roberta-base"
OUT = Path(__file__).resolve().parents[1] / "models" / "pii-ner"
TAGS = ["O"] + [f"{p}-{label}" for label in LABELS for p in "BI"]
N_TRAIN, EPOCHS, BATCH = 12_000, 3, 16


def encode(tokenizer, line: str):
    text, gold = parse(line)
    enc = tokenizer(text, return_offsets_mapping=True, truncation=True, max_length=256)
    labels, previous = [], None
    for s, e in enc.pop("offset_mapping"):
        if s == e:
            labels.append(-100)
            continue
        hit = next((g for g in gold if s < g[1] and e > g[0]), None)
        labels.append(0 if hit is None else TAGS.index(("I-" if hit == previous else "B-") + hit[2]))
        previous = hit
    return {**enc, "labels": labels}


def score(path: str) -> dict:
    """Exact span match on the hand-written sentences; "covered" counts sensitive characters that were masked at all."""
    tp = fp = fn = hit_chars = all_chars = 0
    misses = []
    lines = (Path(__file__).parent / "test.txt").read_text(encoding="utf-8").splitlines()
    started = time.perf_counter()
    for line in filter(None, lines):
        text, gold = parse(line)
        found = tag(path, text)
        tp += len(set(found) & set(gold))
        fp += len(set(found) - set(gold))
        fn += len(set(gold) - set(found))
        masked = {i for s, e, _ in found for i in range(s, e)}
        secret = {i for s, e, _ in gold for i in range(s, e)}
        hit_chars += len(masked & secret)
        all_chars += len(secret)
        if set(found) != set(gold):
            misses.append({"text": text, "expected": [(text[s:e], k) for s, e, k in gold], "got": [(text[s:e], k) for s, e, k in found]})
    precision, recall = tp / max(tp + fp, 1), tp / max(tp + fn, 1)
    return {
        "sentences": len(lines),
        "precision": round(precision, 3),
        "recall": round(recall, 3),
        "f1": round(2 * precision * recall / max(precision + recall, 1e-9), 3),
        "covered": round(hit_chars / max(all_chars, 1), 3),
        "ms_per_sentence": round((time.perf_counter() - started) * 1000 / max(len(lines), 1), 1),
        "misses": misses,
    }


def main():
    random.seed(7)
    torch.manual_seed(7)
    device = "cuda" if torch.cuda.is_available() else "cpu"
    tokenizer = AutoTokenizer.from_pretrained(BASE)
    model = AutoModelForTokenClassification.from_pretrained(BASE, num_labels=len(TAGS), id2label=dict(enumerate(TAGS)), label2id={t: i for i, t in enumerate(TAGS)}).to(device)
    model.roberta.embeddings.word_embeddings.weight.requires_grad = False  # 250k rows: their optimizer state does not fit 4 GB

    data = [encode(tokenizer, sample()) for _ in range(N_TRAIN)]
    steps = EPOCHS * (len(data) // BATCH)
    optimizer = torch.optim.AdamW([p for p in model.parameters() if p.requires_grad], lr=5e-5, weight_decay=0.01)
    schedule = get_linear_schedule_with_warmup(optimizer, steps // 10, steps)
    scaler = torch.amp.GradScaler(device, enabled=device == "cuda")

    model.train()
    step = 0
    for epoch in range(EPOCHS):
        random.shuffle(data)
        for i in range(0, len(data) - BATCH + 1, BATCH):
            rows = data[i : i + BATCH]
            width = max(len(r["input_ids"]) for r in rows)
            batch = {
                key: torch.tensor([r[key] + [fill] * (width - len(r[key])) for r in rows], device=device)
                for key, fill in [("input_ids", tokenizer.pad_token_id), ("attention_mask", 0), ("labels", -100)]
            }
            with torch.autocast(device, dtype=torch.float16, enabled=device == "cuda"):
                loss = model(**batch).loss
            scaler.scale(loss).backward()
            scaler.step(optimizer)
            scaler.update()
            schedule.step()
            optimizer.zero_grad()
            step += 1
            if step % 100 == 0:
                print(f"epoch {epoch + 1} step {step}/{steps} loss {loss.item():.4f}", flush=True)

    OUT.mkdir(parents=True, exist_ok=True)
    model.save_pretrained(OUT)
    tokenizer.save_pretrained(OUT)
    report = score(str(OUT))
    (Path(__file__).parent / "report.json").write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
    print(json.dumps(report, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
