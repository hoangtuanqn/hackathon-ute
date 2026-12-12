"""PII detectors, loaded in-process: seal-pii (default) or our own tagger. Heavy libraries are imported lazily so the server starts fast."""

import re
import threading
from functools import lru_cache
from pathlib import Path

SEAL_REPO = "flowops-vn/seal-pii"  # pretrained Vietnamese GLiNER, Apache-2.0
SEAL_DIR = Path(__file__).resolve().parents[1] / "models" / "seal-pii"  # used when the files were downloaded by hand
# the labels it was trained on; those mapped to None are asked for so they absorb amounts and phones, then dropped
SEAL_LABELS = {
    "person": "NAME", "street address": "ADDRESS", "bank account number": "BANK_ACCOUNT", "order code": "ORDER_ID", "tax code": "TAX_CODE", "organization": "MEDICAL_FACILITY",
    **dict.fromkeys(["phone number", "national id number", "vehicle license plate", "money amount", "email", "gps coordinates"]),
}
# of the organizations the model finds, only places of care say something about a person's health
MEDICAL = re.compile(r"(?i)\b(?:bệnh viện|benh vien|bv|phòng khám|phong kham|phòng mạch|trung tâm y tế|trạm y tế|nha khoa)\b")
WINDOW, OVERLAP = 180, 40  # words; the model silently ignores what is past its length limit
_loading = threading.Lock()
# seal-pii leaves order numbers alone on purpose: capitals and at least 3 digits, such as SPX0493827161, DH-99812 or #240118XYZ
ORDER_CODE = re.compile(r"(?<![\w#-])#?(?=[A-Z0-9-]*[A-Z])(?=(?:[A-Z-]*\d){3})[A-Z0-9][A-Z0-9-]{4,}[A-Z0-9](?![\w-])")


def spans(offsets: list[tuple[int, int]], tags: list[str], text: str) -> list[tuple[int, int, str]]:
    """Turn per-token BIO tags into (start, end, type) spans over the original text."""
    out: list[list] = []
    open_ = False
    for (s, e), tag in zip(offsets, tags):
        if s == e:  # special token
            continue
        if tag == "O":
            open_ = False
            continue
        prefix, kind = tag.split("-", 1)
        if open_ and prefix == "I" and out[-1][2] == kind:
            out[-1][1] = e
        elif out and out[-1][2] == kind and s <= out[-1][1]:  # sub-word pieces of one word
            out[-1][1] = max(out[-1][1], e)
            open_ = True
        else:
            out.append([s, e, kind])
            open_ = True
    found = []
    for s, e, kind in out:
        value = text[s:e]
        s += len(value) - len(value.lstrip(" \n\t.,;:"))
        e -= len(value) - len(value.rstrip(" \n\t.,;:"))
        if e > s:
            found.append((s, e, kind))
    return found


@lru_cache(maxsize=1)
def _load(path: str):
    import torch
    from transformers import AutoModelForTokenClassification, AutoTokenizer

    device = "cuda" if torch.cuda.is_available() else "cpu"
    return AutoTokenizer.from_pretrained(path), AutoModelForTokenClassification.from_pretrained(path).to(device).eval(), device


def tag(path: str, text: str) -> list[tuple[int, int, str]]:
    import torch

    tokenizer, model, device = _load(path)
    enc = tokenizer(text, return_offsets_mapping=True, return_overflowing_tokens=True, truncation=True, max_length=256, stride=64, padding=True, return_tensors="pt")
    offsets = enc.pop("offset_mapping").tolist()
    enc.pop("overflow_to_sample_mapping", None)
    with torch.inference_mode():
        ids = model(**enc.to(device)).logits.argmax(-1).tolist()
    found: set[tuple[int, int, str]] = set()
    for window_offsets, window_ids in zip(offsets, ids):  # overlapping windows may repeat a span; Shield merges overlaps
        found.update(spans(window_offsets, [model.config.id2label[i] for i in window_ids], text))
    return sorted(found)


def windows(text: str):
    """(offset, part) pieces of at most WINDOW words, overlapping so that a value on a boundary is seen whole."""
    words = [m.span() for m in re.finditer(r"\S+", text)]
    for i in range(0, len(words), WINDOW - OVERLAP):
        part = words[i : i + WINDOW]
        yield part[0][0], text[part[0][0] : part[-1][1]]
        if i + WINDOW >= len(words):
            return


@lru_cache(maxsize=1)
def _download_and_load():
    import torch
    from gliner import GLiNER
    from huggingface_hub import snapshot_download

    if (SEAL_DIR / "pytorch_model.bin").is_file():
        return GLiNER.from_pretrained(str(SEAL_DIR)).to("cuda" if torch.cuda.is_available() else "cpu").eval()
    skip = ["onnx/*", "slim/*"]  # browser builds, several GB we do not use
    try:
        path = snapshot_download(SEAL_REPO, ignore_patterns=skip, local_files_only=True)
        return GLiNER.from_pretrained(path, local_files_only=True).to("cuda" if torch.cuda.is_available() else "cpu").eval()
    except (OSError, ValueError):  # not downloaded yet, or only partly
        path = snapshot_download(SEAL_REPO, ignore_patterns=skip)
        return GLiNER.from_pretrained(path).to("cuda" if torch.cuda.is_available() else "cpu").eval()


def load_seal():
    with _loading:  # the startup preload and the first request must not load it twice
        return _download_and_load()


def order_codes(text: str) -> list[tuple[int, int, str]]:
    return [(m.start(), m.end(), "ORDER_ID") for m in ORDER_CODE.finditer(text)]


def join_addresses(text: str, spans: list[tuple[int, int, str]]) -> list[tuple[int, int, str]]:
    """The model scores short spans, so a long address arrives in pieces; join those that only punctuation separates."""
    out: list[tuple[int, int, str]] = []
    for s, e, kind in sorted(spans):
        if out and kind == "ADDRESS" == out[-1][2] and re.fullmatch(r"[\s,;–-]*", text[out[-1][1] : s]):
            out[-1] = (out[-1][0], max(out[-1][1], e), kind)
        else:
            out.append((s, e, kind))
    return out


def tag_seal(text: str, model=None, threshold: float = 0.5) -> list[tuple[int, int, str]]:
    model = model or load_seal()
    found: set[tuple[int, int, str]] = set()
    for at, part in windows(text):
        for e in model.predict_entities(part, list(SEAL_LABELS), threshold=threshold):
            kind = SEAL_LABELS[e["label"]]
            if kind == "MEDICAL_FACILITY" and not MEDICAL.search(part[e["start"] : e["end"]]):
                continue
            if kind:
                found.add((at + e["start"], at + e["end"], kind))
    found.update(order_codes(text))
    return join_addresses(text, list(found))
