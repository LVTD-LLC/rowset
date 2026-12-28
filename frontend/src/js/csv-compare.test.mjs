import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import vm from "node:vm";

const window = { TextDecoder };
const context = vm.createContext({ window, document: {}, Uint8Array });
["./csv-validator.js", "./csv-compare.js"].forEach((name) =>
  vm.runInContext(fs.readFileSync(new URL(name, import.meta.url), "utf8"), context),
);
const { changesCsv, compare, load, suggestKey } = window.Rowset.csvCompare;

const plain = (value) => JSON.parse(JSON.stringify(value));
const run = (before, after, options = {}) => {
  const files = [load(before), load(after)];
  return plain(compare(...files, { keys: [suggestKey(...files)], ...options }));
};
const ids = (rows) => rows.map(({ id }) => id.join("+"));

// The page's example files.
const page = fs.readFileSync(new URL("../../templates/tools/csv-compare.html", import.meta.url), "utf8");
const [OLD, NEW] = [...page.matchAll(/<textarea[^>]*>([^<]*)<\/textarea>/g)].map((match) => match[1]);

test("finds the five differences in the example and writes the guide's list", () => {
  const result = run(OLD, NEW);
  assert.deepEqual(result.keys, ["sku"]);
  assert.equal(result.sameNumbers, 1);
  assert.equal(result.same, 3);
  assert.equal(
    changesCsv(result),
    "sku,change,column,old,new\nB-200,changed,stock,,0\nA-103,added,,,\nA-101,changed,price,1.10,1.25\n00412,changed,stock,18,12\nA-100,removed,,,\n",
  );
});

test("counts number formats as changes when the option is off", () => {
  const result = run(OLD, NEW, { numbers: false });
  assert.deepEqual(result.changed.find(({ id }) => id[0] === "A-102").changes, [
    { column: "price", old: "7.50", new: "7.5" },
  ]);
});

test("treats only plain numbers as equal", () => {
  const same = (a, b) => run(`id,v\n1,"${a}"\n`, `id,v\n1,"${b}"\n`).changed.length === 0;
  [["7.50", "7.5"], ["10", "10.00"], ["-0.0", "0"], ["100", "100.0"], [" 5", "5"], ["0.10", "0.1"]].forEach(([a, b]) =>
    assert.ok(same(a, b), `${a} = ${b}`),
  );
  [["007", "7"], ["1,000", "1000"], ["", "0"], ["1e3", "1000"], ["100", "10"], ["90071992547409931", "90071992547409930"], ["A", "a"]].forEach(
    ([a, b]) => assert.ok(!same(a, b), `${a} != ${b}`),
  );
});

test("sets repeated and blank IDs aside instead of guessing", () => {
  const result = run("id,v\n1,a\n2,b\n3,c\n", "id,v\n1,a\n1,z\n,q\n3,d\n");
  assert.deepEqual(result.repeated, [{ id: ["1"], oldLines: [2], newLines: [2, 3] }]);
  assert.deepEqual(result.blankNew, [4]);
  assert.deepEqual([ids(result.added), ids(result.removed), ids(result.changed)], [[], ["2"], ["3"]]);
  assert.doesNotMatch(changesCsv(result), /^1,/m);
});

test("matches by two ID columns without mixing up their values", () => {
  const before = "sku,place,stock\nA,1,5\nA,2,6\nA-1,2,7\n";
  const after = "place,sku,stock\n2,A,6\n1,A,9\n2,A-1,7\n";
  const result = run(before, after, { keys: ["sku", "place"] });
  assert.deepEqual(ids(result.changed), ["A+1"]);
  assert.equal(result.same, 2);
  assert.equal(changesCsv(result), "sku,place,change,column,old,new\nA,1,changed,stock,5,9\n");
});

test("keeps IDs exact and points out look-alikes", () => {
  const result = run("id,v\n00412,a\nabc,b\n", "id,v\n412,a\nABC ,b\nnew,c\n");
  assert.deepEqual([result.added.length, result.removed.length], [3, 2]);
  assert.deepEqual(result.lookAlikes, [
    { old: ["00412"], new: ["412"] },
    { old: ["abc"], new: ["ABC "] },
  ]);
});

test("stops on rows it cannot read and names the line", () => {
  const problems = (text) => plain(load(text).problems.map(({ line }) => line));
  assert.deepEqual(problems("a,b\n1,2\n3\n"), [3]);
  assert.deepEqual(problems('a,b\n1,"open\n2,x\n'), [2]);
  assert.deepEqual(problems("a,b,a\n1,2,3\n"), [1]);
  assert.deepEqual(problems(",a,\n1,2,3\n"), [1]);
  assert.deepEqual(problems('a,b\n5" pipe,2\n\n'), []);
  assert.ok(load(" \n").empty);
});

test("lists columns that only one file has and allows different separators", () => {
  const result = run("id,old,both\n1,x,y\n", "both;id;new\ny;1;z\n");
  assert.deepEqual([result.onlyOld, result.onlyNew, result.compared], [["old"], ["new"], ["both"]]);
  assert.equal(result.same, 1);
});

test("suggests the shared column with the most values in both files", () => {
  const pick = (before, after) => suggestKey(load(before), load(after));
  assert.equal(pick("type,id\nx,1\nx,2\n", "id,type\n2,x\n1,x\n"), "id");
  assert.equal(pick("id,name\n1,a\n2,b\n3,c\n", "id,name\n1,a\n1,z\n3,q\n"), "id");
  assert.equal(pick("id,name\n1,a\n2,b\n", "id,name\n1,a\n2,b\n"), "id");
  assert.equal(pick("a\n1\n", "b\n1\n"), undefined);

  const rows = (header, from, to, row) => `${header}\n${Array.from({ length: to - from }, (_, i) => row(from + i)).join("\n")}\n`;
  const orders = rows("customer,order_id", 0, 6000, (i) => `c${i % 2500},${i}`);
  assert.equal(pick(orders, orders), "order_id");
  const status = (i) => `s${i % 3},${i}`;
  assert.equal(pick(rows("status,id", 0, 4000, status), rows("status,id", 2100, 5000, status)), "id");
});

test("counts changes that are only spaces or line breaks", () => {
  const result = run('id,v,w\n1,a,"x\r\ny"\n2,b,c\n', 'id,v,w\n1,a ,"x\ny"\n2,d,c\n');
  assert.equal(result.spacing, 2);
  assert.equal(result.changed.length, 2);
});

test("quotes values in the download so they read back unchanged", () => {
  const result = run('id,v\n"a,1","x"\n', 'id,v\n"a,1","say ""hi""\nthere"\n');
  const [row] = load(changesCsv(result)).rows;
  assert.deepEqual(plain(row.cells), ["a,1", "changed", "v", "x", 'say "hi"\nthere']);
});
