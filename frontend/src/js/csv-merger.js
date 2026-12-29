// Stacks CSV files into one in the browser. Needs csv-validator.js and csv-compare.js for reading files.
(function () {
  const Rowset = (window.Rowset = window.Rowset || {});
  const { plural } = Rowset.csvValidator;
  const { csvCell, load } = Rowset.csvCompare;
  const { bullets, capped, columnName, decodeFile, element, note, section, table } = Rowset.csvView;
  const MAX_FILES = 100;
  const MAX_TOTAL_BYTES = 50 * 1024 * 1024;
  const SHOWN_ROWS = 20;
  const SHOWN_ITEMS = 10;

  // The column name without capital letters, spaces, hyphens and underscores.
  // A separator between two digits stays, because Q1_1 and Q11 are different columns.
  function looseName(name) {
    const isDigit = (character) => /\d/.test(character ?? "");
    const text = name
      .toLowerCase()
      .replace(/[\s_-]+/g, (run, at, all) => (isDigit(all[at - 1]) && isDigit(all[at + run.length]) ? "_" : ""));
    return text || name;
  }

  // Lists the output columns in order of first appearance and where each file keeps them.
  function planColumns(files, joinNames) {
    // Two columns in one file that differ only in spelling must stay apart in every file.
    const separate = new Set();
    files.forEach(({ columns }) => {
      const seen = new Set();
      columns.forEach((name) => {
        const loose = looseName(name);
        if (seen.has(loose)) separate.add(loose);
        seen.add(loose);
      });
    });

    const columns = [];
    const byKey = new Map();
    const spellings = new Map();
    const positions = files.map((file) => {
      const found = [];
      file.columns.forEach((name, position) => {
        const loose = looseName(name);
        const key = joinNames && !separate.has(loose) ? `loose:${loose}` : `exact:${name}`;
        if (!byKey.has(key)) {
          byKey.set(key, columns.length);
          columns.push(name);
        }
        found[byKey.get(key)] = position;
        if (!separate.has(loose)) spellings.set(loose, (spellings.get(loose) || new Set()).add(name));
      });
      return found;
    });
    return {
      columns,
      positions,
      // Columns written in more than one way, such as "Order ID" and "order_id".
      spellings: [...spellings.values()].filter((names) => names.size > 1).map((names) => [...names]),
    };
  }

  function merge(files, { joinNames = true, removeCopies = false, id = null, keep = "all", source = false } = {}) {
    const { columns, positions, spellings } = planColumns(files, joinNames);
    const idIndex = id === null ? -1 : columns.indexOf(id);
    // Only repeated IDs get a list, because most IDs in a large file appear once.
    const groups = new Map();
    let rows = [];
    let copies = 0;
    let droppedById = 0;

    files.forEach((file, fileIndex) => {
      const places = columns.map((_, index) => positions[fileIndex][index] ?? -1);
      file.rows.forEach((record) => {
        const cells = places.map((position) => (position < 0 ? "" : record.cells[position]));
        rows.push({ cells, file: fileIndex, line: record.line });
      });
    });
    const total = rows.length;

    function handleCopies() {
      const seen = new Set();
      rows = rows.filter(({ cells }) => {
        const text = JSON.stringify(cells);
        if (!seen.has(text)) {
          seen.add(text);
          return true;
        }
        copies += 1;
        return !removeCopies;
      });
    }

    function handleIds() {
      if (idIndex < 0) return;
      const byId = new Map();
      rows.forEach((row) => {
        const value = row.cells[idIndex];
        if (!value.trim()) return;
        const earlier = byId.get(value);
        if (!earlier) byId.set(value, row);
        else if (groups.has(value)) groups.get(value).push(row);
        else groups.set(value, [earlier, row]);
      });
      if (keep === "all") return;
      const dropped = new Set();
      groups.forEach((group) => {
        const kept = keep === "last" ? group.at(-1) : group[0];
        group.forEach((row) => {
          if (row !== kept) dropped.add(row);
        });
      });
      rows = rows.filter((row) => !dropped.has(row));
      droppedById = dropped.size;
    }

    // Choose the row to keep first. If a value changes and changes back, the last row is also a copy.
    if (keep === "all") {
      handleCopies();
      handleIds();
    } else {
      handleIds();
      handleCopies();
    }

    const blankIds = idIndex < 0 ? 0 : rows.filter(({ cells }) => !cells[idIndex].trim()).length;
    const repeated = [...groups].map(([value, group]) => ({
      id: value,
      places: group.map(({ file, line }) => ({ file, line })),
      differs: columns.filter((_, index) => group.some(({ cells }) => cells[index] !== group[0].cells[index])),
    }));

    let sourceName = null;
    if (source) {
      sourceName = "source_file";
      for (let number = 2; columns.includes(sourceName); number += 1) sourceName = `source_file_${number}`;
    }
    return {
      blankIds,
      columns,
      copies,
      droppedById,
      // Columns that a file lacks, so its rows are blank there.
      missing: files.map((_, fileIndex) => columns.filter((_name, index) => positions[fileIndex][index] === undefined)),
      names: files.map(({ name }) => name),
      removedCopies: removeCopies ? copies : 0,
      repeated,
      rows,
      sourceName,
      spellings,
      total,
      // Files that share no column with another file. Often their first row is not a header.
      unrelated: positions.map(
        (found, fileIndex) =>
          files.length > 1 &&
          !found.some((_, index) => positions.some((other, otherIndex) => otherIndex !== fileIndex && other[index] !== undefined)),
      ),
    };
  }

  // Columns that every file has can hold the ID.
  function idColumns(files, joinNames) {
    const { columns, positions } = planColumns(files, joinNames);
    return columns.filter((_, index) => positions.every((found) => found[index] !== undefined));
  }

  // Finds the chosen ID again after the files changed. A joined column can have another spelling then.
  function findId(columns, name, joinNames) {
    if (name === null || columns.includes(name)) return name;
    const similar = joinNames ? columns.filter((column) => looseName(column) === looseName(name)) : [];
    return similar.length === 1 ? similar[0] : null;
  }

  function outputRow(result, { cells, file }) {
    return result.sourceName ? [...cells, result.names[file]] : cells;
  }

  function outputHeader(result) {
    return result.sourceName ? [...result.columns, result.sourceName] : result.columns;
  }

  // One blank value on its own needs quotes, or the line would read as empty.
  function csvLine(cells) {
    return cells.length === 1 && !cells[0].trim() ? `"${cells[0]}"` : cells.map(csvCell).join(",");
  }

  function mergedCsv(result) {
    const lines = [csvLine(outputHeader(result))];
    result.rows.forEach((row) => lines.push(csvLine(outputRow(result, row))));
    return `${lines.join("\n")}\n`;
  }

  Rowset.csvMerger = { findId, idColumns, merge, mergedCsv };

  function list(names) {
    const shown = names.slice(0, SHOWN_ITEMS).map(columnName).join(", ");
    return names.length > SHOWN_ITEMS ? `${shown} and ${names.length - SHOWN_ITEMS} more` : shown;
  }

  function mount(root) {
    const find = (name) => root.querySelector(`[data-merger-${name}]`);
    const fileInput = find("files");
    const fileList = find("list");
    const status = find("status");
    const idSelect = find("id");
    const keepSelect = find("keep");
    const delimiterSelect = find("delimiter");
    const joinInput = find("join");
    const copiesInput = find("copies");
    const sourceInput = find("source");
    const results = find("results");
    const resultTitle = find("headline");
    const resultSummary = find("summary");
    const details = find("details");
    const downloadButton = find("download");
    let isExample = true;
    let files = [...root.querySelectorAll("[data-merger-example]")].map((node) => ({
      name: node.dataset.mergerExample,
      notes: [],
      size: 0,
      text: node.textContent.trim(),
    }));
    // The ID that was chosen, and the column it stands for in the current files, if any.
    let chosenId = "order_id";
    let idName = null;
    let latest = null;
    let generation = 0;
    // Added files are read one batch at a time, so their order stays the order they were added in.
    let queue = Promise.resolve();

    function button(text, label, action) {
      const node = element(
        "button",
        "fb-focus inline-flex min-h-11 items-center border border-slate-400 px-3 text-sm font-semibold hover:bg-white dark:hover:bg-neutral-800",
        text,
      );
      node.type = "button";
      node.setAttribute("aria-label", label);
      node.addEventListener("click", action);
      return node;
    }

    function renderFiles(loaded) {
      fileList.replaceChildren(
        ...files.map((file, index) => {
          const item = element("li", "flex flex-wrap items-center gap-3 border-t border-slate-950/15 py-3 dark:border-white/20");
          const label = element("p", "min-w-0 flex-1 basis-48 break-words");
          label.append(element("span", "font-semibold", file.name));
          const rows = loaded[index]?.rows;
          if (rows) label.append(` (${plural(rows.length, "row")})`);
          item.append(label);
          // The first file has the button too, so the focus stays on it after a move to the top.
          if (files.length > 1) {
            const up = button("Move up", `Move ${file.name} up`, () => {
              const position = files.indexOf(file);
              if (position < 1) return;
              files.splice(position - 1, 0, ...files.splice(position, 1));
              run();
              fileList.children[position - 1].querySelector("button").focus();
            });
            if (!index) {
              up.setAttribute("aria-disabled", "true");
              up.classList.add("opacity-50");
            }
            item.append(up);
          }
          item.append(
            button("Remove", `Remove ${file.name}`, () => {
              const position = files.indexOf(file);
              if (position < 0) return;
              files.splice(position, 1);
              if (!files.length) chosenId = null;
              run();
              const next = fileList.children[Math.min(position, files.length - 1)];
              (next ? [...next.querySelectorAll("button")].at(-1) : fileInput).focus();
            }),
          );
          return item;
        }),
      );
    }

    function showMessage(title, detail = "", nodes = []) {
      latest = null;
      resultTitle.textContent = title;
      resultSummary.textContent = detail;
      details.replaceChildren(...nodes);
      downloadButton.hidden = true;
      results.hidden = false;
    }

    function setIdOptions(columns) {
      idName = findId(columns, chosenId, joinInput.checked);
      idSelect.replaceChildren(
        new window.Option("None", ""),
        ...columns.map((name) => new window.Option(columnName(name), `=${name}`)),
      );
      idSelect.value = idName === null ? "" : `=${idName}`;
      keepSelect.disabled = idName === null;
    }

    function messages(result) {
      const items = [];
      files.forEach((file) => file.notes.forEach((text) => items.push(`${file.name}: ${text}`)));
      const texts = new Map();
      files.forEach((file) => {
        if (texts.has(file.text)) items.push(`${texts.get(file.text)} and ${file.name} have the same content.`);
        else texts.set(file.text, file.name);
      });
      result.missing.forEach((names, index) => {
        if (result.unrelated[index]) {
          items.push(
            `${result.names[index]} has no column name in common with the other files. Check that its first row has the column names.`,
          );
        } else if (names.length) {
          items.push(`${result.names[index]} has no column ${list(names)}. Its rows are blank there.`);
        }
      });
      result.spellings.forEach((names) => {
        const joined = names.map((name) => `"${name}"`).join(" and ");
        items.push(
          joinInput.checked ? `${joined} are joined as one column.` : `${joined} may be the same column. They are kept apart.`,
        );
      });
      if (result.copies) {
        const one = result.copies === 1;
        items.push(
          `${plural(result.copies, "row")} ${one ? "is an exact copy" : "are exact copies"} of an earlier row and ${one ? "was" : "were"} ${result.removedCopies ? "removed" : "kept"}.`,
        );
      }
      if (chosenId !== null && idName === null) {
        items.push(`The ID column ${columnName(chosenId)} is not in every file, so repeated IDs were not checked.`);
      }
      if (result.blankIds) items.push(`${plural(result.blankIds, "row")} ${result.blankIds === 1 ? "has" : "have"} no ID and ${result.blankIds === 1 ? "was" : "were"} kept.`);
      return items;
    }

    function render(result) {
      latest = result;
      const header = outputHeader(result);
      resultTitle.textContent = `${isExample ? "Example: " : ""}${plural(files.length, "file")} merged into ${plural(result.rows.length, "row")}`;
      const dropped = [];
      if (result.removedCopies) dropped.push(`${plural(result.removedCopies, "copied row")} removed`);
      if (result.droppedById) dropped.push(`${plural(result.droppedById, "row")} dropped because the ID is repeated`);
      resultSummary.textContent = `${plural(result.total, "row")} read, ${dropped.length ? dropped.join(", ") : "all kept"}. ${plural(header.length, "column")}.`;

      const nodes = [];
      const notes = messages(result);
      if (notes.length) {
        const shown = notes.slice(0, SHOWN_ITEMS * 2);
        nodes.push(section("Check first", bullets(shown), ...capped(shown, notes.length, "")));
      }
      if (result.repeated.length) {
        const shown = result.repeated.slice(0, SHOWN_ITEMS);
        const kept = { all: "Every row was kept.", first: "Only the first row of each was kept.", last: "Only the last row of each was kept." };
        nodes.push(
          section(
            `Repeated IDs (${result.repeated.length.toLocaleString("en-US")})`,
            note(kept[keepSelect.value]),
            table(
              [columnName(idName), "Found in", "Values that differ"],
              shown.map(({ id, places, differs }) => {
                const found = places.slice(0, 5).map(({ file, line }) => `${result.names[file]} line ${line}`);
                if (places.length > found.length) found.push(`${places.length - found.length} more`);
                return [id, found.join(", "), differs.length ? list(differs) : "None"];
              }),
            ),
            ...capped(shown, result.repeated.length, ""),
          ),
        );
      }
      if (result.rows.length) {
        const shown = result.rows.slice(0, SHOWN_ROWS);
        nodes.push(
          section(
            "Merged file",
            table(header.map(columnName), shown.map((row) => outputRow(result, row))),
            ...capped(shown, result.rows.length, "Download the file to get all of them."),
          ),
        );
      }
      details.replaceChildren(...nodes);
      downloadButton.hidden = false;
      results.hidden = false;
    }

    // Reports that a merge ran. Never add file names, column names, counts or values.
    function track(outcome) {
      if (isExample || !window.Rowset?.hasAnalyticsConsent?.()) return;
      window.posthog?.capture?.("rowset_csv_merger_used", {
        event_version: 1,
        environment: window.Rowset.posthogEnvironment || "unknown",
        input_type: "file",
        outcome,
        traffic_category: window.Rowset.posthogPageviewContext?.trafficCategory || "",
      });
    }

    function run({ record = false } = {}) {
      const loaded = files.map((file) => {
        file.loaded ||= { name: file.name, ...load(file.text, { delimiter: delimiterSelect.value }) };
        return file.loaded;
      });
      renderFiles(loaded);
      if (!files.length) {
        setIdOptions([]);
        latest = null;
        results.hidden = true;
        return;
      }
      const problems = loaded.flatMap((file) => {
        const found = file.empty
          ? ["The file is empty."]
          : file.tooLarge
            ? ["The file has more than 2 million rows or 10,000 columns."]
            : file.problems.map(({ line, message }) => `Line ${line}: ${message}`);
        if (!found.length) return [];
        const shown = found.slice(0, SHOWN_ITEMS);
        return [section(`${file.name} (${plural(found.length, "problem")})`, bullets(shown), ...capped(shown, found.length, ""))];
      });
      if (problems.length) {
        setIdOptions([]);
        showMessage(
          "Not merged: some files cannot be read correctly",
          "Values could end up in the wrong column. Fix these lines or remove the file from the list.",
          problems,
        );
        if (record) track("not_merged");
        return;
      }
      setIdOptions(idColumns(loaded, joinInput.checked));
      render(
        merge(loaded, {
          joinNames: joinInput.checked,
          removeCopies: copiesInput.checked,
          id: idName,
          keep: keepSelect.value,
          source: sourceInput.checked,
        }),
      );
      if (record) track("merged");
    }

    async function addFiles(chosen, current) {
      if (current !== generation) return;
      if (isExample) {
        isExample = false;
        files = [];
        chosenId = null;
        run();
      }
      status.textContent = `Reading ${plural(chosen.length, "file")}…`;
      const errors = [];
      let added = 0;
      for (const source of chosen) {
        const size = files.reduce((sum, file) => sum + file.size, 0);
        if (files.length >= MAX_FILES) {
          errors.push(`${source.name} was not added. The limit is ${MAX_FILES} files.`);
          continue;
        }
        if (source.size <= MAX_TOTAL_BYTES && size + source.size > MAX_TOTAL_BYTES) {
          errors.push(`${source.name} was not added. The limit for all files together is 50 MB.`);
          continue;
        }
        const { error, file } = await decodeFile(source);
        if (current !== generation) return;
        if (error) {
          errors.push(error);
          continue;
        }
        added += 1;
        files.push({ name: source.name, notes: file.notes, size: source.size, text: file.text });
      }
      status.textContent = errors.join(" ");
      run({ record: added > 0 });
    }

    fileInput.addEventListener("change", () => {
      // Browsers list chosen files in different orders, so start with the order of the names.
      const chosen = [...fileInput.files].sort((a, b) => a.name.localeCompare(b.name, "en", { numeric: true }));
      // Lets the same file be chosen again after it was edited or removed.
      fileInput.value = "";
      if (!chosen.length) return;
      const current = generation;
      queue = queue
        .then(() => addFiles(chosen, current))
        .catch(() => {
          status.textContent = "The files could not be merged. They may be too large for this browser.";
        });
    });
    find("clear").addEventListener("click", () => {
      generation += 1;
      isExample = false;
      files = [];
      chosenId = null;
      status.textContent = "";
      run();
      fileInput.focus();
    });
    idSelect.addEventListener("change", () => {
      chosenId = idSelect.value ? idSelect.value.slice(1) : null;
      run();
    });
    delimiterSelect.addEventListener("change", () => {
      files.forEach((file) => {
        file.loaded = null;
      });
      run();
    });
    [keepSelect, joinInput, copiesInput, sourceInput].forEach((control) => control.addEventListener("change", () => run()));
    downloadButton.addEventListener("click", () => {
      if (!latest) return;
      const url = window.URL.createObjectURL(new window.Blob([mergedCsv(latest)], { type: "text/csv;charset=utf-8" }));
      const link = element("a");
      link.href = url;
      link.download = "merged.csv";
      link.click();
      setTimeout(() => window.URL.revokeObjectURL(url), 1000);
    });

    root.querySelectorAll("[data-merger-control]").forEach((control) => {
      control.disabled = false;
    });
    run();
  }

  document.querySelectorAll?.("[data-csv-merger]").forEach(mount);
})();
