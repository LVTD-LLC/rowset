import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import vm from "node:vm";

const source = fs.readFileSync(new URL("./csv-validator.js", import.meta.url), "utf8");
const window = { TextDecoder };
vm.runInNewContext(source, { window, document: {}, Uint8Array });
const { decode, parse, reportText, validate } = window.Rowset.csvValidator;

const plain = (value) => JSON.parse(JSON.stringify(value));
const found = (text, options) =>
  Object.fromEntries(
    plain(validate(text, options).groups).map((group) => [group.check, group.items.map((item) => item.line)]),
  );
const cells = (text, delimiter = ",") => plain(parse(text, delimiter).records.map((record) => record.cells));

test("reads quoted commas, doubled quotes and line breaks inside values", () => {
  assert.deepEqual(cells('a,b\r\n"x, y","say ""hi"""\r\n"two\nlines",z\r\n'), [
    ["a", "b"],
    ["x, y", 'say "hi"'],
    ["two\nlines", "z"],
  ]);
  assert.deepEqual(found('a,b\r\n"x, y","say ""hi"""\r\n"two\nlines",z\r\n'), {});
});

test("keeps trailing empty values and counts line numbers through quoted breaks", () => {
  assert.deepEqual(cells("a,b,\n1,,"), [["a", "b", ""], ["1", "", ""]]);
  assert.deepEqual(found('a,b\n"1\n2",x\n3\n'), { "column-count": [4] });
});

test("reports rows whose width differs from the header", () => {
  assert.deepEqual(found("sku,name,price\n1,Lamp, large,24\n2,Pen\n3,Tape,2\n"), {
    "column-count": [2, 3],
  });
});

test("reports an unclosed quote where it opened", () => {
  assert.deepEqual(found('a,b\n1,"open\n2,x\n'), { "unclosed-quote": [2] });
});

test("points back to the line that opened a quote closed by a later row", () => {
  const result = validate('a,b\n"one,1\n"two",2\n');
  const group = result.groups.find(({ check }) => check === "after-quote");
  assert.equal(group.items[0].line, 3);
  assert.match(group.items[0].message, /opened on line 2/);
});

test("reports quoting mistakes that parsers read differently", () => {
  assert.deepEqual(found('a,b\n"x" y,1\n5" pipe,2\n'), { "after-quote": [2], "stray-quote": [3] });
});

test("reports blank and repeated headers, ignoring case and outer spaces", () => {
  const checks = found("id,, ID\n1,2,3\n");
  assert.deepEqual(checks["blank-header"], [1]);
  assert.deepEqual(checks["duplicate-header"], [1]);
});

test("checks IDs only when a column is chosen", () => {
  const text = "sku,name\nA,x\nA ,y\n,z\n";
  assert.equal(found(text)["duplicate-key"], undefined);
  const checks = found(text, { keyIndex: 0 });
  assert.deepEqual(checks["duplicate-key"], [3]);
  assert.deepEqual(checks["blank-key"], [4]);
});

test("reports blank lines, repeated rows and mixed line endings", () => {
  assert.deepEqual(found("a,b\n1,2\n\n1,2\r\n"), {
    "blank-line": [3],
    "line-endings": [null],
    "duplicate-row": [4],
  });
});

test("reports values that spreadsheets and importers change", () => {
  const rows = ["00412,18", "2,5", "3,6", "4,7", "1234567890123456,N/A"];
  assert.deepEqual(found(`code,stock\n${rows.join("\n")}\n`), {
    "mixed-types": [6],
    "leading-zeros": [2],
    "long-numbers": [6],
  });
});

test("detects the separator and accepts a manual choice", () => {
  assert.equal(validate("a;b\n1,5;2\n3,5;4\n").delimiter, ";");
  assert.equal(validate("a\tb\n1\t2\n").delimiter, "\t");
  assert.equal(validate("a|b\n1|2\n", { delimiter: "," }).columns.length, 1);
  assert.equal(validate("name\nAnna\n").delimiterFound, false);
});

