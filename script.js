"use strict";

const STORAGE_KEY = "campusLibraryData";

function makeInitialData() {
  return {
    books: [
      { id: "book-1", title: "Atomic Habits", author: "James Clear", category: "Personal Growth", year: 2018, isbn: "9780735211292" },
      { id: "book-2", title: "The Design of Everyday Things", author: "Don Norman", category: "Design", year: 2013, isbn: "9780465050659" },
      { id: "book-3", title: "Introduction to Algorithms", author: "Thomas H. Cormen", category: "Computer Science", year: 2009, isbn: "9780262033848" },
      { id: "book-4", title: "The Great Gatsby", author: "F. Scott Fitzgerald", category: "Fiction", year: 1925, isbn: "9780743273565" },
      { id: "book-5", title: "A Brief History of Time", author: "Stephen Hawking", category: "Science", year: 1988, isbn: "9780553380163" }
    ],
    students: [
      { id: "student-1", name: "Alex Morgan", studentId: "STU-2024-01", email: "alex.morgan@university.edu", department: "Computer Science" },
      { id: "student-2", name: "Sam Taylor", studentId: "STU-2024-02", email: "sam.taylor@university.edu", department: "Design" },
      { id: "student-3", name: "Jordan Lee", studentId: "STU-2024-03", email: "jordan.lee@university.edu", department: "Physics" }
    ],
    loans: [],
    activities: []
  };
}

function loadData() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (!saved) return makeInitialData();
    const data = JSON.parse(saved);
    if (!data || !Array.isArray(data.books) || !Array.isArray(data.students) || !Array.isArray(data.loans)) {
      throw new Error("The saved library data has an unexpected format.");
    }
    return {
      books: data.books,
      students: data.students,
      loans: data.loans,
      activities: Array.isArray(data.activities) ? data.activities : []
    };
  } catch (error) {
    console.error("Could not read saved library data:", error);
    window.alert("Saved library data could not be read. The page will start with the example library.");
    return makeInitialData();
  }
}

let data = loadData();
let activeView = "dashboard";
let recordFilter = "all";
let formMode = null;
let editingId = null;
let toastTimer;

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));
const dialog = $("#form-dialog");
const form = $("#entity-form");

function saveData(message) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    if (message) showToast(message);
    return true;
  } catch (error) {
    console.error("Could not save library data:", error);
    showToast("Changes are visible, but could not be saved in this browser.", true);
    return false;
  }
}

function createId(prefix) {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[character]);
}

function todayString() {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

function formatDate(dateString) {
  if (!dateString) return "—";
  const [year, month, day] = dateString.split("-").map(Number);
  return new Date(year, month - 1, day).toLocaleDateString(undefined, {
    month: "short", day: "numeric", year: "numeric"
  });
}

function activeLoans() {
  return data.loans.filter((loan) => !loan.returnedAt);
}

function isBookBorrowed(bookId) {
  return activeLoans().some((loan) => loan.bookId === bookId);
}

function showToast(message, isError = false) {
  const region = $("#toast-region");
  region.innerHTML = `<div class="toast${isError ? " error" : ""}"><span class="toast-icon" aria-hidden="true">${isError ? "!" : "✓"}</span><span>${escapeHtml(message)}</span></div>`;
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => { region.innerHTML = ""; }, 3400);
}

