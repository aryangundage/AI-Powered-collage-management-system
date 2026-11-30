const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => document.querySelectorAll(selector);

// Toast notification
let toastTimer;

function showToast(message) {
const toast = $("#toast");
toast.textContent = message;
toast.classList.add("show");

clearTimeout(toastTimer);
toastTimer = setTimeout(() => toast.classList.remove("show"), 2800);

}

// Navigation
function navigateTo(pageId) {
const page = document.getElementById(pageId);

if (!page || !page.classList.contains("page")) return;

$$(".page").forEach(p => p.classList.remove("active"));
page.classList.add("active");

$$(".nav-link").forEach(link => {
    link.classList.toggle("active", link.dataset.page === pageId);
});

$("#breadcrumb").textContent =
    pageId.charAt(0).toUpperCase() + pageId.slice(1);

history.replaceState(null, "", "#" + pageId);
$(".sidebar").classList.remove("open");
window.scrollTo({ top: 0, behavior: "smooth" });

}

$$(".nav-link").forEach(link => {
link.addEventListener("click", event => {
event.preventDefault();
navigateTo(link.dataset.page);
});
});

$$("[data-goto]").forEach(button => {
button.addEventListener("click", () => navigateTo(button.dataset.goto));
});

const initialPage = location.hash.slice(1);
if (document.getElementById(initialPage)?.classList.contains("page")) {
navigateTo(initialPage);
}

// Mobile sidebar
$("#mobileMenu").addEventListener("click", () => {
$(".sidebar").classList.toggle("open");
});

// Search
$("#globalSearch").addEventListener("keydown", event => {
if (event.key !== "Enter") return;

const query = event.target.value.trim().toLowerCase();

if (!query) return;

const matches = [...$$(".nav-link")].filter(link =>
    link.textContent.toLowerCase().includes(query)
);

if (matches.length) {
    navigateTo(matches[0].dataset.page);
    event.target.value = "";
} else {
    showToast("No matching section found. Try timetable or attendance.");
}

});

// Quick keyboard shortcut to focus search
document.addEventListener("keydown", event => {
if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
event.preventDefault();
$("#globalSearch").focus();
}

if (event.key === "Escape") {
    $("#chatWindow").classList.remove("open");
    $(".sidebar").classList.remove("open");
}

});

// Notification button
$("#notificationBtn").addEventListener("click", () => {
navigateTo("announcements");
});

// Timetable generator
const subjects = [];

function renderSubjects() {
const list = $("#subjectList");

if (!subjects.length) {
    list.innerHTML = '<p class="empty-state">No subjects added yet.</p>';
    return;
}

list.replaceChildren();

subjects.forEach((subject, index) => {
    const row = document.createElement("div");
    row.className = "subject-row";

    const details = document.createElement("div");
    const title = document.createElement("strong");
    const description = document.createElement("p");

    title.textContent = subject.name;
    description.textContent =
        `${subject.teacher} · ${subject.room} · ${subject.sessions} sessions/week · ${subject.duration} hour(s)`;

    details.append(title, description);

    const removeButton = document.createElement("button");
    removeButton.className = "remove-subject";
    removeButton.textContent = "Remove";
    removeButton.type = "button";

    removeButton.addEventListener("click", () => {
        subjects.splice(index, 1);
        renderSubjects();
        $("#timetableResult").replaceChildren();
    });

    row.append(details, removeButton);
    list.append(row);
});

}

$("#timetableForm").addEventListener("submit", event => {
event.preventDefault();

if (subjects.length >= 30) {
    showToast("Maximum 30 subjects per timetable.");
    return;
}

subjects.push({
    className: $("#className").value.trim(),
    name: $("#subjectName").value.trim(),
    teacher: $("#teacherName").value.trim(),
    room: $("#roomName").value.trim(),
    sessions: Number($("#sessions").value),
    duration: Number($("#duration").value)
});

renderSubjects();
$("#subjectName").value = "";
$("#teacherName").value = "";
$("#roomName").value = "";

$("#timetableResult").replaceChildren();
showToast("Subject added successfully!");

});

