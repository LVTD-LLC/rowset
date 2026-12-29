import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import vm from "node:vm";

const window = { TextDecoder };
const context = vm.createContext({ window, document: {}, Uint8Array });
["./csv-validator.js", "./csv-compare.js", "./csv-merger.js"].forEach((name) =>
  vm.runInContext(fs.readFileSync(new URL(name, import.meta.url), "utf8"), context),
);
const { load } = window.Rowset.csvCompare;
const { findId, idColumns, merge, mergedCsv } = window.Rowset.csvMerger;

const plain = (value) => JSON.parse(JSON.stringify(value));
const read = (...texts) => texts.map((text, index) => ({ name: `${index + 1}.csv`, ...load(text) }));
const run = (texts, options) => merge(read(...texts), options);

// The page's example files.
const page = fs.readFileSync(new URL("../../templates/tools/csv-merger.html", import.meta.url), "utf8");
const EXAMPLE = [...page.matchAll(/<script type="text\/plain"[^>]*>([^<]*)<\/script>/g)].map((match) => match[1].trim());

test("merges the example files the way the page describes", () => {
  assert.equal(EXAMPLE.length, 3);
  const all = run(EXAMPLE, { id: "order_id" });
  assert.deepEqual([all.total, all.rows.length, all.copies], [8, 8, 1]);
  assert.deepEqual(plain(all.columns), ["order_id", "date", "email", "total", "coupon"]);
  assert.deepEqual(plain(all.spellings), [["email", "Email"]]);
  assert.deepEqual(plain(all.missing), [["coupon"], [], []]);
  assert.deepEqual(plain(all.repeated.map(({ id, differs }) => [id, differs])), [["1003", ["total"]], ["1005", []]]);
  assert.equal(run(EXAMPLE, { joinNames: false }).copies, 0);
  const latest = run(EXAMPLE, { id: "order_id", keep: "last" });
  assert.equal(
    mergedCsv(latest),
    `order_id,date,email,total,coupon
1001,2026-10-03,ana@example.com,24.00,
1002,2026-10-09,ben@example.com,9.50,
1003,2026-10-28,lee@example.com,0.00,
1004,2026-11-02,ana@example.com,18.00,FALL10
1005,2026-11-17,kim@example.com,42.10,
1006,2026-12-05,ben@example.com,12.75,
`,
  );
});

test("matches columns by name and leaves gaps blank", () => {
  assert.equal(mergedCsv(run(["a,b\n1,2\n", "c,a\n3,4\n"])), "a,b,c\n1,2,\n4,,3\n");
  assert.deepEqual(plain(run(["a,b\n1,2\n", "x,y\n3,4\n"]).unrelated), [true, true]);
  assert.deepEqual(plain(run(["a,b\n1,2\n", "b\n3\n", "x\n9\n"]).unrelated), [false, false, true]);
  assert.deepEqual(plain(run(["a\n1\n"]).unrelated), [false]);
});

test("joins spellings of a name only when no file uses both", () => {
  assert.deepEqual(plain(run(["Order ID\n1\n", "order_id\n2\n", "order-id\n3\n"]).columns), ["Order ID"]);
  const apart = run(["Email,email\na,b\n", "email\nc\n"]);
  assert.equal(mergedCsv(apart), "Email,email\na,b\n,c\n");
  assert.deepEqual(plain(apart.spellings), []);
  assert.deepEqual(plain(run(["Q1_1,Q 2\na,b\n", "q1-1,Q11,q2\nc,d,e\n"]).columns), ["Q1_1", "Q 2", "Q11"]);
  assert.deepEqual(plain(run(["_,-\n1,2\n", "-\n3\n"]).columns), ["_", "-"]);
});

test("removes only rows that are the same in every column", () => {
  const texts = ["id,v\n1,a\n1,a\n2,b\n", "v,id\na,1\nb ,2\n"];
  assert.equal(run(texts).copies, 2);
  assert.equal(run(texts).rows.length, 5);
  assert.equal(mergedCsv(run(texts, { removeCopies: true })), "id,v\n1,a\n2,b\n2,b \n");
  // A file name does not make a copy different.
  assert.equal(run(texts, { removeCopies: true, source: true }).rows.length, 3);
});

