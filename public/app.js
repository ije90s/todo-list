const STORAGE_KEY = "haru-daily-todo-v1";
const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"];
const state = { selectedDate: dateKey(new Date()), visibleMonth: new Date(new Date().getFullYear(), new Date().getMonth(), 1), moveTaskId: null, editing: null, drag: null, toastTimer: null, data: loadData() };

function dateKey(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function parseDate(key) {
  const [year, month, day] = key.split("-").map(Number);
  return new Date(year, month - 1, day);
}

function createId() {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function loadData() {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
    const routines = Array.isArray(parsed.routines) ? parsed.routines.map((routine, index) => ({ ...routine, order: Number.isFinite(routine.order) ? routine.order : index })) : [];
    return { routines, days: parsed.days && typeof parsed.days === "object" ? parsed.days : {} };
  } catch {
    return { routines: [], days: {} };
  }
}

function saveData() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state.data));
}

function ensureDay(key) {
  let changed = false;
  if (!state.data.days[key]) {
    state.data.days[key] = { items: [], excludedRoutineIds: [] };
    changed = true;
  }
  const day = state.data.days[key];
  if (!Array.isArray(day.items)) day.items = [];
  if (!Array.isArray(day.excludedRoutineIds)) day.excludedRoutineIds = [];
  const weekday = parseDate(key).getDay();
  for (const routine of [...state.data.routines].sort((a, b) => a.order - b.order)) {
    const scheduled = routine.active && routine.weekdays.includes(weekday);
    const exists = day.items.some(item => item.routineId === routine.id);
    if (scheduled && !exists && !day.excludedRoutineIds.includes(routine.id)) {
      day.items.push({ id: createId(), title: routine.title, done: false, source: "routine", routineId: routine.id, order: routine.order });
      changed = true;
    }
  }
  ensureTaskOrders(day.items);
  if (changed) saveData();
  return day;
}

function ensureTaskOrders(items) {
  const routineOrder = new Map([...state.data.routines].sort((a, b) => a.order - b.order).map((routine, index) => [routine.id, index]));
  const originalPosition = new Map(items.map((item, index) => [item.id, index]));
  for (const source of ["routine", "once"]) {
    const group = items.filter(item => item.source === source);
    group.sort((a, b) => {
      const aFallback = source === "routine" ? (routineOrder.get(a.routineId) ?? originalPosition.get(a.id)) : originalPosition.get(a.id);
      const bFallback = source === "routine" ? (routineOrder.get(b.routineId) ?? originalPosition.get(b.id)) : originalPosition.get(b.id);
      return (Number.isFinite(a.order) ? a.order : aFallback) - (Number.isFinite(b.order) ? b.order : bFallback);
    });
    group.forEach((item, index) => { item.order = index; });
  }
}

function nextTaskOrder(items, source) {
  const orders = items.filter(item => item.source === source).map(item => item.order).filter(Number.isFinite);
  return (orders.length ? Math.max(...orders) : -1) + 1;
}

function renderDate() {
  const selected = parseDate(state.selectedDate);
  const today = dateKey(new Date());
  document.querySelector("#date-title").textContent = `${selected.getMonth() + 1}월 ${selected.getDate()}일`;
  document.querySelector("#date-subtitle").textContent = `${WEEKDAYS[selected.getDay()]}요일`;
  document.querySelector("#today-eyebrow").textContent = state.selectedDate === today ? "YOUR DAILY SPACE" : "YOUR DAILY RECORD";
  document.querySelector("#progress-label").textContent = state.selectedDate === today ? "오늘의 체크" : "이 날의 체크";
  const day = ensureDay(state.selectedDate);
  const done = day.items.filter(item => item.done).length;
  const total = day.items.length;
  const percent = total ? Math.round(done / total * 100) : 0;
  document.querySelector("#progress-count").textContent = `${done} / ${total}`;
  document.querySelector("#progress-fill").style.width = `${percent}%`;
  document.querySelector("#progress-message").textContent = total && done === total ? "오늘의 할 일을 모두 해냈어요. 멋져요!" : done ? "좋아요, 하나씩 잘 해내고 있어요." : "가벼운 마음으로 하나씩 시작해봐요.";
  document.querySelector("#task-total").textContent = total;
  document.querySelector("#clear-completed").hidden = !done;
  renderTasks(day.items);
  renderCalendar();
}

