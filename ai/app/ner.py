"""Our fine-tuned PII tagger, loaded in-process. torch is imported lazily so the server starts without it."""

from functools import lru_cache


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
