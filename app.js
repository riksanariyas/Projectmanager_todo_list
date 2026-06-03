// --- App State ---
let tasks = [];
let db = null;
let firebaseEnabled = false;
let unsubscribeFirestore = null;

const LOCAL_STORAGE_KEY = 'projmanager_tasks';
const FB_CONFIG_KEY = 'projmanager_fb_config';
const FB_ENABLED_KEY = 'projmanager_fb_enabled';
const USER_ID_KEY = 'projmanager_uid';

// --- Get/Create Unique User ID for Isolation ---
function getUserId() {
    let uid = localStorage.getItem(USER_ID_KEY);
    if (!uid) {
        uid = 'usr_' + Math.random().toString(36).substring(2, 15) + Date.now().toString(36);
        localStorage.setItem(USER_ID_KEY, uid);
    }
    return uid;
}
const userId = getUserId();

// --- DOM Elements ---
const todoListEl = document.getElementById('todo-list');
const completedListEl = document.getElementById('completed-list');
const todoCountEl = document.getElementById('todo-count');
const completedCountEl = document.getElementById('completed-count');
const progressTextEl = document.getElementById('progress-text');
const progressBarEl = document.getElementById('progress-bar');
const storageBadgeEl = document.getElementById('storage-badge');
const todoEmptyEl = document.getElementById('todo-empty');
const completedEmptyEl = document.getElementById('completed-empty');

// Form inputs
const taskForm = document.getElementById('task-form');
const taskInput = document.getElementById('task-input');
const projectInput = document.getElementById('project-input');

// Modal Elements
const settingsToggle = document.getElementById('settings-toggle');
const settingsModal = document.getElementById('settings-modal');
const settingsClose = document.getElementById('settings-close');
const btnCancelSettings = document.getElementById('btn-cancel-settings');
const firebaseForm = document.getElementById('firebase-form');
const fbSyncToggle = document.getElementById('fb-sync-toggle');
const fbConfigFields = document.getElementById('fb-config-fields');
const modalStatusMsg = document.getElementById('modal-status-msg');

// Config Inputs
const fbApiKey = document.getElementById('fb-api-key');
const fbAuthDomain = document.getElementById('fb-auth-domain');
const fbProjectId = document.getElementById('fb-project-id');
const fbStorageBucket = document.getElementById('fb-storage-bucket');
const fbMessagingSenderId = document.getElementById('fb-messaging-sender-id');
const fbAppId = document.getElementById('fb-app-id');

// --- Initialization ---
document.addEventListener('DOMContentLoaded', () => {
    setupModalEvents();
    loadFirebaseConfig();
    if (!firebaseEnabled) {
        loadTasksLocal();
    }
    setupFormEvents();
});

// --- Modal Control Functions ---
function setupModalEvents() {
    // Open modal
    settingsToggle.addEventListener('click', () => {
        populateConfigForm();
        modalStatusMsg.textContent = '';
        settingsModal.classList.add('active');
    });

    // Close modal handlers
    const closeModal = () => settingsModal.classList.remove('active');
    settingsClose.addEventListener('click', closeModal);
    btnCancelSettings.addEventListener('click', closeModal);

    // Toggle fields based on Firebase Sync checkbox
    fbSyncToggle.addEventListener('change', () => {
        if (fbSyncToggle.checked) {
            fbConfigFields.classList.remove('disabled');
            // Enable required attributes
            toggleRequiredFields(true);
        } else {
            fbConfigFields.classList.add('disabled');
            toggleRequiredFields(false);
        }
    });

    // Handle Config Form Submit
    firebaseForm.addEventListener('submit', (e) => {
        e.preventDefault();
        saveFirebaseConfig();
    });
}

function toggleRequiredFields(required) {
    const fields = [fbApiKey, fbAuthDomain, fbProjectId, fbStorageBucket, fbMessagingSenderId, fbAppId];
    fields.forEach(f => f.required = required);
}

// --- Firebase Configuration & Sync Logic ---
function loadFirebaseConfig() {
    const configStr = localStorage.getItem(FB_CONFIG_KEY);
    const enabledStr = localStorage.getItem(FB_ENABLED_KEY);
    
    firebaseEnabled = enabledStr === 'true';
    fbSyncToggle.checked = firebaseEnabled;

    if (firebaseEnabled && configStr) {
        fbConfigFields.classList.remove('disabled');
        toggleRequiredFields(true);
        const config = JSON.parse(configStr);
        connectToFirebase(config);
    } else {
        fbConfigFields.classList.add('disabled');
        toggleRequiredFields(false);
        setStorageBadge(false);
    }
}

function populateConfigForm() {
    const configStr = localStorage.getItem(FB_CONFIG_KEY);
    fbSyncToggle.checked = firebaseEnabled;
    
    if (configStr) {
        const config = JSON.parse(configStr);
        fbApiKey.value = config.apiKey || '';
        fbAuthDomain.value = config.authDomain || '';
        fbProjectId.value = config.projectId || '';
        fbStorageBucket.value = config.storageBucket || '';
        fbMessagingSenderId.value = config.messagingSenderId || '';
        fbAppId.value = config.appId || '';
    }
}