function renderTasks(items) {
  const list = document.querySelector("#task-list");
  list.replaceChildren();
  document.querySelector("#empty-state").hidden = items.length > 0;
  ensureTaskOrders(items);
  const orderedItems = [...items].sort((a, b) => Number(b.source === "routine") - Number(a.source === "routine") || a.order - b.order);
  for (const item of orderedItems) {
    const isRoutine = item.source === "routine";
    const row = document.createElement("div");
    row.className = `task-item${item.done ? " is-done" : ""}`;
    if (!isRoutine) {
      row.dataset.sortId = item.id;
      row.dataset.sortGroup = item.source;
      const handle = document.createElement("button");
      handle.type = "button";
      handle.className = "drag-handle task-drag-handle";
      handle.textContent = "⠿";
      handle.setAttribute("aria-label", `${item.title} 끌어서 순서 변경`);
      attachSortHandle(handle, row, "task", item.id, item.source);
      row.append(handle);
    }
    const check = document.createElement("button");
    check.className = "check-button";
    check.type = "button";
    check.setAttribute("aria-label", item.done ? `${item.title} 완료 취소` : `${item.title} 완료 체크`);
    check.setAttribute("aria-pressed", String(item.done));
    if (item.done) check.innerHTML = '<svg viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="m3 8 3.1 3.1L13 4.8" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    check.addEventListener("click", () => { item.done = !item.done; saveData(); renderDate(); });
    const title = document.createElement("span");
    title.className = "task-title";
    title.textContent = item.title;
    row.append(check, title);
    const badge = document.createElement("span");
    badge.className = `task-badge${item.source === "once" ? " once" : ""}`;
    badge.textContent = item.source === "routine" ? "반복 루틴" : "오늘 할 일";
    row.append(badge);
    const actions = document.createElement("div");
    actions.className = "task-actions";
    if (!isRoutine) {
      const edit = document.createElement("button");
      edit.type = "button";
      edit.className = "task-action edit";
      edit.textContent = "✎";
      edit.setAttribute("aria-label", `${item.title} 수정`);
      edit.title = "수정";
      edit.addEventListener("click", () => openEditDialog("task", item.id));
      actions.append(edit);
    }
    if (!item.done) {
      const move = document.createElement("button");
      move.type = "button";
      move.className = "task-action";
      move.textContent = "↗";
      move.setAttribute("aria-label", `${item.title} 다른 날짜로 옮기기`);
      move.title = "다른 날짜로 옮기기";
      move.addEventListener("click", () => openMoveDialog(item.id));
      actions.append(move);
    }
    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "task-action delete";
    remove.textContent = "×";
    remove.setAttribute("aria-label", `${item.title} 삭제`);
    remove.title = "삭제";
    remove.addEventListener("click", () => {
      const day = ensureDay(state.selectedDate);
      if (item.source === "routine" && item.routineId && !day.excludedRoutineIds.includes(item.routineId)) day.excludedRoutineIds.push(item.routineId);
      day.items = day.items.filter(task => task.id !== item.id);
      saveData(); renderDate();
    });
    actions.append(remove);
    row.append(actions);
    list.append(row);
  }
}

