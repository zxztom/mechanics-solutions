"""Rebuild web chunks/manifest from the self-contained published offline.html.

Usage: python tools/build_reader.py
The shell (index.html) is edited normally. Only its JSON catalog is regenerated.
Each classic data script also works from file:// without a server or module fetch.
"""
import base64
import gzip
import hashlib
import json
import pathlib
import re
import struct
from xml.etree import ElementTree

ROOT = pathlib.Path(__file__).resolve().parents[1]
DEST = ROOT / "reader-assets"
BOOK = re.compile(rb'<script type="application/gzip" id="book-data">([^<]+)</script>')
CATALOG = re.compile(rb'(<script type="application/json" id="reader-catalog">)[^<]*(</script>)')
FORMULA = re.compile(r'__(EQUATION|INLINE)_(\d+)__')
IMAGE = re.compile(r'<img\b[^<>]*\bdata-image="([^"]+)"[^<>]*>')
produced = set()


def as_json(data):
    return json.dumps(data, ensure_ascii=False, separators=(",", ":")).encode("utf-8")


def asset(folder, slug, extension, data):
    digest = hashlib.sha256(data).hexdigest()[:14]
    name = f"{folder}/{slug}.{digest}.{extension}"
    file = DEST / name
    file.parent.mkdir(parents=True, exist_ok=True)
    if not file.exists():
        file.write_bytes(data)
    produced.add(file.resolve())
    return name


def chunk(folder, slug, value):
    raw = as_json(value)
    # zlib implementations can produce different bytes for the same content.
    # Keep existing links and browser caches when rebuilding an unchanged item.
    for previous in sorted((DEST/folder).glob(f"{slug}.*.js")):
        if gzip.decompress(base64.b64decode(previous.read_bytes().split(b'"')[1])) == raw:
            produced.add(previous.resolve())
            return previous.relative_to(DEST).as_posix()
    packed = gzip.compress(raw, compresslevel=8, mtime=0)
    script = b'document.currentScript.readerPayload="' + base64.b64encode(packed) + b'";\n'
    return asset(folder, slug, "js", script)


def unpack_images(images):
    result = {}
    for name, uri in images.items():
        prefix, encoded = uri.split(",", 1)
        data = base64.b64decode(encoded, validate=True)
        if prefix == "data:image/png;base64":
            assert data[:8] == b"\x89PNG\r\n\x1a\n"
            extension = "png"
            width, height = struct.unpack(">II", data[16:24])
        elif prefix == "data:image/svg+xml;base64":
            extension = "svg"
            svg = ElementTree.fromstring(data)
            if "viewBox" in svg.attrib:
                _, _, width, height = map(float, svg.attrib["viewBox"].split())
            else:
                width, height = map(float, (svg.attrib["width"], svg.attrib["height"]))
        else:
            raise ValueError(f"Unexpected image type in {name}")
        assert width>0 and height>0
        result[name] = (asset("fig",name,extension,data),round(width),round(height))
    return result


def run():
    offline = ROOT / "offline.html"
    source = offline.read_bytes()
    # Embed the same presentation used online for readers opening only this file.
    for tag, marker, filename in (("style", "study-card-layout", "study-card.css"),
                                  ("script", "study-card-presentation", "study-card.js")):
        slot = re.compile(fr'(<{tag} id="{marker}">).*?(</{tag}>)'.encode(), re.S)
        asset_content = (ROOT / "ui" / filename).read_bytes().strip()
        source, count = slot.subn(lambda m: m[1]+b"\n"+asset_content+b"\n"+m[2], source)
        if count != 1:
            raise ValueError(f"offline.html must contain exactly one {marker}")
    if source != offline.read_bytes():
        offline.write_bytes(source)
    packed=BOOK.search(source)
    if not packed:
        raise ValueError("offline.html must contain the complete original book-data")
    book=json.loads(gzip.decompress(base64.b64decode(packed[1])))
    images=unpack_images(book["images"])
    tables={"EQUATION":book["equations"],"INLINE":book["inline_math"]}
    def image_tag(match):
        filename,width,height=images[match[1]]
        tag=re.sub(r'\s+(?:loading|decoding|width|height)="[^"]*"', "", match[0][:-1])
        return f'{tag} width="{width}" height="{height}" loading="lazy" decoding="async" src="reader-assets/{filename}">'
    meta=[]
    chapters={}
    search={}
    for card in book["cards"]:
        html=FORMULA.sub(lambda m: tables[m[1]][int(m[2])],card["html"])
        html=IMAGE.sub(image_tag,html)
        info={k:v for k,v in card.items() if k not in ("html","plain")}
        info["file"]=chunk("items",card["id"],html)
        meta.append(info)
        chapters.setdefault(card["ch"],{})[card["id"]]=html
        search[card["id"]]=card.get("plain","")
    catalog={
        "version":book["version"], "chapters":book["chapters"], "cards":meta,
        "chapterFiles":{k:chunk("chapters",str(k),v) for k,v in chapters.items()},
        "searchFile":chunk("search","full",search), "counts":book["counts"], "features":book["features"]
    }
    shell=ROOT/"index.html"
    source=shell.read_bytes()
    encoded=as_json(catalog).replace(b"<",b"\\u003c")
    result,n=CATALOG.subn(lambda m:m[1]+encoded+m[2],source)
    if n!=1:raise ValueError("index.html must contain exactly one reader-catalog")
    if result!=source:shell.write_bytes(result)
    # Report obsolete paths for deliberate cleanup after a source revision. Older
    # open tabs can continue using content-addressed assets across deployments.
    stale=[f for f in DEST.rglob("*") if f.is_file() and f.resolve() not in produced]
    print(f"{len(meta)} cards, {len(chapters)} chapters, {len(images)} figures; catalog {len(encoded):,} bytes")
    if stale:print(f"{len(stale)} prior asset(s) retained for already open readers")


if __name__=="__main__":
    run()
