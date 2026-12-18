"""List or fetch one public GGUF file, checking the Hub's LFS digest."""
import argparse
import hashlib
import json
import shutil
import tempfile
from pathlib import Path
from urllib.parse import quote
from urllib.request import urlopen


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("repository")
    parser.add_argument("filename", nargs="?")
    parser.add_argument("--directory", type=Path, default=Path(".smallcode/models"))
    args = parser.parse_args()
    repo = quote(args.repository)
    with urlopen(f"https://huggingface.co/api/models/{repo}?blobs=true", timeout=60) as response:
        info = json.load(response)
    files = {f["rfilename"]: f for f in info["siblings"] if f["rfilename"].lower().endswith(".gguf")}
    if not args.filename:
        for name, entry in files.items():
            print(entry.get("size"), name)
        return
    if args.filename not in files:
        parser.error("Choose an exact GGUF path from the listing")
    entry = files[args.filename]
    digest = entry.get("lfs", {}).get("sha256")
    if not digest:
        parser.error("Missing LFS SHA-256")
    args.directory.mkdir(parents=True, exist_ok=True)
    target = args.directory / Path(args.filename).name

    def verify(path):
        if path.stat().st_size != entry["size"]:
            raise ValueError(f"Size mismatch for {path}")
        with path.open("rb") as stream:
            if hashlib.file_digest(stream, "sha256").hexdigest() != digest:
                raise ValueError(f"SHA-256 mismatch for {path}")

    if target.exists():
        verify(target)
    else:
        url = f"https://huggingface.co/{repo}/resolve/{info['sha']}/{quote(args.filename)}"
        with tempfile.TemporaryDirectory(dir=args.directory) as tmp:
            part = Path(tmp) / "download"
            with urlopen(url, timeout=120) as response, part.open("wb") as out:
                shutil.copyfileobj(response, out, 1024 * 1024)
            verify(part)
            target.hardlink_to(part)
    print(target.resolve(), info["sha"], digest)


if __name__ == "__main__":
    main()