function renderCalendar() {
  const year = state.visibleMonth.getFullYear();
  const month = state.visibleMonth.getMonth();
  document.querySelector("#month-label").textContent = `${year}년 ${month + 1}월`;
  const grid = document.querySelector("#calendar-grid");
  grid.replaceChildren();
  WEEKDAYS.forEach(day => { const cell = document.createElement("span"); cell.className = "calendar-weekday"; cell.textContent = day; cell.setAttribute("role", "columnheader"); grid.append(cell); });
  const first = new Date(year, month, 1);
  const start = new Date(year, month, 1 - first.getDay());
  for (let i = 0; i < 42; i++) {
    const date = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
    const key = dateKey(date);
    const dayData = state.data.days[key];
    const hasRecord = Boolean(dayData?.items?.length);
    const button = document.createElement("button");
    button.type = "button";
    button.className = "calendar-day";
    if (date.getMonth() !== month) button.classList.add("other-month");
    if (key === dateKey(new Date())) button.classList.add("is-today");
    if (key === state.selectedDate) button.classList.add("is-selected");
    if (hasRecord) button.classList.add("has-record");
    button.textContent = date.getDate();
    button.setAttribute("aria-label", `${year}년 ${date.getMonth() + 1}월 ${date.getDate()}일${hasRecord ? ", 할 일 기록 있음" : ""}`);
    button.setAttribute("aria-pressed", String(key === state.selectedDate));
    button.addEventListener("click", () => selectDate(key));
    grid.append(button);
  }
}

function renderRoutines() {
  const list = document.querySelector("#routine-list");
  list.replaceChildren();
  document.querySelector("#routine-total").textContent = state.data.routines.length;
  document.querySelector("#routine-empty").hidden = state.data.routines.length > 0;
  const routines = [...state.data.routines].sort((a, b) => a.order - b.order);
  for (const routine of routines) {
    const row = document.createElement("div");
    row.className = `routine-row${routine.active ? "" : " paused"}`;
    row.dataset.sortId = routine.id;
    const handle = document.createElement("button");
    handle.type = "button";
    handle.className = "drag-handle routine-drag-handle";
    handle.textContent = "⠿";
    handle.setAttribute("aria-label", `${routine.title} 끌어서 순서 변경`);
    attachSortHandle(handle, row, "routine", routine.id);
    const name = document.createElement("span");
    name.className = "routine-name";
    name.textContent = routine.title;
    const days = document.createElement("span");
    days.className = "routine-days";
    days.textContent = routine.weekdays.map(day => WEEKDAYS[day]).join(" ");
    const actions = document.createElement("div");
    actions.className = "routine-actions";
    const edit = document.createElement("button");
    edit.type = "button";
    edit.className = "routine-action edit";
    edit.textContent = "✎";
    edit.title = "수정";
    edit.setAttribute("aria-label", `${routine.title} 수정`);
    edit.addEventListener("click", () => openEditDialog("routine", routine.id));
    const toggle = document.createElement("button");
    toggle.type = "button";
    toggle.className = "routine-action";
    toggle.textContent = routine.active ? "끄기" : "켜기";
    toggle.setAttribute("aria-label", `${routine.title} ${routine.active ? "끄기" : "켜기"}`);
    toggle.addEventListener("click", () => {
      routine.active = !routine.active;
      saveData(); renderRoutines(); renderDate();
      showToast(routine.active ? "다음 반복 일정부터 루틴을 다시 시작해요." : "기존 기록은 두고 다음 반복부터 멈춰요.");
    });
    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "routine-action delete";
    remove.textContent = "삭제";
    remove.addEventListener("click", () => {
      state.data.routines = state.data.routines.filter(item => item.id !== routine.id);
      saveData(); renderRoutines(); renderDate();
      showToast("루틴을 삭제했어요. 기존 날짜 기록은 유지돼요.");
    });
    actions.append(edit, toggle, remove);
    row.append(handle, name, days, actions);
    list.append(row);
  }
}