function saveFirebaseConfig() {
    modalStatusMsg.className = 'status-msg';
    modalStatusMsg.textContent = 'Saving & connecting...';

    const enabled = fbSyncToggle.checked;
    localStorage.setItem(FB_ENABLED_KEY, enabled ? 'true' : 'false');

    if (!enabled) {
        // Disabling Firebase
        firebaseEnabled = false;
        if (unsubscribeFirestore) {
            unsubscribeFirestore();
            unsubscribeFirestore = null;
        }
        db = null;
        setStorageBadge(false);
        localStorage.removeItem(FB_CONFIG_KEY);
        loadTasksLocal(); // Fallback back to local tasks
        modalStatusMsg.className = 'status-msg success';
        modalStatusMsg.textContent = 'Disconnected from Firebase. Saved tasks locally.';
        setTimeout(() => settingsModal.classList.remove('active'), 1200);
        return;
    }

    // Creating config object
    const config = {
        apiKey: fbApiKey.value.trim(),
        authDomain: fbAuthDomain.value.trim(),
        projectId: fbProjectId.value.trim(),
        storageBucket: fbStorageBucket.value.trim(),
        messagingSenderId: fbMessagingSenderId.value.trim(),
        appId: fbAppId.value.trim()
    };

    // Save configuration
    localStorage.setItem(FB_CONFIG_KEY, JSON.stringify(config));
    firebaseEnabled = true;
    connectToFirebase(config, true);
}

function connectToFirebase(config, userTriggered = false) {
    try {
        // Clean up previous apps
        if (firebase.apps.length > 0) {
            Promise.all(firebase.apps.map(app => app.delete())).then(() => {
                initializeFirebaseInstance(config, userTriggered);
            });
        } else {
            initializeFirebaseInstance(config, userTriggered);
        }
    } catch (err) {
        handleFirebaseError(err, userTriggered);
    }
}

function initializeFirebaseInstance(config, userTriggered) {
    try {
        firebase.initializeApp(config);
        db = firebase.firestore();
        
        // Test query and establish real-time updates
        setupFirestoreListener(userTriggered);
    } catch (err) {
        handleFirebaseError(err, userTriggered);
    }
}

function setupFirestoreListener(userTriggered) {
    if (unsubscribeFirestore) {
        unsubscribeFirestore();
    }

    // Query tasks collection isolated by the unique user ID
    unsubscribeFirestore = db.collection('tasks')
        .where('userId', '==', userId)
        .orderBy('timestamp', 'desc')
        .onSnapshot((snapshot) => {
            tasks = [];
            snapshot.forEach((doc) => {
                const task = doc.data();
                task.id = doc.id;
                tasks.push(task);
            });
            
            setStorageBadge(true);
            render();

            if (userTriggered) {
                modalStatusMsg.className = 'status-msg success';
                modalStatusMsg.textContent = 'Successfully connected to Firebase Cloud!';
                setTimeout(() => settingsModal.classList.remove('active'), 1200);
                userTriggered = false; // Reset trigger
            }
        }, (error) => {
            console.error("Firestore listener error:", error);
            handleFirebaseError(error, userTriggered);
        });
}

function handleFirebaseError(err, userTriggered) {
    console.error("Firebase connection error:", err);
    db = null;
    firebaseEnabled = false;
    setStorageBadge(false, "Connection Failed");
    
    if (userTriggered) {
        modalStatusMsg.className = 'status-msg error';
        modalStatusMsg.textContent = 'Connection failed! Check credentials & Firestore rules.';
    }
    
    // Fallback to local storage
    loadTasksLocal();
}

function setStorageBadge(isCloud, customLabel = '') {
    if (isCloud) {
        storageBadgeEl.className = 'storage-badge cloud';
        storageBadgeEl.textContent = 'Cloud Sync Active';
    } else {
        storageBadgeEl.className = 'storage-badge local';
        storageBadgeEl.textContent = customLabel || 'Local Storage Mode';
    }
}

// --- Local Storage Fallback Functions ---
function loadTasksLocal() {
    const localTasks = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (localTasks) {
        tasks = JSON.parse(localTasks);
    } else {
        tasks = [];
    }
    render();
}

function saveTasksLocal() {
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(tasks));
}

// --- Form & Action Control Events ---
function setupFormEvents() {
    taskForm.addEventListener('submit', (e) => {
        e.preventDefault();
        
        const taskText = taskInput.value.trim();
        const projectName = projectInput.value.trim();

        if (!taskText) return;

        addTask(taskText, projectName);
        
        // Reset inputs
        taskInput.value = '';
        projectInput.value = '';
        taskInput.focus();
    });
}

