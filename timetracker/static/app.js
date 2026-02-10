// State management
const state = {
    projects: [],
    tasks: [],
    entries: [],
    currentEntryId: null,
    currentTaskId: null,
    selectedProjectId: null,
    timerInterval: null,
    isPaused: false,
};

// Initialize on page load
document.addEventListener('DOMContentLoaded', () => {
    setCurrentDate();
    loadProjects();
    loadTasks();
    loadEntriesForToday();
    setupEventListeners();
});

// ==================== Date & Time ====================

function setCurrentDate() {
    const today = new Date();
    const options = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
    document.getElementById('current-date').textContent = today.toLocaleDateString('en-US', options);
}

function getCurrentTime() {
    const now = new Date();
    const hours = String(now.getHours()).padStart(2, '0');
    const minutes = String(now.getMinutes()).padStart(2, '0');
    return `${hours}:${minutes}`;
}

function getTodayDate() {
    const today = new Date();
    return today.toISOString().split('T')[0];
}

function formatSeconds(seconds) {
    if (seconds === null || seconds === undefined || seconds < 0) {
        return '00:00';
    }
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
}

// ==================== API Calls ====================

async function apiCall(method, endpoint, data = null) {
    const options = {
        method,
        headers: { 'Content-Type': 'application/json' }
    };
    if (data) options.body = JSON.stringify(data);

    try {
        const response = await fetch(endpoint, options);
        if (response.ok || response.status === 204) {
            return response.status === 204 ? null : response.json();
        } else {
            const error = await response.json();
            alert(`Error: ${error.error || 'Unknown error'}`);
            return null;
        }
    } catch (err) {
        console.error('API error:', err);
        alert('Network error');
        return null;
    }
}

// Projects
async function loadProjects() {
    state.projects = await apiCall('GET', '/api/projects');
    renderProjectSelectors();
    renderProjectsList();
}

async function createProject(name) {
    const result = await apiCall('POST', '/api/projects', { name });
    if (result) {
        await loadProjects();
    }
}

async function updateProject(projectId, name) {
    const result = await apiCall('PUT', `/api/projects/${projectId}`, { name });
    if (result) {
        await loadProjects();
    }
}

async function deleteProject(projectId) {
    if (confirm('Delete this project and unassign its tasks?')) {
        await apiCall('DELETE', `/api/projects/${projectId}`);
        await loadProjects();
        await loadTasks();
    }
}

// Tasks
async function loadTasks() {
    state.tasks = await apiCall('GET', '/api/tasks');
    renderTaskSelector();
    renderProjectsList();
}

async function createTask(name, projectId = null) {
    const result = await apiCall('POST', '/api/tasks', { name, project_id: projectId });
    if (result) {
        await loadTasks();
    }
}

async function updateTask(taskId, name, projectId = null) {
    const result = await apiCall('PUT', `/api/tasks/${taskId}`, { name, project_id: projectId });
    if (result) {
        await loadTasks();
    }
}

async function deleteTask(taskId) {
    if (confirm('Delete this task and all its time entries?')) {
        await apiCall('DELETE', `/api/tasks/${taskId}`);
        if (state.currentTaskId === taskId) {
            stopTimer();
        }
        await loadTasks();
        await loadEntriesForToday();
    }
}

// Entries
async function loadEntriesForToday() {
    const result = await apiCall('GET', '/api/entries/today');
    if (result) {
        state.entries = result.entries;
        state.currentEntryId = result.running_entry_id;
        updateTimerUI();
        renderLog();
        renderSummary();
    }
}

async function startEntry(taskId) {
    const result = await apiCall('POST', '/api/entries', { task_id: taskId });
    if (result) {
        state.currentEntryId = result.id;
        state.currentTaskId = taskId;
        state.isPaused = false;
        startTimer();
        await loadEntriesForToday();
    }
}

async function endCurrentEntry() {
    if (!state.currentEntryId) return;

    const endTime = getCurrentTime();
    await apiCall('PUT', `/api/entries/${state.currentEntryId}`, { end_time: endTime });
    stopTimer();
    state.currentEntryId = null;
    state.currentTaskId = null;
    state.isPaused = false;
    updateTimerUI();
    await loadEntriesForToday();
}

