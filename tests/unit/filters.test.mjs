import { test } from "node:test";
import assert from "node:assert/strict";
import { isRealLink, byYearDesc, shown } from "../../eleventy.config.js";

test("isRealLink känner igen platshållare", () => {
  assert.equal(isRealLink("https://doi.org/10.1057/ivs.2009.2"), true);
  assert.equal(isRealLink("https://doi.org/..."), false);
  assert.equal(isRealLink("https://doi.org/…"), false);
  assert.equal(isRealLink("https://doi.org/"), false);
  assert.equal(isRealLink(""), false);
  assert.equal(isRealLink(undefined), false);
  assert.equal(isRealLink("javascript:alert(1)"), false);
  assert.equal(isRealLink("inte en länk"), false);
});

test("byYearDesc sorterar nyast först utan att ändra originalet", () => {
  const items = [{ year: "2004", title: "B" }, { year: "2021", title: "A" }, { year: "2010", title: "Z" }, { year: "2010", title: "C" }];
  const sorted = byYearDesc(items);
  assert.deepEqual(sorted.map((p) => p.year + p.title), ["2021A", "2010C", "2010Z", "2004B"]);
  assert.equal(items[0].year, "2004");
});

test("publications.json har de fält som sidan kräver", async () => {
  const { default: pubs } = await import("../../src/_data/publications.json", { with: { type: "json" } });
  const ids = new Set();
  for (const p of pubs) {
    for (const key of ["id", "title", "year", "abstract", "citation"]) assert.ok(p[key], `${p.id}: ${key} saknas`);
    assert.match(p.year, /^\d{4}$/, `${p.id}: årtal`);
    assert.ok(!ids.has(p.id), `dubblett-id ${p.id}`);
    if (p.media) assert.match(p.media.url, /^https:\/\//, `${p.id}: media.url ska vara https`);
    ids.add(p.id);
  }
});

test("shown visar bara verktyg med show: true", () => {
  const apps = [{ id: "a", show: true }, { id: "b", show: false }, { id: "c" }];
  assert.deepEqual(shown(apps).map((a) => a.id), ["a"]);
});

test("videofilerna finns och MP4 är byggd för snabb start (moov före mdat)", async () => {
  const fs = await import("node:fs");
  const { default: pubs } = await import("../../src/_data/publications.json", { with: { type: "json" } });
  for (const p of pubs.filter((x) => x.media?.video)) {
    const v = p.media.video;
    for (const f of [v.mp4, v.webm, v.poster]) assert.ok(fs.existsSync("src" + f), `${p.id}: ${f} saknas`);
    const head = fs.readFileSync("src" + v.mp4).subarray(0, 64 * 1024).toString("latin1");
    const moov = head.indexOf("moov"), mdat = head.indexOf("mdat");
    assert.ok(moov > 0 && (mdat < 0 || moov < mdat), `${p.id}: MP4 saknar faststart`);
    assert.ok(fs.statSync("src" + v.mp4).size < 2 * 1024 * 1024, `${p.id}: MP4 är större än 2 MB`);
  }
});