function attachSortHandle(handle, row, kind, id, group) {
  handle.addEventListener("pointerdown", event => {
    if (event.button !== 0) return;
    event.preventDefault();
    handle.setPointerCapture(event.pointerId);
    state.drag = { kind, id, group, pointerId: event.pointerId, dropId: null, after: false };
    row.classList.add("is-dragging");
    document.body.classList.add("is-sorting");
  });
  handle.addEventListener("pointermove", event => {
    if (!state.drag || state.drag.pointerId !== event.pointerId) return;
    document.querySelectorAll(".drop-before,.drop-after").forEach(target => target.classList.remove("drop-before", "drop-after"));
    state.drag.dropId = null;
    const selector = kind === "task" ? ".task-item[data-sort-id]" : ".routine-row[data-sort-id]";
    const target = document.elementFromPoint(event.clientX, event.clientY)?.closest(selector);
    if (!target || target.dataset.sortId === id || (kind === "task" && target.dataset.sortGroup !== group)) return;
    const bounds = target.getBoundingClientRect();
    const after = event.clientY > bounds.top + bounds.height / 2;
    target.classList.add(after ? "drop-after" : "drop-before");
    state.drag.dropId = target.dataset.sortId;
    state.drag.after = after;
  });
  const finish = (event, commit) => {
    if (!state.drag || state.drag.pointerId !== event.pointerId) return;
    const drag = state.drag;
    document.querySelectorAll(".is-dragging,.drop-before,.drop-after").forEach(target => target.classList.remove("is-dragging", "drop-before", "drop-after"));
    document.body.classList.remove("is-sorting");
    state.drag = null;
    if (commit && drag.dropId) moveSortedItem(drag.kind, drag.id, drag.dropId, drag.after);
  };
  handle.addEventListener("pointerup", event => finish(event, true));
  handle.addEventListener("pointercancel", event => finish(event, false));
  handle.addEventListener("lostpointercapture", event => finish(event, false));
  handle.addEventListener("keydown", event => {
    if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
    event.preventDefault();
    moveSortedItem(kind, id, null, false, event.key === "ArrowDown" ? 1 : -1, group);
  });
}

function moveSortedItem(kind, id, targetId, after, direction = 0, groupName = null) {
  let list;
  if (kind === "task") {
    list = ensureDay(state.selectedDate).items.filter(item => item.source === groupName).sort((a, b) => a.order - b.order);
  } else {
    list = [...state.data.routines].sort((a, b) => a.order - b.order);
  }
  const fromIndex = list.findIndex(item => item.id === id);
  if (fromIndex < 0) return;
  const [moving] = list.splice(fromIndex, 1);
  let toIndex;
  if (targetId) {
    toIndex = list.findIndex(item => item.id === targetId);
    if (toIndex < 0) return;
    if (after) toIndex += 1;
  } else {
    toIndex = Math.max(0, Math.min(list.length, fromIndex + direction));
  }
  list.splice(toIndex, 0, moving);
  list.forEach((item, index) => { item.order = index; });
  if (kind === "routine") {
    const todayKey = dateKey(new Date());
    const routineOrder = new Map(list.map((routine, index) => [routine.id, index]));
    for (const [key, day] of Object.entries(state.data.days)) {
      if (key < todayKey || !day.items) continue;
      day.items.filter(item => item.source === "routine" && routineOrder.has(item.routineId)).forEach(item => { item.order = routineOrder.get(item.routineId); });
    }
    renderRoutines();
  }
  saveData();
  renderDate();
}

function openEditDialog(type, id) {
  const dialog = document.querySelector("#edit-dialog");
  const weekdaysWrap = document.querySelector("#edit-weekdays-wrap");
  const input = document.querySelector("#edit-input");
  state.editing = { type, id, date: state.selectedDate };
  weekdaysWrap.hidden = type !== "routine";
  if (type === "routine") {
    const routine = state.data.routines.find(item => item.id === id);
    if (!routine) return;
    document.querySelector("#edit-title").textContent = "반복 루틴 수정";
    document.querySelector("#edit-kicker").textContent = "EDIT ROUTINE";
    input.value = routine.title;
    document.querySelectorAll("#edit-weekday-picker input").forEach(option => { option.checked = routine.weekdays.includes(Number(option.value)); });
  } else {
    const task = ensureDay(state.selectedDate).items.find(item => item.id === id);
    if (!task) return;
    document.querySelector("#edit-title").textContent = "할 일 수정";
    document.querySelector("#edit-kicker").textContent = "EDIT TASK";
    input.value = task.title;
  }
  dialog.showModal();
  input.focus();
  input.select();
}