async function deleteEntry(entryId) {
    if (confirm('Delete this entry?')) {
        await apiCall('DELETE', `/api/entries/${entryId}`);
        if (state.currentEntryId === entryId) {
            stopTimer();
            state.currentEntryId = null;
            state.currentTaskId = null;
        }
        await loadEntriesForToday();
    }
}

// Summary
async function refreshSummary() {
    const result = await apiCall('GET', '/api/summary/today');
    if (result) {
        renderSummary(result);
    }
}

// ==================== Timer ====================

function startTimer() {
    if (state.timerInterval) clearInterval(state.timerInterval);
    state.timerInterval = setInterval(updateTimerDisplay, 1000);
}

function stopTimer() {
    if (state.timerInterval) clearInterval(state.timerInterval);
    state.timerInterval = null;
}

function updateTimerDisplay() {
    if (!state.currentEntryId || state.isPaused) return;

    const entry = state.entries.find(e => e.id === state.currentEntryId);
    if (!entry) return;

    const [startH, startM] = entry.start_time.split(':').map(Number);
    const now = new Date();
    const nowH = now.getHours();
    const nowM = now.getMinutes();
    const nowS = now.getSeconds();

    let startSeconds = startH * 3600 + startM * 60;
    let nowSeconds = nowH * 3600 + nowM * 60 + nowS;

    let elapsedSeconds = nowSeconds - startSeconds;
    if (elapsedSeconds < 0) {
        elapsedSeconds += 24 * 3600;
    }

    const hours = Math.floor(elapsedSeconds / 3600);
    const minutes = Math.floor((elapsedSeconds % 3600) / 60);
    const seconds = elapsedSeconds % 60;

    document.getElementById('timer-hours').textContent = String(hours).padStart(2, '0');
    document.getElementById('timer-minutes').textContent = String(minutes).padStart(2, '0');
    document.getElementById('timer-seconds').textContent = String(seconds).padStart(2, '0');
}

function updateTimerUI() {
    const entry = state.entries.find(e => e.id === state.currentEntryId);
    const task = state.tasks.find(t => t.id === state.currentTaskId);

    if (entry && task) {
        document.getElementById('timer-task').textContent = task.name;
        const project = state.projects.find(p => p.id === task.project_id);
        document.getElementById('timer-project').textContent = project ? `(${project.name})` : '';
        document.getElementById('timer-start-time').textContent = `Started at ${entry.start_time}`;

        document.getElementById('btn-start').disabled = true;
        document.getElementById('btn-pause').disabled = false;
        document.getElementById('btn-end').disabled = false;

        if (!state.isPaused) {
            startTimer();
        }
    } else {
        document.getElementById('timer-task').textContent = '(none)';
        document.getElementById('timer-project').textContent = '';
        document.getElementById('timer-hours').textContent = '00';
        document.getElementById('timer-minutes').textContent = '00';
        document.getElementById('timer-seconds').textContent = '00';
        document.getElementById('timer-start-time').textContent = '';

        document.getElementById('btn-start').disabled = false;
        document.getElementById('btn-pause').disabled = true;
        document.getElementById('btn-resume').disabled = true;
        document.getElementById('btn-end').disabled = true;

        stopTimer();
    }
}

// ==================== Event Listeners ====================

function setupEventListeners() {
    // Timer controls
    document.getElementById('btn-start').addEventListener('click', () => {
        if (!state.currentTaskId) {
            alert('Please select a task first');
            return;
        }
        startEntry(state.currentTaskId);
    });

    document.getElementById('btn-pause').addEventListener('click', () => {
        state.isPaused = true;
        stopTimer();
        document.getElementById('btn-pause').style.display = 'none';
        document.getElementById('btn-resume').style.display = 'inline-block';
        document.getElementById('btn-pause').disabled = true;
        document.getElementById('btn-resume').disabled = false;
    });

    document.getElementById('btn-resume').addEventListener('click', () => {
        state.isPaused = false;
        document.getElementById('btn-pause').style.display = 'inline-block';
        document.getElementById('btn-resume').style.display = 'none';
        document.getElementById('btn-pause').disabled = false;
        document.getElementById('btn-resume').disabled = true;
        startTimer();
    });

    document.getElementById('btn-end').addEventListener('click', () => {
        endCurrentEntry();
    });

    // Project selector
    document.getElementById('project-select').addEventListener('change', (e) => {
        state.selectedProjectId = e.target.value || null;
        renderTaskSelector();
    });

    // Task selector
    document.getElementById('task-select').addEventListener('change', (e) => {
        state.currentTaskId = e.target.value || null;
        if (state.currentTaskId && state.currentEntryId) {
            endCurrentEntry();
        }
    });

    // Add project
    document.getElementById('btn-add-project').addEventListener('click', () => {
        const name = document.getElementById('new-project-name').value.trim();
        if (!name) {
            alert('Please enter a project name');
            return;
        }
        createProject(name);
        document.getElementById('new-project-name').value = '';
    });

    // Add task
    document.getElementById('btn-add-task').addEventListener('click', () => {
        const name = document.getElementById('new-task-name').value.trim();
        if (!name) {
            alert('Please enter a task name');
            return;
        }
        const projectId = document.getElementById('new-task-project').value || null;
        createTask(name, projectId);
        document.getElementById('new-task-name').value = '';
    });
}