test("keeps the first or last row of a repeated ID and never drops a blank ID", () => {
  const texts = ["id,v\n1,a\n,x\n2,b\n", "id,v\n,y\n1,c\n01,d\n"];
  const kept = (keep) => mergedCsv(run(texts, { id: "id", keep })).split("\n").slice(1, -1);
  assert.deepEqual(kept("all"), ["1,a", ",x", "2,b", ",y", "1,c", "01,d"]);
  assert.deepEqual(kept("last"), [",x", "2,b", ",y", "1,c", "01,d"]);
  assert.deepEqual(kept("first"), ["1,a", ",x", "2,b", ",y", "01,d"]);
  const result = run(texts, { id: "id", keep: "last" });
  assert.deepEqual([result.blankIds, result.droppedById], [2, 1]);
  assert.deepEqual(plain(result.repeated), [
    { id: "1", places: [{ file: 0, line: 2 }, { file: 1, line: 3 }], differs: ["v"] },
  ]);
});

test("chooses the last row before it removes copies", () => {
  const texts = ["id,price\n1,10\n,x\n", "id,price\n1,12\n", "id,price\n1,10\n,x\n"];
  const last = run(texts, { id: "id", keep: "last", removeCopies: true });
  assert.equal(mergedCsv(last), "id,price\n,x\n1,10\n");
  assert.deepEqual([last.total, last.droppedById, last.removedCopies, last.blankIds], [5, 2, 1, 1]);
  assert.equal(run(EXAMPLE, { id: "order_id", keep: "first" }).copies, 0);
});

test("finds the chosen ID again under another spelling", () => {
  assert.equal(findId(["Order ID", "v"], "order_id", true), "Order ID");
  assert.equal(findId(["Order ID", "v"], "order_id", false), null);
  assert.equal(findId(["Order ID", "order-id"], "order_id", true), null);
  assert.equal(findId(["v"], null, true), null);
});

test("offers only columns that every file has as the ID", () => {
  const files = read("Order ID,v\n1,a\n", "order_id,w\n2,b\n");
  assert.deepEqual(plain(idColumns(files, true)), ["Order ID"]);
  assert.deepEqual(plain(idColumns(files, false)), []);
});

test("adds the file name without reusing a column name", () => {
  assert.equal(mergedCsv(run(["a\n1\n", "a\n2\n"], { source: true })), "a,source_file\n1,1.csv\n2,2.csv\n");
  assert.equal(run(["source_file\n1\n"], { source: true }).sourceName, "source_file_2");
});

test("writes values that read back unchanged", () => {
  const values = ["", " ", "x,y", 'say "hi"', "two\nlines", "cr\rhere", "00412", "é", "=1+1", ";", "\t"];
  const cell = (value) => `"${value.replaceAll('"', '""')}"`;
  const one = `v\n${values.map(cell).join("\n")}\n`;
  const single = run([one]);
  assert.deepEqual(plain(load(mergedCsv(single), { delimiter: "," }).rows.map(({ cells }) => cells[0])), values);
  const wide = run([`a,b\n${values.map((value) => `${cell(value)},1`).join("\n")}\n`]);
  assert.deepEqual(plain(load(mergedCsv(wide), { delimiter: "," }).rows.map(({ cells }) => cells[0])), values);
});

test("reads files with different separators and line breaks", () => {
  assert.equal(mergedCsv(run(["\uFEFFa,b\r\n1,2\r\n", "b;a\n4;3", "a\tb\n5\t6\n"])), "a,b\n1,2\n3,4\n5,6\n");
});

test("merges files that have only a header", () => {
  assert.equal(mergedCsv(run(["a,b\n", "a,b\n1,2\n"])), "a,b\n1,2\n");
});
