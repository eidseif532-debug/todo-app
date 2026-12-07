const STORAGE_KEY = "todo-app-tasks";

const form = document.getElementById("form");
const input = document.getElementById("input");
const dueInput = document.getElementById("due");
const priorityInput = document.getElementById("priority");
const themeBtn = document.getElementById("theme");
const sortSelect = document.getElementById("sort");
const categoryInput = document.getElementById("category");
const categoryFilterSelect = document.getElementById("categoryFilter");
const exportBtn = document.getElementById("export");
const importBtn = document.getElementById("import");
const importFile = document.getElementById("importFile");
const statusEl = document.getElementById("status");
const alertsEl = document.getElementById("alerts");
const list = document.getElementById("list");
const empty = document.getElementById("empty");
const doneCountEl = document.getElementById("doneCount");
const totalCountEl = document.getElementById("totalCount");
const fill = document.getElementById("fill");
const leftEl = document.getElementById("left");
const clearBtn = document.getElementById("clear");
const filterButtons = document.querySelectorAll(".filters button");

let tasks = load();
let filter = "all";
let editingId = null;
let sortMode = "newest";
let categoryFilter = "all";

const CATEGORIES = { personal: "شخصي", work: "عمل", study: "دراسة" };
const hasCategory = (key) =>
  typeof key === "string" && Object.prototype.hasOwnProperty.call(CATEGORIES, key);

const PRIORITY_RANK = { high: 0, medium: 1, low: 2 };
const VALID_PRIORITIES = ["low", "medium", "high"];
const MAX_IMPORT_BYTES = 1024 * 1024;

const num = (n) => n.toLocaleString("ar-EG");

// تاريخ اليوم بصيغة YYYY-MM-DD حسب توقيت الجهاز
const todayStr = () => new Date().toLocaleDateString("en-CA");

function formatDue(due) {
  return new Date(due + "T00:00:00").toLocaleDateString("ar-EG", {
    day: "numeric",
    month: "long",
  });
}

function load() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
  } catch {
    return [];
  }
}

function save() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
  } catch {
    /* التخزين غير متاح: التطبيق يعمل بدون حفظ */
  }
}

function addTask(text, due, priority, category) {
  tasks.unshift({
    id: Date.now(),
    text,
    done: false,
    due: due || null,
    priority: priority || "medium",
    category: hasCategory(category) ? category : "",
  });
  save();
  render();
}

function toggleTask(id) {
  const task = tasks.find((t) => t.id === id);
  if (task) task.done = !task.done;
  save();
  render();
}

function deleteTask(id) {
  tasks = tasks.filter((t) => t.id !== id);
  save();
  render();
}

function updateText(id, text) {
  const task = tasks.find((t) => t.id === id);
  if (task && text.trim()) task.text = text.trim();
  editingId = null;
  save();
  render();
}

function sortTasks(items) {
  const arr = [...items];
  if (sortMode === "priority") {
    arr.sort(
      (a, b) =>
        PRIORITY_RANK[a.priority || "medium"] - PRIORITY_RANK[b.priority || "medium"] ||
        b.id - a.id
    );
  } else if (sortMode === "due") {
    arr.sort((a, b) => {
      if (a.due && b.due && a.due !== b.due) return a.due < b.due ? -1 : 1;
      if (a.due && !b.due) return -1;
      if (!a.due && b.due) return 1;
      return b.id - a.id;
    });
  } else {
    arr.sort((a, b) => b.id - a.id);
  }
  return arr;
}

function visibleTasks() {
  let items = tasks;
  if (filter === "active") items = tasks.filter((t) => !t.done);
  if (filter === "done") items = tasks.filter((t) => t.done);
  if (categoryFilter === "none") items = items.filter((t) => !hasCategory(t.category));
  else if (categoryFilter !== "all") items = items.filter((t) => t.category === categoryFilter);
  return sortTasks(items);
}

function updateAlerts() {
  const today = todayStr();
  const open = tasks.filter((t) => !t.done);
  const overdue = open.filter((t) => t.due && t.due < today).length;
  const dueToday = open.filter((t) => t.due === today).length;
  const highLeft = open.filter((t) => t.priority === "high").length;

  const parts = [];
  if (overdue) parts.push({ text: `متأخرة: ${num(overdue)}`, className: "overdue" });
  if (dueToday) parts.push({ text: `تستحق اليوم: ${num(dueToday)}` });
  if (highLeft) parts.push({ text: `أولوية عالية متبقية: ${num(highLeft)}` });

  alertsEl.replaceChildren(
    ...parts.map((part) => {
      const span = document.createElement("span");
      span.textContent = part.text;
      if (part.className) span.className = part.className;
      return span;
    })
  );
  alertsEl.hidden = parts.length === 0;
}

