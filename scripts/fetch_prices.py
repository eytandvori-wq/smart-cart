#!/usr/bin/env python3
"""
Collect supermarket prices from the files that Israeli chains publish under the
price-transparency law (חוק קידום התחרות בענף המזון), pick one branch per chain
near the configured towns, and write one compact JSON file for the app.

Output format (data/prices.json):
{
  "updated": "2026-12-02T04:10:00Z",
  "chains": [{"id": "shufersal", "name": "שופרסל", "store": "...", "file": "..."}, ...],
  "items": [[code, name, [price_chain0, price_chain1, ...]], ...]   # null = not sold there
}

A failure in one chain never stops the others: the app simply shows fewer chains.
"""
import argparse
import datetime as dt
import gzip
import html
import io
import json
import re
import sys
import zipfile
import xml.etree.ElementTree as ET
from pathlib import Path
from urllib.parse import urljoin

import requests

HERE = Path(__file__).resolve().parent
CONFIG = json.loads((HERE / "config.json").read_text(encoding="utf-8"))

UA = {
    "User-Agent": "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 "
    "(KHTML, like Gecko) Chrome/130.0 Mobile Safari/537.36"
}
TIMEOUT = 90
TS_RE = re.compile(r"-(\d{12})")


def log(*a):
    print(*a, file=sys.stderr, flush=True)


# ---------------------------------------------------------------- helpers
def decompress(raw: bytes) -> bytes:
    if raw[:2] == b"\x1f\x8b":
        return gzip.decompress(raw)
    if raw[:2] == b"PK":
        with zipfile.ZipFile(io.BytesIO(raw)) as z:
            return z.read(z.namelist()[0])
    return raw


def parse_xml(data: bytes) -> ET.Element:
    try:
        return ET.fromstring(data)
    except ET.ParseError:
        pass
    for enc in ("utf-8-sig", "utf-16", "cp1255", "latin-1"):
        try:
            text = data.decode(enc)
            text = re.sub(r"^\s*<\?xml[^>]*\?>", "", text)
            return ET.fromstring(text.encode("utf-8"))
        except (UnicodeDecodeError, ET.ParseError):
            continue
    raise ValueError("could not parse XML")


def local(tag: str) -> str:
    return tag.rsplit("}", 1)[-1].lower()


def records(root: ET.Element, names):
    """Yield {lower_child_tag: text} for every element whose tag is in names."""
    for el in root.iter():
        if local(el.tag) in names:
            rec = {}
            for ch in el:
                rec[local(ch.tag)] = (ch.text or "").strip()
            if rec:
                yield rec


def file_ts(name: str) -> str:
    m = TS_RE.findall(name)
    return m[-1] if m else ""


def store_of(name: str):
    m = re.search(r"(?:PriceFull|Stores)\d{13}-(\d+)-", name, re.I)
    return int(m.group(1)) if m else None


def find_links(text: str, base: str, pattern: str):
    """Find every URL/path in a page that contains `pattern` (regex)."""
    text = html.unescape(text)
    out = set()
    for m in re.finditer(r"""["'(]([^"'()<>\s]*?(?:%s)[^"'()<>\s]*)["')]""" % pattern, text, re.I):
        link = m.group(1).replace("\\", "/")
        out.add(urljoin(base, link))
    return sorted(out, key=file_ts, reverse=True)


def pick_store(stores, chain_key):
    """stores: list of {'id': int, 'text': str}. Returns (id, label) or (None, None)."""
    override = CONFIG.get("stores", {}).get(chain_key)
    if override:
        for s in stores:
            if s["id"] == int(override):
                return s["id"], s["label"]
        return int(override), f"סניף {override}"
    for town in CONFIG["towns"]:
        for s in stores:
            if town in s["text"]:
                return s["id"], s["label"]
    return None, None


def stores_from_xml(data: bytes):
    root = parse_xml(decompress(data))
    out = []
    for r in records(root, {"store", "branch"}):
        sid = r.get("storeid") or r.get("store_id")
        if not sid or not sid.strip().isdigit():
            continue
        name, city = r.get("storename") or "", r.get("city") or ""
        label = (name if city in name else f"{name} {city}").strip() or f"סניף {sid}"
        out.append({"id": int(sid), "label": label, "text": " ".join(r.values())})
    return out


def items_from_xml(data: bytes):
    root = parse_xml(decompress(data))
    for r in records(root, {"item", "product"}):
        code = (r.get("itemcode") or "").lstrip("0")
        name = r.get("itemname") or r.get("manufactureritemdescription") or ""
        try:
            price = float(r.get("itemprice") or 0)
        except ValueError:
            continue
        if code and name and price > 0:
            yield code, " ".join(name.split()), price


# ---------------------------------------------------------------- chains
class Chain:
    key = name = chain_id = ""

    def __init__(self):
        self.s = requests.Session()
        self.s.headers.update(UA)

    def get(self, url, **kw):
        r = self.s.get(url, timeout=TIMEOUT, **kw)
        r.raise_for_status()
        return r

    # subclasses implement: stores_file() -> url|None, price_files() -> [url]
    def run(self):
        stores = []
        try:
            su = self.stores_file()
            if su:
                stores = stores_from_xml(self.download(su))
                log(f"[{self.key}] {len(stores)} stores in stores file")
        except Exception as e:  # noqa: BLE001
            log(f"[{self.key}] stores file failed: {e}")
        sid, label = pick_store(stores, self.key)
        files = self.price_files(sid)
        if sid is not None:
            mine = [f for f in files if store_of(f) == sid]
            if mine:
                files = mine
            else:
                log(f"[{self.key}] no PriceFull for store {sid}; using another branch")
                label = None
        if not files:
            raise RuntimeError("no PriceFull files found")
        url = files[0]
        if label is None:
            label = f"סניף {store_of(url)}"
        log(f"[{self.key}] using {label}: {url.split('?')[0].rsplit('/', 1)[-1]}")
        items = list(items_from_xml(self.download(url)))
        log(f"[{self.key}] {len(items)} items")
        return label, url.split("?")[0].rsplit("/", 1)[-1], items

    def download(self, url):
        return self.get(url).content