// ==================== Rendering ====================

function renderProjectSelectors() {
    const selects = [
        document.getElementById('project-select'),
        document.getElementById('new-task-project')
    ];

    selects.forEach(select => {
        const currentValue = select.value;
        select.innerHTML = '<option value="">-- ' + (select.id === 'project-select' ? 'Select or Create Project' : 'Unassigned') + ' --</option>';
        state.projects.forEach(p => {
            const option = document.createElement('option');
            option.value = p.id;
            option.textContent = p.name;
            select.appendChild(option);
        });
        select.value = currentValue;
    });
}

function renderTaskSelector() {
    const select = document.getElementById('task-select');
    const currentValue = select.value;
    select.innerHTML = '<option value="">-- Select or Create Task --</option>';

    let tasks = state.tasks;
    if (state.selectedProjectId) {
        tasks = tasks.filter(t => t.project_id === state.selectedProjectId);
    }

    tasks.forEach(t => {
        const option = document.createElement('option');
        option.value = t.id;
        option.textContent = t.name;
        select.appendChild(option);
    });

    select.value = currentValue;
}

function renderProjectsList() {
    const container = document.getElementById('projects-container');
    container.innerHTML = '';

    // Group tasks by project
    const byProject = {};
    state.projects.forEach(p => {
        byProject[p.id] = {
            project: p,
            tasks: state.tasks.filter(t => t.project_id === p.id)
        };
    });

    // Unassigned tasks
    const unassigned = state.tasks.filter(t => !t.project_id);

    // Render projects
    Object.values(byProject).forEach(({ project, tasks }) => {
        if (tasks.length === 0) return; // Skip empty projects

        const projectDiv = document.createElement('div');
        projectDiv.className = 'project-group';

        const projectName = document.createElement('div');
        projectName.className = 'project-name';
        projectName.innerHTML = `
            ${project.name}
            <button class="btn btn-small" onclick="editProject('${project.id}', '${project.name}')">Edit</button>
            <button class="btn btn-small btn-danger" onclick="deleteProject('${project.id}')">Delete</button>
        `;
        projectDiv.appendChild(projectName);

        const tasksDiv = document.createElement('div');
        tasksDiv.className = 'tasks-in-project';

        tasks.forEach(task => {
            const taskDiv = document.createElement('div');
            taskDiv.className = 'task-item';
            taskDiv.innerHTML = `
                <span class="task-item-name">${task.name}</span>
                <div class="task-item-actions">
                    <button class="btn btn-small" onclick="editTask('${task.id}', '${task.name}', ${task.project_id ? `'${task.project_id}'` : 'null'})">Edit</button>
                    <button class="btn btn-small btn-danger" onclick="deleteTask('${task.id}')">Delete</button>
                </div>
            `;
            tasksDiv.appendChild(taskDiv);
        });

        projectDiv.appendChild(tasksDiv);
        container.appendChild(projectDiv);
    });

    // Render unassigned tasks
    if (unassigned.length > 0) {
        const projectDiv = document.createElement('div');
        projectDiv.className = 'project-group';

        const projectName = document.createElement('div');
        projectName.className = 'project-name';
        projectName.textContent = 'Unassigned Tasks';
        projectDiv.appendChild(projectName);

        const tasksDiv = document.createElement('div');
        tasksDiv.className = 'tasks-in-project';

        unassigned.forEach(task => {
            const taskDiv = document.createElement('div');
            taskDiv.className = 'task-item';
            taskDiv.innerHTML = `
                <span class="task-item-name">${task.name}</span>
                <div class="task-item-actions">
                    <button class="btn btn-small" onclick="editTask('${task.id}', '${task.name}', null)">Edit</button>
                    <button class="btn btn-small btn-danger" onclick="deleteTask('${task.id}')">Delete</button>
                </div>
            `;
            tasksDiv.appendChild(taskDiv);
        });

        projectDiv.appendChild(tasksDiv);
        container.appendChild(projectDiv);
    }
}

