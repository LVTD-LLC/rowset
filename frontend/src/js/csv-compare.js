// Compares two CSV files by ID in the browser. Needs csv-validator.js for reading CSV text.
(function () {
  const Rowset = (window.Rowset = window.Rowset || {});
  const { decode, detectDelimiter, isBlank, parse, plural } = Rowset.csvValidator;
  const MAX_BYTES = 20 * 1024 * 1024;
  const SHOWN_ROWS = 50;
  const SHOWN_PROBLEMS = 10;
  const PLAIN_NUMBER = /^-?(?:0|[1-9]\d*)(?:\.\d+)?$/;

  // Reads one file. Any row that cannot be read stops the comparison, because it would look removed.
  function load(source, { delimiter = "", notes = [] } = {}) {
    const text = source.replace(/^\uFEFF/, "");
    if (!text.trim()) return { empty: true, problems: [] };
    const parsed = parse(text, delimiter || detectDelimiter(text) || ",");
    if (parsed.tooLarge) return { tooLarge: true, problems: [] };

    const problems = parsed.quoteIssues
      .filter(({ check }) => check !== "stray-quote")
      .map(({ line, message }) => ({ line, message }));
    const [header, ...rows] = parsed.records.filter((record) => !isBlank(record));
    const columns = header.cells.map((cell) => cell.trim());
    columns.forEach((name, index) => {
      if (columns.indexOf(name) !== index) {
        problems.push({
          line: header.line,
          message: name ? `Two columns are named "${name}".` : "More than one column has no name.",
        });
      }
    });
    rows.forEach((record) => {
      if (!record.broken && record.cells.length !== columns.length) {
        problems.push({
          line: record.line,
          message: `This row has ${plural(record.cells.length, "value")}. The header has ${columns.length}.`,
        });
      }
    });
    problems.sort((a, b) => a.line - b.line);
    return { columns, notes, problems, rows };
  }

  function sharedColumns(before, after) {
    return before.columns.filter((name) => after.columns.includes(name));
  }

  // The value without the differences that spreadsheets often add to an ID.
  function loose(value) {
    return value.trim().toLowerCase().replace(/^0+(?=\d)/, "");
  }

  function looseKey(id) {
    return JSON.stringify(id.map(loose));
  }

  function countShared(before, after, name, normalize) {
    const position = before.columns.indexOf(name);
    const target = after.columns.indexOf(name);
    const values = new Set();
    before.rows.forEach(({ cells }) => {
      if (cells[position].trim()) values.add(normalize(cells[position]));
    });
    const total = values.size;
    after.rows.forEach(({ cells }) => values.delete(normalize(cells[target])));
    return { missing: values.size, shared: total - values.size };
  }

  // The shared column with the most different values that appear in both files. Ties go to the first.
  function suggestKey(before, after) {
    let best = { score: -1, name: undefined };
    sharedColumns(before, after).forEach((name) => {
      const exact = countShared(before, after, name, (value) => value);
      // Values may be missing because a spreadsheet changed how the IDs are written.
      const similar = exact.missing ? countShared(before, after, name, loose).shared : 0;
      const score = Math.max(exact.shared, similar);
      if (score > best.score) best = { score, name };
    });
    return best.name;
  }

  function canonicalNumber(value) {
    if (!PLAIN_NUMBER.test(value)) return null;
    const short = value.includes(".") ? value.replace(/\.?0+$/, "") : value;
    return short === "-0" ? "0" : short;
  }

  function sameNumber(a, b) {
    const number = canonicalNumber(a.trim());
    return number !== null && number === canonicalNumber(b.trim());
  }

  function withoutSpacing(value) {
    return value.replace(/\r\n?/g, "\n").trim();
  }

  // Groups rows by ID and sets aside IDs that are blank or used more than once.
  function indexRows(file, keys) {
    const positions = keys.map((name) => file.columns.indexOf(name));
    const byKey = new Map();
    const blank = [];
    file.rows.forEach((record) => {
      const id = positions.map((position) => record.cells[position]);
      if (id.some((part) => !part.trim())) {
        blank.push(record.line);
        return;
      }
      const key = JSON.stringify(id);
      const entry = byKey.get(key);
      if (entry) entry.lines.push(record.line);
      else byKey.set(key, { id, cells: record.cells, lines: [record.line] });
    });
    return { blank, byKey };
  }

  function compare(before, after, { keys, numbers = true }) {
    const shared = sharedColumns(before, after).filter((name) => !keys.includes(name));
    const pairs = shared.map((name) => [name, before.columns.indexOf(name), after.columns.indexOf(name)]);
    const old = indexRows(before, keys);
    const current = indexRows(after, keys);
    const repeated = [];
    const result = { added: [], removed: [], changed: [], same: 0, spacing: 0, sameNumbers: 0, sameNumberExample: null };

    new Set([...old.byKey.keys(), ...current.byKey.keys()]).forEach((key) => {
      const oldLines = old.byKey.get(key)?.lines || [];
      const newLines = current.byKey.get(key)?.lines || [];
      if (oldLines.length > 1 || newLines.length > 1) {
        repeated.push({ id: (old.byKey.get(key) || current.byKey.get(key)).id, oldLines, newLines });
        old.byKey.delete(key);
        current.byKey.delete(key);
      }
    });

    const events = [];
    current.byKey.forEach(({ id, cells, lines }, key) => {
      const match = old.byKey.get(key);
      if (!match) {
        const row = { id, line: lines[0] };
        result.added.push(row);
        events.push({ id, change: "added" });
        return;
      }
      const changes = [];
      pairs.forEach(([column, from, to]) => {
        const [oldValue, newValue] = [match.cells[from], cells[to]];
        if (oldValue === newValue) return;
        if (numbers && sameNumber(oldValue, newValue)) {
          result.sameNumbers += 1;
          result.sameNumberExample ||= [oldValue, newValue];
          return;
        }
        if (withoutSpacing(oldValue) === withoutSpacing(newValue)) result.spacing += 1;
        changes.push({ column, old: oldValue, new: newValue });
      });
      if (changes.length) {
        result.changed.push({ id, changes });
        changes.forEach((change) => events.push({ id, change: "changed", ...change }));
      } else {
        result.same += 1;
      }
    });
    old.byKey.forEach(({ id, lines }, key) => {
      if (current.byKey.has(key)) return;
      result.removed.push({ id, line: lines[0] });
      events.push({ id, change: "removed" });
    });

    const removedByLooseKey = new Map(result.removed.map(({ id }) => [looseKey(id), id]));
    const lookAlikes = result.added
      .filter(({ id }) => removedByLooseKey.has(looseKey(id)))
      .map(({ id }) => ({ old: removedByLooseKey.get(looseKey(id)), new: id }));

    return {
      ...result,
      keys,
      events,
      repeated,
      lookAlikes,
      blankOld: old.blank,
      blankNew: current.blank,
      oldRows: before.rows.length,
      newRows: after.rows.length,
      matched: result.changed.length + result.same,
      compared: shared,
      onlyOld: before.columns.filter((name) => !after.columns.includes(name)),
      onlyNew: after.columns.filter((name) => !before.columns.includes(name)),
    };
  }

  function csvCell(value) {
    return /[",\r\n]/.test(value) ? `"${value.replaceAll('"', '""')}"` : value;
  }

  // Same layout as the script in /blog/compare-two-csv-files.
  function changesCsv(result) {
    const rows = [
      [...result.keys, "change", "column", "old", "new"],
      ...result.events.map((event) => [...event.id, event.change, event.column ?? "", event.old ?? "", event.new ?? ""]),
    ];
    return `${rows.map((row) => row.map(csvCell).join(",")).join("\n")}\n`;
  }

  function element(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
  }

  const columnName = (name) => name || "(column without a name)";
  const idText = (id) => id.join(" + ");
  const lineList = (lines) =>
    `line${lines.length === 1 ? "" : "s"} ${lines.slice(0, 5).join(", ")}${lines.length > 5 ? ` and ${lines.length - 5} more` : ""}`;

  function valueNode(value) {
    if (value === "") return element("em", "text-slate-600 dark:text-neutral-300", "blank");
    return element("span", "whitespace-pre-wrap", value);
  }

  function section(title, ...children) {
    const node = element("section", "border-t border-slate-950/15 py-5 dark:border-white/20");
    node.append(element("h3", "text-lg font-semibold", title), ...children);
    return node;
  }

  function note(text) {
    return element("p", "mt-1 max-w-[75ch] break-words text-slate-600 dark:text-neutral-300", text);
  }

  function table(headings, rows) {
    const wrapper = element("div", "mt-3 overflow-x-auto");
    wrapper.tabIndex = 0;
    wrapper.setAttribute("role", "group");
    wrapper.setAttribute("aria-label", headings.join(", "));
    const node = element("table", "w-full text-left text-sm");
    const head = element("tr", "border-b border-slate-950/15 dark:border-white/20");
    headings.forEach((heading) => {
      const cell = element("th", "py-2 pr-4 font-semibold", heading);
      cell.scope = "col";
      head.append(cell);
    });
    const body = element("tbody");
    rows.forEach((cells) => {
      const row = element("tr", "border-b border-slate-950/10 align-top dark:border-white/10");
      cells.forEach((content) => {
        const cell = element("td", "min-w-24 max-w-sm break-words py-2 pr-4");
        cell.append(content);
        row.append(cell);
      });
      body.append(row);
    });
    const top = element("thead");
    top.append(head);
    node.append(top, body);
    wrapper.append(node);
    return wrapper;
  }

  function capped(rows, total, where) {
    return total > rows.length ? [note(`Showing the first ${rows.length} of ${total.toLocaleString("en-US")}. ${where}`)] : [];
  }

  function bullets(items) {
    const node = element("ul", "mt-2 grid gap-1 break-words");
    node.setAttribute("role", "list");
    node.append(...items.map((text) => element("li", "min-w-0", text)));
    return node;
  }

  async function decodeFile(source) {
    if (source.size > MAX_BYTES) return { error: `${source.name} is too large. The limit is 20 MB.` };
    try {
      const decoded = decode(await source.arrayBuffer());
      if (decoded.notCsv) {
        return { error: `${source.name} is a spreadsheet or ZIP file, not a CSV. Save the sheet as CSV UTF-8 first.` };
      }
      return { file: { source, ...decoded } };
    } catch (_error) {
      return { error: `${source.name} could not be read. If you changed it after choosing it, choose it again.` };
    }
  }

  Rowset.csvCompare = { changesCsv, compare, csvCell, load, suggestKey };
  // Shared with csv-merger.js.
  Rowset.csvView = { bullets, capped, columnName, decodeFile, element, note, section, table };

  function mount(root) {
    const find = (name) => root.querySelector(`[data-compare-${name}]`);
    const sides = ["old", "new"].map((name) => ({
      name,
      input: find(`${name}-text`),
      fileInput: find(`${name}-file`),
      example: find(`${name}-text`).value,
      file: null,
      // Shown while a file is being read, or when it could not be used.
      status: "",
      readId: 0,
    }));
    const keySelect = find("key");
    const secondSelect = find("second-key");
    const delimiterSelect = find("delimiter");
    const numbersInput = find("numbers");
    const results = find("results");
    const resultTitle = find("headline");
    const resultSummary = find("summary");
    const list = find("list");
    const downloadButton = find("download");
    let chosenKey = null;
    let latest = null;
    let runId = 0;
    // Files that finished loading. Each of them already reports its own comparison.
    let reads = 0;

    const textOf = (side) => (side.file ? side.file.text : side.input.value);
    const isExample = () => sides.every((side) => !side.file && side.input.value === side.example);

    function showMessage(title, detail = "", nodes = []) {
      latest = null;
      resultTitle.textContent = title;
      resultSummary.textContent = detail;
      list.replaceChildren(...nodes);
      downloadButton.hidden = true;
      results.hidden = false;
    }

    function clearResults() {
      latest = null;
      results.hidden = true;
    }

    function warnings(result, files) {
      const items = [];
      files.forEach((file, index) => file.notes.forEach((text) => items.push(`${index ? "New" : "Old"} file: ${text}`)));
      if (!result.matched && result.oldRows && result.newRows) {
        items.push(
          result.repeated.some(({ oldLines, newLines }) => oldLines.length && newLines.length)
            ? "Every ID that is in both files is repeated. Choose another ID column or add a second one."
            : "No ID appears in both files. Check that you chose the right ID column.",
        );
      } else if (result.removed.length >= 5 && result.removed.length / result.oldRows > 0.2) {
        const share = Math.round((result.removed.length / result.oldRows) * 100);
        items.push(`${share}% of the old rows are missing from the new file. Check that the new file is complete.`);
      }
      if (result.lookAlikes.length) {
        const first = result.lookAlikes[0];
        items.push(
          `${plural(result.lookAlikes.length, "added ID")} ${result.lookAlikes.length === 1 ? "matches" : "match"} a removed one except for outer spaces, capital letters or leading zeros, such as "${idText(first.old)}" and "${idText(first.new)}".`,
        );
      }
      if (result.sameNumbers) {
        const [a, b] = result.sameNumberExample;
        items.push(
          `${plural(result.sameNumbers, "value")} ${result.sameNumbers === 1 ? "is" : "are"} the same number written differently, such as "${a}" and "${b}", and not counted as changed.`,
        );
      }
      if (result.spacing) {
        items.push(
          `${plural(result.spacing, "changed value")} ${result.spacing === 1 ? "differs" : "differ"} only by spaces at the start or end, or by the kind of line break.`,
        );
      }
      [["old", result.onlyOld], ["new", result.onlyNew]].forEach(([name, columns]) => {
        if (columns.length) {
          items.push(`Only in the ${name} file, so not compared: ${columns.map(columnName).join(", ")}.`);
        }
      });
      if (!result.compared.length) items.push("The files share only the ID, so no other values were compared.");
      return items;
    }

    function render(result, files) {
      latest = result;
      const differences = result.added.length + result.removed.length + result.changed.length;
      const skipped = result.repeated.length + result.blankOld.length + result.blankNew.length;
      const example = isExample() ? "Example files: " : "";
      const counts = `${result.added.length.toLocaleString("en-US")} added, ${result.removed.length.toLocaleString("en-US")} removed, ${result.changed.length.toLocaleString("en-US")} changed`;
      const columnsDiffer = result.onlyOld.length || result.onlyNew.length;
      const nothing = skipped || columnsDiffer ? "No differences in what was compared" : "No differences found";
      resultTitle.textContent = example + (differences ? counts : nothing);
      resultSummary.textContent = `${plural(result.oldRows, "old row")}, ${plural(result.newRows, "new row")}, ${plural(result.same, "row")} unchanged. Matched by ${result.keys.map(columnName).join(" + ")}.`;

      const nodes = [];
      const messages = warnings(result, files);
      if (messages.length) nodes.push(section("Check first", bullets(messages)));
      if (skipped) {
        const shown = result.repeated.slice(0, SHOWN_PROBLEMS);
        const items = shown.map(({ id, oldLines, newLines }) => {
          const places = [];
          if (oldLines.length) places.push(`old file ${lineList(oldLines)}`);
          if (newLines.length) places.push(`new file ${lineList(newLines)}`);
          return `${idText(id)}: ${places.join("; ")}`;
        });
        if (result.blankOld.length) items.push(`No ID: old file ${lineList(result.blankOld)}`);
        if (result.blankNew.length) items.push(`No ID: new file ${lineList(result.blankNew)}`);
        nodes.push(
          section(
            "Not compared: repeated or missing IDs",
            note("These rows are not in the counts or the download, because nothing shows which rows belong together."),
            bullets(items),
            ...capped(shown, result.repeated.length, "The rest are repeated IDs too."),
          ),
        );
      }
      if (result.changed.length) {
        const cells = [];
        for (const { id, changes } of result.changed) {
          if (cells.length >= SHOWN_ROWS) break;
          changes.forEach((change) =>
            cells.push([idText(id), columnName(change.column), valueNode(change.old), valueNode(change.new)]),
          );
        }
        const shown = cells.slice(0, SHOWN_ROWS);
        const total = result.changed.reduce((sum, { changes }) => sum + changes.length, 0);
        nodes.push(
          section(
            `Changed (${plural(result.changed.length, "row")}, ${plural(total, "value")})`,
            table(["ID", "Column", "Old", "New"], shown),
            ...capped(shown, total, "Download the changes to see all of them."),
          ),
        );
      }
      [["Added", result.added, "new"], ["Removed", result.removed, "old"]].forEach(([title, rows, name]) => {
        if (!rows.length) return;
        const shown = rows.slice(0, SHOWN_ROWS);
        nodes.push(
          section(
            `${title} (${plural(rows.length, "row")})`,
            table(["ID", `Line in the ${name} file`], shown.map(({ id, line }) => [idText(id), String(line)])),
            ...capped(shown, rows.length, "Download the changes to see all of them."),
          ),
        );
      });
      list.replaceChildren(...nodes);
      downloadButton.hidden = !differences;
      results.hidden = false;
    }

    function setKeyOptions(columns, key, second) {
      const option = (name) => new window.Option(columnName(name), `=${name}`);
      keySelect.replaceChildren(...(columns.length ? columns.map(option) : [new window.Option("Add both files first", "")]));
      secondSelect.replaceChildren(
        new window.Option("None", ""),
        ...columns.filter((name) => name !== key).map(option),
      );
      if (columns.length) keySelect.value = `=${key}`;
      secondSelect.value = second === null ? "" : `=${second}`;
    }

    // Reports that a comparison ran. Never add file names, column names, counts or values.
    function track(outcome) {
      if (!window.Rowset?.hasAnalyticsConsent?.() || isExample()) return;
      window.posthog?.capture?.("rowset_csv_compare_used", {
        event_version: 1,
        environment: window.Rowset.posthogEnvironment || "unknown",
        input_type: sides.some((side) => side.file) ? "file" : "paste",
        outcome,
        traffic_category: window.Rowset.posthogPageviewContext?.trafficCategory || "",
      });
    }

    function run({ record = false } = {}) {
      const missing = sides.filter((side) => !textOf(side).trim());
      if (missing.length) {
        setKeyOptions([], null, null);
        const empty = missing.find((side) => side.file);
        const statuses = missing.map((side) => side.status).filter(Boolean);
        if (statuses.length) showMessage(statuses.join(" "));
        else if (empty) showMessage(`The ${empty.name} file is empty.`);
        else if (missing.length === 2) showMessage("Add an old file and a new file first.");
        else showMessage(`Now add the ${missing[0].name} file.`);
        return;
      }
      const long = sides.find((side) => !side.file && side.input.value.length > MAX_BYTES);
      if (long) {
        showMessage(`The ${long.name} text is too long. The limit is 20 MB.`);
        return;
      }
      const files = sides.map((side) =>
        load(textOf(side), { delimiter: delimiterSelect.value, notes: side.file ? side.file.notes : [] }),
      );
      const large = files.findIndex((file) => file.tooLarge);
      if (large >= 0) {
        showMessage(`The ${sides[large].name} file has more than 2 million rows or 10,000 columns, so the files were not compared.`);
        return;
      }
      if (files.some((file) => file.problems.length)) {
        setKeyOptions([], null, null);
        showMessage(
          "Not compared: some rows cannot be read",
          "A row that cannot be read would look like a removed or changed one. Fix these lines, then compare again.",
          files.flatMap((file, index) => {
            if (!file.problems.length) return [];
            const shown = file.problems.slice(0, SHOWN_PROBLEMS);
            return [
              section(
                `${index ? "New" : "Old"} file (${plural(file.problems.length, "problem")})`,
                bullets(shown.map(({ line, message }) => `Line ${line}: ${message}`)),
                ...capped(shown, file.problems.length, "Check the file on its own to see more."),
              ),
            ];
          }),
        );
        if (record) track("not_compared");
        return;
      }
      const [before, after] = files;
      const columns = sharedColumns(before, after);
      if (!columns.length) {
        setKeyOptions([], null, null);
        showMessage(
          "Not compared: the files have no column name in common",
          "The first row of each file must have the column names, and the ID column needs the same name in both.",
        );
        if (record) track("not_compared");
        return;
      }
      const kept = chosenKey && columns.includes(chosenKey.key);
      const key = kept ? chosenKey.key : suggestKey(before, after);
      const second = kept && columns.includes(chosenKey.second) && chosenKey.second !== key ? chosenKey.second : null;
      setKeyOptions(columns, key, second);
      const result = compare(before, after, {
        keys: second === null ? [key] : [key, second],
        numbers: numbersInput.checked,
      });
      render(result, files);
      if (record) track(result.events.length ? "differences" : "no_differences");
    }

    // Starting with your own file removes the example from the other side too.
    function dropExample(side) {
      const other = sides.find((candidate) => candidate !== side);
      if (other.file || other.input.value !== other.example) return;
      other.input.value = "";
      chosenKey = null;
      setKeyOptions([], null, null);
    }

    function setFile(side, file, status = "") {
      side.file = file;
      side.status = status;
      const loaded = find(`${side.name}-loaded`);
      loaded.textContent = file ? `Using ${file.source.name}` : "";
      loaded.hidden = !file;
    }

    async function readFile(side, chosen) {
      const id = (side.readId += 1);
      runId += 1;
      setFile(side, null, `Reading ${chosen.name}…`);
      side.input.value = "";
      dropExample(side);
      run();
      const { error, file } = await decodeFile(chosen);
      if (id !== side.readId) return;
      reads += 1;
      setFile(side, file || null, error);
      run({ record: true });
    }

    sides.forEach((side) => {
      side.input.addEventListener("focus", () => {
        if (side.input.value === side.example) side.input.select();
      });
      side.input.addEventListener("input", () => {
        side.readId += 1;
        runId += 1;
        setFile(side, null);
        side.fileInput.value = "";
        dropExample(side);
        clearResults();
      });
      // Lets the same file be chosen again after it was edited.
      side.fileInput.addEventListener("click", () => {
        side.fileInput.value = "";
      });
      side.fileInput.addEventListener("change", () => {
        if (side.fileInput.files[0]) readFile(side, side.fileInput.files[0]);
      });
    });

    // Reads chosen files again, in case they were saved since.
    find("run").addEventListener("click", async () => {
      const id = (runId += 1);
      const readsBefore = reads;
      const chosen = sides.filter((side) => side.file);
      const fresh = await Promise.all(chosen.map((side) => decodeFile(side.file.source)));
      if (id !== runId) return;
      chosen.forEach((side, index) => setFile(side, fresh[index].file || null, fresh[index].error));
      run({ record: reads === readsBefore });
    });
    find("clear").addEventListener("click", () => {
      runId += 1;
      sides.forEach((side) => {
        side.readId += 1;
        setFile(side, null);
        side.fileInput.value = "";
        side.input.value = "";
      });
      chosenKey = null;
      setKeyOptions([], null, null);
      clearResults();
      sides[0].input.focus();
    });

    function rerun() {
      if (sides.every((side) => textOf(side).trim())) run();
    }
    [keySelect, secondSelect].forEach((select) =>
      select.addEventListener("change", () => {
        const second = secondSelect.value && secondSelect.value !== keySelect.value ? secondSelect.value.slice(1) : null;
        chosenKey = { key: keySelect.value.slice(1), second };
        rerun();
      }),
    );
    delimiterSelect.addEventListener("change", rerun);
    numbersInput.addEventListener("change", rerun);
    downloadButton.addEventListener("click", () => {
      if (!latest) return;
      const url = window.URL.createObjectURL(new window.Blob([changesCsv(latest)], { type: "text/csv;charset=utf-8" }));
      const link = element("a");
      link.href = url;
      link.download = "changes.csv";
      link.click();
      setTimeout(() => window.URL.revokeObjectURL(url), 1000);
    });

    root.querySelectorAll("[data-compare-control]").forEach((control) => {
      control.disabled = false;
    });
    run();
  }

  document.querySelectorAll?.("[data-csv-compare]").forEach(mount);
})();