function emptyMessage() {
  if (tasks.length === 0) return "لا توجد مهام بعد. اكتب أول مهمة بالأعلى.";
  if (categoryFilter !== "all") return "لا توجد مهام مطابقة في هذا التصنيف.";
  if (filter === "active") return "أنجزت كل المهام. أحسنت!";
  return "لا توجد مهام منجزة بعد.";
}

function buildEditor(task) {
  const editor = document.createElement("input");
  editor.type = "text";
  editor.className = "edit-input";
  editor.value = task.text;
  editor.maxLength = 120;
  editor.setAttribute("aria-label", "تعديل المهمة");

  let finished = false;
  const finish = (save) => {
    if (finished) return;
    finished = true;
    if (save) updateText(task.id, editor.value);
    else {
      editingId = null;
      render();
    }
  };

  editor.addEventListener("keydown", (e) => {
    if (e.key === "Enter") finish(true);
    if (e.key === "Escape") finish(false);
  });
  editor.addEventListener("blur", () => finish(true));
  return editor;
}

function render() {
  const done = tasks.filter((t) => t.done).length;
  const total = tasks.length;

  doneCountEl.textContent = num(done);
  totalCountEl.textContent = num(total);
  fill.style.width = total ? `${(done / total) * 100}%` : "0%";
  leftEl.textContent = `المتبقي: ${num(total - done)}`;
  clearBtn.hidden = done === 0;
  updateAlerts();

  list.replaceChildren();
  const items = visibleTasks();
  const today = todayStr();
  let editorToFocus = null;

  items.forEach((task) => {
    const li = document.createElement("li");
    if (task.done) li.classList.add("done");
    li.dataset.priority = task.priority || "medium";

    const check = document.createElement("input");
    check.type = "checkbox";
    check.checked = task.done;
    check.setAttribute("aria-label", "تم إنجاز المهمة");
    check.addEventListener("change", () => toggleTask(task.id));

    const body = document.createElement("div");
    body.className = "body";

    if (editingId === task.id) {
      editorToFocus = buildEditor(task);
      body.append(editorToFocus);
    } else {
      const text = document.createElement("span");
      text.className = "text";
      text.textContent = task.text;
      text.addEventListener("dblclick", () => {
        editingId = task.id;
        render();
      });
      body.append(text);
    }

    const meta = document.createElement("div");
    meta.className = "meta";

    if (task.due) {
      const due = document.createElement("span");
      due.className = "due";
      const overdue = !task.done && task.due < today;
      if (overdue) due.classList.add("overdue");
      due.textContent = (overdue ? "متأخرة منذ " : "الاستحقاق: ") + formatDue(task.due);
      meta.append(due);
    }

    if (task.priority === "high" || task.priority === "low") {
      const prio = document.createElement("span");
      prio.className = "prio " + task.priority;
      prio.textContent = task.priority === "high" ? "أولوية عالية" : "أولوية منخفضة";
      meta.append(prio);
    }

    if (hasCategory(task.category)) {
      const cat = document.createElement("span");
      cat.className = "cat";
      cat.textContent = CATEGORIES[task.category];
      meta.append(cat);
    }

    if (meta.children.length) body.append(meta);

    const edit = document.createElement("button");
    edit.type = "button";
    edit.className = "edit";
    edit.textContent = "✎";
    edit.setAttribute("aria-label", "عدّل المهمة");
    edit.addEventListener("click", () => {
      editingId = task.id;
      render();
    });

    const del = document.createElement("button");
    del.type = "button";
    del.className = "delete";
    del.textContent = "✕";
    del.setAttribute("aria-label", "احذف المهمة");
    del.addEventListener("click", () => deleteTask(task.id));

    li.append(check, body, edit, del);
    list.append(li);
  });

  empty.hidden = items.length > 0;
  empty.textContent = emptyMessage();

  if (editorToFocus) {
    editorToFocus.focus();
    editorToFocus.select();
  }
}

form.addEventListener("submit", (e) => {
  e.preventDefault();
  const text = input.value.trim();
  if (!text) return;
  addTask(text, dueInput.value, priorityInput.value, categoryInput.value);
  input.value = "";
  dueInput.value = "";
  priorityInput.value = "medium";
  input.focus();
});