// Generate a timetable using simple constraint checks
$("#buildSchedule").addEventListener("click", () => {
if (!subjects.length) {
showToast("Please add at least one subject first.");
return;
}

const days = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];
const slots = [
    "09:00 - 10:00",
    "10:00 - 11:00",
    "11:15 - 12:15",
    "12:15 - 13:15",
    "14:00 - 15:00",
    "15:00 - 16:00"
];

const timetable = [];
const used = new Set();
const teacherUsage = new Set();
const roomUsage = new Set();
let conflict = false;

const className = subjects[0].className;

// This demo generates a timetable for one class/division.
if (subjects.some(s => s.className !== className)) {
    showToast("Generate separate timetables for each class/division.");
    return;
}

for (const subject of subjects) {
    let scheduled = 0;

    for (let session = 0; session < subject.sessions; session++) {
        let placed = false;

        // Try every day and time slot until a valid slot is found.
        for (let dayIndex = 0; dayIndex < days.length && !placed; dayIndex++) {
            for (let slotIndex = 0; slotIndex < slots.length && !placed; slotIndex++) {
                if (subject.duration === 2 && slotIndex === slots.length - 1) {
                    continue;
                }

                const classKey = `${days[dayIndex]}-${slotIndex}-${className}`;
                const teacherKey = `${days[dayIndex]}-${slotIndex}-${subject.teacher.toLowerCase()}`;
                const roomKey = `${days[dayIndex]}-${slotIndex}-${subject.room.toLowerCase()}`;

                if (used.has(classKey) ||
                    teacherUsage.has(teacherKey) ||
                    roomUsage.has(roomKey)) {
                    continue;
                }

                // For a two-hour session, reserve the next slot too.
                const reservedSlots = [slotIndex];

                if (subject.duration === 2) {
                    const nextClassKey = `${days[dayIndex]}-${slotIndex + 1}-${className}`;
                    const nextTeacherKey = `${days[dayIndex]}-${slotIndex + 1}-${subject.teacher.toLowerCase()}`;
                    const nextRoomKey = `${days[dayIndex]}-${slotIndex + 1}-${subject.room.toLowerCase()}`;

                    if (used.has(nextClassKey) ||
                        teacherUsage.has(nextTeacherKey) ||
                        roomUsage.has(nextRoomKey)) {
                        continue;
                    }

                    reservedSlots.push(slotIndex + 1);
                }

                reservedSlots.forEach(index => {
                    used.add(`${days[dayIndex]}-${index}-${className}`);
                    teacherUsage.add(`${days[dayIndex]}-${index}-${subject.teacher.toLowerCase()}`);
                    roomUsage.add(`${days[dayIndex]}-${index}-${subject.room.toLowerCase()}`);
                });

                timetable.push({
                    day: days[dayIndex],
                    slot: slots[slotIndex],
                    subject: subject.name,
                    teacher: subject.teacher,
                    room: subject.room,
                    duration: subject.duration
                });

                scheduled++;
                placed = true;
            }
        }

        if (!placed) {
            conflict = true;
        }
    }

    if (scheduled < subject.sessions) {
        conflict = true;
    }
}

renderTimetable(timetable, conflict);

});

function renderTimetable(timetable, conflict) {
const result = $("#timetableResult");
result.replaceChildren();

if (!timetable.length) {
    result.textContent = "No sessions could be scheduled. Try fewer sessions.";
    return;
}

const heading = document.createElement("h3");
heading.textContent = "Generated Timetable";
heading.style.margin = "15px 0";

const note = document.createElement("p");
note.className = "form-description";
note.textContent = conflict
    ? "Some sessions could not be placed. Add more available slots or reduce the number of sessions."
    : "All requested sessions were placed without teacher, room, or class slot conflicts.";

const wrapper = document.createElement("div");
wrapper.className = "table-wrapper";

const table = document.createElement("table");
const thead = document.createElement("thead");
const headerRow = document.createElement("tr");

["Day", "Time", "Subject", "Faculty", "Room"].forEach(label => {
    const th = document.createElement("th");
    th.textContent = label;
    headerRow.append(th);
});

thead.append(headerRow);

const tbody = document.createElement("tbody");

timetable.forEach(item => {
    const row = document.createElement("tr");

    [item.day, item.duration === 2
        ? item.slot + " (2 hours)"
        : item.slot,
        item.subject, item.teacher, item.room].forEach(value => {
        const td = document.createElement("td");
        td.textContent = value;
        row.append(td);
    });

    tbody.append(row);
});

table.append(thead, tbody);
wrapper.append(table);

const downloadButton = document.createElement("button");
downloadButton.className = "primary-button";
downloadButton.style.marginTop = "15px";
downloadButton.textContent = "Download Timetable (CSV)";
downloadButton.addEventListener("click", () => downloadCSV(timetable));

result.append(heading, note, wrapper, downloadButton);
showToast(conflict ? "Timetable generated with unscheduled sessions." : "Timetable generated successfully!");

}