// --- Task CRUD Logic ---
function addTask(name, project) {
    const newTask = {
        name: name,
        project: project || '',
        completed: false,
        timestamp: Date.now(),
        userId: userId
    };

    if (firebaseEnabled && db) {
        db.collection('tasks').add(newTask)
            .catch(err => {
                console.error("Error adding to Firestore, saving locally:", err);
                fallbackAddTaskLocal(newTask);
            });
    } else {
        fallbackAddTaskLocal(newTask);
    }
}

function fallbackAddTaskLocal(task) {
    task.id = Date.now().toString(); // Assign a local ID
    tasks.unshift(task);
    saveTasksLocal();
    render();
}

function toggleTask(id, currentCompletedState) {
    // Find the item element in UI to apply smooth sliding out animation
    const taskItemEl = document.querySelector(`.task-item[data-id="${id}"]`);
    
    if (taskItemEl) {
        taskItemEl.classList.add('slide-out');
    }

    // Wait for the slide-out animation to complete (250ms) before updating state
    setTimeout(() => {
        const nextState = !currentCompletedState;
        
        if (firebaseEnabled && db) {
            db.collection('tasks').doc(id).update({ completed: nextState })
                .catch(err => {
                    console.error("Error updating Firestore task, updating locally:", err);
                    fallbackToggleTaskLocal(id, nextState);
                });
        } else {
            fallbackToggleTaskLocal(id, nextState);
        }
    }, 250);
}

function fallbackToggleTaskLocal(id, nextState) {
    tasks = tasks.map(task => {
        if (task.id === id) {
            return { ...task, completed: nextState };
        }
        return task;
    });
    saveTasksLocal();
    render();
}

function deleteTask(id) {
    const taskItemEl = document.querySelector(`.task-item[data-id="${id}"]`);
    if (taskItemEl) {
        taskItemEl.classList.add('slide-out');
    }

    setTimeout(() => {
        if (firebaseEnabled && db) {
            db.collection('tasks').doc(id).delete()
                .catch(err => {
                    console.error("Error deleting from Firestore, deleting locally:", err);
                    fallbackDeleteTaskLocal(id);
                });
        } else {
            fallbackDeleteTaskLocal(id);
        }
    }, 250);
}

function fallbackDeleteTaskLocal(id) {
    tasks = tasks.filter(task => task.id !== id);
    saveTasksLocal();
    render();
}

// --- Render Layout Functions ---
function render() {
    todoListEl.innerHTML = '';
    completedListEl.innerHTML = '';

    const activeTasks = tasks.filter(t => !t.completed);
    const completedTasks = tasks.filter(t => t.completed);

    // Update Badges
    todoCountEl.textContent = activeTasks.length;
    completedCountEl.textContent = completedTasks.length;

    // Show/Hide Empty Placeholders
    todoEmptyEl.style.display = activeTasks.length === 0 ? 'flex' : 'none';
    completedEmptyEl.style.display = completedTasks.length === 0 ? 'flex' : 'none';

    // Render Active Todo Tasks
    activeTasks.forEach(task => {
        todoListEl.appendChild(createTaskItemNode(task));
    });

    // Render Completed Tasks
    completedTasks.forEach(task => {
        completedListEl.appendChild(createTaskItemNode(task));
    });

    updateProgressStats();
}

function createTaskItemNode(task) {
    const li = document.createElement('li');
    li.className = 'task-item';
    li.dataset.id = task.id;

    li.innerHTML = `
        <label class="habit-left">
            <input type="checkbox" ${task.completed ? 'checked' : ''}>
            <span class="custom-checkbox">
                <svg viewBox="0 0 24 24">
                    <polyline points="20 6 9 17 4 12"></polyline>
                </svg>
            </span>
            <div class="task-content">
                <span class="task-name">${escapeHTML(task.name)}</span>
                ${task.project ? `<span class="project-tag">${escapeHTML(task.project)}</span>` : ''}
            </div>
        </label>
        <button class="delete-btn" aria-label="Delete Task">
            <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <polyline points="3 6 5 6 21 6"></polyline>
                <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
                <line x1="10" y1="11" x2="10" y2="17"></line>
                <line x1="14" y1="11" x2="14" y2="17"></line>
            </svg>
        </button>
    `;

    // Listen to checkbox changes to initiate animation + status toggle
    const checkbox = li.querySelector('input[type="checkbox"]');
    checkbox.addEventListener('change', () => {
        toggleTask(task.id, task.completed);
    });

    // Handle delete button click
    const deleteBtn = li.querySelector('.delete-btn');
    deleteBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        deleteTask(task.id);
    });

    return li;
}

function updateProgressStats() {
    const total = tasks.length;
    const completed = tasks.filter(t => t.completed).length;

    if (total === 0) {
        progressTextEl.textContent = 'Add items above to start managing your projects!';
        progressBarEl.style.width = '0%';
        return;
    }

    const percentage = (completed / total) * 100;
    progressTextEl.textContent = `Completed ${completed} of ${total} task${total > 1 ? 's' : ''} today`;
    progressBarEl.style.width = `${percentage}%`;
}

// --- Security Helper ---
function escapeHTML(str) {
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
}