function setView(view) {
  const section = $(`#${view}-section`);
  if (!section) return;
  activeView = view;
  $$(".page-section").forEach((item) => item.classList.toggle("active", item === section));
  $$(".nav-link").forEach((item) => item.classList.toggle("active", item.dataset.view === view));
  $("#page-title").textContent = ({
    dashboard: "Dashboard", books: "Books", students: "Students",
    borrow: "Borrow & return", records: "Records"
  })[view];
  $("#sidebar").classList.remove("open");
  $("#mobile-overlay").classList.remove("show");
  $("#menu-button").setAttribute("aria-expanded", "false");
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function activityLabel(activity) {
  const action = activity.type === "return" ? "returned" : "issued";
  return `<strong>${escapeHtml(activity.studentName)}</strong> ${action} <strong>${escapeHtml(activity.bookTitle)}</strong>`;
}

function renderDashboard() {
  const borrowed = activeLoans().length;
  $("#stat-total").textContent = data.books.length;
  $("#stat-available").textContent = Math.max(0, data.books.length - borrowed);
  $("#stat-borrowed").textContent = borrowed;
  $("#stat-students").textContent = data.students.length;
  const activities = data.activities.slice(0, 5);
  $("#recent-activity").innerHTML = activities.length
    ? activities.map((activity) => `
      <div class="activity-item">
        <span class="activity-dot${activity.type === "return" ? " return" : ""}" aria-hidden="true"></span>
        <div class="activity-copy"><p>${activityLabel(activity)}</p><small>${escapeHtml(activity.dateLabel || formatDate(activity.date))}</small></div>
      </div>`).join("")
    : `<div class="activity-empty">No activity yet. Borrow or return a book to see updates here.</div>`;
}

function renderBooks() {
  const query = $("#book-search").value.trim().toLowerCase();
  const books = data.books.filter((book) =>
    `${book.title} ${book.author}`.toLowerCase().includes(query)
  );
  $("#books-count").textContent = books.length;
  $("#books-table").innerHTML = books.map((book, index) => {
    const borrowed = isBookBorrowed(book.id);
    const cover = index % 5;
    return `<tr>
      <td><div class="book-cell"><span class="book-cover cover-${cover}" aria-hidden="true">▤</span><span><span class="book-title">${escapeHtml(book.title)}</span><small class="book-meta">${book.isbn ? `ISBN ${escapeHtml(book.isbn)}` : "No ISBN"}</small></span></div></td>
      <td>${escapeHtml(book.author)}</td><td>${escapeHtml(book.category)}</td><td>${escapeHtml(book.year)}</td>
      <td><span class="status-pill${borrowed ? " borrowed" : ""}">${borrowed ? "Borrowed" : "Available"}</span></td>
      <td class="row-actions-cell"><div class="row-actions">
        <button class="icon-button" type="button" data-action="edit-book" data-id="${escapeHtml(book.id)}" aria-label="Edit ${escapeHtml(book.title)}" title="Edit">✎</button>
        <button class="icon-button delete" type="button" data-action="delete-book" data-id="${escapeHtml(book.id)}" aria-label="Delete ${escapeHtml(book.title)}" title="Delete">×</button>
      </div></td>
    </tr>`;
  }).join("");
  $("#books-empty").classList.toggle("hidden", books.length > 0);
  $("#books-table").classList.toggle("hidden", books.length === 0);
}

function initials(name) {
  return name.trim().split(/\s+/).slice(0, 2).map((part) => part[0] || "").join("").toUpperCase();
}

function renderStudents() {
  $("#students-count").textContent = data.students.length;
  $("#students-table").innerHTML = data.students.map((student) => `
    <tr>
      <td><div class="student-cell"><span class="student-avatar" aria-hidden="true">${escapeHtml(initials(student.name))}</span><span class="student-name">${escapeHtml(student.name)}</span></div></td>
      <td>${escapeHtml(student.studentId)}</td><td>${escapeHtml(student.email)}</td><td>${escapeHtml(student.department)}</td>
      <td class="row-actions-cell"><div class="row-actions">
        <button class="icon-button" type="button" data-action="edit-student" data-id="${escapeHtml(student.id)}" aria-label="Edit ${escapeHtml(student.name)}" title="Edit">✎</button>
        <button class="icon-button delete" type="button" data-action="delete-student" data-id="${escapeHtml(student.id)}" aria-label="Delete ${escapeHtml(student.name)}" title="Delete">×</button>
      </div></td>
    </tr>`).join("");
  $("#students-empty").classList.toggle("hidden", data.students.length > 0);
  $("#students-table").classList.toggle("hidden", data.students.length === 0);
}

function renderActiveLoans() {
  const loans = activeLoans().slice().sort((a, b) => b.date.localeCompare(a.date));
  $("#active-loans-count").textContent = loans.length;
  $("#active-loans-table").innerHTML = loans.map((loan) => `
    <tr>
      <td><span class="book-title">${escapeHtml(loan.bookTitle)}</span><small class="book-meta">${escapeHtml(loan.bookAuthor || "")}</small></td>
      <td>${escapeHtml(loan.studentName)}</td><td>${escapeHtml(loan.studentNumber)}</td><td>${formatDate(loan.date)}</td>
      <td><button class="button button-secondary" type="button" data-action="return-book" data-id="${escapeHtml(loan.id)}">Return book</button></td>
    </tr>`).join("");
  $("#loans-empty").classList.toggle("hidden", loans.length > 0);
  $("#active-loans-table").classList.toggle("hidden", loans.length === 0);
}

function renderRecords() {
  const loans = data.loans.slice().sort((a, b) => b.date.localeCompare(a.date));
  const filtered = loans.filter((loan) => {
    if (recordFilter === "borrowed") return !loan.returnedAt;
    if (recordFilter === "returned") return Boolean(loan.returnedAt);
    return true;
  });
  $("#records-count").textContent = filtered.length;
  $("#records-table").innerHTML = filtered.map((loan) => `
    <tr>
      <td><span class="book-title">${escapeHtml(loan.bookTitle)}</span><small class="book-meta">${escapeHtml(loan.bookAuthor || "")}</small></td>
      <td><span class="student-name">${escapeHtml(loan.studentName)}</span><small class="book-meta">${escapeHtml(loan.studentNumber)}</small></td>
      <td>${formatDate(loan.date)}</td><td>${formatDate(loan.returnedAt)}</td>
      <td><span class="status-pill${loan.returnedAt ? "" : " borrowed"}">${loan.returnedAt ? "Returned" : "Borrowed"}</span></td>
    </tr>`).join("");
  $("#records-empty").classList.toggle("hidden", filtered.length > 0);
  $("#records-table").classList.toggle("hidden", filtered.length === 0);
}

function renderAll() {
  renderDashboard();
  renderBooks();
  renderStudents();
  renderActiveLoans();
  renderRecords();
}

function fieldMarkup(id, label, value = "", options = {}) {
  const required = options.required === false ? "" : " required";
  const hint = options.hint ? `<small class="book-meta">${escapeHtml(options.hint)}</small>` : "";
  if (options.choices) {
    const choices = options.choices.map((choice) =>
      `<option value="${escapeHtml(choice.value)}"${choice.value === value ? " selected" : ""}>${escapeHtml(choice.label)}</option>`
    ).join("");
    return `<div class="form-field"><label for="${id}">${label}</label><select id="${id}" name="${id}"${required}>${choices}</select>${hint}</div>`;
  }
  const type = options.type || "text";
  const min = options.min !== undefined ? ` min="${options.min}"` : "";
  const max = options.max !== undefined ? ` max="${options.max}"` : "";
  const maxlength = options.maxlength ? ` maxlength="${options.maxlength}"` : "";
  const placeholder = options.placeholder ? ` placeholder="${escapeHtml(options.placeholder)}"` : "";
  return `<div class="form-field"><label for="${id}">${label}</label><input id="${id}" name="${id}" type="${type}" value="${escapeHtml(value)}"${placeholder}${min}${max}${maxlength}${required}>${hint}</div>`;
}

function openDialog(kind, item = null) {
  formMode = kind;
  editingId = item ? item.id : null;
  $("#form-hint").textContent = "";
  const isEdit = Boolean(item);
  const fields = $("#dialog-fields");

  if (kind === "book") {
    $("#dialog-eyebrow").textContent = "COLLECTION";
    $("#dialog-title").textContent = isEdit ? "Edit book" : "Add a book";
    $("#dialog-description").textContent = isEdit ? "Update the details for this book." : "Add a new title to your library collection.";
    fields.innerHTML = [
      fieldMarkup("title", "Book title", item?.title || "", { maxlength: 100, placeholder: "e.g. The Great Gatsby" }),
      fieldMarkup("author", "Author", item?.author || "", { maxlength: 80, placeholder: "e.g. F. Scott Fitzgerald" }),
      fieldMarkup("category", "Category", item?.category || "", { maxlength: 50, placeholder: "e.g. Fiction" }),
      fieldMarkup("year", "Publication year", item?.year || new Date().getFullYear(), { type: "number", min: 1000, max: new Date().getFullYear() + 1 }),
      fieldMarkup("isbn", "ISBN (optional)", item?.isbn || "", { required: false, maxlength: 20, placeholder: "e.g. 9780743273565" })
    ].join("");
  } else if (kind === "student") {
    $("#dialog-eyebrow").textContent = "MEMBERS";
    $("#dialog-title").textContent = isEdit ? "Edit student" : "Register student";
    $("#dialog-description").textContent = isEdit ? "Update this student's information." : "Add a student to the library membership list.";
    fields.innerHTML = [
      fieldMarkup("name", "Full name", item?.name || "", { maxlength: 80, placeholder: "e.g. Alex Morgan" }),
      fieldMarkup("studentId", "Student ID", item?.studentId || "", { maxlength: 30, placeholder: "e.g. STU-2024-01" }),
      fieldMarkup("email", "Email address", item?.email || "", { type: "email", maxlength: 100, placeholder: "name@university.edu" }),
      fieldMarkup("department", "Department", item?.department || "", { maxlength: 60, placeholder: "e.g. Computer Science" })
    ].join("");
  } else if (kind === "borrow") {
    const availableBooks = data.books.filter((book) => !isBookBorrowed(book.id));
    $("#dialog-eyebrow").textContent = "CIRCULATION";
    $("#dialog-title").textContent = "Issue a book";
    $("#dialog-description").textContent = "Choose an available book and a registered student.";
    const bookOptions = availableBooks.map((book) => ({ value: book.id, label: `${book.title} — ${book.author}` }));
    const studentOptions = data.students.map((student) => ({ value: student.id, label: `${student.name} (${student.studentId})` }));
    fields.innerHTML = [
      fieldMarkup("bookId", "Available book", "", { choices: [{ value: "", label: "Select a book" }, ...bookOptions] }),
      fieldMarkup("studentRef", "Student", "", { choices: [{ value: "", label: "Select a student" }, ...studentOptions] }),
      fieldMarkup("loanDate", "Borrowing date", todayString(), { type: "date", max: todayString() })
    ].join("");
    if (availableBooks.length === 0 || data.students.length === 0) {
      $("#form-hint").textContent = availableBooks.length === 0
        ? "There are no available books. Add books or record a return before issuing another."
        : "Register a student before issuing a book.";
    }
  }

  $("#dialog-submit").textContent = kind === "borrow" ? "Issue book" : (isEdit ? "Save changes" : "Save");
  dialog.showModal();
  const firstInput = $("input, select", fields);
  if (firstInput) firstInput.focus();
}

function closeDialog() {
  dialog.close();
  form.reset();
  formMode = null;
  editingId = null;
}

function recordActivity(type, loan) {
  data.activities.unshift({
    id: createId("activity"),
    type,
    studentName: loan.studentName,
    bookTitle: loan.bookTitle,
    date: type === "return" ? loan.returnedAt : loan.date,
    dateLabel: `${type === "return" ? "Returned" : "Issued"} · ${formatDate(type === "return" ? loan.returnedAt : loan.date)}`
  });
  data.activities = data.activities.slice(0, 20);
}

function handleBookSubmit(values) {
  const book = {
    title: values.get("title").trim(),
    author: values.get("author").trim(),
    category: values.get("category").trim(),
    year: Number(values.get("year")),
    isbn: values.get("isbn").trim()
  };
  const duplicateIsbn = book.isbn && data.books.some((existing) =>
    existing.isbn && existing.isbn.toLowerCase() === book.isbn.toLowerCase() && existing.id !== editingId
  );
  if (duplicateIsbn) {
    $("#form-hint").textContent = "A book with this ISBN is already registered.";
    return;
  }
  if (editingId) {
    const index = data.books.findIndex((item) => item.id === editingId);
    if (index < 0) return;
    data.books[index] = { ...data.books[index], ...book };
  } else {
    data.books.unshift({ id: createId("book"), ...book });
  }
  saveData(editingId ? "Book details updated." : "Book added to the library.");
  closeDialog();
  renderAll();
}

function handleStudentSubmit(values) {
  const student = {
    name: values.get("name").trim(),
    studentId: values.get("studentId").trim(),
    email: values.get("email").trim(),
    department: values.get("department").trim()
  };
  const duplicateStudentId = data.students.some((existing) =>
    existing.studentId.toLowerCase() === student.studentId.toLowerCase() && existing.id !== editingId
  );
  if (duplicateStudentId) {
    $("#form-hint").textContent = "This student ID is already registered.";
    return;
  }
  if (editingId) {
    const index = data.students.findIndex((item) => item.id === editingId);
    if (index < 0) return;
    data.students[index] = { ...data.students[index], ...student };
  } else {
    data.students.unshift({ id: createId("student"), ...student });
  }
  saveData(editingId ? "Student details updated." : "Student registered successfully.");
  closeDialog();
  renderAll();
}

function handleBorrowSubmit(values) {
  const book = data.books.find((item) => item.id === values.get("bookId"));
  const student = data.students.find((item) => item.id === values.get("studentRef"));
  const loanDate = values.get("loanDate");
  if (!book || !student || !loanDate) {
    $("#form-hint").textContent = "Choose a valid book, student, and borrowing date.";
    return;
  }
  if (isBookBorrowed(book.id)) {
    $("#form-hint").textContent = "That book is no longer available. Choose another book.";
    return;
  }
  if (loanDate > todayString()) {
    $("#form-hint").textContent = "The borrowing date cannot be in the future.";
    return;
  }
  const loan = {
    id: createId("loan"),
    bookId: book.id,
    bookTitle: book.title,
    bookAuthor: book.author,
    studentId: student.id,
    studentName: student.name,
    studentNumber: student.studentId,
    date: loanDate,
    returnedAt: null
  };
  data.loans.unshift(loan);
  recordActivity("borrow", loan);
  saveData("Book issued successfully.");
  closeDialog();
  renderAll();
  setView("borrow");
}

function handleFormSubmit(event) {
  event.preventDefault();
  if (!form.reportValidity()) return;
  const values = new FormData(form);
  if (formMode === "book") handleBookSubmit(values);
  if (formMode === "student") handleStudentSubmit(values);
  if (formMode === "borrow") handleBorrowSubmit(values);
}

function deleteBook(id) {
  const book = data.books.find((item) => item.id === id);
  if (!book) return;
  if (isBookBorrowed(id)) {
    showToast("Return this book before deleting it.", true);
    return;
  }
  if (!window.confirm(`Delete "${book.title}" from the library?`)) return;
  data.books = data.books.filter((item) => item.id !== id);
  saveData("Book deleted.");
  renderAll();
}

function deleteStudent(id) {
  const student = data.students.find((item) => item.id === id);
  if (!student) return;
  const hasActiveLoan = activeLoans().some((loan) => loan.studentId === id);
  if (hasActiveLoan) {
    showToast("This student has a book on loan. Record the return before deleting.", true);
    return;
  }
  if (!window.confirm(`Delete ${student.name} from registered students?`)) return;
  data.students = data.students.filter((item) => item.id !== id);
  saveData("Student record deleted.");
  renderAll();
}

function returnBook(id) {
  const loan = data.loans.find((item) => item.id === id && !item.returnedAt);
  if (!loan) return;
  if (!window.confirm(`Record "${loan.bookTitle}" as returned by ${loan.studentName}?`)) return;
  loan.returnedAt = todayString();
  recordActivity("return", loan);
  saveData("Book returned successfully.");
  renderAll();
}

document.addEventListener("click", (event) => {
  const viewButton = event.target.closest("[data-view]");
  if (viewButton) {
    event.preventDefault();
    setView(viewButton.dataset.view);
    return;
  }
  const actionButton = event.target.closest("[data-action]");
  if (!actionButton) return;
  const { action, id } = actionButton.dataset;
  if (action === "open-book") openDialog("book");
  if (action === "open-student") openDialog("student");
  if (action === "open-borrow") openDialog("borrow");
  if (action === "close-dialog") closeDialog();
  if (action === "edit-book") openDialog("book", data.books.find((book) => book.id === id));
  if (action === "edit-student") openDialog("student", data.students.find((student) => student.id === id));
  if (action === "delete-book") deleteBook(id);
  if (action === "delete-student") deleteStudent(id);
  if (action === "return-book") returnBook(id);
});

form.addEventListener("submit", handleFormSubmit);
$("#book-search").addEventListener("input", renderBooks);

$$("[data-record-filter]").forEach((button) => {
  button.addEventListener("click", () => {
    recordFilter = button.dataset.recordFilter;
    $$("[data-record-filter]").forEach((tab) => tab.classList.toggle("active", tab === button));
    renderRecords();
  });
});

$("#menu-button").addEventListener("click", () => {
  const isOpen = $("#sidebar").classList.toggle("open");
  $("#mobile-overlay").classList.toggle("show", isOpen);
  $("#menu-button").setAttribute("aria-expanded", String(isOpen));
});
$("#mobile-overlay").addEventListener("click", () => {
  $("#sidebar").classList.remove("open");
  $("#mobile-overlay").classList.remove("show");
  $("#menu-button").setAttribute("aria-expanded", "false");
});
dialog.addEventListener("click", (event) => {
  if (event.target === dialog) closeDialog();
});
dialog.addEventListener("close", () => {
  form.reset();
  formMode = null;
  editingId = null;
});

$("#today-label").textContent = new Date().toLocaleDateString(undefined, {
  weekday: "short", month: "short", day: "numeric"
});
renderAll();