function downloadCSV(timetable) {
const escapeCSV = value =>
'"' + String(value).replace(/"/g, '""') + '"';

const rows = [
    ["Day", "Time", "Subject", "Faculty", "Room"],
    ...timetable.map(item => [
        item.day,
        item.duration === 2 ? item.slot + " (2 hours)" : item.slot,
        item.subject,
        item.teacher,
        item.room
    ])
];

const csv = rows.map(row => row.map(escapeCSV).join(",")).join("\r\n");
const blob = new Blob(["\uFEFF" + csv], {
    type: "text/csv;charset=utf-8;"
});

const url = URL.createObjectURL(blob);
const link = document.createElement("a");
link.href = url;
link.download = "rit-timetable.csv";
link.click();

URL.revokeObjectURL(url);

}

// Campus assistant: rule-based demonstration, not a real AI model
$("#openChat").addEventListener("click", () => {
$("#chatWindow").classList.add("open");
$("#chatInput").focus();
});

$("#closeChat").addEventListener("click", () => {
$("#chatWindow").classList.remove("open");
});

$("#chatForm").addEventListener("submit", event => {
event.preventDefault();

const input = $("#chatInput");
const question = input.value.trim();

if (!question) return;

addChatMessage(question, "user-message");
input.value = "";

setTimeout(() => {
    addChatMessage(getCampusAnswer(question), "bot-message");
}, 300);

});

function addChatMessage(message, className) {
const bubble = document.createElement("div");
bubble.className = className;
bubble.textContent = message;

$("#chatMessages").append(bubble);
$("#chatMessages").scrollTop = $("#chatMessages").scrollHeight;

}

function getCampusAnswer(question) {
const q = question.toLowerCase();

if (q.includes("timetable") || q.includes("schedule") || q.includes("class")) {
    return "Open Timetable from the sidebar to add subjects and generate a sample weekly schedule.";
}

if (q.includes("attendance") || q.includes("absent")) {
    return "Open Attendance from the sidebar to view the sample department attendance report.";
}

if (q.includes("course") || q.includes("subject")) {
    return "Visit the Courses section to explore the example Information Technology subjects.";
}

if (q.includes("announcement") || q.includes("exam") || q.includes("event")) {
    return "Visit Announcements to view the sample examination and project updates.";
}

if (q.includes("hello") || q.includes("hi")) {
    return "Hello! I can help you navigate the demo timetable, attendance, courses, and announcements.";
}

return "I can help with the demo timetable, attendance, courses, and announcements. For more detailed answers, this chatbot needs to be connected to an AI API.";

}

// Timetable shortcut
$("#generateBtn").addEventListener("click", () => navigateTo("timetable"));

// Add an announcement locally
$("#addAnnouncement").addEventListener("click", () => {
const title = prompt("Enter announcement title:");
if (!title || !title.trim()) return;

const description = prompt("Enter announcement details:");
if (description === null) return;

const announcement = document.createElement("div");
announcement.className = "announcement";

const icon = document.createElement("div");
icon.className = "announcement-icon purple";
icon.textContent = "▣";

const details = document.createElement("div");
const heading = document.createElement("strong");
heading.textContent = title.trim();

const paragraph = document.createElement("p");
paragraph.textContent = description.trim();

const small = document.createElement("small");
small.textContent = "Campus Administrator · Just now";

details.append(heading, paragraph, small);

const badge = document.createElement("span");
badge.className = "status-badge upcoming";
badge.textContent = "New";

announcement.append(icon, details, badge);
$("#allAnnouncements").prepend(announcement);

showToast("Announcement added to this page!");

});

renderSubjects();
