import { useMemo, useState } from "react";
import { db, Empty, Icon, Select, Tag, url } from "./ui";
import { marketCode, searchDirectory } from "../core/directory.mjs";
import type { Company } from "./types";

export function CompanyMark({ c }: { c: Company }) {
  const [failed, setFailed] = useState("");
  if (c.logo && c.logo !== failed) return <span className="company-mark"><img src={c.logo} alt="" loading="lazy" onError={() => setFailed(c.logo!)} /></span>;
  const initials = c.name.trim().split(/\s+/).slice(0,2).map(w=>w[0]).join("").toUpperCase();
  return <span className="company-mark monogram" role="img" aria-label={c.name + " initial mark"}>{initials}</span>;
}
export function CompanyLink({ c }: { c: Company }) {
  return <a className="row issuer" href={url("company", c.id)}><CompanyMark c={c}/>
    <div><h3>{c.name}</h3><small>{[marketCode(c.exchange),c.ticker,c.country].filter(Boolean).join(" · ")}</small></div>
    <Icon n="next" size={15}/></a>;
}
export const exchangeCodes = [...new Set(db.directory.map(c=>marketCode(c.exchange)))].sort();
const PAGE_SIZE = 24;
export function CompanyDirectory({ following, toggle, discovery = false }: {
  following:string[]; toggle:(id:string)=>void; discovery?:boolean;
}) {
  const [query, setQuery] = useState(""), [venue, setVenue] = useState("All exchanges"),
    [scope, setScope] = useState("All listings"), [page, setPage] = useState(0);
  const rows = useMemo(()=>searchDirectory(db.directory, query, venue === "All exchanges" ? "" : venue,
    scope === "Reviewed profiles").filter(c=>!discovery || !following.includes(c.id)),[query,venue,scope,discovery,following]);
  const pages = Math.ceil(rows.length / PAGE_SIZE), current = Math.min(page,Math.max(0,pages-1)), start = current * PAGE_SIZE;
  return <div className="directory"><div className="filters directory-filters">
    <label>Search companies<input type="search" aria-label={discovery ? "Search discovery companies" : "Search companies"}
      value={query} onChange={e=>{setQuery(e.target.value);setPage(0);}} placeholder="Company, ticker or trading name"/></label>
    <Select label="Exchange" value={venue} set={v=>{setVenue(v);setPage(0);}} items={["All exchanges",...exchangeCodes]}/>
    <Select label="Research coverage" value={scope} set={v=>{setScope(v);setPage(0);}} items={["All listings","Reviewed profiles"]}/>
    </div><p className="directory-count" role="status">{rows.length.toLocaleString()} {rows.length === 1 ? "listing" : "listings"}
    {rows.length > 0 && ` · Showing ${start+1}–${Math.min(start+PAGE_SIZE,rows.length)} · ${rows.filter(c => c.logo).length} with verified logos`}</p>
    <div className={discovery ? "discovery-list" : "cards directory-cards"}>
    {rows.slice(start,start+PAGE_SIZE).map(c=><article key={c.id} className={discovery ? "inlineRow" : "panel directory-card"}>
      <CompanyLink c={c}/>{discovery ? <button aria-label={"Follow "+c.name} onClick={()=>toggle(c.id)}>Follow</button> :
      <div className="directory-caption"><Tag tone={c.listingOnly ? "neutral" : ""}>{c.listingOnly ? "Directory listing" : "Reviewed profile"}</Tag>
      {c.sector && <small>{c.sector}</small>}{c.id==="access-holdings" && <p>Listed parent of Access Bank Nigeria</p>}</div>}</article>)}</div>
    {!rows.length && <Empty text="No matching listing in current coverage. Try a different company name, ticker or exchange."/>}
    {pages>1 && <nav className="directory-pages" aria-label="Directory pages"><button disabled={!current} onClick={()=>setPage(current-1)}>Previous</button>
      <span>Page {current+1} of {pages}</span><button disabled={current>=pages-1} onClick={()=>setPage(current+1)}>Next</button></nav>}
  </div>;
}
