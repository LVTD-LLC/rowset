(function () {
  const Rowset = (window.Rowset = window.Rowset || {});
  const MAX_BYTES = 20 * 1024 * 1024;
  const STORED_PER_CHECK = 50;
  const SHOWN_PER_CHECK = 10;
  const MAX_ROWS = 2_000_000;
  const MAX_COLUMNS = 10_000;
  const DELIMITERS = [
    { value: ",", name: "commas" },
    { value: ";", name: "semicolons" },
    { value: "\t", name: "tabs" },
    { value: "|", name: "pipes" },
  ];
  const CHECKS = {
    "unclosed-quote": ["error", "Quote never closed"],
    "after-quote": ["error", "Text after a closing quote"],
    "column-count": ["error", "Wrong number of columns"],
    "blank-header": ["error", "Column without a name"],
    "duplicate-header": ["error", "Repeated column name"],
    "blank-key": ["error", "Missing ID"],
    "duplicate-key": ["error", "Repeated ID"],
    encoding: ["warning", "Text encoding"],
    "null-character": ["warning", "Null characters"],
    "stray-quote": ["warning", "Quote inside an unquoted value"],
    "blank-line": ["warning", "Blank line"],
    "line-endings": ["warning", "Mixed line endings"],
    "duplicate-row": ["warning", "Repeated row"],
    "outer-spaces": ["warning", "Spaces around values"],
    "mixed-types": ["warning", "Text in a number column"],
    "leading-zeros": ["warning", "Numbers that start with zero"],
    "long-numbers": ["warning", "Whole numbers longer than 15 digits"],
  };
  const WHOLE = String.raw`(?:\d+|\d{1,3}(?:,\d{3})+)`;
  const NUMBER = new RegExp(String.raw`^[+-]?(?:${WHOLE}(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$`, "i");
  const WHOLE_NUMBER = new RegExp(`^[+-]?${WHOLE}$`);

  function plural(count, word) {
    return `${count.toLocaleString("en-US")} ${word}${count === 1 ? "" : "s"}`;
  }

  function quoted(value) {
    const text = value.replace(/\s+/g, " ");
    return `"${text.length > 40 ? `${text.slice(0, 40)}…` : text}"`;
  }

  // Reads the text one record at a time and keeps going after a quoting mistake.
  function parse(text, delimiter) {
    const records = [];
    const quoteIssues = [];
    const endings = { crlf: 0, lf: 0, cr: 0 };
    let position = 0;
    let line = 1;

    function takeLineBreak() {
      if (text[position] === "\r" && text[position + 1] === "\n") {
        endings.crlf += 1;
        position += 2;
      } else {
        endings[text[position] === "\r" ? "cr" : "lf"] += 1;
        position += 1;
      }
      line += 1;
    }

    function atFieldEnd() {
      const character = text[position];
      return (
        position >= text.length ||
        character === delimiter ||
        character === "\n" ||
        character === "\r"
      );
    }

    while (position < text.length) {
      const record = { line, cells: [], quoted: false, broken: false };
      let more = true;

      while (more) {
        if (text[position] === '"') {
          const openedOn = line;
          let value = "";
          let closed = false;
          record.quoted = true;
          position += 1;
          let start = position;

          while (position < text.length) {
            const character = text[position];
            if (character === '"') {
              if (text[position + 1] !== '"') {
                value += text.slice(start, position);
                position += 1;
                closed = true;
                break;
              }
              value += text.slice(start, position + 1);
              position += 2;
              start = position;
            } else if (character === "\n" || character === "\r") {
              const inQuotes = { ...endings };
              takeLineBreak();
              Object.assign(endings, inQuotes);
            } else {
              position += 1;
            }
          }

          if (!closed) {
            value += text.slice(start);
            record.broken = true;
            quoteIssues.push({
              check: "unclosed-quote",
              line: openedOn,
              message:
                "A quoted value starts here and never ends, so the rest of the file is read as one value.",
            });
          } else if (!atFieldEnd()) {
            const extraStart = position;
            while (!atFieldEnd()) position += 1;
            const extra = text.slice(extraStart, position);
            value += extra;
            record.broken = true;
            quoteIssues.push({
              check: "after-quote",
              line,
              message:
                openedOn === line
                  ? `${quoted(extra)} comes after the closing quote. Write a quote inside a value as two quotes ("").`
                  : `${quoted(extra)} comes after a closing quote. The value was opened on line ${openedOn}, so look for a missing quote there.`,
            });
          }
          record.cells.push(value);
        } else {
          const start = position;
          while (!atFieldEnd()) position += 1;
          const value = text.slice(start, position);
          if (value.includes('"')) {
            quoteIssues.push({
              check: "stray-quote",
              line,
              message: `${quoted(value)} contains a quote but does not start with one. Programs read this differently.`,
            });
          }
          record.cells.push(value);
        }

        if (record.cells.length > MAX_COLUMNS) return { tooLarge: true };
        more = text[position] === delimiter;
        if (more) position += 1;
      }

      if (position < text.length) takeLineBreak();
      records.push(record);
      if (records.length > MAX_ROWS + 1) return { tooLarge: true };
    }

    return { records, quoteIssues, endings };
  }

  function isBlank(record) {
    return !record.quoted && record.cells.length === 1 && record.cells[0].trim() === "";
  }

  function detectDelimiter(text) {
    const sample = text.slice(0, 65536);
    // Commas that sit only between digits are decimal commas.
    const decimalCommas = !/(?:^|\D),|,(?:\D|$)/m.test(sample);
    let best = { score: 0, width: 1, value: "" };

    DELIMITERS.forEach(({ value }) => {
      let records = parse(sample, value).records || [];
      if (sample.length < text.length && records.length > 1) records = records.slice(0, -1);
      records = records.filter((record) => !isBlank(record)).slice(0, 50);
      const width = records[0]?.cells.length || 0;
      if (width < 2) return;
      const score = records.filter(({ broken, cells }) => !broken && cells.length === width).length / records.length;
      const beatsDecimalComma = best.value === "," && decimalCommas && score > 0.5;
      if (beatsDecimalComma || score > best.score || (score === best.score && width > best.width)) {
        best = { score, width, value };
      }
    });

    return best.value;
  }

  function validate(source, options = {}) {
    const text = source.replace(/^\uFEFF/, "");
    const groups = new Map();
    let problems = 0;
    let warnings = 0;

    function report(check, line, message) {
      const [level, title] = CHECKS[check];
      const group = groups.get(check) || { check, level, title, count: 0, items: [] };
      group.count += 1;
      if (group.items.length < STORED_PER_CHECK) {
        group.items.push({ line, message: typeof message === "function" ? message() : message });
      }
      groups.set(check, group);
      if (level === "error") problems += 1;
      else warnings += 1;
    }

    if (!text.trim()) return { empty: true };

    const detected = options.delimiter || detectDelimiter(text);
    const delimiter = detected || ",";
    const { records, quoteIssues, endings, tooLarge } = parse(text, delimiter);
    if (tooLarge) return { tooLarge: true };
    quoteIssues.forEach(({ check, line, message }) => report(check, line, message));

    (options.notes || []).forEach((message) => report("encoding", null, message));
    if (text.includes("\uFFFD")) {
      report(
        "encoding",
        text.slice(0, text.indexOf("\uFFFD")).split(/\r\n|\r|\n/).length,
        "This line contains the � symbol, which marks a letter that an earlier program could not read.",
      );
    }
    if (text.includes("\0")) {
      report("null-character", null, "The file contains null characters, which many importers reject.");
    }
    const usedEndings = Object.values(endings).filter(Boolean).length;
    if (usedEndings > 1) {
      report("line-endings", null, "The file uses more than one kind of line break. Save it again with one kind.");
    }

    const filled = [];
    records.forEach((record) => {
      if (isBlank(record)) report("blank-line", record.line, "This line is empty.");
      else filled.push(record);
    });

    const hasHeader = options.hasHeader !== false;
    const first = filled[0];
    const width = first.cells.length;
    const columns = first.cells.map((cell, index) =>
      hasHeader && cell.trim() ? cell.trim() : `Column ${index + 1}`,
    );
    const rows = hasHeader ? filled.slice(1) : filled;

    if (hasHeader) {
      const seen = new Map();
      first.cells.forEach((cell, index) => {
        const name = cell.trim();
        if (!name) {
          report("blank-header", first.line, `Column ${index + 1} has no name.`);
          return;
        }
        const normalized = name.toLowerCase();
        if (seen.has(normalized)) {
          report(
            "duplicate-header",
            first.line,
            `Columns ${seen.get(normalized) + 1} and ${index + 1} are both named ${quoted(name)}.`,
          );
        } else {
          seen.set(normalized, index);
        }
      });
    }

    const stats = columns.map(() => ({
      filled: 0,
      numbers: 0,
      texts: [],
      spaces: { count: 0, line: null },
      zeros: { count: 0, line: null, value: "" },
      long: { count: 0, line: null, value: "" },
    }));
    const keyIndex = Number.isInteger(options.keyIndex) && options.keyIndex < width ? options.keyIndex : -1;
    const keys = new Map();
    const wholeRows = new Map();

    function note(entry, line, value) {
      entry.count += 1;
      if (entry.line === null) {
        entry.line = line;
        entry.value = value;
      }
    }

    rows.forEach((record) => {
      if (record.broken) return;
      if (record.cells.length !== width) {
        report(
          "column-count",
          record.line,
          () => `This row has ${plural(record.cells.length, "value")}. The ${hasHeader ? "header" : "first row"} has ${width}.`,
        );
        return;
      }

      const rowKey = JSON.stringify(record.cells);
      if (wholeRows.has(rowKey)) {
        report("duplicate-row", record.line, () => `This row is identical to line ${wholeRows.get(rowKey)}.`);
      } else {
        wholeRows.set(rowKey, record.line);
      }

      record.cells.forEach((cell, index) => {
        const value = cell.trim();
        const column = stats[index];
        if (value !== cell) note(column.spaces, record.line, cell);
        if (!value) return;
        column.filled += 1;
        if (NUMBER.test(value)) column.numbers += 1;
        else column.texts.push([record.line, value]);
        if (/^0\d+$/.test(value)) note(column.zeros, record.line, value);
        if (WHOLE_NUMBER.test(value) && value.replace(/\D/g, "").length > 15) note(column.long, record.line, value);
      });

      if (keyIndex >= 0) {
        const key = record.cells[keyIndex].trim();
        if (!key) {
          report("blank-key", record.line, () => `${columns[keyIndex]} is empty.`);
        } else if (keys.has(key)) {
          report("duplicate-key", record.line, () => `${quoted(key)} is already used on line ${keys.get(key)}.`);
        } else {
          keys.set(key, record.line);
        }
      }
    });

    const mixed = [];
    stats.forEach((column, index) => {
      const name = quoted(columns[index]);
      if (column.spaces.count) {
        report(
          "outer-spaces",
          column.spaces.line,
          `${plural(column.spaces.count, "value")} in ${name} ${column.spaces.count === 1 ? "starts or ends" : "start or end"} with a space. This is the first.`,
        );
      }
      if (column.filled >= 5 && column.numbers < column.filled && column.numbers / column.filled >= 0.8) {
        column.texts.forEach(([line, value]) => mixed.push({ line, name, value }));
      }
      if (column.zeros.count) {
        report(
          "leading-zeros",
          column.zeros.line,
          `${plural(column.zeros.count, "value")} in ${name} ${column.zeros.count === 1 ? "starts" : "start"} with zero, such as ${quoted(column.zeros.value)}. Excel can remove the zeros when it opens the file.`,
        );
      }
      if (column.long.count) {
        report(
          "long-numbers",
          column.long.line,
          `${plural(column.long.count, "value")} in ${name} ${column.long.count === 1 ? "has" : "have"} 16 or more digits. Excel keeps only the first 15.`,
        );
      }
    });

    mixed
      .sort((a, b) => a.line - b.line)
      .forEach(({ line, name, value }) => {
        report("mixed-types", line, () => `${name} is mostly numbers, but this value is ${quoted(value)}.`);
      });

    const firstLine = (group) => Math.min(...group.items.map(({ line }) => line ?? Infinity));
    const byPriority = (a, b) =>
      (a.level === "error" ? 0 : 1) - (b.level === "error" ? 0 : 1) ||
      (firstLine(a) < firstLine(b) ? -1 : firstLine(a) > firstLine(b) ? 1 : 0);
    return {
      empty: false,
      columns,
      delimiter,
      delimiterFound: Boolean(detected),
      groups: [...groups.values()].sort(byPriority),
      keyColumn: keyIndex >= 0 ? columns[keyIndex] : "",
      problems,
      rows: rows.length,
      warnings,
    };
  }

  function decode(buffer) {
    const bytes = new Uint8Array(buffer);
    // XLSX and ODS files are ZIP archives; older XLS files use the OLE header.
    if ([[0x50, 0x4b, 0x03, 0x04], [0xd0, 0xcf, 0x11, 0xe0]].some((magic) => magic.every((byte, i) => bytes[i] === byte))) {
      return { notCsv: true };
    }
    const utf16 =
      bytes[0] === 0xff && bytes[1] === 0xfe
        ? "utf-16le"
        : bytes[0] === 0xfe && bytes[1] === 0xff
          ? "utf-16be"
          : "";
    if (utf16) {
      return {
        text: new window.TextDecoder(utf16).decode(bytes),
        notes: ["The file is saved as UTF-16. Many importers expect UTF-8."],
      };
    }
    try {
      return { text: new window.TextDecoder("utf-8", { fatal: true }).decode(bytes), notes: [] };
    } catch (_error) {
      return {
        text: new window.TextDecoder("windows-1252").decode(bytes),
        notes: [
          "The file is not valid UTF-8. We read it as Windows-1252, so accented letters below may be wrong.",
        ],
      };
    }
  }

  function headline(result) {
    if (!result.problems && !result.warnings) return "These checks found nothing wrong";
    const parts = [];
    if (result.problems) parts.push(plural(result.problems, "problem"));
    if (result.warnings) parts.push(plural(result.warnings, "warning"));
    return parts.join(" and ");
  }

  function summary(result) {
    const separator = DELIMITERS.find(({ value }) => value === result.delimiter)?.name;
    const parts = [
      `${plural(result.rows, "row")} and ${plural(result.columns.length, "column")}`,
      result.delimiterFound ? `separated by ${separator}` : "no separator found",
      result.keyColumn ? `IDs checked in ${quoted(result.keyColumn)}` : "IDs not checked",
    ];
    return `${parts.join(", ")}.`;
  }

  function reportText(result, name) {
    const lines = [`CSV check: ${name}`, headline(result), summary(result)];
    result.groups.forEach((group) => {
      lines.push("", `${group.level === "error" ? "Problem" : "Warning"}: ${group.title} (${group.count})`);
      group.items.forEach((item) => {
        lines.push(`- ${item.line ? `Line ${item.line}: ` : ""}${item.message}`);
      });
      if (group.count > group.items.length) lines.push(`- ${group.count - group.items.length} more`);
    });
    return lines.join("\n");
  }

  Rowset.csvValidator = { decode, detectDelimiter, isBlank, parse, plural, reportText, summary, validate };

  function element(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
  }

  function mount(root) {
    const find = (name) => root.querySelector(`[data-csv-${name}]`);
    const input = find("text");
    const fileInput = find("file");
    const keySelect = find("key");
    const delimiterSelect = find("delimiter");
    const headerInput = find("header");
    const results = find("results");
    const resultTitle = find("headline");
    const resultSummary = find("summary");
    const list = find("list");
    const copyButton = find("copy");
    const example = input.value;
    let file = null;
    let keyChoice = root.dataset.csvExampleKey ? { index: 0, name: root.dataset.csvExampleKey } : null;
    let columnNames = [];
    let latest = null;
    let readId = 0;

    function sourceName() {
      if (file) return file.name;
      return input.value === example ? "Example file" : "Pasted text";
    }

    function showMessage(message) {
      latest = null;
      resultTitle.textContent = message;
      resultSummary.textContent = "";
      list.replaceChildren();
      copyButton.hidden = true;
      results.hidden = false;
    }

    // Keeps the chosen column by position while its name matches, and otherwise finds it by name.
    function updateKeyOptions(columns, keepPosition = false) {
      const keep = keepPosition && keySelect.value !== "";
      const options = [new window.Option("Do not check IDs", "")];
      columns.forEach((name, index) => {
        const repeated = columns.indexOf(name) !== columns.lastIndexOf(name);
        options.push(new window.Option(repeated ? `${name} (column ${index + 1})` : name, String(index)));
      });
      keySelect.replaceChildren(...options);
      let index = -1;
      if (keyChoice) {
        const samePlace =
          keyChoice.index < columns.length && (keep || columns[keyChoice.index] === keyChoice.name);
        index = samePlace ? keyChoice.index : columns.indexOf(keyChoice.name);
      }
      if (index >= 0) keyChoice = { index, name: columns[index] };
      columnNames = columns;
      keySelect.value = index >= 0 ? String(index) : "";
      return index;
    }

    function render(result) {
      latest = result;
      resultTitle.textContent = `${sourceName()}: ${headline(result)}`;
      resultSummary.textContent = summary(result);
      list.replaceChildren(
        ...result.groups.map((group) => {
          const section = element("section", "border-t border-slate-950/15 py-5 dark:border-white/20");
          const heading = element("h3", "flex flex-wrap items-baseline gap-x-3 text-lg font-semibold");
          heading.append(
            element(
              "span",
              group.level === "error"
                ? "text-red-700 dark:text-red-300"
                : "text-amber-800 dark:text-amber-200",
              group.level === "error" ? "Problem" : "Warning",
            ),
            element("span", "", `${group.title} (${group.count.toLocaleString("en-US")})`),
          );
          const items = element("ul", "mt-2 grid gap-1 break-words");
          items.setAttribute("role", "list");
          group.items.slice(0, SHOWN_PER_CHECK).forEach((item) => {
            const row = element("li", "min-w-0");
            if (item.line) row.append(element("strong", "font-semibold", `Line ${item.line}: `));
            row.append(item.message);
            items.append(row);
          });
          if (group.count > SHOWN_PER_CHECK) {
            items.append(
              element("li", "text-slate-600 dark:text-neutral-300", `${(group.count - SHOWN_PER_CHECK).toLocaleString("en-US")} more like this`),
            );
          }
          section.append(heading, items);
          return section;
        }),
      );
      copyButton.hidden = false;
      results.hidden = false;
    }

    // Reports that a check ran. Never add file names, column names, counts or values.
    function track(result) {
      if (!window.Rowset?.hasAnalyticsConsent?.()) return;
      if (!file && input.value === example) return;
      window.posthog?.capture?.("rowset_csv_validator_used", {
        event_version: 1,
        environment: window.Rowset.posthogEnvironment || "unknown",
        input_type: file ? "file" : "paste",
        outcome: result.problems ? "problems" : result.warnings ? "warnings" : "nothing_found",
        traffic_category: window.Rowset.posthogPageviewContext?.trafficCategory || "",
      });
    }

    function check({ keepPosition = false, record = false } = {}) {
      const text = file ? file.text : input.value;
      if (!file && text.length > MAX_BYTES) {
        showMessage("This text is too long. The limit is 20 MB.");
        return;
      }
      const options = {
        delimiter: delimiterSelect.value,
        hasHeader: headerInput.checked,
        notes: file ? file.notes : [],
      };
      let result = validate(text, options);
      if (result.tooLarge) {
        showMessage("This file has more than 2 million rows or 10,000 columns, so it was not checked.");
        return;
      }
      if (result.empty) {
        updateKeyOptions([]);
        showMessage(file ? "This file is empty." : "Paste some CSV text or choose a file first.");
        return;
      }
      const keyIndex = updateKeyOptions(result.columns, keepPosition);
      if (keyIndex >= 0) result = validate(text, { ...options, keyIndex });
      render(result);
      if (record) track(result);
    }

    function clearResults() {
      latest = null;
      results.hidden = true;
    }

    async function readFile(chosen) {
      const id = (readId += 1);
      file = null;
      input.value = "";
      if (chosen.size > MAX_BYTES) {
        showMessage("This file is too large. The limit is 20 MB.");
        return;
      }
      showMessage(`Checking ${chosen.name}…`);
      let decoded;
      try {
        decoded = decode(await chosen.arrayBuffer());
      } catch (_error) {
        if (id === readId) {
          showMessage("This file could not be read. If you changed it after choosing it, choose it again.");
        }
        return;
      }
      if (id !== readId) return;
      if (decoded.notCsv) {
        showMessage("This is a spreadsheet or ZIP file, not a CSV, so it was not checked. Save the sheet as CSV UTF-8 first.");
        return;
      }
      file = { name: chosen.name, source: chosen, ...decoded };
      check({ record: true });
    }

    find("check").addEventListener("click", () => {
      if (file) readFile(file.source);
      else check({ record: true });
    });
    find("clear").addEventListener("click", () => {
      readId += 1;
      file = null;
      keyChoice = null;
      fileInput.value = "";
      input.value = "";
      updateKeyOptions([]);
      clearResults();
      input.focus();
    });
    input.addEventListener("focus", () => {
      if (input.value === example) input.select();
    });
    input.addEventListener("input", () => {
      readId += 1;
      file = null;
      fileInput.value = "";
      clearResults();
    });
    function recheck(options) {
      if (file || input.value.trim()) check(options);
    }
    keySelect.addEventListener("change", () => {
      keyChoice = keySelect.value ? { index: Number(keySelect.value), name: columnNames[Number(keySelect.value)] } : null;
      recheck({ keepPosition: true });
    });
    delimiterSelect.addEventListener("change", () => recheck());
    headerInput.addEventListener("change", () => recheck({ keepPosition: true }));
    // Lets the same file be chosen again after it was edited.
    fileInput.addEventListener("click", () => {
      fileInput.value = "";
    });
    fileInput.addEventListener("change", () => {
      if (fileInput.files[0]) readFile(fileInput.files[0]);
    });
    copyButton.addEventListener("click", async () => {
      if (!latest) return;
      const copied = await Rowset.copyTextToClipboard?.(reportText(latest, sourceName()));
      copyButton.textContent = copied ? "Copied" : "Couldn’t copy, try again";
      setTimeout(() => {
        copyButton.textContent = "Copy report";
      }, 1600);
    });

    root.querySelectorAll("[data-csv-control]").forEach((control) => {
      control.disabled = false;
    });
    check();
  }

  document.querySelectorAll?.("[data-csv-validator]").forEach(mount);
})();
