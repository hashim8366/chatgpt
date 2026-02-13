        // --- State ---
        let historyStack = [];
        let currentView = 'lock-screen';
        let isLocked = true;

        // Load Settings
        const savedSettings = JSON.parse(localStorage.getItem('wp81_settings')) || {};

        const views = {
            lock: document.getElementById('lock-screen'),
            start: document.getElementById('start-screen'),
            appList: document.getElementById('app-list'),
            app: document.getElementById('app-container')
        };
        const appTitle = document.getElementById('app-title');
        const appBody = document.getElementById('app-body');

        // --- System UI Logic ---
        let isActionCenterOpen = false;
        let volumeLevel = 10;
        let volumeTimeout;
        let batteryLevel = 85;
        let isCharging = false;
        let wifiStrength = 3; // 0-3
        let airplaneMode = false;

        // Audio Engine
        const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        function playTone(freq, type, duration) {
            if(volumeLevel === 0) return;
            const osc = audioCtx.createOscillator();
            const gain = audioCtx.createGain();
            osc.type = type;
            osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
            gain.gain.setValueAtTime((volumeLevel/30) * 0.1, audioCtx.currentTime);
            gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
            osc.connect(gain);
            gain.connect(audioCtx.destination);
            osc.start();
            osc.stop(audioCtx.currentTime + duration);
        }

        function playClick() { playTone(1200, 'sine', 0.05); }
        function playLock() { playTone(400, 'triangle', 0.1); }
        function playUnlock() { playTone(600, 'triangle', 0.1); }
        function playToastSound() {
            setTimeout(() => playTone(800, 'sine', 0.1), 0);
            setTimeout(() => playTone(1200, 'sine', 0.2), 100);
        }

        // Global Click Sound
        document.addEventListener('click', (e) => {
            if(e.target.closest('button') || e.target.closest('.tile') || e.target.closest('.app-item') || e.target.closest('.nav-icon') || e.target.closest('.kb-key')) {
                playClick();
            }
        });

        // Power & Network Simulation
        setInterval(() => {
            // Battery Logic
            if(isCharging) {
                if(batteryLevel < 100) batteryLevel++;
            } else {
                if(batteryLevel > 0 && Math.random() > 0.95) batteryLevel--;
            }
            document.getElementById('status-battery').textContent = isCharging ? '⚡' + batteryLevel + '%' : '🔋' + batteryLevel + '%';

            // WiFi Logic
            if(airplaneMode) {
                document.getElementById('status-wifi').textContent = '✈';
                document.getElementById('status-signal').style.display = 'none';
                document.getElementById('toggle-plane').classList.add('active');
            } else {
                document.getElementById('toggle-plane').classList.remove('active');
                if(Math.random() > 0.8) {
                    wifiStrength = Math.floor(Math.random() * 4);
                }
                const signal = ['  ','. ','..','...'][wifiStrength];
                // Using simple text, could be icons
                document.getElementById('status-wifi').textContent = '📶';
                document.getElementById('status-signal').style.display = 'inline';
            }
        }, 2000);

        window.toggleActionCenter = function() {
            if (isLocked) return;
            isActionCenterOpen = !isActionCenterOpen;
            const ac = document.getElementById('action-center');
            if(isActionCenterOpen) ac.classList.add('open');
            else ac.classList.remove('open');
        }

        function showVolume(change) {
            volumeLevel = Math.max(0, Math.min(30, volumeLevel + change));
            document.getElementById('volume-val').textContent = volumeLevel + '/30';
            document.getElementById('volume-fill-bar').style.width = (volumeLevel/30*100) + '%';

            const overlay = document.getElementById('volume-overlay');
            overlay.classList.add('visible');

            clearTimeout(volumeTimeout);
            volumeTimeout = setTimeout(() => {
                overlay.classList.remove('visible');
            }, 2000);
        }

        document.getElementById('button-volume-up').addEventListener('click', () => showVolume(1));
        document.getElementById('button-volume-down').addEventListener('click', () => showVolume(-1));

        // Toast System
        window.showToast = function(title, message, appColor) {
            playToastSound();
            const container = document.getElementById('toast-container');
            const toast = document.createElement('div');
            toast.className = 'toast';
            toast.style.backgroundColor = appColor || 'var(--accent-color)';
            toast.innerHTML = `<div class="toast-title">${title}</div><div class="toast-msg">${message}</div>`;

            container.appendChild(toast);

            // Trigger reflow
            void toast.offsetWidth;
            toast.classList.add('show');

            // Add to Notification Center
            addNotification(title, message, appColor);

            setTimeout(() => {
                toast.classList.remove('show');
                setTimeout(() => toast.remove(), 300);
            }, 4000);

            toast.addEventListener('click', () => {
                toast.classList.remove('show');
                // Could navigate to app here
            });
        };

        function addNotification(title, message, color) {
            const list = document.getElementById('notif-list');
            const item = document.createElement('div');
            item.className = 'notification-item';
            if(color) item.style.borderLeftColor = color;
            item.innerHTML = `<div class="notif-header">${title}</div><div class="notif-body">${message}</div>`;
            list.prepend(item);
        }

        window.clearNotifications = function() {
            document.getElementById('notif-list').innerHTML = '';
        }

        // Toggle logic
        document.querySelectorAll('.toggle-btn').forEach(btn => {
            if(btn.id !== 'toggle-plane') {
                btn.addEventListener('click', function() {
                    this.classList.toggle('active');
                });
            }
        });

        window.toggleAirplaneMode = function() {
            airplaneMode = !airplaneMode;
            // UI update handled by interval loop
        };

        // --- Clock & System ---
        function updateClock() {
            const now = new Date();
            const hours = now.getHours().toString().padStart(2, '0');
            const minutes = now.getMinutes().toString().padStart(2, '0');
            const timeString = `${hours}:${minutes}`;

            document.getElementById('status-clock').textContent = timeString;
            document.getElementById('lock-time').textContent = timeString;

            const options = { weekday: 'long', month: 'long', day: 'numeric' };
            const dateString = now.toLocaleDateString('en-US', options);
            document.getElementById('lock-date').textContent = dateString;

            // Calendar Tile
            document.getElementById('live-calendar-date').textContent = now.getDate();
            document.getElementById('live-calendar-day').textContent = now.toLocaleDateString('en-US', { weekday: 'short' });
        }
        setInterval(updateClock, 1000);
        updateClock();

        // --- Navigation Logic ---
        function navigateTo(viewId) {
            hideKeyboard();
            // Update classes for transitions
            if (viewId === 'lock-screen') {
                views.lock.style.display = 'flex'; // Reset display
                // Force visibility for re-entry
                views.lock.style.visibility = 'visible';
                setTimeout(() => views.lock.classList.remove('unlocked'), 10);
                isLocked = true;
                historyStack = [];
            } else if (viewId === 'start-screen') {
                if (isLocked) {
                     views.lock.classList.add('unlocked');
                     isLocked = false;
                }
                views.start.classList.remove('slide-out');
                views.appList.classList.remove('active');
                views.app.classList.remove('open');
                views.start.scrollTop = 0;
            } else if (viewId === 'app-list') {
                views.start.classList.add('slide-out');
                views.appList.classList.add('active');
                views.app.classList.remove('open');
            } else if (viewId === 'app-container') {
                views.app.classList.add('open');
            }
            currentView = viewId;
        }

        // Security Logic
        let pinEnabled = savedSettings.pinEnabled || false;
        let currentPin = '';
        const correctPin = '1234';

        // Lock Screen Unlock
        views.lock.addEventListener('click', (e) => {
            // Prevent immediate closing if we are clicking specific elements
            if(e.target.closest('.pin-key')) return;

            playClick();
            if(pinEnabled) {
                // Ensure z-index is high enough via class
                document.getElementById('pin-pad').classList.add('visible');
                // Force display flex via inline style as backup to ensure visibility
                document.getElementById('pin-pad').style.display = 'flex';
            } else {
                playUnlock();
                navigateTo('start-screen');
                // Mock toast
                setTimeout(() => {
                    showToast('Welcome', 'Simulated Windows Phone 8.1');
                }, 1000);
            }
        });

        window.enterPin = function(val) {
            playClick();
            if(val === 'back') {
                currentPin = currentPin.slice(0, -1);
            } else {
                if(currentPin.length < 4) currentPin += val;
            }
            updatePinDots();
            if(currentPin.length === 4) {
                setTimeout(() => {
                    if(currentPin === correctPin) {
                        playUnlock();
                        document.getElementById('pin-pad').classList.remove('visible');
                        document.getElementById('pin-pad').style.display = 'none';
                        navigateTo('start-screen');
                        currentPin = '';
                        updatePinDots();
                    } else {
                        // shake
                        const pp = document.getElementById('pin-pad');
                        pp.style.transform = 'translateX(10px)';
                        setTimeout(() => pp.style.transform = 'translateX(-10px)', 50);
                        setTimeout(() => pp.style.transform = 'translateX(10px)', 100);
                        setTimeout(() => pp.style.transform = 'translateX(0)', 150);
                        currentPin = '';
                        updatePinDots();
                    }
                }, 200);
            }
        };

        function updatePinDots() {
            const dots = document.querySelectorAll('.pin-dot');
            dots.forEach((d, i) => {
                if(i < currentPin.length) d.classList.add('filled');
                else d.classList.remove('filled');
            });
        }

        window.emergencyCall = function() {
            showToast('Emergency', 'Dialing 911...');
        }

        window.togglePin = function() {
            pinEnabled = !pinEnabled;
            saveSetting('pinEnabled', pinEnabled);
            updatePinBtn();
        };

        function updatePinBtn() {
            const btn = document.getElementById('btn-pin-toggle');
            if(btn) {
                btn.textContent = pinEnabled ? 'Turn PIN Off' : 'Turn PIN On';
                btn.style.background = pinEnabled ? 'var(--accent-color)' : 'transparent';
            }
        }

        function saveSetting(key, val) {
            savedSettings[key] = val;
            localStorage.setItem('wp81_settings', JSON.stringify(savedSettings));
        }

        // Start -> App List (Button)
        document.getElementById('btn-to-list').addEventListener('click', (e) => {
            e.stopPropagation();
            historyStack.push('start-screen');
            navigateTo('app-list');
        });

        // Navbar Controls
        document.getElementById('nav-start').addEventListener('click', () => {
            if (!isLocked) {
                if(document.getElementById('multitask-view').style.display === 'flex') {
                    closeMultitask();
                }
                historyStack = [];
                navigateTo('start-screen');
            }
        });

        let backPressTimer;
        const navBack = document.getElementById('nav-back');
        navBack.addEventListener('mousedown', () => {
             backPressTimer = setTimeout(() => {
                 openMultitask();
             }, 800);
        });
        navBack.addEventListener('mouseup', () => clearTimeout(backPressTimer));
        navBack.addEventListener('mouseleave', () => clearTimeout(backPressTimer));

        navBack.addEventListener('click', () => {
            if (isLocked) return;
            if(document.getElementById('multitask-view').style.display === 'flex') {
                closeMultitask();
                return;
            }
            if (currentView === 'app-container') {
                views.app.classList.remove('open');
                const prev = historyStack.pop();
                navigateTo(prev || 'start-screen');
            } else if (currentView === 'app-list') {
                navigateTo('start-screen');
            }
        });

        // Multitasking
        function openMultitask() {
             if(isLocked) return;
             const mt = document.getElementById('multitask-view');
             mt.style.display = 'flex';
             mt.innerHTML = '';

             // In a real OS this would be live snapshots. Here we simulate.
             const recent = ['Settings', 'Internet Explorer', 'Calendar', 'Photos', 'People'];
             recent.forEach(app => {
                 const card = document.createElement('div');
                 card.className = 'task-card';
                 card.innerHTML = `
                    <div class="task-close" onclick="this.parentElement.remove()">X</div>
                    <div class="task-preview">${app[0]}</div>
                    <div class="task-header">
                        <div class="task-icon">${app[0]}</div>
                        <div class="task-title">${app}</div>
                    </div>
                 `;
                 card.onclick = (e) => {
                     if(!e.target.classList.contains('task-close')) {
                        closeMultitask();
                        // simplistic navigation
                        if(apps[app.toLowerCase().replace(' ', '')]) {
                             openApp(app.toLowerCase().replace(' ', ''));
                        } else if (app === 'Internet Explorer') openApp('ie');
                     }
                 };
                 mt.appendChild(card);
             });
        }
        function closeMultitask() {
            document.getElementById('multitask-view').style.display = 'none';
        }

        // Keyboard Logic
        let activeInput = null;
        window.showKeyboard = function(input) {
            activeInput = input;
            document.getElementById('virtual-keyboard').classList.add('visible');
        }
        window.hideKeyboard = function() {
            document.getElementById('virtual-keyboard').classList.remove('visible');
            activeInput = null;
        }
        window.kbType = function(key) {
            if(!activeInput) return;
            if(key === 'backspace') {
                activeInput.value = activeInput.value.slice(0, -1);
            } else if (key === 'shift' || key === '123') {
                // simple dummy logic
            } else {
                activeInput.value += key;
            }
             // Trigger events if needed
             const event = new Event('input', { bubbles: true });
             activeInput.dispatchEvent(event);
             const keyUp = new KeyboardEvent('keyup', { bubbles: true });
             activeInput.dispatchEvent(keyUp);
        }

        // Attach global listener for inputs
        document.addEventListener('focusin', (e) => {
            if(e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') {
                showKeyboard(e.target);
            }
        });

        document.getElementById('nav-search').addEventListener('click', () => {
             if (!isLocked) {
                if (currentView !== 'app-list') historyStack.push(currentView);
                navigateTo('app-list');
                setTimeout(() => document.getElementById('app-search').focus(), 300);
             }
        });

        // --- Apps Content ---
        const photoUrls = [
            'https://images.unsplash.com/photo-1506744038136-46273834b3fb?w=200',
            'https://images.unsplash.com/photo-1472214103451-9374bd1c798e?w=200',
            'https://images.unsplash.com/photo-1470071459604-3b5ec3a7fe05?w=200',
            'https://images.unsplash.com/photo-1501854140884-074bf86ee91c?w=200'
        ];

        const apps = {
            'settings': {
                title: 'Settings',
                render: () => `
                    <h3 style="font-weight:300; margin-bottom:10px;">theme</h3>

                    <p style="margin-bottom:10px; opacity:0.8;">Security</p>
                    <div style="margin-bottom:20px;">
                        <button id="btn-pin-toggle" style="padding:10px; width:100%; border:2px solid white; background:transparent; color:white;" onclick="togglePin()">Turn PIN On</button>
                    </div>

                    <p style="margin-bottom:10px; opacity:0.8;">Background</p>
                    <div style="margin-bottom:20px;">
                         <button style="padding:10px; border:2px solid white; background:transparent; color:white; margin-right:10px;" onclick="setTheme('dark')">Dark</button>
                         <button style="padding:10px; border:2px solid white; background:white; color:black;" onclick="setTheme('light')">Light</button>
                    </div>

                    <p style="margin-bottom:10px; opacity:0.8;">Accent Color</p>
                    <div>
                        ${['#1ba1e2', '#a4c400', '#60a917', '#008a00', '#d80073', '#f09609', '#e51400', '#333333'].map(c =>
                            `<div class="color-option" style="background-color: ${c};" onclick="setAccent('${c}')"></div>`
                        ).join('')}
                    </div>

                    <h3 style="font-weight:300; margin-top:20px; margin-bottom:10px;">lock screen</h3>
                    <div style="display:flex; gap:10px; overflow-x:auto;">
                         ${['https://images.unsplash.com/photo-1506744038136-46273834b3fb?w=200','https://images.unsplash.com/photo-1472214103451-9374bd1c798e?w=200'].map(u =>
                            `<img src="${u}" style="width:60px; height:100px; object-fit:cover; border:2px solid #555;" onclick="setLockScreen('${u}')">`
                         ).join('')}
                    </div>

                    <h3 style="font-weight:300; margin-top:20px; margin-bottom:10px;">start background</h3>
                    <div style="display:flex; gap:10px; overflow-x:auto; padding-bottom:20px;">
                         ${['https://images.unsplash.com/photo-1534067783865-9a28f58c8adb?w=200','https://images.unsplash.com/photo-1501854140884-074bf86ee91c?w=200'].map(u =>
                            `<img src="${u}" style="width:60px; height:100px; object-fit:cover; border:2px solid #555;" onclick="setStartBackground('${u}')">`
                         ).join('')}
                    </div>
                `
            },
            'ie': {
                title: 'Internet Explorer',
                render: () => `
                    <div style="display: flex; margin-bottom: 10px;">
                        <input type="text" value="https://google.com" style="flex: 1; padding: 5px; font-family: 'Segoe UI', sans-serif;">
                        <button style="margin-left: 5px; padding: 5px;">Go</button>
                    </div>
                    <div style="width: 100%; height: 400px; background: white; color: black; padding: 20px;">
                        <h1 style="color: blue;">Google</h1>
                        <input type="text" style="border:1px solid #ccc; padding:5px; width:80%;">
                        <div style="margin-top:20px; color:#555;">(Simulator Dummy Browser)</div>
                    </div>
                `
            },
            'about': {
                title: 'About',
                render: () => `
                    <h2 style="font-weight:300;">Windows Phone 8.1 Simulator</h2>
                    <p>Version: 1.0.0</p>
                    <p>Built with Vanilla JS, HTML, CSS.</p>
                    <p>No external dependencies.</p>
                `
            },
            'photos': {
                 title: 'Photos',
                 render: () => `
                    <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 2px;">
                        ${photoUrls.map(url => `<img src="${url}" style="width: 100%; aspect-ratio: 1; object-fit: cover;">`).join('')}
                        ${photoUrls.map(url => `<img src="${url}" style="width: 100%; aspect-ratio: 1; object-fit: cover;">`).join('')}
                    </div>`
            },
            'people': {
                title: 'People',
                render: () => `
                    <div style="padding-top:10px;">
                         ${['Alice', 'Bob', 'Charlie', 'David', 'Eve', 'Frank', 'Grace'].map(name => `
                            <div style="display:flex; align-items:center; margin-bottom:20px;">
                                <div style="width:50px; height:50px; background:#ccc; margin-right:15px; display:flex; justify-content:center; align-items:center; font-size:24px;">👤</div>
                                <div style="font-size: 22px; font-weight: 300;">${name}</div>
                            </div>
                         `).join('')}
                    </div>
                `
            },
            'calendar': {
                title: 'Calendar',
                render: () => `
                    <div style="text-align: center; margin-top: 20px; display:flex; flex-direction:column; height:100%;">
                        <h2 style="font-weight:300;">${new Date().toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}</h2>
                        <div style="display: grid; grid-template-columns: repeat(7, 1fr); gap: 5px; margin-top: 20px; font-size:14px;">
                            <div>S</div><div>M</div><div>T</div><div>W</div><div>T</div><div>F</div><div>S</div>
                            ${Array.from({length: 30}, (_, i) => `<div style="padding: 10px; background: #333; opacity:${(i%7===0 || i%7===6)?0.5:1}; cursor:pointer;" onclick="showToast('Calendar','No events')">${i+1}</div>`).join('')}
                        </div>
                        <div style="flex:1; margin-top:20px; border-top:1px solid #444; padding:10px; text-align:left;">
                             <div style="font-size:24px; font-weight:300; margin-bottom:10px;">agenda</div>
                             <div style="margin-bottom:10px;">
                                <span style="color:var(--accent-color);">10:00 AM</span> Meeting with Boss
                             </div>
                             <div style="margin-bottom:10px;">
                                <span style="color:var(--accent-color);">1:00 PM</span> Lunch
                             </div>
                        </div>
                        <div style="padding:15px; background:#222; margin-top:auto; font-size:24px; cursor:pointer;" onclick="showToast('Calendar','Event added (Dummy)')">+</div>
                    </div>
                `
            },
            'cortana': {
                title: 'Cortana',
                render: () => {
                     setTimeout(() => {
                         window.cortanaAsk = () => {
                             const inp = document.getElementById('cortana-input');
                             const val = inp.value.toLowerCase();
                             const resp = document.getElementById('cortana-resp');
                             resp.innerHTML = '';

                             if(!val) return;

                             setTimeout(() => {
                                 let reply = "I can't do that yet.";
                                 if(val.includes('joke')) reply = "Why did the developer go broke? Because he used up all his cache.";
                                 else if(val.includes('time')) reply = "It's " + new Date().toLocaleTimeString();
                                 else if(val.includes('weather')) reply = "Looks like 18°C and cloudy.";
                                 else if(val.includes('open')) {
                                     const app = appList.find(a => val.includes(a.name.toLowerCase()));
                                     if(app) {
                                         openApp(app.id);
                                         return;
                                     } else reply = "I couldn't find that app.";
                                 }
                                 resp.innerHTML = `<div style="font-size:24px; font-weight:300; margin-bottom:20px;">${reply}</div>`;
                             }, 500);
                         }
                     }, 0);
                     return `
                        <div style="padding:20px; height:100%; display:flex; flex-direction:column; background:#000;">
                            <div style="width:100px; height:100px; border:10px solid var(--accent-color); border-radius:50%; margin:20px auto; display:flex; justify-content:center; align-items:center;">
                                <div style="width:20px; height:20px; background:white; border-radius:50%; animation:pulse 2s infinite;"></div>
                            </div>
                            <div style="flex:1; display:flex; align-items:center; justify-content:center; text-align:center;" id="cortana-resp">
                                <div style="font-size:24px; font-weight:300;">Ask me anything.</div>
                            </div>
                            <div style="display:flex; border:2px solid #444;">
                                <input id="cortana-input" type="text" style="flex:1; background:transparent; border:none; color:white; padding:15px; font-size:18px;" placeholder="Type here...">
                                <button style="background:transparent; border:none; font-size:24px; padding:0 15px; cursor:pointer;" onclick="cortanaAsk()">→</button>
                            </div>
                            <style>@keyframes pulse { 0% { transform:scale(1); opacity:1; } 50% { transform:scale(2); opacity:0; } 100% { transform:scale(1); opacity:1; } }</style>
                        </div>
                     `;
                }
            },
            'games': {
                title: 'Games',
                render: () => {
                     // Simple Snake Game Logic
                     setTimeout(() => {
                         const cvs = document.getElementById('snake-game');
                         if(!cvs) return;
                         const ctx = cvs.getContext('2d');
                         let snake = [{x:10, y:10}];
                         let food = {x:15, y:15};
                         let dx = 1, dy = 0;
                         let score = 0;
                         let gameInterval;

                         window.startGame = () => {
                             if(gameInterval) clearInterval(gameInterval);
                             snake = [{x:10, y:10}];
                             score = 0;
                             dx = 1; dy = 0;
                             gameInterval = setInterval(gameLoop, 100);
                             document.getElementById('start-btn').style.display = 'none';
                         };

                         window.gameDir = (d) => {
                             if(d === 'up' && dy === 0) { dx = 0; dy = -1; }
                             if(d === 'down' && dy === 0) { dx = 0; dy = 1; }
                             if(d === 'left' && dx === 0) { dx = -1; dy = 0; }
                             if(d === 'right' && dx === 0) { dx = 1; dy = 0; }
                         };

                         function gameLoop() {
                             const head = {x: snake[0].x + dx, y: snake[0].y + dy};

                             // Wrap
                             if(head.x < 0) head.x = 19;
                             if(head.x > 19) head.x = 0;
                             if(head.y < 0) head.y = 19;
                             if(head.y > 19) head.y = 0;

                             // Collision
                             if(snake.some(s => s.x === head.x && s.y === head.y)) {
                                 clearInterval(gameInterval);
                                 document.getElementById('start-btn').style.display = 'flex';
                                 document.getElementById('start-btn').textContent = 'Game Over. Restart?';
                                 return;
                             }

                             snake.unshift(head);
                             if(head.x === food.x && head.y === food.y) {
                                 score++;
                                 food = {x: Math.floor(Math.random()*20), y: Math.floor(Math.random()*20)};
                             } else {
                                 snake.pop();
                             }

                             // Draw
                             ctx.fillStyle = '#000';
                             ctx.fillRect(0,0,300,300);
                             ctx.fillStyle = '#00a400';
                             snake.forEach(s => ctx.fillRect(s.x*15, s.y*15, 14, 14));
                             ctx.fillStyle = '#d24726';
                             ctx.fillRect(food.x*15, food.y*15, 14, 14);

                             document.getElementById('game-score').innerText = 'Score: ' + score;
                         }

                         // Initial Draw
                         ctx.fillStyle = '#000';
                         ctx.fillRect(0,0,300,300);
                     }, 0);

                     return `
                        <div style="height:100%; background:#222; display:flex; flex-direction:column; align-items:center;">
                            <div style="width:100%; padding:10px; background:#00a400; font-weight:bold; display:flex; justify-content:space-between;">
                                <span>Snake</span>
                                <span id="game-score">Score: 0</span>
                            </div>
                            <div style="position:relative; width:300px; height:300px; margin-top:20px; border:2px solid #444;">
                                <canvas id="snake-game" width="300" height="300"></canvas>
                                <div id="start-btn" onclick="startGame()" style="position:absolute; top:0; left:0; width:100%; height:100%; background:rgba(0,0,0,0.8); display:flex; justify-content:center; align-items:center; cursor:pointer; font-size:24px;">Start Game</div>
                            </div>
                            <div style="flex:1; width:100%; display:grid; grid-template-columns:1fr 1fr 1fr; grid-template-rows:1fr 1fr; gap:5px; padding:10px;">
                                <div></div><div style="background:#444; display:flex; justify-content:center; align-items:center; font-size:30px;" onclick="gameDir('up')">↑</div><div></div>
                                <div style="background:#444; display:flex; justify-content:center; align-items:center; font-size:30px;" onclick="gameDir('left')">←</div>
                                <div style="background:#444; display:flex; justify-content:center; align-items:center; font-size:30px;" onclick="gameDir('down')">↓</div>
                                <div style="background:#444; display:flex; justify-content:center; align-items:center; font-size:30px;" onclick="gameDir('right')">→</div>
                            </div>
                        </div>
                     `;
                }
            },
            'files': {
                title: 'Files',
                render: () => {
                     return `
                        <div style="padding:10px;">
                            <div style="margin-bottom:20px; font-size:40px; font-weight:100;">this device</div>
                            <div style="display:flex; flex-wrap:wrap; gap:10px;">
                                ${['Documents','Downloads','Music','Pictures','Ringtones','Videos'].map(f => `
                                    <div style="width:145px; height:100px; background:#222; padding:10px; display:flex; flex-direction:column; justify-content:flex-end; border-left:5px solid #666;" onclick="showToast('Files','Opening ${f}...')">
                                        <div style="font-weight:bold;">${f}</div>
                                        <div style="font-size:12px; color:#aaa;">0 files</div>
                                    </div>
                                `).join('')}
                            </div>
                            <div style="margin-top:20px; font-size:24px; font-weight:100;">sd card</div>
                            <div style="color:#aaa; font-style:italic; padding:10px;">Not inserted</div>
                        </div>
                     `;
                }
            },
            'maps': {
                title: 'Maps',
                render: () => {
                     setTimeout(() => {
                         let zoom = 1;
                         const map = document.getElementById('map-view');
                         window.mapZoom = (d) => {
                             zoom = Math.max(0.5, Math.min(3, zoom + d));
                             map.style.transform = `scale(${zoom})`;
                         };
                     }, 0);
                     return `
                        <div style="height:100%; position:relative; overflow:hidden; background:#e5e3df;">
                            <div id="map-view" style="width:100%; height:100%; transition:transform 0.2s;">
                                <!-- Simple CSS grid to look like a map -->
                                <div style="position:absolute; top:50%; left:50%; width:800px; height:800px; transform:translate(-50%,-50%); background:repeating-linear-gradient(#fff 0 10px, transparent 10px 100px), repeating-linear-gradient(90deg, #fff 0 10px, transparent 10px 100px); background-color:#e5e3df;"></div>
                                <div style="position:absolute; top:40%; left:40%; width:200px; height:20px; background:#aadaff; transform:rotate(45deg);"></div>
                                <div style="position:absolute; top:60%; left:20%; width:300px; height:30px; background:#aadaff; transform:rotate(-15deg);"></div>
                                <div style="position:absolute; top:50%; left:50%; width:20px; height:20px; background:var(--accent-color); border-radius:50%; border:3px solid white; transform:translate(-50%,-50%); box-shadow:0 0 10px rgba(0,0,0,0.3);"></div>
                            </div>
                            <div style="position:absolute; bottom:20px; right:20px; display:flex; flex-direction:column; gap:10px;">
                                <button style="width:40px; height:40px; background:white; color:black; border:none; font-size:24px; box-shadow:0 2px 5px rgba(0,0,0,0.3);" onclick="mapZoom(0.5)">+</button>
                                <button style="width:40px; height:40px; background:white; color:black; border:none; font-size:24px; box-shadow:0 2px 5px rgba(0,0,0,0.3);" onclick="mapZoom(-0.5)">-</button>
                            </div>
                        </div>
                     `;
                }
            },
            'calculator': {
                title: 'Calculator',
                render: () => {
                    setTimeout(() => {
                        let display = document.getElementById('calc-display');
                        window.calcInput = (val) => {
                            if(val === 'C') display.innerText = '0';
                            else if(val === '=') {
                                try { display.innerText = eval(display.innerText); } catch { display.innerText = 'Error'; }
                            } else {
                                if(display.innerText === '0' || display.innerText === 'Error') display.innerText = val;
                                else display.innerText += val;
                            }
                        };
                    }, 0);
                    return `
                        <div style="display:flex; flex-direction:column; height:100%;">
                            <div id="calc-display" style="flex:1; display:flex; align-items:flex-end; justify-content:flex-end; font-size:48px; padding:20px;">0</div>
                            <div style="display:grid; grid-template-columns:repeat(4, 1fr); gap:2px; height:60%;">
                                ${['C','(',')','/','7','8','9','*','4','5','6','-','1','2','3','+','0','.','','='].map(k =>
                                    `<div style="background:#333; display:flex; justify-content:center; align-items:center; font-size:24px; cursor:pointer;" onclick="calcInput('${k}')">${k}</div>`
                                ).join('')}
                            </div>
                        </div>
                    `;
                }
            },
            'alarms': {
                title: 'Alarms',
                render: () => `
                    <div style="padding: 10px;">
                        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:20px; border-bottom:1px solid #444; padding-bottom:10px;">
                            <span style="font-size:32px;">On</span>
                            <div style="text-align:right;">
                                <div style="font-size:32px;">07:00</div>
                                <div style="color:#aaa;">Work</div>
                            </div>
                        </div>
                        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:20px; border-bottom:1px solid #444; padding-bottom:10px; opacity: 0.5;">
                            <span style="font-size:32px;">Off</span>
                            <div style="text-align:right;">
                                <div style="font-size:32px;">09:00</div>
                                <div style="color:#aaa;">Weekends</div>
                            </div>
                        </div>
                        <div style="text-align:center; padding:20px; border:2px dashed #444; margin-top:20px;">
                            + New Alarm (Dummy)
                        </div>
                    </div>
                `
            },
            'weather': {
                title: 'Weather',
                render: () => `
                    <div style="text-align:center; padding-top:40px;">
                        <div style="font-size:24px; text-transform:uppercase;">London</div>
                        <div style="font-size:96px; font-weight:100;">18°</div>
                        <div style="font-size:24px;">Mostly Cloudy</div>
                        <div style="margin-top:40px; display:flex; justify-content:space-around;">
                            <div>
                                <div>Mon</div>
                                <div>🌧️ 15°</div>
                            </div>
                             <div>
                                <div>Tue</div>
                                <div>☁️ 17°</div>
                            </div>
                             <div>
                                <div>Wed</div>
                                <div>☀️ 22°</div>
                            </div>
                        </div>
                    </div>
                `
            },
            'phone': {
                title: 'Phone',
                render: () => {
                     setTimeout(() => {
                        let numDisplay = document.getElementById('phone-num');
                        window.phoneInput = (val) => {
                            if(numDisplay.innerText.length < 12) numDisplay.innerText += val;
                        };
                        window.phoneCall = () => {
                            if(numDisplay.innerText.length > 0) {
                                numDisplay.style.color = 'var(--accent-color)';
                                numDisplay.innerText = 'Calling...';
                                setTimeout(() => numDisplay.innerText = '', 2000);
                                setTimeout(() => numDisplay.style.color = 'white', 2500);
                            }
                        };
                    }, 0);
                    return `
                        <div style="display:flex; flex-direction:column; height:100%; justify-content:flex-end; padding-bottom:40px;">
                            <div id="phone-num" style="font-size:40px; text-align:center; margin-bottom:20px; min-height:50px;"></div>
                            <div style="display:grid; grid-template-columns:repeat(3, 1fr); gap:10px; padding:0 30px;">
                                ${['1','2','3','4','5','6','7','8','9','*','0','#'].map(k =>
                                    `<div style="border:2px solid #333; height:60px; display:flex; justify-content:center; align-items:center; font-size:24px; cursor:pointer;" onclick="phoneInput('${k}')">${k}</div>`
                                ).join('')}
                            </div>
                             <div style="display:flex; justify-content:center; margin-top:20px;">
                                <div style="width:200px; height:60px; background:var(--accent-color); display:flex; justify-content:center; align-items:center; font-size:20px; cursor:pointer; border:2px solid white;" onclick="phoneCall()">CALL</div>
                            </div>
                        </div>
                    `;
                }
            },
            'messaging': {
                title: 'Messaging',
                render: () => {
                     setTimeout(() => {
                        window.sendMsg = () => {
                            const inp = document.getElementById('msg-input');
                            const text = inp.value.trim();
                            if(text) {
                                const area = document.getElementById('msg-area');
                                const bubble = document.createElement('div');
                                bubble.style.cssText = "background:var(--accent-color); padding:10px; margin:5px 0 5px auto; max-width:80%; word-break:break-word;";
                                bubble.textContent = text;
                                area.appendChild(bubble);

                                inp.value = '';
                                area.scrollTop = area.scrollHeight;
                                setTimeout(() => {
                                    const reply = document.createElement('div');
                                    reply.style.cssText = "background:#333; padding:10px; margin:5px auto 5px 0; max-width:80%;";
                                    reply.textContent = "OK, cool!";
                                    area.appendChild(reply);
                                    area.scrollTop = area.scrollHeight;
                                }, 1000);
                            }
                        }
                    }, 0);
                    return `
                        <div style="display:flex; flex-direction:column; height:100%;">
                            <div id="msg-area" style="flex:1; overflow-y:auto; padding:10px; display:flex; flex-direction:column;">
                                <div style="background:#333; padding:10px; margin:5px auto 5px 0; max-width:80%;">Hey there!</div>
                            </div>
                            <div style="display:flex; padding:10px; background:#111;">
                                <input id="msg-input" type="text" style="flex:1; padding:10px; border:none;" placeholder="Type a message...">
                                <button style="padding:10px; background:var(--accent-color); border:none; color:white; margin-left:10px; cursor:pointer;" onclick="sendMsg()">Send</button>
                            </div>
                        </div>
                    `;
                }
            },
            'store': {
                title: 'Store',
                render: () => {
                    const fakeApps = [
                        {id: 'flappy', name: 'Flappy Bird', color: '#ffcc00', icon: '🐦'},
                        {id: 'spotify', name: 'Spotify', color: '#1db954', icon: '🎵'},
                        {id: 'whatsapp', name: 'WhatsApp', color: '#25d366', icon: '📞'}
                    ];
                    setTimeout(() => {
                        window.installApp = (id, name, color, icon) => {
                            if(appList.find(a => a.id === id)) {
                                showToast('Error', 'App already installed');
                                return;
                            }
                            showToast('Downloading...', name);
                            setTimeout(() => {
                                appList.push({id, name, icon, color});
                                renderAppList();
                                showToast('Installed', name + ' is ready');
                                // Dummy render function for new apps
                                apps[id] = {
                                    title: name,
                                    render: () => `<div style="display:flex; justify-content:center; align-items:center; height:100%; font-size:24px;">This is a dummy app for ${name}.</div>`
                                };
                            }, 2000);
                        }
                    }, 0);

                    return `
                        <div style="padding:10px;">
                            <h3>Top Free Apps</h3>
                            ${fakeApps.map(a => `
                                <div style="display:flex; align-items:center; margin-bottom:15px; background:#222; padding:10px;">
                                    <div style="width:50px; height:50px; background:${a.color}; display:flex; justify-content:center; align-items:center; font-size:24px; margin-right:15px;">${a.icon}</div>
                                    <div style="flex:1;">
                                        <div style="font-size:18px;">${a.name}</div>
                                        <div style="font-size:12px; color:#aaa;">Free</div>
                                    </div>
                                    <button style="padding:5px 15px; background:transparent; border:2px solid white; color:white; cursor:pointer;" onclick="installApp('${a.id}','${a.name}','${a.color}','${a.icon}')">Get</button>
                                </div>
                            `).join('')}
                        </div>
                    `;
                }
            },
            'camera': {
                title: 'Camera',
                render: () => {
                     // Try to access camera, else simulate
                     setTimeout(() => {
                        const vid = document.getElementById('cam-feed');
                        if(navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
                            navigator.mediaDevices.getUserMedia({ video: true })
                                .then(stream => vid.srcObject = stream)
                                .catch(() => vid.style.background = '#333');
                        }
                     }, 100);
                     return `
                        <div style="height:100%; position:relative; background:#000;">
                            <video id="cam-feed" autoplay playsinline style="width:100%; height:100%; object-fit:cover;"></video>
                            <div style="position:absolute; bottom:20px; width:100%; display:flex; justify-content:center;">
                                <div style="width:60px; height:60px; background:white; border-radius:50%; opacity:0.8; cursor:pointer;" onclick="showToast('Captured','Saved to Photos')"></div>
                            </div>
                        </div>
                     `;
                }
            },
            'music': {
                 title: 'Music',
                 render: () => `
                    <div style="display:flex; flex-direction:column; height:100%; padding:20px; text-align:center;">
                        <div style="width:200px; height:200px; background:#444; margin:20px auto; display:flex; justify-content:center; align-items:center; font-size:64px;">🎵</div>
                        <h2 style="font-weight:300;">Song Title</h2>
                        <h4 style="color:#aaa; font-weight:300;">Artist Name</h4>
                        <div style="flex:1;"></div>
                        <div style="display:flex; justify-content:space-around; align-items:center; margin-bottom:40px;">
                            <div style="font-size:32px;">⏮</div>
                            <div style="font-size:48px;">▶</div>
                            <div style="font-size:32px;">⏭</div>
                        </div>
                    </div>
                 `
            },
            'office': {
                title: 'Office',
                render: () => {
                     return `
                        <div style="padding:10px;">
                            <div style="margin-bottom:20px; font-size:40px; font-weight:100;">places</div>
                            <div style="margin-bottom:10px; padding:15px; background:#222; display:flex; align-items:center;" onclick="showToast('Office', 'Opened OneDrive')">
                                <div style="font-size:24px; margin-right:15px;">☁️</div> OneDrive
                            </div>
                            <div style="margin-bottom:30px; padding:15px; background:#222; display:flex; align-items:center;" onclick="showToast('Office', 'Browsing Phone')">
                                <div style="font-size:24px; margin-right:15px;">📱</div> Phone
                            </div>

                            <div style="margin-bottom:20px; font-size:40px; font-weight:100;">recent</div>
                            <div style="padding:15px; border-bottom:1px solid #333;" onclick="showToast('Word', 'Opening Document...')">
                                <div style="color:#2b579a; font-weight:bold;">W</div> Meeting Notes.docx
                            </div>
                            <div style="padding:15px; border-bottom:1px solid #333;" onclick="showToast('Excel', 'Opening Spreadsheet...')">
                                <div style="color:#217346; font-weight:bold;">E</div> Budget.xlsx
                            </div>
                            <div style="padding:15px; border-bottom:1px solid #333;" onclick="showToast('PowerPoint', 'Opening Presentation...')">
                                <div style="color:#d24726; font-weight:bold;">P</div> Pitch Deck.pptx
                            </div>

                            <div style="position:absolute; bottom:0; left:0; width:100%; display:flex; justify-content:center; padding:10px; background:#222;">
                                <div style="font-size:24px; margin:0 20px;">+</div>
                                <div style="font-size:24px; margin:0 20px;">🔍</div>
                            </div>
                        </div>
                     `;
                }
            },
            'outlook': {
                title: 'Outlook',
                render: () => {
                     const emails = [
                         {from:'Microsoft', subject:'Welcome to your new phone', body:'Get started with these tips...', time:'10:00'},
                         {from:'Boss', subject:'Project Update', body:'Can we meet tomorrow?', time:'09:30'},
                         {from:'Newsletter', subject:'Weekly Digest', body:'Here are the top stories...', time:'Yesterday'}
                     ];
                     return `
                        <div style="height:100%; display:flex; flex-direction:column;">
                            <div style="flex:1; overflow-y:auto;">
                                ${emails.map(e => `
                                    <div style="padding:15px; border-bottom:1px solid #333;">
                                        <div style="display:flex; justify-content:space-between; margin-bottom:5px;">
                                            <span style="font-weight:bold;">${e.from}</span>
                                            <span style="font-size:12px; color:#aaa;">${e.time}</span>
                                        </div>
                                        <div style="color:var(--accent-color); margin-bottom:5px;">${e.subject}</div>
                                        <div style="color:#aaa; font-size:14px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${e.body}</div>
                                    </div>
                                `).join('')}
                            </div>
                            <div style="background:#222; padding:15px; display:flex; justify-content:space-around;">
                                <div onclick="showToast('Outlook','Syncing...')">🔄</div>
                                <div onclick="showToast('Outlook','New Email')">+</div>
                                <div onclick="showToast('Outlook','Search')">🔍</div>
                                <div>...</div>
                            </div>
                        </div>
                     `;
                }
            }
        };

        window.openApp = function(appName) {
            const app = apps[appName];

            // Network Check for Internet Apps
            if(airplaneMode && (appName === 'ie' || appName === 'store' || appName === 'weather')) {
                showToast('No Internet', 'Turn off Airplane Mode.');
                return;
            }

            if (app) {
                appTitle.textContent = app.title;
                appBody.innerHTML = app.render();

                if(appName === 'settings') {
                    setTimeout(updatePinBtn, 0);
                }

                historyStack.push(currentView);
                navigateTo('app-container');
            }
        };

        // --- Interactions & Animations ---
        // Tile Logic (Tilt, Click, Edit)
        let isEditMode = false;
        let pressTimer;

        // Add edit overlays to existing tiles
        document.querySelectorAll('.tile').forEach(tile => {
            if(tile.id === 'btn-to-list') return;
            const overlay = document.createElement('div');
            overlay.className = 'edit-overlay';
            overlay.innerHTML = '✕'; // Unpin
            overlay.onclick = (e) => {
                e.stopPropagation();
                tile.remove();
                exitEditMode();
            };
            tile.appendChild(overlay);

            // Resize handle (bottom right) could be added similarly
        });

        function exitEditMode() {
            isEditMode = false;
            document.querySelectorAll('.tile').forEach(t => {
                t.classList.remove('shake');
                t.style.transform = '';
            });
        }

        document.getElementById('start-screen').addEventListener('click', (e) => {
             if(isEditMode && !e.target.closest('.tile')) {
                 exitEditMode();
             }
        });

        document.querySelectorAll('[data-app]').forEach(el => {
            // Long Press
            el.addEventListener('mousedown', function(e) {
                 if(isEditMode) return;
                 const rect = this.getBoundingClientRect();
                 const centerX = rect.width / 2;
                 const centerY = rect.height / 2;
                 const mouseX = e.clientX - rect.left;
                 const mouseY = e.clientY - rect.top;

                 // Tilt
                 const rotateX = ((mouseY - centerY) / centerY) * 15;
                 const rotateY = -((mouseX - centerX) / centerX) * 15;
                 this.style.transition = 'transform 0.1s ease-out';
                 this.style.transform = `perspective(500px) rotateX(${rotateX}deg) rotateY(${rotateY}deg) scale(0.95)`;

                 pressTimer = setTimeout(() => {
                     isEditMode = true;
                     this.classList.add('shake');
                     document.querySelectorAll('.tile').forEach(t => {
                         if(t.id !== 'btn-to-list') t.classList.add('shake');
                     });
                     // Reset transform from tilt
                     this.style.transform = '';
                 }, 800);
            });

            const resetTile = function() {
                 clearTimeout(pressTimer);
                 if(!isEditMode) {
                    this.style.transition = 'transform 0.3s ease-out';
                    this.style.transform = "perspective(500px) rotateX(0) rotateY(0) scale(1)";
                 }
            };

            el.addEventListener('mouseup', function(e) {
                 clearTimeout(pressTimer);
                 if(!isEditMode) {
                     resetTile.call(this);
                     // Open app if not editing
                     const appName = this.getAttribute('data-app');
                     setTimeout(() => openApp(appName), 100);
                 } else {
                     // In edit mode, clicking tile could rotate size
                     if(this.classList.contains('tile-small')) {
                         this.classList.remove('tile-small'); this.classList.add('tile-wide');
                     } else if (this.classList.contains('tile-wide')) {
                         this.classList.remove('tile-wide'); this.classList.add('tile-large');
                     } else if (this.classList.contains('tile-large')) {
                         this.classList.remove('tile-large'); this.classList.add('tile-small');
                     }
                 }
            });
             el.addEventListener('mouseleave', resetTile);
        });

        // --- App List Logic ---
        // We need a centralised list of apps to render the list dynamically
        const appList = [
            { id: 'about', name: 'About', icon: 'ℹ️', color: '#d80073' },
            { id: 'calendar', name: 'Calendar', icon: '📅', color: 'var(--accent-color)' },
            { id: 'ie', name: 'Internet Explorer', icon: 'e', color: '#0078d7' },
            { id: 'people', name: 'People', icon: '👥', color: 'var(--accent-color)' },
            { id: 'photos', name: 'Photos', icon: '🖼️', color: 'var(--accent-color)' },
            { id: 'settings', name: 'Settings', icon: '⚙️', color: '#666' },
            { id: 'calculator', name: 'Calculator', icon: '🔢', color: '#00a400' },
            { id: 'alarms', name: 'Alarms', icon: '⏰', color: '#da532c' },
            { id: 'weather', name: 'Weather', icon: '☁️', color: '#2d89ef' },
            { id: 'phone', name: 'Phone', icon: '📞', color: '#2d89ef' },
            { id: 'messaging', name: 'Messaging', icon: '💬', color: '#2d89ef' },
            { id: 'store', name: 'Store', icon: '🛍️', color: '#2d89ef' },
            { id: 'camera', name: 'Camera', icon: '📷', color: '#d80073' },
            { id: 'music', name: 'Music', icon: '🎵', color: '#00a400' },
            { id: 'office', name: 'Office', icon: '📄', color: '#d24726' },
            { id: 'outlook', name: 'Outlook', icon: '✉️', color: '#0078d7' },
            { id: 'cortana', name: 'Cortana', icon: '🔵', color: '#0078d7' },
            { id: 'files', name: 'Files', icon: '📁', color: '#e51400' },
            { id: 'maps', name: 'Maps', icon: '🗺️', color: '#7f309d' },
            { id: 'games', name: 'Games', icon: '🎮', color: '#00a400' }
        ];

        function renderAppList() {
            const container = document.getElementById('app-list-content');
            container.innerHTML = '';

            // Sort
            appList.sort((a,b) => a.name.localeCompare(b.name));

            let lastChar = '';
            appList.forEach(app => {
                const char = app.name[0].toUpperCase();
                if(char !== lastChar) {
                    const header = document.createElement('div');
                    header.className = 'list-group-header';
                    header.textContent = char;
                    header.id = 'group-' + char;
                    header.onclick = () => openJumpList();
                    container.appendChild(header);
                    lastChar = char;
                }

                const item = document.createElement('div');
                item.className = 'app-item';
                item.setAttribute('data-app', app.id);
                item.innerHTML = `
                    <div class="app-icon" style="background-color: ${app.color};">${app.icon}</div>
                    <div class="app-name">${app.name}</div>
                `;
                item.onclick = () => openApp(app.id);
                item.oncontextmenu = (e) => {
                    e.preventDefault();
                    showContextMenu(e.clientX, e.clientY, app);
                };
                container.appendChild(item);
            });
        }
        renderAppList();

        // Jump List
        function openJumpList() {
            const jump = document.getElementById('jump-list');
            jump.style.display = 'grid';
            jump.innerHTML = '';

            const alphabet = 'abcdefghijklmnopqrstuvwxyz#'.split('');
            const existingChars = new Set(appList.map(a => a.name[0].toLowerCase()));

            alphabet.forEach(char => {
                const div = document.createElement('div');
                div.className = 'jump-char';
                if(existingChars.has(char)) {
                    div.classList.add('active');
                    div.onclick = () => {
                        jump.style.display = 'none';
                        const target = document.getElementById('group-' + char.toUpperCase());
                        if(target) target.scrollIntoView();
                    };
                }
                div.textContent = char;
                jump.appendChild(div);
            });
        }

        // Context Menu
        function showContextMenu(x, y, app) {
            const menu = document.getElementById('context-menu');
            menu.style.display = 'flex';
            menu.style.left = x + 'px';
            menu.style.top = y + 'px';
            menu.innerHTML = `
                <div class="ctx-item" onclick="pinToStart('${app.id}', '${app.name}', '${app.color}', '${app.icon}')">Pin to Start</div>
                <div class="ctx-item" onclick="document.getElementById('context-menu').style.display='none'">Cancel</div>
            `;
        }

        window.pinToStart = function(id, name, color, icon) {
             document.getElementById('context-menu').style.display = 'none';
             const grid = document.querySelector('.tile-grid');
             // Avoid dupes
             if(document.querySelector(`.tile[data-app="${id}"]`)) return;

             const tile = document.createElement('div');
             tile.className = 'tile tile-small';
             tile.setAttribute('data-app', id);
             tile.style.backgroundColor = color;
             tile.innerHTML = `
                <div class="tile-icon">${icon}</div>
                <span class="tile-label">${name}</span>
             `;
             // Insert before button
             const btn = document.getElementById('btn-to-list');
             grid.insertBefore(tile, btn);

             // Re-bind events (lazy way: just re-run query selector logic logic if function was global,
             // but our event binding code runs once. Need to bind new tile manually)
             bindTileEvents(tile);

             showToast('Pinned', `${name} pinned to Start`);
        };

        function bindTileEvents(el) {
             // Re-implement the logic from before for single element
            // Add edit overlay
            const overlay = document.createElement('div');
            overlay.className = 'edit-overlay';
            overlay.innerHTML = '✕';
            overlay.onclick = (e) => {
                e.stopPropagation();
                el.remove();
                exitEditMode();
            };
            el.appendChild(overlay);

             el.addEventListener('mousedown', function(e) {
                 if(isEditMode) return;
                 const rect = this.getBoundingClientRect();
                 const centerX = rect.width / 2;
                 const centerY = rect.height / 2;
                 const mouseX = e.clientX - rect.left;
                 const mouseY = e.clientY - rect.top;
                 const rotateX = ((mouseY - centerY) / centerY) * 15;
                 const rotateY = -((mouseX - centerX) / centerX) * 15;
                 this.style.transition = 'transform 0.1s ease-out';
                 this.style.transform = `perspective(500px) rotateX(${rotateX}deg) rotateY(${rotateY}deg) scale(0.95)`;

                 // Reuse global pressTimer
                 clearTimeout(pressTimer);
                 pressTimer = setTimeout(() => {
                     isEditMode = true;
                     this.classList.add('shake');
                     document.querySelectorAll('.tile').forEach(t => {
                         if(t.id !== 'btn-to-list') t.classList.add('shake');
                     });
                     this.style.transform = '';
                 }, 800);
            });

            const resetTile = function() {
                 clearTimeout(pressTimer);
                 if(!isEditMode) {
                    this.style.transition = 'transform 0.3s ease-out';
                    this.style.transform = "perspective(500px) rotateX(0) rotateY(0) scale(1)";
                 }
            };

            el.addEventListener('mouseup', function(e) {
                 clearTimeout(pressTimer);
                 if(!isEditMode) {
                     resetTile.call(this);
                     const appName = this.getAttribute('data-app');
                     setTimeout(() => openApp(appName), 100);
                 } else {
                     if(this.classList.contains('tile-small')) {
                         this.classList.remove('tile-small'); this.classList.add('tile-wide');
                     } else if (this.classList.contains('tile-wide')) {
                         this.classList.remove('tile-wide'); this.classList.add('tile-large');
                     } else if (this.classList.contains('tile-large')) {
                         this.classList.remove('tile-large'); this.classList.add('tile-small');
                     }
                 }
            });
             el.addEventListener('mouseleave', resetTile);
        }

        // Search Filter
        document.getElementById('app-search').addEventListener('keyup', (e) => {
            const term = e.target.value.toLowerCase();
            const items = document.querySelectorAll('#app-list-content .app-item');
            const headers = document.querySelectorAll('#app-list-content .list-group-header');

            headers.forEach(h => h.style.display = 'none');

            items.forEach(item => {
                const name = item.querySelector('.app-name').textContent.toLowerCase();
                if (name.includes(term)) {
                    item.style.display = 'flex';
                    let prev = item.previousElementSibling;
                    while(prev && !prev.classList.contains('list-group-header')) {
                        prev = prev.previousElementSibling;
                    }
                    if (prev) prev.style.display = 'flex';
                } else {
                    item.style.display = 'none';
                }
            });
        });

        // Hide context menu on click elsewhere
        document.addEventListener('click', (e) => {
             if(!e.target.closest('#context-menu')) {
                 document.getElementById('context-menu').style.display = 'none';
             }
        });

        // Set Accent
        window.setAccent = function(color) {
            document.documentElement.style.setProperty('--accent-color', color);
            saveSetting('accent', color);
        };

        window.setTheme = function(mode) {
             if(mode === 'light') {
                 document.documentElement.style.setProperty('--bg-color', '#ffffff');
                 document.documentElement.style.setProperty('--text-color', '#000000');
             } else {
                 document.documentElement.style.setProperty('--bg-color', '#000000');
                 document.documentElement.style.setProperty('--text-color', '#ffffff');
             }
             saveSetting('theme', mode);
        };

        window.setLockScreen = function(url) {
            document.getElementById('lock-screen').style.backgroundImage = `linear-gradient(rgba(0,0,0,0.3), rgba(0,0,0,0.3)), url('${url}')`;
            saveSetting('lockImg', url);
            showToast('Settings', 'Lock screen updated');
        };

        window.setStartBackground = function(url) {
            const start = document.getElementById('start-screen');
            start.style.backgroundImage = `url('${url}')`;

            // Make tiles transparent
            document.querySelectorAll('.tile').forEach(t => {
                if(!t.classList.contains('tile-people') && !t.classList.contains('tile-photos') && t.id !== 'btn-to-list') {
                    t.classList.add('transparent');
                }
            });
            saveSetting('startImg', url);
            showToast('Settings', 'Background updated');
        };

        // Init Saved Settings
        if(savedSettings.accent) setAccent(savedSettings.accent);
        if(savedSettings.theme) setTheme(savedSettings.theme);
        if(savedSettings.lockImg) document.getElementById('lock-screen').style.backgroundImage = `linear-gradient(rgba(0,0,0,0.3), rgba(0,0,0,0.3)), url('${savedSettings.lockImg}')`;
        if(savedSettings.startImg) setStartBackground(savedSettings.startImg);

        // Ensure proper init state
        navigateTo('lock-screen');

        // Live Tile: Photos
        let photoIndex = 0;
        function updatePhotoTile() {
            const tile = document.getElementById('live-photos');
            tile.style.backgroundImage = `url(${photoUrls[photoIndex]})`;
            // Simple fade effect could be added but background-image change is instant
            photoIndex = (photoIndex + 1) % photoUrls.length;
        }
        setInterval(updatePhotoTile, 4000);
        updatePhotoTile();

        // Live Tile: People
        const peopleTile = document.getElementById('live-people');
        function populatePeopleTile() {
             peopleTile.innerHTML = '';
             for(let i=0; i<4; i++) {
                 const img = document.createElement('img');
                 img.src = `https://i.pravatar.cc/150?img=${Math.floor(Math.random()*60)}`;
                 img.style.transition = 'transform 0.8s';
                 img.style.backfaceVisibility = 'hidden';
                 peopleTile.appendChild(img);
             }
        }
        populatePeopleTile();

        function animatePeopleTile() {
            const imgs = peopleTile.querySelectorAll('img');
            const randomIdx = Math.floor(Math.random() * imgs.length);
            const img = imgs[randomIdx];

            img.style.transform = 'perspective(400px) rotateY(90deg)';
            setTimeout(() => {
                 img.src = `https://i.pravatar.cc/150?img=${Math.floor(Math.random()*60)}`;
                 img.style.transform = 'perspective(400px) rotateY(0deg)';
            }, 800);
        }
        setInterval(animatePeopleTile, 2500);
