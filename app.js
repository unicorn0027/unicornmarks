const STORAGE_PREFIX = "teacher-marks-register:";
const MAX_MARKS = 30;
const ABSENT_MARK = "Absent";
const PASS_MARK_15 = 7;
const FIRST_YEAR_STUDENTS = [
  { roll: 101, name: "Adkar Samiksha Malhari" },
  { roll: 102, name: "Adkar Sayali Babunath" },
  { roll: 103, name: "Ahir Kishan Kaluram" },
  { roll: 104, name: "Bangar Harshada Sunil" },
  { roll: 105, name: "Bangar Payal Ramdas" },
  { roll: 106, name: "Baramukh Pranita Sharad" },
  { roll: 107, name: "Bagat Janhavi Vivek" },
  { roll: 108, name: "Bhalerao Ajnali Dinesh" },
  { roll: 109, name: "Bodake Sneha Venkat" },
  { roll: 110, name: "Butala Pooja Sunil" },
  { roll: 111, name: "Chauhan Aaditi Ajay" },
  { roll: 112, name: "Chavan Neha Dattary" },
  { roll: 113, name: "Chavan Siddheshwar Avinash" },
  { roll: 114, name: "Chhetri Nayan Idra Bahadur" },
  { roll: 115, name: "Dahiphale Ganesh Vdju" },
  { roll: 116, name: "Dalvi Dikasha Subhash" },
  { roll: 117, name: "Dalvi Harshada Santosh" },
  { roll: 118, name: "Desai Prachi Hemant" },
  { roll: 119, name: "Desai Shraddha Prakash" },
  { roll: 120, name: "Devlde Namrta Anil" },
  { roll: 121, name: "Dhumal Deepika Sachin" },
  { roll: 122, name: "Gaikwad Anushaka Sumedh" },
  { roll: 123, name: "Gavasane Sauravi Maharudra" },
  { roll: 124, name: "Ghare Manali Suresh" },
  { roll: 125, name: "Gore Sumrudhi Ravindra" }
];

const SECOND_YEAR_STUDENTS = [
  // Add 2nd Year students here, for example:
  // { roll: 201, name: "Student Name" }
];

const THIRD_YEAR_STUDENTS = [
  // Add 3rd Year students here, for example:
  // { roll: 301, name: "Student Name" }
];

const FOURTH_YEAR_STUDENTS = [
  // Add 4th Year students here, for example:
  // { roll: 401, name: "Student Name" }
];

const STUDENTS_BY_YEAR = {
  "1st Year": FIRST_YEAR_STUDENTS,
  "2nd Year": SECOND_YEAR_STUDENTS,
  "3rd Year": THIRD_YEAR_STUDENTS,
  "4th Year": FOURTH_YEAR_STUDENTS
};

const homeScreen = document.querySelector("#homeScreen");
const registerScreen = document.querySelector("#registerScreen");
const yearTitle = document.querySelector("#yearTitle");
const studentRows = document.querySelector("#studentRows");
const subjectInput = document.querySelector("#subjectInput");
const voiceButton = document.querySelector("#voiceButton");
const voiceState = document.querySelector("#voiceState");
const voiceText = document.querySelector("#voiceText");
const installStatus = document.querySelector("#installStatus");
const presentCount = document.querySelector("#presentCount");
const absentCount = document.querySelector("#absentCount");
const passedCount = document.querySelector("#passedCount");
const failedCount = document.querySelector("#failedCount");
const totalCount = document.querySelector("#totalCount");
const resultPercent = document.querySelector("#resultPercent");

let activeYear = "";
let activeRow = 0;
let registerData = createDefaultRegister();
let recognition = null;
let isListening = false;
let saveTimer = null;

document.querySelectorAll(".year-card").forEach((button) => {
  button.addEventListener("click", () => openYear(button.dataset.year));
});