test("is not fooled by decimal commas in semicolon files", () => {
  const rows = Array.from({ length: 30 }, (_, i) => `x${i};1,0;2,5`).join("\n");
  const withHeader = validate(`name;price;qty\n${rows}\nbad;1,5;2,5;9\n`);
  assert.equal(withHeader.delimiter, ";");
  assert.equal(withHeader.problems, 1);
  const withoutHeader = validate("1,5;2,5\n3,5;4,5\n5,5;6,5\n", { hasHeader: false });
  assert.equal(withoutHeader.columns.length, 2);
  assert.equal(validate("1,5;2,5\n3,5;4,5\n5,5;6,5;9\n", { hasHeader: false }).problems, 1);
  assert.equal(validate('"Name, first";"City, land"\n"Doe, A";"Rome, IT"\n').delimiter, ";");
  assert.equal(validate("1,2|3\n4,5\n6,7\n").delimiter, ",");
  assert.equal(validate("1,a;b\n2,c;d\n", { hasHeader: false }).delimiter, ",");
});

test("lists problems before warnings and orders each by line", () => {
  const groups = plain(validate('id,name\n1,"one" x\n2,b\n\n3\n4,"open\n5,e').groups);
  assert.deepEqual(groups.map(({ check }) => check), ["after-quote", "column-count", "unclosed-quote", "blank-line"]);
});

test("lists text in number columns by line across columns", () => {
  assert.deepEqual(found("p,q\n1,1\n2,x\n3,3\n4,4\n5,5\n6,6\ny,7\n"), { "mixed-types": [3, 8] });
});

test("reads signs, exponents and grouped digits as numbers", () => {
  const column = (values) => found(`n\n${values.join("\n")}\n`);
  assert.deepEqual(column(["1", "2", "3", "4", "5", "-"]), { "mixed-types": [7] });
  assert.deepEqual(column(["1", "-2.5", "3e5", ".5", "+4"]), {});
  assert.deepEqual(column(["-1234567890123456"]), { "long-numbers": [2] });
  assert.deepEqual(column(['"1,234,567,890,123,456"']), { "long-numbers": [2] });
  assert.deepEqual(column(["52.520008123456789"]), {});
});

test("refuses files with too many rows or columns instead of crashing", () => {
  assert.equal(validate("\n".repeat(2_000_002) + "a").tooLarge, true);
  assert.equal(validate(",".repeat(20_000)).tooLarge, true);
});

test("names columns by position when there is no header", () => {
  const result = validate("1,2\n1,3\n", { hasHeader: false, keyIndex: 0 });
  assert.equal(result.rows, 2);
  assert.deepEqual(plain(result.columns), ["Column 1", "Column 2"]);
  assert.equal(result.groups[0].check, "duplicate-key");
});

test("treats empty input as unchecked, never as clean", () => {
  assert.deepEqual(plain(validate("")), { empty: true });
  assert.deepEqual(plain(validate("\uFEFF \r\n\n")), { empty: true });
});

test("decodes UTF-8, UTF-16 and older Windows files", () => {
  const encoder = new TextEncoder();
  assert.deepEqual(plain(decode(encoder.encode("é,b").buffer)), { text: "é,b", notes: [] });
  assert.equal(decode(new Uint8Array([0xff, 0xfe, 0x61, 0, 0x2c, 0]).buffer).text, "a,");
  const windowsFile = decode(new Uint8Array([0xe9, 0x2c, 0x62]).buffer);
  assert.equal(windowsFile.text, "é,b");
  assert.equal(windowsFile.notes.length, 1);
});

test("does not read spreadsheet files as text", () => {
  assert.equal(decode(new Uint8Array([0x50, 0x4b, 0x03, 0x04, 1]).buffer).notCsv, true);
  assert.equal(decode(new Uint8Array([0xd0, 0xcf, 0x11, 0xe0, 1]).buffer).notCsv, true);
});

test("caps stored items but keeps the full count in the report", () => {
  const result = validate(`a,b\n${"1\n".repeat(75)}`);
  assert.equal(result.problems, 75);
  assert.equal(result.groups[0].items.length, 50);
  assert.match(reportText(result, "test.csv"), /- 25 more$/);
});
