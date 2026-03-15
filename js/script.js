// --- State & Constants ---
const STATE_KEY = 'studyDashboardData';
let habits = [];
let dailyStats = {};
let currentTreeStage = 0;
let lastResetDate = '';

// Timer State
let timerInterval = null;
let timeLeft = 1500;
let totalTime = 1500;
let isTimerRunning = false;

// --- DOM Elements ---
const navButtons = document.querySelectorAll('.nav-btn');
const tabContents = document.querySelectorAll('.tab-content');

// Timer Elements
const timerText = document.getElementById('timerText');
const timerStartBtn = document.getElementById('timerStart');
const timerResetBtn = document.getElementById('timerReset');
const timerProgress = document.getElementById('timerProgress');
const timerSound = document.getElementById('timerSound');
const presetButtons = document.querySelectorAll('[data-time]');

// Habit Elements
const addHabitForm = document.getElementById('addHabitForm');
const habitInput = document.getElementById('habitInput');
const habitsListEl = document.getElementById('habitsList');
const treeGraphicEl = document.getElementById('treeGraphic');
const treeLabelEl = document.getElementById('treeLabel');
const wateringEffectEl = document.getElementById('wateringEffect');
const statTodayEl = document.getElementById('statToday');
const statCountEl = document.getElementById('statCount');
const statStreakEl = document.getElementById('statStreak');
const motivationMsgEl = document.getElementById('motivationMsg');

// --- Initialization ---
function init() {
    loadData();
    checkDailyReset();
    render();
    setupEventListeners();
}

function setupEventListeners() {
    // Tab Switching
    navButtons.forEach(btn => {
        btn.addEventListener('click', () => {
            const tabId = btn.getAttribute('data-tab');
            switchTab(tabId);
        });
    });

    // Timer Presets
    presetButtons.forEach(btn => {
        btn.addEventListener('click', () => {
            const seconds = parseInt(btn.getAttribute('data-time'));
            setTimer(seconds);
            presetButtons.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
        });
    });

    // Timer Controls
    timerStartBtn.addEventListener('click', toggleTimer);
    timerResetBtn.addEventListener('click', () => resetTimer());

    // Habit Form
    addHabitForm.addEventListener('submit', handleAddHabit);
}

// --- Tab Logic ---
function switchTab(tabId) {
    navButtons.forEach(btn => {
        btn.classList.toggle('active', btn.getAttribute('data-tab') === tabId);
    });
    tabContents.forEach(tab => {
        tab.classList.toggle('active', tab.id === tabId);
    });
}

// --- Timer Logic ---
function setTimer(seconds) {
    stopTimer();
    timeLeft = seconds;
    totalTime = seconds;
    updateTimerDisplay();
}