document.querySelector("#backButton").addEventListener("click", showHome);
document.querySelector("#saveButton").addEventListener("click", () => {
  saveRegister();
  setVoiceMessage("Saved", "Marks saved on this device.");
});
document.querySelector("#exportButton").addEventListener("click", exportCsv);
document.querySelector("#pdfButton").addEventListener("click", getPdf);
document.querySelector("#clearButton").addEventListener("click", clearMarks);
voiceButton.addEventListener("click", toggleVoice);
subjectInput.addEventListener("input", updateMeta);

if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("sw.js").catch(() => {
    installStatus.textContent = "Offline limited";
  });
}

function createDefaultRegister(year = activeYear) {
  const yearStudents = STUDENTS_BY_YEAR[year] || [];
  return {
    subject: "",
    students: yearStudents.map(createStudent)
  };
}

function createStudent(student = {}) {
  return {
    roll: cleanText(student.roll),
    name: cleanText(student.name),
    mark30: cleanMark(student.mark30 ?? student.mark ?? "")
  };
}

function openYear(year) {
  activeYear = year;
  registerData = loadRegister(year);
  activeRow = findNextEmptyMark();
  yearTitle.textContent = year;
  subjectInput.value = registerData.subject;
  homeScreen.classList.add("hidden");
  registerScreen.classList.remove("hidden");
  renderRows();
  setVoiceMessage("Voice is off", 'Say a mark like "24", say "roll 5 24", or say "roll 5 absent".');
}

function showHome() {
  stopVoice();
  saveRegister();
  registerScreen.classList.add("hidden");
  homeScreen.classList.remove("hidden");
}

function loadRegister(year) {
  const saved = localStorage.getItem(STORAGE_PREFIX + year);
  if (!saved) return createDefaultRegister(year);

  try {
    const parsed = JSON.parse(saved);
    const fallback = createDefaultRegister(year);
    return {
      subject: parsed.subject || "",
      students: normalizeStudents(parsed.students, fallback.students)
    };
  } catch {
    return createDefaultRegister(year);
  }
}

function normalizeStudents(savedStudents, fallbackStudents) {
  if (!Array.isArray(savedStudents) || savedStudents.length === 0) {
    return fallbackStudents.map(createStudent);
  }

  return fallbackStudents.map((fallback, index) => {
    const savedByRoll = savedStudents.find((student) => Number(student?.roll) === Number(fallback.roll));
    const saved = savedByRoll || savedStudents[index] || {};
    return createStudent({
      roll: fallback.roll,
      name: fallback.name,
      mark30: saved.mark30 ?? saved.mark ?? ""
    });
  });
}

function saveRegister() {
  if (!activeYear) return;
  if (saveTimer) {
    clearTimeout(saveTimer);
    saveTimer = null;
  }
  localStorage.setItem(STORAGE_PREFIX + activeYear, JSON.stringify(registerData));
}

function scheduleSave() {
  if (!activeYear) return;
  clearTimeout(saveTimer);
  saveTimer = setTimeout(saveRegister, 120);
}

function updateMeta() {
  registerData.subject = subjectInput.value.trim();
  saveRegister();
}

function renderRows() {
  studentRows.innerHTML = "";
  registerData.students.forEach((student, index) => {
    const row = document.createElement("tr");
    row.className = index === activeRow ? "active-row" : "";
    row.innerHTML = `
      <td>${escapeHtml(student.roll)}</td>
      <td>${escapeHtml(student.name)}</td>
      <td><input type="text" inputmode="decimal" value="${escapeHtml(student.mark30)}" aria-label="Student ${student.roll} marks out of 30"></td>
      <td><span class="auto-mark">${formatHalfMark(student.mark30)}</span></td>
    `;

    const markInput = row.children[2].querySelector("input");
    const halfMark = row.children[3].querySelector(".auto-mark");

    markInput.addEventListener("focus", () => setActiveRow(index));
    markInput.addEventListener("input", () => {
      student.mark30 = cleanMark(markInput.value);
      markInput.value = student.mark30;
      halfMark.textContent = formatHalfMark(student.mark30);
      setActiveRow(index);
      updateSummary();
      scheduleSave();
    });

    studentRows.appendChild(row);
  });
  updateSummary();
}

