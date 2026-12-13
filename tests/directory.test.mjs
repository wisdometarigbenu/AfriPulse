import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { marketCode, searchDirectory } from '../core/directory.mjs';
const db = JSON.parse(fs.readFileSync('src/generated.json', 'utf8'));
test('Access Bank resolves to its NGX parent and its two separately listed subsidiaries', () => {
  const matches = searchDirectory(db.directory, 'Access Bank');
  assert.equal(matches[0].id, 'access-holdings');
  for (const [venue,symbol] of [['NGX','ACCESSCORP'],['GSE','ACCESS'],['BSE','ACCESS']]) {
    assert(matches.some(c=>marketCode(c.exchange) === venue && c.ticker === symbol));
  }
  assert.equal(searchDirectory(db.directory,'access bank nigeria','NGX')[0].id,'access-holdings');
});
test('directory entries remain distinct and reviewed profiles preserve prior identifiers', () => {
  assert.equal(new Set(db.directory.map(c=>c.id)).size, db.directory.length);
  for (const c of db.companies) assert(db.directory.some(x=>x.id===c.id && !x.listingOnly));
  assert(searchDirectory(db.directory,'','',true).every(c=>!c.listingOnly));
  assert(db.directory.filter(c=>c.listingOnly).every(c=>c.listingSources.length && !c.risks.length));
  assert.equal(searchDirectory(db.directory,'definitely-no-matching-issuer-79001').length,0);
});
test('curated issuer marks appear on search listings across supported exchanges', () => {
  for (const id of [
    'listing-NGX:ACADEMY',
    'listing-EGX:ACAP',
    'listing-ESX:ABAYB',
    'listing-NGX:ABBEYBANK',
    'listing-SEM:name-abc motors',
    'listing-A2X:ABG',
    'listing-BSE:ABSA',
    'listing-NGX:ABCTRANS',
    'listing-EGX:ABUK',
    'listing-JSE:APF',
    'listing-EGX:ADIB',
    'listing-JSE:4SI',
    'maroc-telecom',
  ]) {
    const company = db.directory.find((c) => c.id === id);
    assert(company?.logo, `Missing curated logo for ${id}`);
    assert(company.logoSource?.startsWith('https://'));
  }
});
