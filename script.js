// --- Get references to HTML elements ---
const taskInput = document.getElementById('task-input');
const dueDateInput = document.getElementById('due-date-input');
const addTaskBtn = document.getElementById('add-task-btn');
const taskList = document.getElementById('task-list');
const taskCounter = document.getElementById('task-counter');
const filterContainer = document.querySelector('.filters');
const clearCompletedBtn = document.getElementById('clear-completed-btn');

// --- Event Listeners ---
addTaskBtn.addEventListener('click', addTask);
taskInput.addEventListener('keyup', (event) => { if (event.key === 'Enter') addTask(); });
taskList.addEventListener('click', handleTaskClick);
filterContainer.addEventListener('click', handleFilterClick);
clearCompletedBtn.addEventListener('click', clearCompletedTasks);
document.addEventListener('DOMContentLoaded', () => {
    requestNotificationPermission();
    loadTasks();
    // Check for due tasks every 30 seconds
    setInterval(checkDueDates, 30000);
});


// --- Core Functions ---
function addTask() {
    const taskText = taskInput.value.trim();
    const dueDate = dueDateInput.value;

    if (taskText === '') {
        alert('Please enter a task!');
        return;
    }

    const task = {
        text: taskText,
        completed: false,
        dueDate: dueDate || null,
        notified: false
    };
    createTaskElement(task);
    
    taskInput.value = '';
    dueDateInput.value = '';
    saveTasks();
    updateSummary();
}

function createTaskElement(task) {
    const li = document.createElement('li');
    li.className = task.completed ? 'completed' : '';
    if (task.dueDate) {
        li.dataset.dueDate = task.dueDate;
    }

    const taskContent = document.createElement('div');
    taskContent.className = 'task-content';

    const taskTextSpan = document.createElement('span');
    taskTextSpan.className = 'task-text';
    taskTextSpan.textContent = task.text;
    if (task.completed) {
        taskTextSpan.classList.add('completed');
    }
    taskContent.appendChild(taskTextSpan);

    if (task.dueDate) {
        const dueDateSpan = document.createElement('span');
        dueDateSpan.className = 'due-date';
        dueDateSpan.textContent = `Due: ${formatDate(new Date(task.dueDate))}`;
        taskContent.appendChild(dueDateSpan);
    }
    
    const actionBtns = document.createElement('div');
    actionBtns.className = 'action-btns';
    const editBtn = document.createElement('button');
    editBtn.className = 'edit-btn';
    editBtn.innerHTML = '✏️';
    const deleteBtn = document.createElement('button');
    deleteBtn.className = 'delete-btn';
    deleteBtn.innerHTML = '🗑️';
    actionBtns.appendChild(editBtn);
    actionBtns.appendChild(deleteBtn);

    li.appendChild(taskContent);
    li.appendChild(actionBtns);
    taskList.appendChild(li);
    checkOverdueStatus(li);
}

function handleTaskClick(event) {
    const target = event.target;
    const li = target.closest('li');
    if (!li) return;

    if (target.classList.contains('delete-btn')) {
        deleteTask(li);
    } else if (target.classList.contains('edit-btn')) {
        editTask(li);
    } else {
        toggleTaskCompletion(li);
    }
}

function toggleTaskCompletion(li) {
    li.classList.toggle('completed');
    li.querySelector('.task-text').classList.toggle('completed');
    checkOverdueStatus(li);
    saveTasks();
    updateSummary();
    applyCurrentFilter();
}

function deleteTask(li) {
    li.classList.add('fall');
    li.addEventListener('transitionend', () => {
        li.remove();
        saveTasks();
        updateSummary();
    });
}

function editTask(li) {
    const taskTextSpan = li.querySelector('.task-text');
    const currentText = taskTextSpan.textContent;
    const input = document.createElement('input');
    input.type = 'text';
    input.value = currentText;
    input.className = 'edit-input';
    li.querySelector('.task-content').replaceChild(input, taskTextSpan);
    input.focus();
    input.addEventListener('blur', () => saveEdit(li, input));
    input.addEventListener('keyup', (e) => { if (e.key === 'Enter') input.blur(); });
}

