from pathlib import Path
import re, unicodedata

def clean_text(text: str) -> str:
    text = unicodedata.normalize("NFC", text).replace("\\r\\n", "\\n").replace("\\r", "\\n")
    text = "".join(c for c in text if c in "\\n\\t" or unicodedata.category(c) not in {"Cc", "Cf"})
    lines = [re.sub(r"[ \\t]+", " ", line).strip() for line in text.split("\\n")]
    out, blank = [], False
    for line in lines:
        if not line:
            if not blank: out.append("")
            blank = True
        else:
            out.append(line); blank = False
    return "\\n".join(out).strip() + "\\n"

if __name__ == "__main__":
    src, dst = Path("raw_documents"), Path("cleaned_documents")
    dst.mkdir(exist_ok=True)
    for p in src.glob("*.txt"):
        (dst/p.name).write_text(clean_text(p.read_text(encoding="utf-8")), encoding="utf-8")
    print(f"Processed {len(list(src.glob('*.txt')))} documents.")
