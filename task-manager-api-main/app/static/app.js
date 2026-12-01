document.addEventListener('DOMContentLoaded', () => {
    const authScreen = document.getElementById('authScreen');
    const appScreen = document.getElementById('appScreen');
    const usernameInput = document.getElementById('username');
    const passwordInput = document.getElementById('password');
    const loginBtn = document.getElementById('loginBtn');
    const registerBtn = document.getElementById('registerBtn');
    const authError = document.getElementById('authError');
    
    const taskInput = document.getElementById('taskInput');
    const addBtn = document.getElementById('addBtn');
    const taskList = document.getElementById('taskList');
    const loader = document.getElementById('loader');
    const logoutBtn = document.getElementById('logoutBtn');
    const userGreeting = document.getElementById('userGreeting');
    
    const totalCount = document.getElementById('totalCount');
    const doneCount = document.getElementById('doneCount');
    
    const adminMenu = document.getElementById('adminMenu');
    const tasksView = document.getElementById('tasksView');
    const adminView = document.getElementById('adminView');
    const menuTasks = document.getElementById('menuTasks');
    
    const changeNameBtn = document.getElementById('changeNameBtn');
    const nameModal = document.getElementById('nameModal');
    const newNameInput = document.getElementById('newNameInput');
    const saveNameBtn = document.getElementById('saveNameBtn');
    const cancelNameBtn = document.getElementById('cancelNameBtn');

    // --- АВТОРИЗАЦИЯ ---
    function checkAuth() {
        const token = localStorage.getItem('token');
        const username = localStorage.getItem('username');
        if (token) {
            authScreen.style.display = 'none';
            appScreen.style.display = 'flex';
            if (username) {
                userGreeting.textContent = `Привет, ${username}!`;
                if (username === 'admin') {
                    adminMenu.style.display = 'block';
                } else {
                    adminMenu.style.display = 'none';
                }
            }
            loadTasks();
        } else {
            authScreen.style.display = 'flex';
            appScreen.style.display = 'none';
        }
    }

    function showError(msg) { authError.textContent = msg; authError.style.color = "#ef4444"; }
    function showSuccess(msg) { authError.textContent = msg; authError.style.color = "#4ade80"; }

    async function authenticate(url, isLogin) {
        authError.textContent = '';
        const username = usernameInput.value.trim();
        const password = passwordInput.value;
        if (!username || !password) return showError("Заполните логин и пароль");
        if (!isLogin) {
            if (password.length < 8) return showError("Пароль минимум 8 символов!");
            if (!/^[a-z0-9_]+$/.test(username)) return showError("Логин: строчные буквы, цифры, _");
            if (username.length < 3) return showError("Логин от 3 символов!");
        }
        const data = { username, password };
        try {
            const response = await fetch(url, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(data),
                credentials: 'include' 
            });
            if (response.ok) {
                if (isLogin) {
                    const result = await response.json();
                    const token = result.access_token || result.token;
                    if (token) {
                        localStorage.setItem('token', token);
                        localStorage.setItem('username', username);
                        checkAuth();
                    } else showError("Сервер не вернул токен!");
                } else {
                    showSuccess("Успешно! Теперь нажмите 'Войти'.");
                }
            } else {
                const err = await response.json();
                let errMsg = typeof err.detail === 'string' ? err.detail : err.detail.map(e => e.msg).join('; ');
                showError(errMsg);
            }
        } catch (e) { showError("Ошибка сети."); }
    }

    loginBtn.addEventListener('click', () => authenticate('/api/auth/login', true));
    registerBtn.addEventListener('click', () => authenticate('/api/users/register', false));

    logoutBtn.addEventListener('click', async (e) => {
        e.preventDefault();
        localStorage.removeItem('token');
        localStorage.removeItem('username');
        authScreen.style.display = 'flex';
        appScreen.style.display = 'none';
        tasksView.style.display = 'block';
        adminView.style.display = 'none';
    });

    menuTasks.addEventListener('click', (e) => {
        e.preventDefault();
        tasksView.style.display = 'block';
        adminView.style.display = 'none';
        menuTasks.classList.add('active');
        if(adminMenu) adminMenu.classList.remove('active');
    });

    adminMenu.addEventListener('click', (e) => {
        e.preventDefault();
        tasksView.style.display = 'none';
        adminView.style.display = 'block';
        adminMenu.classList.add('active');
        menuTasks.classList.remove('active');
    });

    // --- СМЕНА ИМЕНИ (PATCH /api/users/me) ---
    changeNameBtn.addEventListener('click', () => {
        newNameInput.value = localStorage.getItem('username') || '';
        nameModal.style.display = 'flex';
    });

    cancelNameBtn.addEventListener('click', () => {
        nameModal.style.display = 'none';
    });

    saveNameBtn.addEventListener('click', async () => {
        const newName = newNameInput.value.trim();
        if (!newName) return alert("Имя не может быть пустым");
        
        const response = await fetch('/api/users/me', {
            method: 'PATCH',
            headers: getHeaders(),
            body: JSON.stringify({ username: newName }),
            credentials: 'include'
        });

        if (response.ok) {
            localStorage.setItem('username', newName);
            userGreeting.textContent = `Привет, ${newName}!`;
            nameModal.style.display = 'none';
        } else {
            const err = await response.json();
            alert("Ошибка: " + (typeof err.detail === 'string' ? err.detail : "Имя занято"));
        }
    });

    // --- ЗАДАЧИ ---
    function getHeaders() {
        const token = localStorage.getItem('token');
        return { 'Content-Type': 'application/json', 'Authorization': token ? `Bearer ${token}` : '' };
    }

    function renderTask(task) {
        const div = document.createElement('div');
        div.className = 'task-item';
        
        const statusMap = {
            'pending': { text: 'Ожидает', color: '#f59e0b', bg: 'rgba(245, 158, 11, 0.1)' },
            'in_progress': { text: 'В процессе', color: '#3b82f6', bg: 'rgba(59, 130, 246, 0.1)' },
            'completed': { text: 'Выполнено', color: '#10b981', bg: 'rgba(16, 185, 129, 0.1)' }
        };
        const currentStatus = statusMap[task.status] || statusMap['pending'];

        const priorityMap = {
            'low': { text: 'Низкий', color: '#94a3b8' },
            'medium': { text: 'Средний', color: '#f59e0b' },
            'high': { text: 'Высокий', color: '#ef4444' }
        };
        const currentPriority = priorityMap[task.priority] || priorityMap['medium'];

        let dueDateStr = task.due_date ? `<span class="task-date">📅 ${new Date(task.due_date).toLocaleDateString('ru-RU')}</span>` : '';
        const isDone = task.status === 'completed';

        div.innerHTML = `
            <div class="task-header">
                <div class="task-title-block">
                    <span class="task-text" style="${isDone ? 'text-decoration: line-through; opacity: 0.5' : ''}">${task.title}</span>
                    <div class="task-meta">
                        <span class="badge" style="color: ${currentStatus.color}; background: ${currentStatus.bg}">${currentStatus.text}</span>
                        <span class="badge" style="color: ${currentPriority.color}; border: 1px solid ${currentPriority.color}">${currentPriority.text}</span>
                        ${dueDateStr}
                    </div>
                </div>
                <div class="task-actions">
                    <button class="btn-edit" title="Редактировать">✏️</button>
                    <button class="btn-delete">🗑️</button>
                </div>
            </div>
            <div class="task-details" style="display: none;">
                <p class="task-desc">${task.description || 'Нет описания'}</p>
                <div class="status-changer">
                    <span>Статус:</span>
                    <select class="status-select">
                        <option value="pending" ${task.status === 'pending' ? 'selected' : ''}>Ожидает</option>
                        <option value="in_progress" ${task.status === 'in_progress' ? 'selected' : ''}>В процессе</option>
                        <option value="completed" ${task.status === 'completed' ? 'selected' : ''}>Выполнено</option>
                    </select>
                </div>
            </div>
        `;

        const header = div.querySelector('.task-header');
        const details = div.querySelector('.task-details');
        header.addEventListener('click', (e) => {
            if (e.target.closest('.btn-edit') || e.target.closest('.btn-delete')) return;
            details.style.display = details.style.display === 'none' ? 'block' : 'none';
        });

        div.querySelector('.btn-delete').addEventListener('click', async () => {
            if (!confirm("Удалить задачу?")) return;
            await fetch(`/api/tasks/${task.id}`, { method: 'DELETE', headers: getHeaders(), credentials: 'include' });
            div.remove();
            loadTasks(); // Обновляем счетчики
        });

        div.querySelector('.status-select').addEventListener('change', async (e) => {
            await fetch(`/api/tasks/${task.id}`, {
                method: 'PATCH',
                headers: getHeaders(),
                body: JSON.stringify({ status: e.target.value }),
                credentials: 'include'
            });
            loadTasks();
        });

        div.querySelector('.btn-edit').addEventListener('click', (e) => {
            e.stopPropagation();
            document.getElementById('editTitle').value = task.title;
            document.getElementById('editDesc').value = task.description || '';
            document.getElementById('editPriority').value = task.priority || 'medium';
            document.getElementById('editStatus').value = task.status || 'pending';
            document.getElementById('editDueDate').value = task.due_date || '';
            
            const modal = document.getElementById('editModal');
            modal.style.display = 'flex';

            document.getElementById('saveEditBtn').onclick = async () => {
                const updatedData = {
                    title: document.getElementById('editTitle').value.trim(),
                    description: document.getElementById('editDesc').value.trim() || null,
                    priority: document.getElementById('editPriority').value,
                    status: document.getElementById('editStatus').value,
                    due_date: document.getElementById('editDueDate').value || null
                };
                if (!updatedData.title) return alert("Название не может быть пустым");

                const response = await fetch(`/api/tasks/${task.id}`, {
                    method: 'PATCH',
                    headers: getHeaders(),
                    body: JSON.stringify(updatedData),
                    credentials: 'include'
                });

                if (response.ok) {
                    modal.style.display = 'none';
                    loadTasks();
                } else alert("Ошибка сохранения");
            };
        });

        taskList.appendChild(div);
    }

    async function loadTasks() {
        try {
            loader.style.display = 'block'; // Показываем спиннер
            const response = await fetch('/api/tasks', { headers: getHeaders(), credentials: 'include' });
            if (response.ok) {
                const data = await response.json();
                taskList.innerHTML = ''; 
                const tasks = data.items || data;
                if (Array.isArray(tasks)) {
                    tasks.forEach(renderTask);
                    // Обновляем счетчики
                    totalCount.textContent = tasks.length;
                    doneCount.textContent = tasks.filter(t => t.status === 'completed').length;
                }
            }
        } catch (error) { console.error('Ошибка:', error); }
        finally { loader.style.display = 'none'; } // Скрываем спиннер
    }

    async function addTask() {
        const title = taskInput.value.trim();
        if (!title) return;
        const response = await fetch('/api/tasks', {
            method: 'POST',
            headers: getHeaders(),
            body: JSON.stringify({ title: title, description: "", priority: "medium" }),
            credentials: 'include'
        });
        if (response.ok) {
            taskInput.value = '';
            loadTasks();
        }
    }

    addBtn.addEventListener('click', addTask);

    // Создание по Enter
    taskInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') addTask();
    });

    document.getElementById('cancelEditBtn').addEventListener('click', () => {
        document.getElementById('editModal').style.display = 'none';
    });

    checkAuth();
});