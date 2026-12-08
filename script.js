const STORAGE_KEY = "calorie_macro_tracker_db_v1";

function getTodayKey() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function loadDatabase() {
  const raw = localStorage.getItem(STORAGE_KEY);
  const today = getTodayKey();
  if (!raw) {
    return {
      lastActiveDate: today,
      menuItems: [],      // Empty by default; only user-added items exist
      todayList: [],      // Resets daily
      history: {}         // { "YYYY-MM-DD": { calories, protein, carbs, fat, items } }
    };
  }
  try {
    const db = JSON.parse(raw);
    db.menuItems = Array.isArray(db.menuItems) ? db.menuItems : [];
    db.todayList = Array.isArray(db.todayList) ? db.todayList : [];
    db.history = db.history && typeof db.history === "object" ? db.history : {};

    // Daily automatic reboot of today's ticked list while preserving menu & streak history
    if (db.lastActiveDate !== today) {
      db.lastActiveDate = today;
      db.todayList = [];
      localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
    }
    return db;
  } catch {
    return { lastActiveDate: today, menuItems: [], todayList: [], history: {} };
  }
}

let db = loadDatabase();

// DOM Elements
const currentDateLabel = document.getElementById("currentDateLabel");
const newFoodForm = document.getElementById("newFoodForm");
const foodNameInput = document.getElementById("foodNameInput");
const calInput = document.getElementById("calInput");
const proteinInput = document.getElementById("proteinInput");
const carbsInput = document.getElementById("carbsInput");
const fatInput = document.getElementById("fatInput");

const foodDropdown = document.getElementById("foodDropdown");
const addToListBtn = document.getElementById("addToListBtn");
const deleteFromDropdownBtn = document.getElementById("deleteFromDropdownBtn");
const foodListContainer = document.getElementById("foodListContainer");

const totalCaloriesEl = document.getElementById("totalCalories");
const totalProteinEl = document.getElementById("totalProtein");
const totalCarbsEl = document.getElementById("totalCarbs");
const totalFatEl = document.getElementById("totalFat");

const heatmapGrid = document.getElementById("heatmapGrid");
const heatmapTooltip = document.getElementById("heatmapTooltip");
const streakCountEl = document.getElementById("streakCount");
const dailySummaryBox = document.getElementById("dailySummaryBox");
const copySummaryBtn = document.getElementById("copySummaryBtn");

const saveBtn = document.getElementById("saveBtn");
const saveAsBtn = document.getElementById("saveAsBtn");
const statusMessage = document.getElementById("statusMessage");

const confirmModal = document.getElementById("confirmModal");
const confirmOkBtn = document.getElementById("confirmOkBtn");
const confirmCancelBtn = document.getElementById("confirmCancelBtn");

function checkDailyReboot() {
  const today = getTodayKey();
  if (db.lastActiveDate !== today) {
    db.lastActiveDate = today;
    db.todayList = [];
    persistToLocal();
    renderAll();
    setStatus("New day detected — today's tracker rebooted automatically.");
  }
}

function setStatus(msg) {
  statusMessage.textContent = msg;
}

function computeTotals() {
  return db.todayList.reduce(
    (acc, item) => {
      if (item.ticked) {
        acc.calories += Number(item.calories) || 0;
        acc.protein += Number(item.protein) || 0;
        acc.carbs += Number(item.carbs) || 0;
        acc.fat += Number(item.fat) || 0;
      }
      return acc;
    },
    { calories: 0, protein: 0, carbs: 0, fat: 0 }
  );
}

function persistToLocal() {
  const today = getTodayKey();
  const totals = computeTotals();
  const tickedNames = db.todayList.filter((i) => i.ticked).map((i) => i.name);

  db.lastActiveDate = today;
  db.history[today] = {
    calories: Math.round(totals.calories * 10) / 10,
    protein: Math.round(totals.protein * 10) / 10,
    carbs: Math.round(totals.carbs * 10) / 10,
    fat: Math.round(totals.fat * 10) / 10,
    items: tickedNames
  };

  localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
}

