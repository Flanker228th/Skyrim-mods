const form = document.getElementById("search-form");
const input = document.getElementById("q");
const statusEl = document.getElementById("status");
const resultsEl = document.getElementById("results");
const directoryEl = document.getElementById("directory");

function escapeHtml(str) {
  if (str === null || str === undefined) return "";
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function renderSource(source) {
  const block = document.createElement("div");
  block.className = "source-block";

  const header = document.createElement("div");
  header.className = "source-header";
  header.innerHTML = `<h3>${escapeHtml(source.label)}</h3><span class="badge">${
    source.cached ? "cached" : "live"
  }</span>`;
  block.appendChild(header);

  if (source.status === "error") {
    const err = document.createElement("div");
    err.className = "error";
    err.textContent = `Couldn't reach this source: ${source.error}`;
    block.appendChild(err);
  } else if (!source.results.length) {
    const empty = document.createElement("div");
    empty.className = "empty";
    empty.textContent = "No matches.";
    block.appendChild(empty);
  } else {
    for (const r of source.results) {
      const item = document.createElement("div");
      item.className = "result-item";
      const titleHtml = r.url
        ? `<a href="${escapeHtml(r.url)}" target="_blank" rel="noopener">${escapeHtml(r.title || "Untitled")}</a>`
        : escapeHtml(r.title || "Untitled");
      let metaHtml = "";
      if (r.meta) {
        const parts = Object.entries(r.meta)
          .filter(([, v]) => v)
          .map(([k, v]) => `${escapeHtml(k)}: ${escapeHtml(v)}`);
        if (parts.length) metaHtml = `<div class="result-meta">${parts.join(" · ")}</div>`;
      }
      item.innerHTML = `${titleHtml}<div class="result-snippet">${escapeHtml(r.snippet || "")}</div>${metaHtml}`;
      block.appendChild(item);
    }
  }

  return block;
}

async function runSearch(query) {
  statusEl.textContent = "Searching...";
  resultsEl.innerHTML = "";
  try {
    const resp = await fetch(`/api/search?q=${encodeURIComponent(query)}`);
    if (!resp.ok) throw new Error(`Server returned ${resp.status}`);
    const data = await resp.json();
    statusEl.textContent = `Results for "${data.query}"`;
    for (const source of data.sources) {
      resultsEl.appendChild(renderSource(source));
    }
  } catch (err) {
    statusEl.textContent = `Search failed: ${err.message}`;
  }
}

form.addEventListener("submit", (e) => {
  e.preventDefault();
  const query = input.value.trim();
  if (query.length >= 2) runSearch(query);
});

async function loadDirectory() {
  try {
    const resp = await fetch("/api/directory");
    const items = await resp.json();
    const byCategory = {};
    for (const item of items) {
      (byCategory[item.category] ||= []).push(item);
    }
    directoryEl.innerHTML = "";
    for (const [category, items2] of Object.entries(byCategory)) {
      const catEl = document.createElement("div");
      catEl.className = "dir-category";
      catEl.textContent = category;
      directoryEl.appendChild(catEl);
      for (const item of items2) {
        const itemEl = document.createElement("div");
        itemEl.className = "dir-item";
        itemEl.innerHTML = `<a href="${escapeHtml(item.url)}" target="_blank" rel="noopener">${escapeHtml(item.name)}</a><div class="dir-note">${escapeHtml(item.note)}</div>`;
        directoryEl.appendChild(itemEl);
      }
    }
  } catch (err) {
    directoryEl.textContent = "Couldn't load directory.";
  }
}

loadDirectory();