filterButtons.forEach((btn) => {
  btn.addEventListener("click", () => {
    filter = btn.dataset.filter;
    filterButtons.forEach((b) => b.classList.toggle("active", b === btn));
    render();
  });
});

clearBtn.addEventListener("click", () => {
  tasks = tasks.filter((t) => !t.done);
  save();
  render();
});

document.getElementById("date").textContent = new Date().toLocaleDateString("ar-EG", {
  weekday: "long",
  day: "numeric",
  month: "long",
});

let statusTimer = null;
function showStatus(message) {
  statusEl.textContent = message;
  statusEl.hidden = false;
  clearTimeout(statusTimer);
  statusTimer = setTimeout(() => {
    statusEl.hidden = true;
  }, 4000);
}

function exportTasks() {
  if (tasks.length === 0) {
    showStatus("لا توجد مهام لتصديرها.");
    return;
  }
  const blob = new Blob([JSON.stringify(tasks, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `mahami-${todayStr()}.json`;
  document.body.append(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
  showStatus(`تم تصدير ${num(tasks.length)} مهمة.`);
}

// ننظّف كل مهمة مستوردة ولا نثق بمحتوى الملف كما هو
function sanitizeTask(raw) {
  if (!raw || typeof raw.text !== "string") return null;
  const text = raw.text.trim().slice(0, 120);
  if (!text) return null;
  return {
    id: Number.isFinite(raw.id) ? raw.id : Date.now(),
    text,
    done: raw.done === true,
    due: typeof raw.due === "string" && /^\d{4}-\d{2}-\d{2}$/.test(raw.due) ? raw.due : null,
    priority: VALID_PRIORITIES.includes(raw.priority) ? raw.priority : "medium",
    category: hasCategory(raw.category) ? raw.category : "",
  };
}

function importTasks(file) {
  if (file.size > MAX_IMPORT_BYTES) {
    showStatus("الملف كبير جداً. الحد الأقصى ١ ميجابايت.");
    return;
  }
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const data = JSON.parse(reader.result);
      if (!Array.isArray(data)) throw new Error("bad format");
      const ids = new Set(tasks.map((t) => t.id));
      let added = 0;
      data.forEach((raw) => {
        const task = sanitizeTask(raw);
        if (!task) return;
        // نتجاهل المهمة المكررة لو استوردت نفس الملف مرتين
        if (tasks.some((x) => x.id === task.id && x.text === task.text)) return;
        while (ids.has(task.id)) task.id += 1;
        ids.add(task.id);
        tasks.push(task);
        added += 1;
      });
      save();
      render();
      showStatus(added ? `تم استيراد ${num(added)} مهمة.` : "لا توجد مهام جديدة في الملف.");
    } catch {
      showStatus("تعذّر قراءة الملف. تأكد أنه ملف تم تصديره من التطبيق.");
    }
  };
  reader.onerror = () => showStatus("تعذّر قراءة الملف.");
  reader.readAsText(file);
}

categoryFilterSelect.addEventListener("change", () => {
  categoryFilter = categoryFilterSelect.value;
  render();
});

sortSelect.addEventListener("change", () => {
  sortMode = sortSelect.value;
  render();
});

exportBtn.addEventListener("click", exportTasks);
importBtn.addEventListener("click", () => importFile.click());
importFile.addEventListener("change", () => {
  const file = importFile.files[0];
  if (file) importTasks(file);
  importFile.value = "";
});

const THEME_KEY = "todo-app-theme";

function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
  themeBtn.textContent = theme === "dark" ? "☀" : "☾";
  themeBtn.setAttribute(
    "aria-label",
    theme === "dark" ? "التبديل إلى الوضع الفاتح" : "التبديل إلى الوضع الداكن"
  );
}

themeBtn.addEventListener("click", () => {
  const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
  applyTheme(next);
  try {
    localStorage.setItem(THEME_KEY, next);
  } catch {
    /* التخزين غير متاح */
  }
});

applyTheme(document.documentElement.dataset.theme || "light");

render();

// تسجيل الـ Service Worker ليعمل التطبيق بدون إنترنت ويمكن تثبيته
if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
  navigator.serviceWorker.register("sw.js").catch(() => {
    /* التسجيل غير متاح: التطبيق يعمل بشكل طبيعي */
  });
}