function renderDropdown() {
  foodDropdown.innerHTML = '<option value="">-- Select an item you added --</option>';
  db.menuItems.forEach((item) => {
    const opt = document.createElement("option");
    opt.value = item.id;
    opt.textContent = `${item.name} (${item.calories} kcal | P:${item.protein}g C:${item.carbs}g F:${item.fat}g)`;
    foodDropdown.appendChild(opt);
  });
}

function renderFoodList() {
  if (db.todayList.length === 0) {
    foodListContainer.innerHTML =
      '<p class="empty-msg">No items in today's list yet. Add a food above and select it from the dropdown.</p>';
    return;
  }

  foodListContainer.innerHTML = "";
  db.todayList.forEach((item, index) => {
    const row = document.createElement("div");
    row.className = `food-row ${item.ticked ? "ticked" : ""}`;

    row.innerHTML = `
      <div class="food-name-cell">
        <button type="button" class="remove-row-btn" title="Remove row" data-idx="${index}">&times;</button>
        <span>${item.name}</span>
      </div>
      <div>${item.calories} kcal</div>
      <div>${item.protein} g</div>
      <div>${item.carbs} g</div>
      <div>${item.fat} g</div>
      <div class="center">
        <input type="checkbox" class="tick-checkbox" data-idx="${index}" ${item.ticked ? "checked" : ""} />
      </div>
    `;
    foodListContainer.appendChild(row);
  });
}

function renderTotalsAndSummary() {
  const totals = computeTotals();
  const cal = Math.round(totals.calories * 10) / 10;
  const pro = Math.round(totals.protein * 10) / 10;
  const carb = Math.round(totals.carbs * 10) / 10;
  const fat = Math.round(totals.fat * 10) / 10;

  totalCaloriesEl.textContent = cal;
  totalProteinEl.textContent = pro;
  totalCarbsEl.textContent = carb;
  totalFatEl.textContent = fat;

  const today = getTodayKey();
  const tickedItems = db.todayList.filter((i) => i.ticked).map((i) => `- ${i.name} (${i.calories} kcal)`);
  const summaryLines = [
    `Date: ${today}`,
    `Total Calories: ${cal} kcal`,
    `Protein: ${pro} g | Carbs: ${carb} g | Fat: ${fat} g`,
    `Consumed Items (${tickedItems.length}):`,
    tickedItems.length ? tickedItems.join("\n") : "- None ticked yet"
  ];
  dailySummaryBox.value = summaryLines.join("\n");
}

function renderHeatmap() {
  heatmapGrid.innerHTML = "";
  const daysToShow = 28; // Last 4 weeks
  const now = new Date();
  let streak = 0;
  let countingStreak = true;

  for (let i = daysToShow - 1; i >= 0; i--) {
    const d = new Date(now);
    d.setDate(now.getDate() - i);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    const entry = db.history[key];
    const cal = entry ? entry.calories : 0;

    let lvl = "lvl-0";
    if (cal > 0 && cal < 800) lvl = "lvl-1";
    else if (cal >= 800 && cal < 1500) lvl = "lvl-2";
    else if (cal >= 1500 && cal < 2200) lvl = "lvl-3";
    else if (cal >= 2200) lvl = "lvl-4";

    const cell = document.createElement("div");
    cell.className = `heat-cell ${lvl}`;
    cell.title = `${key}: ${cal} kcal`;

    cell.addEventListener("mouseenter", () => {
      if (entry && entry.calories > 0) {
        heatmapTooltip.textContent = `${key} — ${entry.calories} kcal | Protein: ${entry.protein}g | Carbs: ${entry.carbs}g | Fat: ${entry.fat}g`;
      } else {
        heatmapTooltip.textContent = `${key} — No calories logged`;
      }
    });

    heatmapGrid.appendChild(cell);
  }

  // Calculate consecutive active days ending today (or yesterday if today is still 0)
  for (let offset = 0; offset < 365; offset++) {
    const d = new Date(now);
    d.setDate(now.getDate() - offset);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    const entry = db.history[key];
    if (entry && entry.calories > 0) {
      streak++;
    } else if (offset === 0) {
      continue;
    } else {
      break;
    }
  }
  streakCountEl.textContent = `${streak} day${streak === 1 ? "" : "s"}`;
}