function updateRoutineOccurrences(routine) {
  const todayKey = dateKey(new Date());
  for (const [key, day] of Object.entries(state.data.days)) {
    if (key < todayKey || !Array.isArray(day.items)) continue;
    const scheduled = routine.active && routine.weekdays.includes(parseDate(key).getDay());
    const existing = day.items.find(item => item.routineId === routine.id);
    if (!scheduled) {
      day.items = day.items.filter(item => item.routineId !== routine.id);
    } else if (existing) {
      day.items.filter(item => item.routineId === routine.id).forEach(item => { item.title = routine.title; });
    } else if (!day.excludedRoutineIds?.includes(routine.id)) {
      day.items.push({ id: createId(), title: routine.title, done: false, source: "routine", routineId: routine.id, order: routine.order });
    }
  }
  const selected = parseDate(state.selectedDate);
  if (state.selectedDate >= todayKey && routine.active && routine.weekdays.includes(selected.getDay())) {
    const day = ensureDay(state.selectedDate);
    if (!day.items.some(item => item.routineId === routine.id) && !day.excludedRoutineIds.includes(routine.id)) day.items.push({ id: createId(), title: routine.title, done: false, source: "routine", routineId: routine.id, order: routine.order });
  }
}

function setView(view) {
  const isToday = view === "today";
  document.querySelector("#app-view").dataset.active = view;
  document.querySelector("#main-view").hidden = !isToday;
  document.querySelector("#calendar-view").hidden = isToday;
  document.querySelector("#tab-today").classList.toggle("is-active", isToday);
  document.querySelector("#tab-calendar").classList.toggle("is-active", !isToday);
  document.querySelector("#tab-today").setAttribute("aria-selected", String(isToday));
  document.querySelector("#tab-calendar").setAttribute("aria-selected", String(!isToday));
}

function selectDate(key) {
  state.selectedDate = key;
  const date = parseDate(key);
  state.visibleMonth = new Date(date.getFullYear(), date.getMonth(), 1);
  ensureDay(key);
  renderDate();
}

function showToast(message) {
  const toast = document.querySelector("#toast");
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(state.toastTimer);
  state.toastTimer = setTimeout(() => toast.classList.remove("show"), 2200);
}

function openMoveDialog(taskId) {
  state.moveTaskId = taskId;
  const input = document.querySelector("#move-date");
  input.min = state.selectedDate;
  const tomorrow = new Date(parseDate(state.selectedDate));
  tomorrow.setDate(tomorrow.getDate() + 1);
  input.value = dateKey(tomorrow);
  document.querySelector("#move-dialog").showModal();
}

document.querySelector("#task-form").addEventListener("submit", event => {
  event.preventDefault();
  const input = document.querySelector("#task-input");
  const title = input.value.trim();
  if (!title) { input.focus(); return; }
  const day = ensureDay(state.selectedDate);
  day.items.push({ id: createId(), title, done: false, source: "once", order: nextTaskOrder(day.items, "once") });
  input.value = "";
  saveData();
  renderDate();
  input.focus();
});

document.querySelector("#clear-completed").addEventListener("click", () => {
  const day = ensureDay(state.selectedDate);
  const count = day.items.filter(item => item.done).length;
  for (const item of day.items.filter(task => task.done && task.source === "routine" && task.routineId)) {
    if (!day.excludedRoutineIds.includes(item.routineId)) day.excludedRoutineIds.push(item.routineId);
  }
  day.items = day.items.filter(item => !item.done);
  saveData(); renderDate(); showToast(`완료한 할 일 ${count}개를 정리했어요.`);
});

document.querySelector("#routine-form").addEventListener("submit", event => {
  event.preventDefault();
  const input = document.querySelector("#routine-input");
  const title = input.value.trim();
  const weekdays = [...document.querySelectorAll("#weekday-picker input:checked")].map(item => Number(item.value));
  if (!title) { input.focus(); return; }
  if (!weekdays.length) { showToast("반복할 요일을 하나 이상 선택해주세요."); return; }
  const routine = { id: createId(), title, weekdays, active: true, order: state.data.routines.length };
  state.data.routines.push(routine);
  if (weekdays.includes(parseDate(state.selectedDate).getDay())) {
    const day = ensureDay(state.selectedDate);
    if (!day.items.some(item => item.routineId === routine.id)) day.items.push({ id: createId(), title, done: false, source: "routine", routineId: routine.id, order: routine.order });
  }
  input.value = "";
  saveData();
  renderRoutines();
  renderDate();
  showToast("새 루틴을 등록했어요.");
});

