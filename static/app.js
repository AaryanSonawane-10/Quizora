(function () {
  "use strict";

  var LETTERS = ["A", "B", "C", "D"];
  var MAX_UPLOAD_MB = 15;
  var HISTORY_KEY = "mcq-history-v1";
  var MAX_HISTORY = 10;

  var SAMPLE_NOTES = [
    "Photosynthesis is the biochemical process by which plants, algae, and cyanobacteria convert light energy into chemical energy stored in glucose.",
    "In eukaryotic plants, photosynthesis takes place inside specialized organelles called chloroplasts, which contain stacked membrane sacs known as thylakoids surrounded by a fluid matrix called the stroma.",
    "The process consists of two coupled stages: the light-dependent reactions in the thylakoid membranes and the Calvin cycle in the stroma.",
    "During the light-dependent reactions, chlorophyll pigments absorb photons and split water molecules through photolysis, releasing molecular oxygen as a byproduct.",
    "Electrons released from water travel down an electron transport chain, establishing a proton gradient across the thylakoid membrane that drives ATP synthase to produce ATP and reduces NADP+ to NADPH.",
    "The Calvin cycle uses ATP and NADPH from the light reactions to fix atmospheric carbon dioxide into organic three-carbon sugars without requiring direct light.",
    "Carbon fixation is catalyzed by the enzyme RuBisCO, which attaches carbon dioxide to ribulose bisphosphate (RuBP) to form an unstable six-carbon intermediate that immediately splits into two molecules of 3-phosphoglycerate.",
    "Subsequent reduction steps consume ATP and NADPH to convert 3-phosphoglycerate into glyceraldehyde-3-phosphate (G3P), a portion of which exits the cycle to synthesize glucose and sucrose.",
    "The remaining G3P molecules are phosphorylated using additional ATP to regenerate RuBP so that carbon fixation can continue.",
    "Environmental factors such as light intensity, carbon dioxide concentration, and ambient temperature strongly influence the overall rate of photosynthesis.",
    "When temperatures rise and stomata close to conserve water, oxygen levels increase inside leaves and RuBisCO binds oxygen instead of carbon dioxide in a wasteful pathway called photorespiration.",
    "C4 plants and CAM plants minimize photorespiration by spatially or temporally separating initial carbon capture from the Calvin cycle."
  ].join("\n\n");

  var $ = function (id) { return document.getElementById(id); };
  var els = {
    form: $("genForm"),
    inputTabFile: $("inputTabFile"), inputTabPaste: $("inputTabPaste"),
    inputPanelFile: $("inputPanelFile"), inputPanelPaste: $("inputPanelPaste"),
    dropzone: $("dropzone"), fileInput: $("fileInput"), fileChip: $("fileChip"),
    fileName: $("fileName"), fileSize: $("fileSize"), removeFile: $("removeFile"),
    loadSampleBtn: $("loadSampleBtn"), pasteText: $("pasteText"), pasteCount: $("pasteCount"),
    clearPaste: $("clearPaste"), pasteTruncateNote: $("pasteTruncateNote"),
    num: $("numQuestions"), numOut: $("numOut"),
    difficultyGroup: $("difficultyGroup"),
    topic: $("topic"), clearTopic: $("clearTopic"),
    allowWeb: $("allowWeb"), maxWeb: $("maxWeb"), webOut: $("webOut"), webCountField: $("webCountField"),
    generateBtn: $("generateBtn"), generateBtnText: $("generateBtnText"),
    configWarning: $("configWarning"), modeBadge: $("modeBadge"),
    themeToggle: $("themeToggle"), themeIconSun: $("themeIconSun"), themeIconMoon: $("themeIconMoon"), themeLabel: $("themeLabel"),
    historyBtn: $("historyBtn"), historyCount: $("historyCount"),
    historyBackdrop: $("historyBackdrop"), historyDrawer: $("historyDrawer"),
    closeHistoryBtn: $("closeHistoryBtn"), clearHistoryBtn: $("clearHistoryBtn"), historyList: $("historyList"),
    workspace: $("workspace"),
    empty: $("emptyState"), emptySampleBtn: $("emptySampleBtn"), emptyPasteBtn: $("emptyPasteBtn"),
    loading: $("loadingState"), elapsed: $("elapsed"), loadingSteps: $("loadingSteps"),
    errorBox: $("errorState"), errorTitle: $("errorTitle"), errorMessage: $("errorMessage"), dismissError: $("dismissError"),
    results: $("results"), resultsTitle: $("resultsTitle"), resultsSub: $("resultsSub"),
    report: $("report"), reportNote: $("reportNote"), sourcesBox: $("sourcesBox"), sourcesList: $("sourcesList"),
    tabReview: $("tabReview"), tabQuiz: $("tabQuiz"), reviewTools: $("reviewTools"),
    diffFilters: $("diffFilters"), toggleAnswersBtn: $("toggleAnswersBtn"),
    reviewPanel: $("reviewPanel"), quizPanel: $("quizPanel"),
    exportTxt: $("exportTxt"), exportMd: $("exportMd"), exportJson: $("exportJson"), printBtn: $("printBtn"),
    toast: $("toast")
  };

  var state = {
    inputMode: "file",
    file: null,
    difficulty: "mixed",
    config: { max_input_chars: 50000, min_notes_chars: 80, max_upload_mb: 15 },
    result: null,
    currentHistoryId: null,
    reviewFilter: "all",
    hideAnswers: false,
    answers: {},
    graded: false,
    wrongOnly: false,
    timer: null,
    toastTimer: null
  };

  /* ---------- DOM helpers ---------- */
  function h(tag, props) {
    var el = document.createElement(tag);
    props = props || {};
    Object.keys(props).forEach(function (k) {
      var v = props[k];
      if (v === null || v === undefined || v === false) return;
      if (k === "class") el.className = v;
      else if (k === "text") el.textContent = v;
      else if (k.indexOf("on") === 0 && typeof v === "function") el.addEventListener(k.slice(2), v);
      else el.setAttribute(k, v === true ? "" : v);
    });
    for (var i = 2; i < arguments.length; i++) append(el, arguments[i]);
    return el;
  }

  function append(el, kid) {
    if (kid === null || kid === undefined || kid === false) return;
    if (Array.isArray(kid)) { kid.forEach(function (k) { append(el, k); }); return; }
    el.appendChild(kid.nodeType ? kid : document.createTextNode(String(kid)));
  }

  function clear(el) { while (el.firstChild) el.removeChild(el.firstChild); }

  function formatBytes(n) {
    if (n < 1024) return n + " B";
    if (n < 1024 * 1024) return (n / 1024).toFixed(1) + " KB";
    return (n / (1024 * 1024)).toFixed(1) + " MB";
  }

  function toast(message) {
    els.toast.textContent = message;
    els.toast.hidden = false;
    clearTimeout(state.toastTimer);
    state.toastTimer = setTimeout(function () { els.toast.hidden = true; }, 3200);
  }

  function show(which) {
    els.empty.hidden = which !== "empty";
    els.loading.hidden = which !== "loading";
    els.errorBox.hidden = which !== "error";
    els.results.hidden = which !== "results";
  }

  /* ---------- theme ---------- */
  function effectiveTheme() {
    var attr = document.documentElement.getAttribute("data-theme");
    if (attr === "light" || attr === "dark") return attr;
    return window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  }

  function syncThemeButton() {
    var dark = effectiveTheme() === "dark";
    els.themeIconSun.hidden = !dark;
    els.themeIconMoon.hidden = dark;
    els.themeLabel.textContent = dark ? "Light theme" : "Dark theme";
    els.themeToggle.setAttribute("aria-label", dark ? "Switch to light theme" : "Switch to dark theme");
  }

  els.themeToggle.addEventListener("click", function () {
    var next = effectiveTheme() === "dark" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", next);
    try { localStorage.setItem("mcq-theme", next); } catch (e) { /* storage unavailable */ }
    syncThemeButton();
  });
  syncThemeButton();
  if (window.matchMedia) {
    var mq = window.matchMedia("(prefers-color-scheme: dark)");
    if (mq.addEventListener) mq.addEventListener("change", syncThemeButton);
  }

  /* ---------- config ---------- */
  fetch("/api/config").then(function (r) { return r.json(); }).then(function (cfg) {
    state.config = cfg;
    if (cfg.max_upload_mb) MAX_UPLOAD_MB = cfg.max_upload_mb;
    if (cfg.demo_mode) {
      els.modeBadge.textContent = "Demo mode (offline rules)";
      els.modeBadge.classList.remove("is-live");
      els.modeBadge.hidden = false;
    } else if (cfg.has_api_key) {
      els.modeBadge.textContent = cfg.model || "Gemini ready";
      els.modeBadge.classList.add("is-live");
      els.modeBadge.hidden = false;
    } else {
      els.configWarning.textContent = "No Gemini API key found. Add GOOGLE_API_KEY to your .env file and restart the server, or set DEMO_MODE=1 to test with offline questions.";
      els.configWarning.hidden = false;
    }
  }).catch(function () {
    els.configWarning.textContent = "Can't reach the server. Start it with python server.py, then reload this page.";
    els.configWarning.hidden = false;
  });

  /* ---------- input mode switcher & paste counter ---------- */
  function setInputMode(mode) {
    state.inputMode = mode;
    var isFile = mode === "file";
    els.inputTabFile.setAttribute("aria-selected", isFile ? "true" : "false");
    els.inputTabPaste.setAttribute("aria-selected", isFile ? "false" : "true");
    els.inputTabFile.tabIndex = isFile ? 0 : -1;
    els.inputTabPaste.tabIndex = isFile ? -1 : 0;
    els.inputPanelFile.hidden = !isFile;
    els.inputPanelPaste.hidden = isFile;
  }

  els.inputTabFile.addEventListener("click", function () { setInputMode("file"); });
  els.inputTabPaste.addEventListener("click", function () { setInputMode("paste"); els.pasteText.focus(); });

  function updatePasteMeta() {
    var val = els.pasteText.value;
    var chars = val.length;
    var words = val.trim() ? val.trim().split(/\s+/).length : 0;
    els.pasteCount.textContent = chars.toLocaleString() + " characters • " + words.toLocaleString() + " words";
    els.clearPaste.hidden = chars === 0;
    var maxChars = (state.config && state.config.max_input_chars) || 50000;
    els.pasteTruncateNote.hidden = chars <= maxChars;
  }
  els.pasteText.addEventListener("input", updatePasteMeta);
  els.clearPaste.addEventListener("click", function () {
    els.pasteText.value = "";
    updatePasteMeta();
    els.pasteText.focus();
  });

  function loadSampleNotes(autoSubmit) {
    setInputMode("paste");
    els.pasteText.value = SAMPLE_NOTES;
    updatePasteMeta();
    els.topic.value = "";
    syncTopicClear();
    if (autoSubmit) {
      els.form.dispatchEvent(new Event("submit", { cancelable: true }));
    } else {
      toast("Sample biology notes loaded");
    }
  }
  els.loadSampleBtn.addEventListener("click", function () { loadSampleNotes(false); });
  els.emptySampleBtn.addEventListener("click", function () { loadSampleNotes(true); });
  els.emptyPasteBtn.addEventListener("click", function () { setInputMode("paste"); els.pasteText.focus(); });

  /* ---------- settings ---------- */
  function syncQuestionCount(val) {
    els.num.value = String(val);
    els.numOut.textContent = String(val);
    document.querySelectorAll(".preset-btn").forEach(function (btn) {
      btn.classList.toggle("is-active", btn.getAttribute("data-count") === String(val));
    });
  }
  els.num.addEventListener("input", function () { syncQuestionCount(els.num.value); });
  document.querySelectorAll(".preset-btn").forEach(function (btn) {
    btn.addEventListener("click", function () { syncQuestionCount(btn.getAttribute("data-count")); });
  });

  els.difficultyGroup.querySelectorAll("button").forEach(function (btn) {
    btn.addEventListener("click", function () {
      state.difficulty = btn.getAttribute("data-diff");
      els.difficultyGroup.querySelectorAll("button").forEach(function (b) {
        b.setAttribute("aria-checked", b === btn ? "true" : "false");
      });
    });
  });

  function syncTopicClear() { els.clearTopic.hidden = !els.topic.value; }
  els.topic.addEventListener("input", syncTopicClear);
  els.clearTopic.addEventListener("click", function () { els.topic.value = ""; syncTopicClear(); els.topic.focus(); });

  els.maxWeb.addEventListener("input", function () { els.webOut.textContent = els.maxWeb.value; });
  function syncWeb() {
    els.maxWeb.disabled = !els.allowWeb.checked;
    els.webCountField.classList.toggle("is-disabled", !els.allowWeb.checked);
  }
  els.allowWeb.addEventListener("change", syncWeb);
  syncWeb();

  /* ---------- file selection ---------- */
  function setFile(file) {
    if (!file) return;
    var ext = (file.name.split(".").pop() || "").toLowerCase();
    if (ext !== "pdf" && ext !== "txt") {
      toast("Upload a PDF or TXT file.");
      return;
    }
    if (file.size > MAX_UPLOAD_MB * 1024 * 1024) {
      toast("That file is over " + MAX_UPLOAD_MB + " MB. Upload a smaller one.");
      return;
    }
    state.file = file;
    els.fileName.textContent = file.name;
    els.fileSize.textContent = formatBytes(file.size);
    els.fileChip.hidden = false;
  }

  function removeFile() {
    state.file = null;
    els.fileInput.value = "";
    els.fileChip.hidden = true;
  }

  els.dropzone.addEventListener("click", function () { els.fileInput.click(); });
  els.dropzone.addEventListener("keydown", function (e) {
    if (e.key === "Enter" || e.key === " ") { e.preventDefault(); els.fileInput.click(); }
  });
  els.fileInput.addEventListener("change", function () { setFile(els.fileInput.files[0]); });
  els.removeFile.addEventListener("click", removeFile);
  ["dragenter", "dragover"].forEach(function (t) {
    els.dropzone.addEventListener(t, function (e) { e.preventDefault(); els.dropzone.classList.add("is-over"); });
  });
  ["dragleave", "drop"].forEach(function (t) {
    els.dropzone.addEventListener(t, function (e) { e.preventDefault(); els.dropzone.classList.remove("is-over"); });
  });
  els.dropzone.addEventListener("drop", function (e) {
    if (e.dataTransfer && e.dataTransfer.files.length) setFile(e.dataTransfer.files[0]);
  });

  /* ---------- generate ---------- */
  function showError(title, message) {
    els.errorTitle.textContent = title;
    els.errorMessage.textContent = message;
    show("error");
    els.workspace.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  els.dismissError.addEventListener("click", function () {
    show(state.result ? "results" : "empty");
  });

  function updateLoadingSteps(sec) {
    var items = els.loadingSteps.querySelectorAll("li");
    var activeIdx = sec < 1.5 ? 0 : sec < 4 ? 1 : sec < 9 ? 2 : 3;
    items.forEach(function (li, i) {
      li.classList.toggle("is-done", i < activeIdx);
      li.classList.toggle("is-active", i === activeIdx);
    });
  }

  function startTimer() {
    var t0 = Date.now();
    els.elapsed.textContent = "0s";
    updateLoadingSteps(0);
    state.timer = setInterval(function () {
      var sec = (Date.now() - t0) / 1000;
      els.elapsed.textContent = Math.round(sec) + "s";
      updateLoadingSteps(sec);
    }, 400);
  }
  function stopTimer() { clearInterval(state.timer); state.timer = null; }

  els.form.addEventListener("submit", function (e) {
    e.preventDefault();
    var text = els.pasteText.value.trim();
    var minChars = (state.config && state.config.min_notes_chars) || 80;

    if (state.inputMode === "file" && !state.file) {
      if (text) {
        setInputMode("paste");
      } else {
        showError("Add your notes first", "Drop a PDF or TXT file on the left, or switch to Paste text.");
        return;
      }
    }

    if (state.inputMode === "paste") {
      if (!text) {
        showError("Add your notes first", "Paste your study notes in the text box, or switch to Upload file.");
        return;
      }
      if (text.length < minChars) {
        showError("Notes are too short", "Please provide at least " + minChars + " characters of readable notes so good questions can be generated.");
        return;
      }
    }

    var body = new FormData();
    if (state.inputMode === "file" && state.file) {
      body.append("file", state.file, state.file.name);
    } else {
      body.append("text", text);
    }
    body.append("num_questions", els.num.value);
    body.append("difficulty", state.difficulty);
    body.append("topic", els.topic.value.trim());
    body.append("allow_web", els.allowWeb.checked ? "1" : "0");
    body.append("max_web_results", els.maxWeb.value);

    els.generateBtn.disabled = true;
    els.generateBtnText.textContent = "Generating…";
    show("loading");
    startTimer();

    var controller = new AbortController();
    var abortTimer = setTimeout(function () { controller.abort(); }, 180000);

    fetch("/api/generate", { method: "POST", body: body, signal: controller.signal })
      .then(function (res) {
        return res.json().catch(function () { return {}; }).then(function (data) { return { ok: res.ok, data: data }; });
      })
      .then(function (out) {
        if (!out.ok) {
          showError("Couldn't generate questions", out.data.message || "The server returned an unexpected reply. Try again.");
          return;
        }
        state.result = out.data;
        state.currentHistoryId = saveToHistory(out.data);
        renderResults();
        toast("Generated " + out.data.questions.length + (out.data.questions.length === 1 ? " question" : " questions"));
      })
      .catch(function (err) {
        if (err && err.name === "AbortError") {
          showError("This is taking too long", "The request timed out after 3 minutes. Try fewer questions or shorter notes.");
        } else {
          showError("Can't reach the server", "Check that python server.py is still running, then try again.");
        }
      })
      .then(function () {
        clearTimeout(abortTimer);
        stopTimer();
        els.generateBtn.disabled = false;
        els.generateBtnText.textContent = "Generate questions";
      });
  });

  /* ---------- rendering helpers ---------- */
  function bubble(letter, filled) {
    return h("span", { class: "bubble" + (filled ? " is-filled" : ""), "aria-hidden": "true" }, letter);
  }

  function diffPillClass(difficulty) {
    if (difficulty === "Easy") return "pill pill-easy";
    if (difficulty === "Hard") return "pill pill-hard";
    return "pill pill-med";
  }

  function meterItem(label, value) {
    var tone = value >= 70 ? " is-good" : value < 45 ? " is-warn" : "";
    var bar = h("span", {
      class: "meter" + tone, role: "meter", "aria-label": label,
      "aria-valuemin": "0", "aria-valuemax": "100", "aria-valuenow": String(value)
    }, h("span"));
    bar.firstChild.style.width = Math.max(0, Math.min(100, value)) + "%";
    return h("div", { class: "assess-item" },
      h("div", { class: "assess-item-head" },
        h("span", { class: "assess-label" }, label),
        h("span", { class: "assess-val" }, value + "/100")),
      bar);
  }

  function copyQuestionText(q, idx) {
    var lines = [
      "Q" + (idx + 1) + ". " + q.question,
      q.options.map(function (o, j) { return "  " + LETTERS[j] + ". " + o; }).join("\n"),
      "Answer: " + q.correct_answer
    ];
    if (q.explanation) lines.push("Why: " + q.explanation);
    var txt = lines.join("\n");
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(txt).then(function () {
        toast("Copied question " + (idx + 1) + " to clipboard");
      }).catch(function () {
        toast("Couldn't access clipboard");
      });
    } else {
      toast("Clipboard unavailable in this browser");
    }
  }

  function renderResults() {
    var r = state.result, meta = r.meta, qs = r.questions;
    state.answers = {};
    state.graded = false;
    state.wrongOnly = false;
    state.reviewFilter = "all";
    syncFilterPills();

    els.resultsTitle.textContent = qs.length + (qs.length === 1 ? " question" : " questions") + " generated";
    var parts = [
      meta.source_name,
      meta.notes_chars.toLocaleString() + " chars",
      meta.difficulty && meta.difficulty !== "mixed" ? meta.difficulty + " focus" : null,
      meta.topic ? "topic: " + meta.topic : null,
      meta.seconds + "s"
    ].filter(Boolean);
    els.resultsSub.textContent = parts.join(" • ");

    var avgQuality = qs.length
      ? Math.round(qs.reduce(function (acc, q) { return acc + (q.fuzzy ? q.fuzzy.quality_score : 0); }, 0) / qs.length)
      : 0;

    clear(els.report);
    [
      ["Passages used", meta.passages_used + " of " + meta.note_chunks],
      ["Retrieval passes", String(meta.attempts)],
      ["Web fallback", meta.used_web ? "Used" : "Notes only"],
      ["Avg quality", avgQuality + "/100"]
    ].forEach(function (row) {
      els.report.appendChild(h("div", { class: "stat-card" }, h("dt", null, row[0]), h("dd", null, row[1])));
    });

    var note = meta.retrieval_note || "";
    if (meta.truncated) note += " Only the first " + meta.max_input_chars.toLocaleString() + " characters of your notes were used.";
    if (meta.demo) note += " Demo mode: built with simple offline text rules, not an AI model.";
    els.reportNote.textContent = note.trim();

    clear(els.sourcesList);
    (meta.sources || []).forEach(function (s) {
      var isUrl = /^https?:\/\//i.test(s);
      els.sourcesList.appendChild(h("li", null,
        isUrl ? h("a", { href: s, target: "_blank", rel: "noopener noreferrer" }, s) : s));
    });
    els.sourcesBox.hidden = !(meta.sources && meta.sources.length);

    renderReview();
    renderQuiz();
    selectTab("review");
    show("results");
    els.workspace.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  /* ---------- review tab ---------- */
  function syncFilterPills() {
    if (!state.result) return;
    var qs = state.result.questions;
    var counts = { all: qs.length, Easy: 0, Medium: 0, Hard: 0 };
    qs.forEach(function (q) {
      var d = q.fuzzy && q.fuzzy.difficulty;
      if (counts[d] !== undefined) counts[d]++;
    });
    els.diffFilters.querySelectorAll(".filter-pill").forEach(function (btn) {
      var key = btn.getAttribute("data-filter");
      btn.classList.toggle("is-active", state.reviewFilter === key);
      btn.textContent = (key === "all" ? "All" : key) + " (" + (counts[key] || 0) + ")";
    });
  }

  els.diffFilters.addEventListener("click", function (e) {
    var btn = e.target.closest(".filter-pill");
    if (!btn) return;
    state.reviewFilter = btn.getAttribute("data-filter");
    syncFilterPills();
    renderReview();
  });

  els.toggleAnswersBtn.addEventListener("click", function () {
    state.hideAnswers = !state.hideAnswers;
    els.toggleAnswersBtn.setAttribute("aria-pressed", state.hideAnswers ? "true" : "false");
    els.toggleAnswersBtn.textContent = state.hideAnswers ? "Show answers" : "Hide answers";
    els.reviewPanel.classList.toggle("answers-hidden", state.hideAnswers);
  });

  function renderReview() {
    clear(els.reviewPanel);
    els.reviewPanel.classList.toggle("answers-hidden", state.hideAnswers);
    var qs = state.result.questions;
    var filtered = qs.map(function (q, i) { return { q: q, idx: i }; }).filter(function (item) {
      return state.reviewFilter === "all" || (item.q.fuzzy && item.q.fuzzy.difficulty === state.reviewFilter);
    });

    if (!filtered.length) {
      els.reviewPanel.appendChild(h("div", { class: "empty-filter" },
        "No " + state.reviewFilter.toLowerCase() + " questions in this set. Choose another filter above."));
      return;
    }

    var list = h("ol", { class: "q-list" });
    filtered.forEach(function (entry) {
      var q = entry.q, idx = entry.idx, f = q.fuzzy;
      var opts = h("ul", { class: "opts" }, q.options.map(function (opt, i) {
        var correct = opt === q.correct_answer;
        return h("li", { class: "opt-row" + (correct ? " is-correct" : "") },
          bubble(LETTERS[i], correct),
          h("span", { class: "opt-text" }, opt, correct ? h("span", { class: "tag tag-good" }, "Correct") : null));
      }));

      var supportVal = typeof f.answer_support === "number" ? f.answer_support : 0;
      var assess = h("div", { class: "assess" },
        h("div", { class: "assess-metrics" },
          meterItem("Quality score", f.quality_score),
          meterItem("Evidence coverage", f.evidence_coverage),
          meterItem("Answer support", supportVal)),
        f.flags.length
          ? h("ul", { class: "flags" }, f.flags.map(function (t) { return h("li", null, t); }))
          : h("p", { class: "no-flags" }, "✓ Passed all heuristic quality checks."));

      var copyBtn = h("button", {
        type: "button", class: "ghost-btn small-btn copy-q-btn",
        onclick: function () { copyQuestionText(q, idx); }
      }, "Copy");

      list.appendChild(h("li", { class: "q-card" },
        h("div", { class: "q-card-head" },
          h("div", { class: "q-card-badges" },
            h("span", { class: "q-badge" }, "Q" + (idx + 1)),
            h("span", { class: diffPillClass(f.difficulty) }, f.difficulty + " • " + f.difficulty_score + "/100"),
            h("span", { class: "pill pill-neutral" }, "Quality " + f.quality_score + "/100")),
          copyBtn),
        h("p", { class: "q-text" }, h("span", { class: "sr-only" }, "Question " + (idx + 1) + ". "), q.question),
        opts,
        q.explanation ? h("div", { class: "explain-box" }, h("strong", null, "Explanation: "), q.explanation) : null,
        assess));
    });

    els.reviewPanel.appendChild(list);
    els.reviewPanel.appendChild(h("p", { class: "note-small" },
      "Difficulty and quality scores are computed from explainable fuzzy-logic rules over question wording, option diversity, and overlap with your notes. Review questions before high-stakes use."));
  }

  /* ---------- quiz tab ---------- */
  function answeredCount() { return Object.keys(state.answers).length; }

  function updateQuizBar() {
    var qs = state.result.questions;
    var total = qs.length, n = answeredCount();
    var label = $("quizProgressLabel");
    if (label) label.textContent = n + " of " + total + " answered";
    var meter = $("quizMeter");
    if (meter) {
      meter.firstChild.style.width = (100 * n / total) + "%";
      meter.setAttribute("aria-valuenow", String(n));
    }
    qs.forEach(function (q) {
      var pill = document.querySelector('.q-nav-btn[data-nav-qid="' + q.id + '"]');
      if (pill && !state.graded) {
        pill.classList.toggle("is-answered", state.answers[q.id] !== undefined);
      }
    });
    var confirmBanner = $("quizConfirmBanner");
    if (confirmBanner && total - n === 0) confirmBanner.hidden = true;
  }

  function scrollToQuestion(qid) {
    var target = document.querySelector('#quizList [data-qid="' + qid + '"]');
    if (target) target.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  function renderQuiz() {
    clear(els.quizPanel);
    state.answers = {};
    state.graded = false;
    state.wrongOnly = false;
    var qs = state.result.questions;

    var meter = h("span", {
      class: "meter", id: "quizMeter", role: "meter",
      "aria-label": "Questions answered", "aria-valuemin": "0", "aria-valuemax": String(qs.length), "aria-valuenow": "0"
    }, h("span"));
    var submit = h("button", { type: "button", class: "primary-btn", id: "submitQuiz", onclick: trySubmitQuiz }, "Submit answers");

    var navPills = h("div", { class: "q-nav", "aria-label": "Jump to question" }, qs.map(function (q, idx) {
      return h("button", {
        type: "button", class: "q-nav-btn", "data-nav-qid": String(q.id),
        title: "Jump to question " + (idx + 1),
        onclick: function () { scrollToQuestion(q.id); }
      }, String(idx + 1));
    }));

    els.quizPanel.appendChild(h("div", { class: "quiz-bar" },
      h("div", { class: "quiz-bar-top" },
        h("span", { id: "quizProgressLabel" }, "0 of " + qs.length + " answered"),
        meter,
        submit),
      navPills));

    els.quizPanel.appendChild(h("div", { id: "quizConfirmBanner", class: "confirm-banner", hidden: true }));
    els.quizPanel.appendChild(h("div", { id: "scoreSlot" }));

    var list = h("ol", { class: "q-list quiz-list", id: "quizList" });
    qs.forEach(function (q, idx) {
      var name = "quiz-q" + q.id;
      var picks = h("div", { class: "opts" }, q.options.map(function (opt, i) {
        var input = h("input", { type: "radio", name: name, value: String(i) });
        input.addEventListener("change", function () { state.answers[q.id] = opt; updateQuizBar(); });
        return h("label", { class: "pick", "data-option": String(i) },
          input, bubble(LETTERS[i], false), h("span", { class: "opt-text" }, opt));
      }));
      list.appendChild(h("li", { class: "q-card", "data-qid": String(q.id) },
        h("div", { class: "q-card-head" },
          h("div", { class: "q-card-badges" },
            h("span", { class: "q-badge" }, "Q" + (idx + 1)),
            h("span", { class: diffPillClass(q.fuzzy.difficulty) }, q.fuzzy.difficulty))),
        h("fieldset", { class: "q-body", style: "border:0;padding:0;margin:0;min-width:0" },
          h("legend", { class: "q-text", style: "padding:0" }, h("span", { class: "sr-only" }, "Question " + (idx + 1) + ". "), q.question),
          picks)));
    });
    els.quizPanel.appendChild(list);
  }

  function trySubmitQuiz() {
    if (state.graded) return;
    var qs = state.result.questions;
    var unanswered = qs.filter(function (q) { return state.answers[q.id] === undefined; });
    if (unanswered.length === 0) {
      gradeQuiz();
      return;
    }
    var banner = $("quizConfirmBanner");
    clear(banner);
    banner.appendChild(h("span", null,
      unanswered.length + (unanswered.length === 1 ? " question is" : " questions are") + " still unanswered."));
    banner.appendChild(h("div", { class: "confirm-actions" },
      h("button", {
        type: "button", class: "ghost-btn small-btn",
        onclick: function () { scrollToQuestion(unanswered[0].id); }
      }, "Jump to unanswered"),
      h("button", {
        type: "button", class: "primary-btn inline-btn", style: "padding:6px 14px;font-size:0.86rem",
        onclick: function () { banner.hidden = true; gradeQuiz(); }
      }, "Submit anyway")));
    banner.hidden = false;
    banner.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  function createScoreRing(pct) {
    var r = 38, circ = 2 * Math.PI * r;
    var offset = circ * (1 - pct / 100);
    var ns = "http://www.w3.org/2000/svg";
    var svg = document.createElementNS(ns, "svg");
    svg.setAttribute("viewBox", "0 0 92 92");
    svg.setAttribute("aria-hidden", "true");
    var bg = document.createElementNS(ns, "circle");
    bg.setAttribute("class", "score-ring-bg");
    bg.setAttribute("cx", "46"); bg.setAttribute("cy", "46"); bg.setAttribute("r", String(r));
    var fg = document.createElementNS(ns, "circle");
    fg.setAttribute("class", "score-ring-fg");
    fg.setAttribute("cx", "46"); fg.setAttribute("cy", "46"); fg.setAttribute("r", String(r));
    fg.setAttribute("stroke-dasharray", circ.toFixed(2));
    fg.setAttribute("stroke-dashoffset", offset.toFixed(2));
    svg.appendChild(bg);
    svg.appendChild(fg);
    return h("div", { class: "score-ring" }, svg, h("span", { class: "score-ring-text" }, pct + "%"));
  }

  function gradeQuiz() {
    if (state.graded) return;
    state.graded = true;
    var banner = $("quizConfirmBanner");
    if (banner) banner.hidden = true;

    var qs = state.result.questions;
    var score = 0;
    var byDiff = { Easy: [0, 0], Medium: [0, 0], Hard: [0, 0] };
    var list = $("quizList");
    list.classList.add("is-graded");

    qs.forEach(function (q) {
      var li = list.querySelector('[data-qid="' + q.id + '"]');
      var chosen = state.answers[q.id];
      var isRight = chosen === q.correct_answer;
      if (isRight) score++;
      li.setAttribute("data-correct", isRight ? "1" : "0");

      var d = (q.fuzzy && q.fuzzy.difficulty) || "Medium";
      if (byDiff[d]) {
        byDiff[d][1]++;
        if (isRight) byDiff[d][0]++;
      }

      var pill = document.querySelector('.q-nav-btn[data-nav-qid="' + q.id + '"]');
      if (pill) {
        pill.classList.remove("is-answered");
        pill.classList.add(isRight ? "is-correct" : "is-wrong");
      }

      li.querySelectorAll("input").forEach(function (inp) { inp.disabled = true; });
      li.querySelectorAll(".pick").forEach(function (pick, i) {
        var opt = q.options[i];
        var text = pick.querySelector(".opt-text");
        if (opt === q.correct_answer) {
          pick.classList.add("is-correct");
          pick.querySelector(".bubble").classList.add("is-filled");
          text.appendChild(h("span", { class: "tag tag-good" }, chosen === opt ? "Correct" : "Correct answer"));
        } else if (opt === chosen) {
          pick.classList.add("is-wrong");
          text.appendChild(h("span", { class: "tag tag-bad" }, "Your answer"));
        }
      });

      var body = li.querySelector(".q-body");
      if (chosen === undefined) {
        body.appendChild(h("p", { style: "margin-top:10px" }, h("span", { class: "tag tag-bad", style: "margin-left:0" }, "Not answered")));
      }
      if (q.explanation) {
        body.appendChild(h("div", { class: "explain-box", style: "margin-top:12px;margin-bottom:0" },
          h("strong", null, "Explanation: "), q.explanation));
      }
    });

    var pct = Math.round(100 * score / qs.length);
    updateHistoryScore(state.currentHistoryId, score, qs.length);

    var breakdownPills = Object.keys(byDiff).filter(function (k) { return byDiff[k][1] > 0; }).map(function (k) {
      return h("span", { class: diffPillClass(k) }, k + ": " + byDiff[k][0] + "/" + byDiff[k][1]);
    });

    var wrongCount = qs.length - score;
    var toggleWrongBtn = wrongCount > 0 ? h("button", {
      type: "button", class: "ghost-btn small-btn",
      onclick: function () {
        state.wrongOnly = !state.wrongOnly;
        toggleWrongBtn.textContent = state.wrongOnly ? "Show all questions" : "Review mistakes (" + wrongCount + ")";
        list.querySelectorAll(".q-card").forEach(function (card) {
          card.hidden = state.wrongOnly && card.getAttribute("data-correct") === "1";
        });
      }
    }, "Review mistakes (" + wrongCount + ")") : null;

    var card = h("div", { class: "score-card" },
      createScoreRing(pct),
      h("div", { class: "score-info" },
        h("h3", null, "You scored " + score + " of " + qs.length),
        h("p", { style: "color:var(--ink-soft);font-size:0.93rem" },
          pct >= 80 ? "Strong mastery of these notes." : pct >= 50 ? "Solid start — review the explanations below." : "Good practice run — revisit the explanations to lock these in."),
        h("div", { class: "score-breakdown" }, breakdownPills),
        h("div", { class: "score-actions" },
          h("button", {
            type: "button", class: "primary-btn inline-btn", style: "padding:8px 16px;font-size:0.9rem",
            onclick: function () { renderQuiz(); els.quizPanel.scrollIntoView({ behavior: "smooth" }); }
          }, "Retake quiz"),
          toggleWrongBtn,
          h("button", {
            type: "button", class: "ghost-btn small-btn",
            onclick: function () { selectTab("review"); }
          }, "Back to review"))));

    var slot = $("scoreSlot");
    clear(slot);
    slot.appendChild(card);
    $("submitQuiz").disabled = true;
    card.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  /* ---------- tabs ---------- */
  function selectTab(which) {
    var review = which === "review";
    els.tabReview.setAttribute("aria-selected", review ? "true" : "false");
    els.tabQuiz.setAttribute("aria-selected", review ? "false" : "true");
    els.tabReview.tabIndex = review ? 0 : -1;
    els.tabQuiz.tabIndex = review ? -1 : 0;
    els.reviewPanel.hidden = !review;
    els.quizPanel.hidden = review;
    els.reviewTools.hidden = !review;
  }
  els.tabReview.addEventListener("click", function () { selectTab("review"); });
  els.tabQuiz.addEventListener("click", function () { selectTab("quiz"); });
  [els.tabReview, els.tabQuiz].forEach(function (tab) {
    tab.addEventListener("keydown", function (e) {
      if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
        var toQuiz = tab === els.tabReview;
        selectTab(toQuiz ? "quiz" : "review");
        (toQuiz ? els.tabQuiz : els.tabReview).focus();
      }
    });
  });

  /* ---------- export ---------- */
  function download(filename, mime, content) {
    var blob = new Blob([content], { type: mime });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url; a.download = filename;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }

  els.exportTxt.addEventListener("click", function () {
    if (!state.result) return;
    var text = state.result.questions.map(function (q, i) {
      var f = q.fuzzy;
      return "Q" + (i + 1) + ". " + q.question + "\n" +
        q.options.map(function (o, j) { return "  " + LETTERS[j] + ". " + o; }).join("\n") +
        "\nCorrect answer: " + q.correct_answer +
        (q.explanation ? "\nWhy: " + q.explanation : "") +
        "\nDifficulty: " + f.difficulty + " (" + f.difficulty_score + "/100)" +
        "\nQuality score: " + f.quality_score + "/100" +
        "\nEvidence coverage: " + f.evidence_coverage + "/100" +
        "\nAnswer support: " + (f.answer_support || 0) + "/100" +
        "\nFlags: " + (f.flags.length ? f.flags.join("; ") : "None");
    }).join("\n\n");
    download("mcqs.txt", "text/plain;charset=utf-8", text + "\n");
  });

  els.exportMd.addEventListener("click", function () {
    if (!state.result) return;
    var meta = state.result.meta;
    var header = "# Practice Quiz — " + meta.source_name + "\n\n" +
      "- Questions: " + state.result.questions.length + "\n" +
      (meta.topic ? "- Focus topic: " + meta.topic + "\n" : "") + "\n";
    var body = state.result.questions.map(function (q, i) {
      var f = q.fuzzy;
      return "### Q" + (i + 1) + ". " + q.question + "\n\n" +
        q.options.map(function (o, j) {
          var mark = o === q.correct_answer ? " **(Correct)**" : "";
          return "- **" + LETTERS[j] + ".** " + o + mark;
        }).join("\n") +
        (q.explanation ? "\n\n> **Explanation:** " + q.explanation : "") +
        "\n\n*Difficulty:* " + f.difficulty + " (" + f.difficulty_score + "/100) · *Quality:* " + f.quality_score + "/100";
    }).join("\n\n---\n\n");
    download("mcqs.md", "text/markdown;charset=utf-8", header + body + "\n");
  });

  els.exportJson.addEventListener("click", function () {
    if (!state.result) return;
    download("mcqs.json", "application/json", JSON.stringify(state.result, null, 2));
  });

  els.printBtn.addEventListener("click", function () {
    selectTab("review");
    window.print();
  });

  /* ---------- local history ---------- */
  function readHistory() {
    try {
      var raw = localStorage.getItem(HISTORY_KEY);
      var parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
      return [];
    }
  }

  function writeHistory(items) {
    try { localStorage.setItem(HISTORY_KEY, JSON.stringify(items)); } catch (e) { /* storage full */ }
    syncHistoryButton();
  }

  function saveToHistory(result) {
    var items = readHistory();
    var id = String(Date.now());
    items.unshift({
      id: id,
      createdAt: new Date().toISOString(),
      sourceName: (result.meta && result.meta.source_name) || "Notes",
      count: result.questions.length,
      topic: (result.meta && result.meta.topic) || "",
      score: null,
      result: result
    });
    if (items.length > MAX_HISTORY) items = items.slice(0, MAX_HISTORY);
    writeHistory(items);
    return id;
  }

  function updateHistoryScore(id, score, total) {
    if (!id) return;
    var items = readHistory();
    var found = items.find(function (it) { return it.id === id; });
    if (found) {
      found.score = score + "/" + total;
      writeHistory(items);
    }
  }

  function syncHistoryButton() {
    var items = readHistory();
    els.historyCount.textContent = String(items.length);
    els.historyBtn.hidden = items.length === 0;
  }

  function renderHistoryDrawer() {
    var items = readHistory();
    clear(els.historyList);
    if (!items.length) {
      els.historyList.appendChild(h("p", { style: "color:var(--ink-soft)" }, "No saved quizzes yet."));
      return;
    }
    items.forEach(function (item) {
      var dateStr = "";
      try { dateStr = new Date(item.createdAt).toLocaleString([], { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" }); } catch (e) {}
      els.historyList.appendChild(h("div", { class: "history-item" },
        h("div", { class: "history-item-top" },
          h("span", { class: "history-title" }, item.sourceName),
          item.score ? h("span", { class: "pill pill-good" }, "Score " + item.score) : null),
        h("div", { class: "history-meta" },
          item.count + " questions" + (item.topic ? " • " + item.topic : "") + (dateStr ? " • " + dateStr : "")),
        h("div", { class: "history-actions" },
          h("button", {
            type: "button", class: "ghost-btn small-btn",
            onclick: function () {
              state.result = item.result;
              state.currentHistoryId = item.id;
              renderResults();
              closeHistory();
              toast("Loaded quiz from history");
            }
          }, "Open"),
          h("button", {
            type: "button", class: "text-btn small-btn",
            onclick: function () {
              writeHistory(readHistory().filter(function (x) { return x.id !== item.id; }));
              renderHistoryDrawer();
            }
          }, "Delete"))));
    });
  }

  function openHistory() {
    renderHistoryDrawer();
    els.historyBackdrop.hidden = false;
    els.historyDrawer.hidden = false;
    els.closeHistoryBtn.focus();
  }

  function closeHistory() {
    els.historyBackdrop.hidden = true;
    els.historyDrawer.hidden = true;
  }

  els.historyBtn.addEventListener("click", openHistory);
  els.closeHistoryBtn.addEventListener("click", closeHistory);
  els.historyBackdrop.addEventListener("click", closeHistory);
  els.clearHistoryBtn.addEventListener("click", function () {
    writeHistory([]);
    renderHistoryDrawer();
    closeHistory();
    toast("Quiz history cleared");
  });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && !els.historyDrawer.hidden) closeHistory();
  });

  syncHistoryButton();
  updatePasteMeta();
})();
