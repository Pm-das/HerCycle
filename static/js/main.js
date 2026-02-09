const themeToggle = document.getElementById("theme-toggle");
const factModal = document.getElementById("fact-modal");
const factText = document.getElementById("fact-text");
const closeModal = document.getElementById("close-modal");

const applyTheme = (mode) => {
    if (mode === "dark") {
        document.body.classList.add("dark");
        if (themeToggle) {
            themeToggle.checked = true;
        }
    } else {
        document.body.classList.remove("dark");
        if (themeToggle) {
            themeToggle.checked = false;
        }
    }
};

const storedTheme = localStorage.getItem("hercycle-theme") || "light";
applyTheme(storedTheme);

if (themeToggle) {
    themeToggle.addEventListener("change", () => {
        const mode = themeToggle.checked ? "dark" : "light";
        localStorage.setItem("hercycle-theme", mode);
        applyTheme(mode);
    });
}

const showFactModal = () => {
    if (!factModal || !factText || !window.FACTS) {
        return;
    }
    const today = new Date().toISOString().split("T")[0];
    const lastShown = localStorage.getItem("hercycle-fact-date");
    if (lastShown === today) {
        return;
    }
    const fact = window.FACTS[Math.floor(Math.random() * window.FACTS.length)];
    factText.textContent = fact;
    factModal.classList.add("show");
    factModal.setAttribute("aria-hidden", "false");
    localStorage.setItem("hercycle-fact-date", today);
};

if (closeModal && factModal) {
    closeModal.addEventListener("click", () => {
        factModal.classList.remove("show");
        factModal.setAttribute("aria-hidden", "true");
    });
}

const cycleForm = document.getElementById("cycle-form");
const formMessage = document.getElementById("form-message");

const setFormMessage = (message, type) => {
    if (!formMessage) {
        return;
    }
    formMessage.textContent = message;
    formMessage.classList.remove("error", "success");
    if (type) {
        formMessage.classList.add(type);
    }
};

const fetchPrediction = async () => {
    const response = await fetch("/predict");
    if (!response.ok) {
        return;
    }
    const data = await response.json();
    const nextPeriod = document.getElementById("next-period");
    const ovulation = document.getElementById("ovulation-date");
    const fertile = document.getElementById("fertile-window");

    if (!nextPeriod || !ovulation || !fertile) {
        return;
    }

    if (!data.has_prediction) {
        nextPeriod.textContent = "Add at least two cycles.";
        ovulation.textContent = "—";
        fertile.textContent = "—";
        return;
    }

    nextPeriod.textContent = `${data.next_period_start} to ${data.next_period_end}`;
    ovulation.textContent = data.ovulation_date;
    fertile.textContent = `${data.fertile_start} to ${data.fertile_end}`;
};

if (cycleForm) {
    cycleForm.addEventListener("submit", async (event) => {
        event.preventDefault();
        setFormMessage("", null);

        const payload = {
            start_date: cycleForm.start_date.value,
            end_date: cycleForm.end_date.value,
            notes: cycleForm.notes.value,
        };

        const response = await fetch("/add_cycle", {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
            },
            body: JSON.stringify(payload),
        });

        const data = await response.json();

        if (!response.ok) {
            setFormMessage(data.errors.join(" "), "error");
            return;
        }

        cycleForm.reset();
        setFormMessage("Cycle saved successfully.", "success");
        fetchPrediction();
    });
}

const calendarGrid = document.getElementById("calendar-grid");
const calendarTitle = document.getElementById("calendar-title");
let currentMonth = new Date().getMonth();
let currentYear = new Date().getFullYear();

const fetchCalendarData = async () => {
    const [cyclesResponse, predictionResponse] = await Promise.all([
        fetch("/api/cycles"),
        fetch("/predict"),
    ]);

    const cycles = cyclesResponse.ok ? await cyclesResponse.json() : [];
    const prediction = predictionResponse.ok ? await predictionResponse.json() : { has_prediction: false };
    return { cycles, prediction };
};

const expandDateRange = (start, end) => {
    const dates = new Set();
    let cursor = new Date(start);
    const endDate = new Date(end);
    while (cursor <= endDate) {
        dates.add(cursor.toISOString().split("T")[0]);
        cursor.setDate(cursor.getDate() + 1);
    }
    return dates;
};

const renderCalendar = async () => {
    if (!calendarGrid || !calendarTitle) {
        return;
    }

    const { cycles, prediction } = await fetchCalendarData();
    const periodDates = new Set();

    cycles.forEach((cycle) => {
        expandDateRange(cycle.start_date, cycle.end_date).forEach((day) => periodDates.add(day));
    });

    const predictedDates = new Set();
    const fertileDates = new Set();

    if (prediction.has_prediction) {
        expandDateRange(prediction.next_period_start, prediction.next_period_end).forEach((day) => predictedDates.add(day));
        expandDateRange(prediction.fertile_start, prediction.fertile_end).forEach((day) => fertileDates.add(day));
    }

    calendarGrid.innerHTML = "";

    const monthName = new Date(currentYear, currentMonth).toLocaleString("default", { month: "long" });
    calendarTitle.textContent = `${monthName} ${currentYear}`;

    const daysOfWeek = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
    daysOfWeek.forEach((day) => {
        const label = document.createElement("div");
        label.className = "calendar-label";
        label.textContent = day;
        calendarGrid.appendChild(label);
    });

    const firstDay = new Date(currentYear, currentMonth, 1).getDay();
    const daysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate();

    for (let i = 0; i < firstDay; i += 1) {
        const filler = document.createElement("div");
        calendarGrid.appendChild(filler);
    }

    for (let day = 1; day <= daysInMonth; day += 1) {
        const cellDate = new Date(currentYear, currentMonth, day).toISOString().split("T")[0];
        const dayCell = document.createElement("div");
        dayCell.className = "calendar-day";
        dayCell.innerHTML = `<span class="date-number">${day}</span>`;

        if (periodDates.has(cellDate)) {
            const badge = document.createElement("span");
            badge.className = "badge period";
            badge.textContent = "Logged";
            dayCell.appendChild(badge);
        } else if (predictedDates.has(cellDate)) {
            const badge = document.createElement("span");
            badge.className = "badge predicted";
            badge.textContent = "Predicted";
            dayCell.appendChild(badge);
        }

        if (fertileDates.has(cellDate)) {
            const badge = document.createElement("span");
            badge.className = "badge fertile";
            badge.textContent = "Fertile";
            dayCell.appendChild(badge);
        }

        calendarGrid.appendChild(dayCell);
    }
};

const prevMonthBtn = document.getElementById("prev-month");
const nextMonthBtn = document.getElementById("next-month");

if (prevMonthBtn && nextMonthBtn) {
    prevMonthBtn.addEventListener("click", () => {
        currentMonth -= 1;
        if (currentMonth < 0) {
            currentMonth = 11;
            currentYear -= 1;
        }
        renderCalendar();
    });

    nextMonthBtn.addEventListener("click", () => {
        currentMonth += 1;
        if (currentMonth > 11) {
            currentMonth = 0;
            currentYear += 1;
        }
        renderCalendar();
    });
}

if (calendarGrid) {
    renderCalendar();
}

fetchPrediction();
showFactModal();