class Shufersal(Chain):
    key, name, chain_id = "shufersal", "שופרסל", "7290027600007"
    base = "https://prices.shufersal.co.il/"

    def stores_file(self):
        t = self.get(self.base + "FileObject/UpdateCategory?catID=5&storeId=0").text
        links = find_links(t, self.base, r"Stores\d")
        return links[0] if links else None

    def price_files(self, sid):
        t = self.get(self.base + f"FileObject/UpdateCategory?catID=2&storeId={sid or 0}").text
        return find_links(t, self.base, r"PriceFull\d")


class StaticListing(Chain):
    """Chains that list all files on one public page (Victory via Laib, Carrefour)."""

    pages: list = []

    def _all(self):
        if not hasattr(self, "_cache"):
            found = []
            for p in self.pages:
                try:
                    t = self.get(p).text
                    found += find_links(t, p, r"(?:PriceFull|Stores)%s" % self.chain_id)
                    # bare file names without a path (JS arrays)
                    for n in set(re.findall(r"((?:PriceFull|Stores)%s-\d+-\d{12}[\w.]*)" % self.chain_id, t)):
                        if not any(n in f for f in found):
                            found.append(self.url_for_name(p, n))
                except Exception as e:  # noqa: BLE001
                    log(f"[{self.key}] listing {p} failed: {e}")
            self._cache = sorted(set(found), key=file_ts, reverse=True)
        return self._cache

    def url_for_name(self, page, name):
        return urljoin(page, name)

    def stores_file(self):
        s = [f for f in self._all() if "stores" in f.lower()]
        return s[0] if s else None

    def price_files(self, sid):
        return [f for f in self._all() if "pricefull" in f.lower()]


class Victory(StaticListing):
    key, name, chain_id = "victory", "ויקטורי", "7290696200003"
    pages = ["https://laibcatalog.co.il/NBCompetitionRegulations.aspx", "https://laibcatalog.co.il/"]


class Carrefour(StaticListing):
    key, name, chain_id = "carrefour", "קרפור", "7290055700007"
    pages = ["https://prices.carrefour.co.il/"]

    def url_for_name(self, page, name):
        ts = file_ts(name)
        return f"https://prices.carrefour.co.il/{ts[:8]}/{name}"


class Cerberus(Chain):
    """url.publishedprices.co.il — login with a public user name, no password."""

    base = "https://url.publishedprices.co.il/"
    username = ""

    def _login(self):
        if getattr(self, "_csrf", None):
            return
        t = self.get(self.base + "login").text
        m = re.search(r'name="csrftoken"\s+content="([^"]+)"', t)
        csrf = m.group(1) if m else ""
        r = self.s.post(self.base + "login/user", timeout=TIMEOUT,
                        data={"username": self.username, "password": "", "csrftoken": csrf, "Submit": "Sign in"})
        r.raise_for_status()
        t = self.get(self.base + "file").text
        m = re.search(r'name="csrftoken"\s+content="([^"]+)"', t)
        self._csrf = m.group(1) if m else csrf

    def _list(self, search):
        self._login()
        r = self.s.post(self.base + "file/json/dir", timeout=TIMEOUT, data={
            "sEcho": 1, "iColumns": 5, "iDisplayStart": 0, "iDisplayLength": 100000,
            "sSearch": search, "cd": "/", "csrftoken": self._csrf})
        r.raise_for_status()
        names = [row.get("fname") or row.get("name") for row in r.json().get("aaData", [])]
        names = [n for n in names if n]
        return [self.base + "file/d/" + n for n in sorted(names, key=file_ts, reverse=True)]

    def stores_file(self):
        s = self._list("Stores")
        return s[0] if s else None

    def price_files(self, sid):
        return self._list("PriceFull")


class KeshetTeamim(Cerberus):
    key, name, chain_id = "keshet", "קשת טעמים", "7290785400000"
    username = "Keshet"


ALL = {c.key: c for c in (Shufersal, Victory, Carrefour, KeshetTeamim)}


# ---------------------------------------------------------------- main
def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", default=str(HERE.parent / "app" / "data" / "prices.json"))
    args = ap.parse_args()

    chains_meta, merged = [], {}
    for key in CONFIG["chains"]:
        chain = ALL[key]()
        try:
            label, fname, items = chain.run()
        except Exception as e:  # noqa: BLE001
            log(f"[{key}] FAILED: {e}")
            continue
        idx = len(chains_meta)
        chains_meta.append({"id": key, "name": chain.name, "store": label, "file": fname})
        for code, name, price in items:
            # Short codes are chain-internal (produce, bakery) and can't be compared across chains.
            k = code if len(code) >= 8 else f"{key}:{code}"
            rec = merged.setdefault(k, [name, {}])
            rec[1][idx] = round(price, 2)

    if not chains_meta:
        log("No chain succeeded — keeping the previous prices file if there is one.")
        sys.exit(1)

    n = len(chains_meta)
    items = [[k, v[0], [v[1].get(i) for i in range(n)]] for k, v in merged.items()]
    items.sort(key=lambda r: -sum(p is not None for p in r[2]))
    out = {
        "updated": dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "chains": chains_meta,
        "items": items,
    }
    Path(args.out).parent.mkdir(parents=True, exist_ok=True)
    Path(args.out).write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    log(f"wrote {len(items)} products from {n} chains -> {args.out}")


if __name__ == "__main__":
    main()
