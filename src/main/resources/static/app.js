const usernameInput = document.getElementById("username");
const passwordInput = document.getElementById("password");
const message = document.getElementById("message");
const authSection = document.getElementById("auth-section");
const expenseSection = document.getElementById("expense-section");

let categoryChart;

function showExpenses() {
    authSection.style.display = "none";
    expenseSection.style.display = "block";
    loadExpenses();
    loadSummary();
}
async function signup() {
    const response = await fetch("/api/auth/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
            username: usernameInput.value,
            password: passwordInput.value
        })
    });

    if (response.ok) {
        message.textContent = "Signed up! Now log in.";
    } else {
        message.textContent = "Signup failed. That username may be taken.";
    }
}
async function login() {
    const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
            username: usernameInput.value,
            password: passwordInput.value
        })
    });

    if (response.ok) {
        const data = await response.json();
        localStorage.setItem("token", data.token);
        message.textContent = "Logged in!";
        showExpenses();
    } else {
        message.textContent = "Login failed. Check your username and password.";
    }
}

document.getElementById("login-btn").addEventListener("click", login);
document.getElementById("signup-btn").addEventListener("click", signup);
function logout() {
    localStorage.removeItem("token");
    authSection.style.display = "block";
    expenseSection.style.display = "none";
    message.textContent = "";
}

document.getElementById("logout-btn").addEventListener("click", logout);

async function loadExpenses() {
    const token = localStorage.getItem("token");
    const response = await fetch("/api/expenses", {
        headers: { "Authorization": "Bearer " + token }
    });
    if (response.status === 401) {
        logout();
        return;
    }
    const data = await response.json();
    const list = document.getElementById("expense-list");
    list.innerHTML = "";
    data.content.forEach(expense => {
        const li = document.createElement("li");
        li.textContent = expense.title + " - ₹" + expense.amount + " (" + expense.category + ", " + expense.expenseDate + ")";
        const deleteBtn = document.createElement("button");
        deleteBtn.textContent = "Delete";
        deleteBtn.addEventListener("click", () => deleteExpense(expense.id));
        li.appendChild(deleteBtn);
        list.appendChild(li);
    });
}

async function loadSummary() {
    const token = localStorage.getItem("token");
    const now = new Date();
    const year = now.getFullYear();
    const month = now.getMonth() + 1;
    const response = await fetch("/api/expenses/summary?year=" + year + "&month=" + month, {
        headers: { "Authorization": "Bearer " + token }
    });
    if (!response.ok) {
        return;
    }
    const data = await response.json();
    let total = 0;
    for (const item of data) {
        total = total + item.total;
    }
    document.getElementById("month-total").textContent = "₹" + total;
    drawChart(data);
    const list = document.getElementById("summary-list");
    list.innerHTML = "";
    data.forEach(item => {
        const li = document.createElement("li");
        li.textContent = item.category + ": ₹" + item.total;
        list.appendChild(li);
    });
}
function drawChart(data) {
    const labels = data.map(item => item.category);
    const amounts = data.map(item => item.total);

    if (categoryChart) {
        categoryChart.destroy();
    }

    categoryChart = new Chart(document.getElementById("category-chart"), {
        type: "doughnut",
        data: {
            labels: labels,
            datasets: [{
                data: amounts,
                backgroundColor: ["#14573f", "#5fd6a6", "#b8f5da", "#0f3d2e", "#8fe3c0"]
            }]
        }
    });
}
async function addExpense() {
    const token = localStorage.getItem("token");
    const response = await fetch("/api/expenses", {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            "Authorization": "Bearer " + token
        },
        body: JSON.stringify({
            title: document.getElementById("title").value,
            amount: document.getElementById("amount").value,
            category: document.getElementById("category").value,
            expenseDate: document.getElementById("expense-date").value
        })
    });
    if (response.ok) {
        loadExpenses();
        loadSummary();
        document.getElementById("title").value = "";
        document.getElementById("amount").value = "";
        document.getElementById("category").value = "";
        document.getElementById("expense-date").value = "";
    } else {
        alert("Could not add the expense.");
    }
}

async function deleteExpense(id) {
    const token = localStorage.getItem("token");
    await fetch("/api/expenses/" + id, {
        method: "DELETE",
        headers: { "Authorization": "Bearer " + token }
    });
    loadExpenses();
    loadSummary();
}

document.getElementById("add-btn").addEventListener("click", addExpense);
if (localStorage.getItem("token")) {
    showExpenses();
}