function renderAll() {
  currentDateLabel.textContent = `Tracking Date: ${getTodayKey()} (Auto-reboots daily)`;
  renderDropdown();
  renderFoodList();
  renderTotalsAndSummary();
  renderHeatmap();
}

// Add custom food item to dropdown menu
newFoodForm.addEventListener("submit", (e) => {
  e.preventDefault();
  checkDailyReboot();

  const name = foodNameInput.value.trim();
  const calories = parseFloat(calInput.value);
  const protein = parseFloat(proteinInput.value);
  const carbs = parseFloat(carbsInput.value);
  const fat = parseFloat(fatInput.value);

  if (!name || isNaN(calories) || isNaN(protein) || isNaN(carbs) || isNaN(fat)) return;

  const newItem = {
    id: Date.now().toString(),
    name,
    calories,
    protein,
    carbs,
    fat
  };

  db.menuItems.push(newItem);
  persistToLocal();
  renderDropdown();
  foodDropdown.value = newItem.id;
  newFoodForm.reset();
  setStatus(`Added "${name}" to your dropdown menu.`);
});

// Add selected dropdown item into today's list
addToListBtn.addEventListener("click", () => {
  checkDailyReboot();
  const selectedId = foodDropdown.value;
  if (!selectedId) {
    setStatus("Please select an item from the dropdown first.");
    return;
  }
  const found = db.menuItems.find((m) => m.id === selectedId);
  if (!found) return;

  db.todayList.push({
    ...found,
    ticked: false
  });
  persistToLocal();
  renderAll();
  setStatus(`Added "${found.name}" to today's list.`);
});

// Delete selected item from dropdown menu
deleteFromDropdownBtn.addEventListener("click", () => {
  const selectedId = foodDropdown.value;
  if (!selectedId) {
    setStatus("Select an item in the dropdown to remove it.");
    return;
  }
  db.menuItems = db.menuItems.filter((m) => m.id !== selectedId);
  persistToLocal();
  renderDropdown();
  setStatus("Removed item from dropdown menu.");
});

// Handle tick box toggling and row removal
foodListContainer.addEventListener("change", (e) => {
  if (e.target.classList.contains("tick-checkbox")) {
    checkDailyReboot();
    const idx = Number(e.target.dataset.idx);
    db.todayList[idx].ticked = e.target.checked;
    persistToLocal();
    renderAll();
  }
});

foodListContainer.addEventListener("click", (e) => {
  if (e.target.classList.contains("remove-row-btn")) {
    const idx = Number(e.target.dataset.idx);
    db.todayList.splice(idx, 1);
    persistToLocal();
    renderAll();
    setStatus("Removed item from today's list.");
  }
});

// Copy daily summary note
copySummaryBtn.addEventListener("click", () => {
  navigator.clipboard.writeText(dailySummaryBox.value).then(() => {
    setStatus("Daily summary copied to clipboard.");
  });
});

// Save button: saves to local device database (localStorage)
saveBtn.addEventListener("click", () => {
  checkDailyReboot();
  persistToLocal();
  renderHeatmap();
  setStatus(`Saved locally at ${new Date().toLocaleTimeString()}.`);
});

// Save As button: opens OK / Cancel confirmation box
saveAsBtn.addEventListener("click", () => {
  confirmModal.classList.remove("hidden");
});

confirmCancelBtn.addEventListener("click", () => {
  confirmModal.classList.add("hidden");
  setStatus("Save As cancelled.");
});

confirmOkBtn.addEventListener("click", () => {
  confirmModal.classList.add("hidden");
  checkDailyReboot();
  persistToLocal();

  // Download a local JSON backup file to the user's device
  const blob = new Blob([JSON.stringify(db, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `calorie-tracker-backup-${getTodayKey()}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);

  setStatus(`Saved local backup file: calorie-tracker-backup-${getTodayKey()}.json`);
});

// Check every minute if midnight passed so it auto-reboots daily without login/logout
setInterval(checkDailyReboot, 60000);

// Initial render
persistToLocal();
renderAll();