function setActiveRow(index) {
  activeRow = Math.max(0, Math.min(index, registerData.students.length - 1));
  [...studentRows.children].forEach((row, rowIndex) => {
    row.classList.toggle("active-row", rowIndex === activeRow);
  });
}

function updateMarkRow(index) {
  const row = studentRows.children[index];
  const student = registerData.students[index];
  if (!row || !student) return;

  const markInput = row.children[2].querySelector("input");
  const halfMark = row.children[3].querySelector(".auto-mark");
  markInput.value = student.mark30;
  halfMark.textContent = formatHalfMark(student.mark30);
}

function clearMarks() {
  registerData.students = registerData.students.map((student) => ({ ...student, mark30: "" }));
  activeRow = 0;
  renderRows();
  saveRegister();
  setVoiceMessage("Marks cleared", "Student names are kept. Marks are empty now.");
}

function findNextEmptyMark() {
  const index = registerData.students.findIndex((student) => isStudentRowCounted(student) && student.mark30 === "");
  return index === -1 ? 0 : index;
}

function toggleVoice() {
  if (isListening) {
    stopVoice();
    return;
  }
  startVoice();
}

function startVoice() {
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRecognition) {
    setVoiceMessage("Voice not available", "Please use Chrome on Android or PC for voice entry.");
    return;
  }

  recognition = new SpeechRecognition();
  recognition.lang = "en-IN";
  recognition.continuous = true;
  recognition.interimResults = false;

  recognition.addEventListener("start", () => {
    isListening = true;
    voiceButton.classList.add("listening");
    setVoiceMessage("Listening", 'Speak marks out of 30, for example "24", "roll 8 24", or "roll 8 absent".');
  });

  recognition.addEventListener("result", (event) => {
    const transcript = event.results[event.results.length - 1][0].transcript.trim().toLowerCase();
    handleVoiceCommand(transcript);
  });

  recognition.addEventListener("end", () => {
    if (isListening) recognition.start();
  });

  recognition.addEventListener("error", () => {
    stopVoice();
    setVoiceMessage("Voice stopped", "Please check microphone permission and try again.");
  });

  recognition.start();
}

function stopVoice() {
  isListening = false;
  voiceButton.classList.remove("listening");
  if (recognition) recognition.stop();
  setVoiceMessage("Voice is off", "Tap Voice to start speaking marks.");
}

function handleVoiceCommand(transcript) {
  const isAbsent = /\b(absent|absence|ab|a b)\b/.test(transcript);
  const numbers = transcript.match(/\d+(?:\.\d+)?/g)?.map(Number) || [];
  if (!numbers.length && !isAbsent) {
    setVoiceMessage("Did not catch a mark", `Heard: ${transcript}`);
    return;
  }

  let rowIndex = activeRow;
  let mark = isAbsent ? ABSENT_MARK : numbers[numbers.length - 1];
  const rollMatch = transcript.match(/(?:roll|role|student|number)\s+(\d+)/);

  if (rollMatch) {
    rowIndex = findStudentIndexByRoll(Number(rollMatch[1]));
  } else if (registerData.students[activeRow]?.mark30 !== "") {
    rowIndex = findNextEmptyMark();
  }

  if (!registerData.students[rowIndex]) {
    setVoiceMessage("Roll not found", `Heard: ${transcript}`);
    return;
  }

  mark = cleanMark(mark);
  registerData.students[rowIndex].mark30 = mark;
  updateMarkRow(rowIndex);
  updateSummary();
  setActiveRow(Math.min(rowIndex + 1, registerData.students.length - 1));
  scheduleSave();
  if (mark === ABSENT_MARK) {
    setVoiceMessage("Absent added", `Saved absent for roll ${registerData.students[rowIndex].roll}.`);
    return;
  }

  setVoiceMessage(
    "Mark added",
    `Saved ${mark}/30 and ${formatHalfMark(mark)}/15 for roll ${registerData.students[rowIndex].roll}.`
  );
}

