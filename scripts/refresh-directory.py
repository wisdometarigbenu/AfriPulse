"""Refresh the African Exponent listing identities. Run with Python 3 and lxml."""
import csv
import json
import os
import re
import tempfile
import time
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from pathlib import Path
from urllib.request import Request, urlopen
from urllib.parse import urljoin
from lxml import html

BASE = "https://data.africanexponent.com"
TARGET = Path(__file__).resolve().parents[1] / "content/directory/exponent.json"
MARKETS = dict(NG="Nigeria", ZA="South Africa", MU="Mauritius", MA="Morocco",
               TN="Tunisia", KE="Kenya", CI="WAEMU (regional)", ZW="Zimbabwe",
               GH="Ghana", NA="Namibia", BW="Botswana", TZ="Tanzania",
               UG="Uganda", MW="Malawi", SC="Seychelles", SZ="Eswatini",
               RW="Rwanda", AO="Angola", SO="Somalia", DZ="Algeria",
               ET="Ethiopia", GA="CEMAC (regional)", CV="Cabo Verde", ZM="Zambia")


def fetch(url):
    for attempt in range(3):
        try:
            with urlopen(Request(url, headers={"User-Agent": "Mozilla/5.0 (compatible; AfriPulse directory snapshot)"}), timeout=35) as response:
                return response.read()
        except OSError:
            if attempt == 2:
                raise
            time.sleep(attempt + 1)


def download_page(index):
    url = BASE + "/companies/" + (f"?page={index}" if index > 1 else "")
    return html.fromstring(fetch(url))


def collect():
    catalog = fetch(BASE + "/datasets/listed-companies/exchanges.csv").decode("utf-8-sig")
    markets = {r["exchange"]: r for r in csv.DictReader(line for line in catalog.splitlines() if not line.startswith("#"))}
    checked = datetime.now(timezone.utc).date().isoformat()
    first = download_page(1)
    expected = int(re.search(r'Showing [\d–-]+ of ([\d,]+) companies', ' '.join(first.text_content().split()))[1].replace(",", ""))
    per_page = len(first.xpath('//*[@id="co-list"]/li'))
    if not per_page or not expected:
        raise ValueError("Directory is empty")
    pages = (expected + per_page - 1) // per_page
    rows, issuers = {}, set()
    with ThreadPoolExecutor(max_workers=4) as pool:
        docs = [first, *pool.map(download_page, range(2, pages+1))]
    for page, doc in enumerate(docs, start=1):
        cards = doc.xpath('//*[@id="co-list"]/li')
        if not cards:
            raise ValueError(f"Missing company cards on page {page}")
        for card in cards:
            link = card.xpath('h2/a')[0]
            path = link.get("href")
            if path in issuers or not path.startswith("/company/"):
                raise ValueError(f"Unexpected or repeated issuer {path}")
            issuers.add(path)
            meta = card.xpath('.//p[@class="co-dcard__meta"]')[0]
            domicile = next((s.text_content().removeprefix("Incorporated in ") for s in meta.xpath('./span')
                             if s.text_content().startswith("Incorporated in ")), "")
            for abbr in meta.xpath('.//abbr'):
                market = markets[abbr.get("title")]
                ticker = (abbr.getparent().text or "").split("·")[0].strip()
                exchange = abbr.text_content().strip()
                key = (path, exchange, ticker)
                rows[key] = dict(name=link.text_content().strip(), exchange=exchange,
                                 exchangeName=market["exchange"], ticker=ticker,
                                 country=MARKETS[market["exchange_iso2"]], domicile=domicile,
                                 sourceUrl=urljoin(BASE,path), sourceName="The African Exponent · company directory",
                                 asOf=market["list_content_as_of"] or market["list_retrieved"], checked=checked)
    if len(issuers) != expected or len(rows) < expected:
        raise ValueError(f"Incomplete directory: {len(issuers)} of {expected} issuers")
    return list(rows.values())


if __name__ == "__main__":
    rows = collect()
    TARGET.parent.mkdir(exist_ok=True, parents=True)
    with tempfile.NamedTemporaryFile("w", dir=TARGET.parent, delete=False) as tmp:
        json.dump(rows, tmp, ensure_ascii=False, indent=1)
        tmp.write("\n")
    os.replace(tmp.name, TARGET)
    print(f"Updated {len(rows)} listings.")
