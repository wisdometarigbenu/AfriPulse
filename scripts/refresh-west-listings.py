"""Refresh the Ghana and Nigeria identity overlays. Requires Python 3 and lxml."""
import json
import os
import tempfile
from datetime import datetime, timezone
from pathlib import Path
from urllib.request import Request, urlopen
from lxml import html

OUT = Path(__file__).resolve().parents[1] / "content/directory"
GSE = "https://gse.com.gh/listed-companies/"
NGX = "https://doclib.ngxgroup.com/REST/api/statistics/equities/?market=&sector=&orderby=&pageSize=500&pageNo=0"
NAMES = {
    "ETI": "Ecobank Transnational Incorporated",
    "DANGREF": "Dangote Petroleum Refinery & Petrochemicals FZE",
}
FUND_SYMBOLS = {"AVAIF", "CNIF", "MOFIREIF", "NIDF", "NREIT", "UPDCREIT", "UHREIT", "UHOMREIT", "SFSREIT"}


def fetch(url):
    with urlopen(Request(url, headers={"User-Agent": "Mozilla/5.0 (compatible; AfriPulse directory snapshot)"}), timeout=30) as response:
        return response.read()


def extract_ghana(data):
    doc = html.fromstring(data)
    rows = []
    for table_id in ("table_1", "table_3"):
        table = doc.xpath(f'//table[@id="{table_id}"]')[0]
        labels = [c.text_content().strip() for c in table.xpath('.//thead/tr[1]/th')]
        if labels[1:3] != ["Symbol", "Company"]:
            raise ValueError("GSE listing table layout changed")
        for tr in table.xpath('.//tbody/tr[td]'):
            ticker, name = [td.text_content().strip() for td in tr.xpath('./td')[1:3]]
            if not ticker or not name:
                raise ValueError("Missing GSE issuer name or symbol")
            rows.append(dict(ticker=ticker, name=name, exchange="GSE", exchangeName="Ghana Stock Exchange",
                             country="Ghana", sourceUrl=GSE, sourceName="Ghana Stock Exchange · issuer directory"))
    return rows


def extract_nigeria(data, reference):
    names = {r["ticker"]: r["name"] for r in reference if r["exchange"] == "NGX"}
    rows = []
    for s in json.loads(data):
        ticker = s["Symbol"].strip()
        if s["Market"] not in {"Premium Board", "Growth Board", "Main Board"} or ticker in FUND_SYMBOLS:
            continue
        rows.append(dict(ticker=ticker, name=NAMES.get(ticker) or names.get(ticker) or ticker,
                         exchange="NGX", exchangeName="Nigerian Exchange (NGX)", country="Nigeria",
                         sector=s["Sector"].title(), sourceUrl=NGX, sourceName="Nigerian Exchange · equity register",
                         asOf=s["TradeDate"][:10]))
    return rows


def write_rows(rows, name, required):
    symbols = [r["ticker"] for r in rows]
    if required not in symbols or len(symbols) != len(set(symbols)):
        raise ValueError("Incomplete or ambiguous listing identifiers")
    with tempfile.NamedTemporaryFile("w", dir=OUT, delete=False) as tmp:
        for r in rows:
            r["checked"] = datetime.now(timezone.utc).date().isoformat()
        json.dump(rows, tmp, indent=1, ensure_ascii=False)
        tmp.write("\n")
    os.replace(tmp.name, OUT / f"zz-official-{name}.json")
    print(f"{name}: {len(rows)} listing references")


if __name__ == "__main__":
    write_rows(extract_ghana(fetch(GSE)), "gse", "ACCESS")
    write_rows(extract_nigeria(fetch(NGX), json.loads((OUT/"exponent.json").read_text())), "ngx", "ACCESSCORP")