function renderLog() {
    const tbody = document.querySelector('#log-table tbody');
    tbody.innerHTML = '';

    if (state.entries.length === 0) {
        tbody.innerHTML = '<tr><td colspan="6" class="empty-message">No time entries yet</td></tr>';
        return;
    }

    state.entries.forEach(entry => {
        const task = state.tasks.find(t => t.id === entry.task_id);
        const project = task ? state.projects.find(p => p.id === task.project_id) : null;

        const duration = entry.duration_seconds !== null ? formatSeconds(entry.duration_seconds) : '(running)';

        const row = document.createElement('tr');
        row.innerHTML = `
            <td>${task ? task.name : '(deleted task)'}</td>
            <td>${project ? project.name : '—'}</td>
            <td>${entry.start_time}</td>
            <td>${entry.end_time || '—'}</td>
            <td>${duration}</td>
            <td><button class="btn btn-small btn-danger" onclick="deleteEntry('${entry.id}')">Delete</button></td>
        `;
        tbody.appendChild(row);
    });
}

function renderSummary(summary) {
    // By task
    const byTaskTbody = document.querySelector('#summary-by-task tbody');
    byTaskTbody.innerHTML = '';
    if (summary.by_task.length === 0) {
        byTaskTbody.innerHTML = '<tr><td colspan="2" class="empty-message">No data</td></tr>';
    } else {
        summary.by_task.forEach(item => {
            const row = document.createElement('tr');
            row.innerHTML = `<td>${item.task_name}</td><td>${formatSeconds(item.total_seconds)}</td>`;
            byTaskTbody.appendChild(row);
        });
    }

    // By project
    const byProjectTbody = document.querySelector('#summary-by-project tbody');
    byProjectTbody.innerHTML = '';
    if (summary.by_project.length === 0) {
        byProjectTbody.innerHTML = '<tr><td colspan="2" class="empty-message">No data</td></tr>';
    } else {
        summary.by_project.forEach(item => {
            const row = document.createElement('tr');
            row.innerHTML = `<td>${item.project_name}</td><td>${formatSeconds(item.total_seconds)}</td>`;
            byProjectTbody.appendChild(row);
        });
    }

    // By task per project
    const byTaskPerProjectTbody = document.querySelector('#summary-by-task-per-project tbody');
    byTaskPerProjectTbody.innerHTML = '';
    if (summary.by_task_per_project.length === 0) {
        byTaskPerProjectTbody.innerHTML = '<tr><td colspan="3" class="empty-message">No data</td></tr>';
    } else {
        let lastProject = '';
        summary.by_task_per_project.forEach(item => {
            const row = document.createElement('tr');
            if (item.project_id !== lastProject) {
                row.innerHTML = `<td>${item.project_name}</td><td class="indented-task">${item.task_name}</td><td>${formatSeconds(item.total_seconds)}</td>`;
                lastProject = item.project_id;
            } else {
                row.innerHTML = `<td></td><td class="indented-task">${item.task_name}</td><td>${formatSeconds(item.total_seconds)}</td>`;
            }
            row.classList.add('indented-task');
            byTaskPerProjectTbody.appendChild(row);
        });
    }
}

// ==================== Edit Functions ====================

function editProject(projectId, currentName) {
    const newName = prompt('Edit project name:', currentName);
    if (newName && newName.trim()) {
        updateProject(projectId, newName.trim());
    }
}

function editTask(taskId, currentName, currentProjectId) {
    const newName = prompt('Edit task name:', currentName);
    if (newName && newName.trim()) {
        updateTask(taskId, newName.trim(), currentProjectId);
    }
}

// Periodic refresh of timer display and summary
setInterval(() => {
    if (state.currentEntryId) {
        loadEntriesForToday();
    }
}, 5000); // Refresh every 5 seconds