function populateWeekdayPicker(selector) {
  document.querySelector(selector).innerHTML = WEEKDAYS.map((day, index) => `<label class="weekday-option"><input type="checkbox" value="${index}" aria-label="${day}요일" /><span>${day}</span></label>`).join("");
}
populateWeekdayPicker("#weekday-picker");
populateWeekdayPicker("#edit-weekday-picker");
document.querySelector("#prev-day").addEventListener("click", () => { const date = parseDate(state.selectedDate); date.setDate(date.getDate() - 1); selectDate(dateKey(date)); });
document.querySelector("#next-day").addEventListener("click", () => { const date = parseDate(state.selectedDate); date.setDate(date.getDate() + 1); selectDate(dateKey(date)); });
document.querySelector("#go-today").addEventListener("click", () => selectDate(dateKey(new Date())));
document.querySelector("#prev-month").addEventListener("click", () => { state.visibleMonth = new Date(state.visibleMonth.getFullYear(), state.visibleMonth.getMonth() - 1, 1); renderCalendar(); });
document.querySelector("#next-month").addEventListener("click", () => { state.visibleMonth = new Date(state.visibleMonth.getFullYear(), state.visibleMonth.getMonth() + 1, 1); renderCalendar(); });
document.querySelector("#tab-today").addEventListener("click", () => setView("today"));
document.querySelector("#tab-calendar").addEventListener("click", () => { setView("calendar"); renderCalendar(); });
document.querySelector("#open-selected-date").addEventListener("click", () => setView("today"));
document.querySelector("#cancel-move").addEventListener("click", () => document.querySelector("#move-dialog").close());
document.querySelector("#confirm-move").addEventListener("click", () => {
  const target = document.querySelector("#move-date").value;
  if (!target || target <= state.selectedDate) { showToast("오늘 이후 날짜를 골라주세요."); return; }
  const sourceDay = ensureDay(state.selectedDate);
  const item = sourceDay.items.find(task => task.id === state.moveTaskId);
  if (!item) return;
  const targetItems = ensureDay(target).items;
  targetItems.push({ id: createId(), title: item.title, done: false, source: item.source, routineId: item.routineId || null, movedFrom: state.selectedDate, order: nextTaskOrder(targetItems, item.source) });
  saveData();
  document.querySelector("#move-dialog").close();
  renderDate();
  showToast("할 일을 옮겼어요. 원래 날짜에는 미완료로 남아 있어요.");
});

document.querySelector("#close-edit").addEventListener("click", () => document.querySelector("#edit-dialog").close());
document.querySelector("#cancel-edit").addEventListener("click", () => document.querySelector("#edit-dialog").close());
document.querySelector("#confirm-edit").addEventListener("click", () => {
  const title = document.querySelector("#edit-input").value.trim();
  if (!title) { document.querySelector("#edit-input").focus(); showToast("이름을 입력해주세요."); return; }
  if (state.editing?.type === "task") {
    const task = ensureDay(state.editing.date).items.find(item => item.id === state.editing.id);
    if (task) task.title = title;
  } else if (state.editing?.type === "routine") {
    const routine = state.data.routines.find(item => item.id === state.editing.id);
    const weekdays = [...document.querySelectorAll("#edit-weekday-picker input:checked")].map(item => Number(item.value));
    if (!weekdays.length) { showToast("반복할 요일을 하나 이상 선택해주세요."); return; }
    if (routine) { routine.title = title; routine.weekdays = weekdays; updateRoutineOccurrences(routine); }
  }
  saveData();
  document.querySelector("#edit-dialog").close();
  renderRoutines();
  renderDate();
  showToast("수정 내용을 저장했어요.");
});

ensureDay(state.selectedDate);
renderRoutines();
renderDate();