function updateTimerDisplay() {
    const mins = Math.floor(timeLeft / 60);
    const secs = timeLeft % 60;
    timerText.textContent = `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    
    const progress = ((totalTime - timeLeft) / totalTime) * 100;
    timerProgress.style.width = `${progress}%`;
}

function toggleTimer() {
    if (isTimerRunning) {
        stopTimer();
    } else {
        startTimer();
    }
}

function startTimer() {
    isTimerRunning = true;
    timerStartBtn.textContent = 'PAUSE';
    timerInterval = setInterval(() => {
        timeLeft--;
        updateTimerDisplay();
        if (timeLeft <= 0) {
            handleTimerComplete();
        }
    }, 1000);
}

function stopTimer() {
    isTimerRunning = false;
    timerStartBtn.textContent = 'START';
    clearInterval(timerInterval);
}

function resetTimer() {
    stopTimer();
    timeLeft = totalTime;
    updateTimerDisplay();
}

function handleTimerComplete() {
    stopTimer();
    timerSound.play();
    alert('Time is up! Great focus session.');
    resetTimer();
}

// --- Habit Tracker Logic ---
function getTodayStr() {
    const today = new Date();
    const offset = today.getTimezoneOffset() * 60000;
    return (new Date(today - offset)).toISOString().split('T')[0];
}

function handleAddHabit(e) {
    e.preventDefault();
    const title = habitInput.value.trim();
    if (!title) return;

    const newHabit = {
        id: Date.now().toString(),
        title: title,
        completedDates: []
    };

    habits.push(newHabit);
    habitInput.value = '';
    saveData();
    render();
}

window.toggleHabit = function(id) {
    const habit = habits.find(h => h.id === id);
    if (!habit) return;

    const todayStr = getTodayStr();
    const index = habit.completedDates.indexOf(todayStr);

    if (index === -1) {
        habit.completedDates.push(todayStr);
        triggerWateringAnimation();
    } else {
        habit.completedDates.splice(index, 1);
    }

    saveData();
    render();
};

window.deleteHabit = function(e, id) {
    e.stopPropagation();
    habits = habits.filter(h => h.id !== id);
    saveData();
    render();
};

function calculateStreak(completedDates) {
    if (!completedDates || completedDates.length === 0) return 0;
    const sorted = [...completedDates].sort().reverse();
    const todayStr = getTodayStr();
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    const yestStr = (new Date(yesterday - yesterday.getTimezoneOffset() * 60000)).toISOString().split('T')[0];

    if (!sorted.includes(todayStr) && !sorted.includes(yestStr)) return 0;

    let streak = 0;
    let curr = new Date();
    if (!sorted.includes(todayStr)) curr.setDate(curr.getDate() - 1);

    while (true) {
        const dStr = (new Date(curr - curr.getTimezoneOffset() * 60000)).toISOString().split('T')[0];
        if (sorted.includes(dStr)) {
            streak++;
            curr.setDate(curr.getDate() - 1);
        } else break;
    }
    return streak;
}

// --- Tree & Stats ---
function updateTreeAndStats() {
    const todayStr = getTodayStr();
    const totalCount = habits.length;
    const completedCount = habits.filter(h => h.completedDates.includes(todayStr)).length;
    const percentage = totalCount === 0 ? 0 : Math.round((completedCount / totalCount) * 100);
    
    let maxStreak = 0;
    habits.forEach(h => {
        const s = calculateStreak(h.completedDates);
        if (s > maxStreak) maxStreak = s;
    });

    // Update Stats
    statTodayEl.textContent = `${percentage}%`;
    statCountEl.textContent = completedCount;
    statStreakEl.textContent = maxStreak;

    // Update Tree
    let newStage = 0;
    if (percentage >= 80) newStage = 4;
    else if (percentage >= 60) newStage = 3;
    else if (percentage >= 40) newStage = 2;
    else if (percentage >= 20) newStage = 1;

    if (newStage !== currentTreeStage) {
        treeGraphicEl.classList.add('grow-animation');
        setTimeout(() => treeGraphicEl.classList.remove('grow-animation'), 800);
        treeGraphicEl.classList.remove(`stage-${currentTreeStage}`);
        treeGraphicEl.classList.add(`stage-${newStage}`);
        currentTreeStage = newStage;
        const labels = ["SEED", "SPROUT", "SMALL TREE", "MEDIUM TREE", "FULLY GROWN"];
        treeLabelEl.textContent = labels[newStage];
    }

    // Motivation
    if (percentage === 0) motivationMsgEl.textContent = "Plant a habit, grow a tree.";
    else if (percentage < 50) motivationMsgEl.textContent = "Keep watering your goals!";
    else if (percentage < 100) motivationMsgEl.textContent = "Almost there! Keep going.";
    else motivationMsgEl.textContent = "Perfect day! Your tree is thriving. 🚀";
}

function triggerWateringAnimation() {
    for (let i = 0; i < 15; i++) {
        setTimeout(() => {
            const droplet = document.createElement('div');
            droplet.className = 'droplet';
            droplet.style.left = Math.random() * 100 + '%';
            wateringEffectEl.appendChild(droplet);
            setTimeout(() => droplet.remove(), 800);
        }, i * 100);
    }
}

// --- Data Management ---
function loadData() {
    const saved = localStorage.getItem(STATE_KEY);
    if (saved) {
        const data = JSON.parse(saved);
        habits = data.habits || [];
        dailyStats = data.dailyStats || {};
        lastResetDate = data.lastResetDate || '';
    }
}

function saveData() {
    localStorage.setItem(STATE_KEY, JSON.stringify({
        habits, dailyStats, lastResetDate
    }));
}

function checkDailyReset() {
    const today = getTodayStr();
    if (lastResetDate && lastResetDate !== today) {
        console.log("Daily reset triggered");
    }
    lastResetDate = today;
    saveData();
}

function render() {
    const todayStr = getTodayStr();
    habitsListEl.innerHTML = '';

    habits.forEach(habit => {
        const isComp = habit.completedDates.includes(todayStr);
        const card = document.createElement('div');
        card.className = `habit-card ${isComp ? 'completed' : ''}`;
        card.onclick = () => window.toggleHabit(habit.id);
        card.innerHTML = `
            <div class="checkbox"><i class="fas fa-check"></i></div>
            <div class="habit-title">${habit.title}</div>
            <button class="nav-btn" onclick="window.deleteHabit(event, '${habit.id}')" style="padding:5px; margin:0;"><i class="fas fa-trash"></i></button>
        `;
        habitsListEl.appendChild(card);
    });

    updateTreeAndStats();
}

init();