function setVoiceMessage(title, message) {
  voiceState.textContent = title;
  voiceText.textContent = message;
}

function cleanMark(value) {
  if (value === "") return "";
  if (isAbsentMark(value)) return ABSENT_MARK;
  const mark = Number(value);
  if (Number.isNaN(mark)) return "";
  return String(Math.round(Math.max(0, Math.min(mark, MAX_MARKS))));
}

function cleanText(value) {
  return String(value ?? "").replace(/\s+/g, " ").trimStart();
}

function formatHalfMark(value) {
  if (value === "") return "";
  if (isAbsentMark(value)) return ABSENT_MARK;
  const half = Number(value) / 2;
  if (Number.isNaN(half)) return "";
  return String(Math.round(half));
}

function isAbsentMark(value) {
  return String(value ?? "").trim().toLowerCase() === ABSENT_MARK.toLowerCase();
}

function findStudentIndexByRoll(roll) {
  return registerData.students.findIndex((student) => Number(student.roll) === roll);
}

function isStudentRowCounted(student) {
  return cleanText(student.roll) !== "" || cleanText(student.name) !== "" || cleanText(student.mark30) !== "";
}

function getResultSummary() {
  const countedStudents = registerData.students.filter(isStudentRowCounted);
  const summary = {
    present: 0,
    absent: 0,
    passed: 0,
    failed: 0,
    total: countedStudents.length,
    percent: "0%"
  };

  countedStudents.forEach((student) => {
    if (student.mark30 === "") return;
    if (isAbsentMark(student.mark30)) {
      summary.absent += 1;
      return;
    }

    const mark15 = Number(formatHalfMark(student.mark30));
    if (Number.isNaN(mark15)) return;

    summary.present += 1;
    if (mark15 > PASS_MARK_15) {
      summary.passed += 1;
    } else {
      summary.failed += 1;
    }
  });

  summary.percent = summary.present
    ? `${Math.round((summary.passed / summary.present) * 100)}%`
    : "0%";

  return summary;
}

function updateSummary() {
  const summary = getResultSummary();
  presentCount.textContent = summary.present;
  absentCount.textContent = summary.absent;
  passedCount.textContent = summary.passed;
  failedCount.textContent = summary.failed;
  totalCount.textContent = summary.total;
  resultPercent.textContent = summary.percent;
}

function exportCsv() {
  const summary = getResultSummary();
  const countedStudents = registerData.students.filter(isStudentRowCounted);
  const rows = [
    ["Year", activeYear],
    ["Subject", registerData.subject],
    [],
    ["Roll No.", "Student Name", "Marks / 30", "Marks / 15"]
  ];

  countedStudents.forEach((student) => {
    rows.push([student.roll, student.name, student.mark30, formatHalfMark(student.mark30)]);
  });

  rows.push(
    [],
    ["Number of student present", summary.present],
    ["Number of student absent", summary.absent],
    ["Number of student passed", summary.passed],
    ["Number of student failed", summary.failed],
    ["Total student", summary.total],
    ["Result in percent", summary.percent]
  );

  const csv = rows.map((row) => row.map(csvCell).join(",")).join("\n");
  const blob = new Blob([csv], { type: "text/csv" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${activeYear.replace(/\s+/g, "-").toLowerCase()}-marks.csv`;
  link.click();
  URL.revokeObjectURL(url);
}

function getPdf() {
  saveRegister();
  window.print();
}

function csvCell(value) {
  const text = String(value ?? "");
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