function saveEdit(li, input) {
    const newText = input.value.trim();
    const taskTextSpan = document.createElement('span');
    taskTextSpan.className = 'task-text';
    taskTextSpan.textContent = newText === '' ? 'Untitled Task' : newText;
     if (li.classList.contains('completed')) {
        taskTextSpan.classList.add('completed');
    }
    li.querySelector('.task-content').replaceChild(taskTextSpan, input);
    saveTasks();
}

function handleFilterClick(event) {
    if (event.target.tagName !== 'BUTTON') return;
    document.querySelectorAll('.filters button').forEach(btn => btn.classList.remove('active'));
    event.target.classList.add('active');
    applyCurrentFilter();
}

function applyCurrentFilter() {
    const activeFilter = document.querySelector('.filters button.active').dataset.filter;
    const tasks = taskList.querySelectorAll('li');
    tasks.forEach(task => {
        const isCompleted = task.classList.contains('completed');
        let show = false;
        switch (activeFilter) {
            case 'all': show = true; break;
            case 'active': show = !isCompleted; break;
            case 'completed': show = isCompleted; break;
        }
        task.style.display = show ? 'flex' : 'none';
    });
}

function clearCompletedTasks() {
    const completedTasks = taskList.querySelectorAll('li.completed');
    completedTasks.forEach(task => deleteTask(task));
}

function updateSummary() {
    const incompleteTasks = taskList.querySelectorAll('li:not(.completed)').length;
    const completedTasks = taskList.querySelectorAll('li.completed').length;
    taskCounter.textContent = `${incompleteTasks} task${incompleteTasks !== 1 ? 's' : ''} left`;
    clearCompletedBtn.style.display = completedTasks > 0 ? 'block' : 'none';
}

function checkDueDates() {
    const now = new Date();
    const tasks = JSON.parse(localStorage.getItem('tasks')) || [];
    
    tasks.forEach((task, index) => {
        if (task.dueDate && !task.completed && !task.notified) {
            const dueDate = new Date(task.dueDate);
            if (now >= dueDate) {
                sendNotification(task.text);
                task.notified = true;
            }
        }
    });
    
    localStorage.setItem('tasks', JSON.stringify(tasks));
    document.querySelectorAll('#task-list li').forEach(checkOverdueStatus);
}

function checkOverdueStatus(li) {
    if (li.dataset.dueDate && !li.classList.contains('completed')) {
        const dueDate = new Date(li.dataset.dueDate);
        if (new Date() > dueDate) {
            li.classList.add('overdue');
        } else {
            li.classList.remove('overdue');
        }
    } else {
        li.classList.remove('overdue');
    }
}

function requestNotificationPermission() {
    if ('Notification' in window) {
        if (Notification.permission !== 'granted' && Notification.permission !== 'denied') {
            Notification.requestPermission().then(permission => {
                if (permission === 'granted') {
                    console.log('Notification permission granted.');
                }
            });
        }
    }
}

function sendNotification(taskText) {
    if ('Notification' in window && Notification.permission === 'granted') {
        const notification = new Notification('To-Do Task Due!', {
            body: `Your task "${taskText}" is due now.`,
            icon: 'https://img.icons8.com/plasticine/100/checklist.png'
        });
    }
}

/**
 * --- THIS FUNCTION IS UPDATED ---
 * Formats a date object into a readable 12-hour AM/PM string.
 * @param {Date} date - The date object to format.
 * @returns {string} - The formatted date string.
 */
function formatDate(date) {
    return date.toLocaleString('en-IN', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
        hour12: true // This is the key change!
    });
}

function saveTasks() {
    const tasks = [];
    taskList.querySelectorAll('li').forEach(li => {
        tasks.push({
            text: li.querySelector('.task-text').textContent,
            completed: li.classList.contains('completed'),
            dueDate: li.dataset.dueDate || null,
            notified: false
        });
    });
    localStorage.setItem('tasks', JSON.stringify(tasks));
}

function loadTasks() {
    const tasks = JSON.parse(localStorage.getItem('tasks')) || [];
    tasks.forEach(createTaskElement);
    updateSummary();
    applyCurrentFilter();
    checkDueDates();
}