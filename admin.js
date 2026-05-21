/* ============================================
   DeltaConnect - Admin Dashboard Logic
   ============================================ */

const AdminDashboard = {
    init() {
        this.initSidebar();
        this.initSectionNavigation();
        this.loadOverview();
        this.loadAllUsers();
        this.loadDeviceInfo();
        this.initLogout();
    },

    /* ============================================
       Sidebar Navigation
       ============================================ */
    initSidebar() {
        const toggle = document.getElementById('adminSidebarToggle');
        const sidebar = document.querySelector('.admin-sidebar');

        if (toggle && sidebar) {
            toggle.addEventListener('click', () => {
                sidebar.classList.toggle('active');
            });

            // Close sidebar on outside click (mobile)
            document.addEventListener('click', (e) => {
                if (window.innerWidth <= 1023 && 
                    sidebar.classList.contains('active') && 
                    !e.target.closest('.admin-sidebar') && 
                    !e.target.closest('.admin-sidebar-toggle')) {
                    sidebar.classList.remove('active');
                }
            });
        }
    },

    initSectionNavigation() {
        document.querySelectorAll('.admin-menu-item').forEach(item => {
            item.addEventListener('click', (e) => {
                e.preventDefault();
                const section = item.dataset.section;
                this.navigateToSection(section);

                // Update menu active state
                document.querySelectorAll('.admin-menu-item').forEach(m => m.classList.remove('active'));
                item.classList.add('active');

                // Close mobile sidebar
                const sidebar = document.querySelector('.admin-sidebar');
                if (sidebar && window.innerWidth <= 1023) {
                    sidebar.classList.remove('active');
                }
            });
        });

        // View all links that navigate to sections
        document.querySelectorAll('[data-section]').forEach(link => {
            if (link.classList.contains('admin-menu-item')) return;
            link.addEventListener('click', (e) => {
                e.preventDefault();
                const section = link.dataset.section;
                this.navigateToSection(section);
            });
        });
    },

    navigateToSection(section) {
        // Hide all sections
        document.querySelectorAll('.admin-section').forEach(s => s.classList.remove('active'));
        
        // Show target section
        const targetSection = document.getElementById('section-' + section);
        if (targetSection) {
            targetSection.classList.add('active');
        }

        // Update page title
        const titles = {
            overview: 'Dashboard Overview',
            users: 'All Users',
            search: 'Advanced Search',
            reports: 'User Reports',
            analytics: 'Analytics',
            devices: 'Device Information',
            activity: 'Activity Log',
            settings: 'Settings'
        };

        const titleEl = document.getElementById('adminPageTitle');
        if (titleEl) {
            titleEl.textContent = titles[section] || 'Dashboard';
        }

        // Load section-specific data
        if (section === 'overview') this.loadOverview();
        if (section === 'users') this.loadAllUsers();
        if (section === 'devices') this.loadDeviceInfo();
        if (section === 'analytics') this.loadAnalytics();
    },

    /* ============================================
       Overview Section
       ============================================ */
    loadOverview() {
        const stats = UserStorage.getStats();

        // Animate counters
        this.animateCounter('totalUsers', stats.total);
        this.animateCounter('activeUsers', stats.onlineToday);
        this.animateCounter('totalMatches', stats.totalMatches);

        // Load recent users table
        const recentTable = document.getElementById('recentUsersTable');
        if (recentTable) {
            const users = UserStorage.getAll().slice(-5).reverse();
            recentTable.innerHTML = users.map(user => {
                const initials = user.firstName[0] + user.lastName[0];
                const gradients = [
                    'linear-gradient(135deg, #667eea, #764ba2)',
                    'linear-gradient(135deg, #f093fb, #f5576c)',
                    'linear-gradient(135deg, #4facfe, #00f2fe)',
                    'linear-gradient(135deg, #43e97b, #38f9d7)',
                    'linear-gradient(135deg, #ffd93d, #ff6b6b)'
                ];
                const gradient = gradients[Math.abs(user.firstName.charCodeAt(0)) % gradients.length];

                return `
                    <tr>
                        <td>
                            <div class="user-cell">
                                <div class="table-avatar" style="background:${gradient};">${initials}</div>
                                <div><strong>${user.firstName} ${user.lastName}</strong><span>${user.email}</span></div>
                            </div>
                        </td>
                        <td>${user.email}</td>
                        <td>${user.location}</td>
                        <td><i class="fas fa-${user.device?.type === 'mobile' ? 'mobile-screen' : user.device?.type === 'tablet' ? 'tablet-screen-button' : 'desktop'}"></i> ${user.device?.type || 'desktop'}</td>
                        <td><span class="status-badge ${user.status}">${user.status}</span></td>
                        <td>${user.joinDate}</td>
                        <td>
                            <div class="action-btns">
                                <button class="action-btn view" title="View" onclick="AdminDashboard.viewUser('${user.email}')"><i class="fas fa-eye"></i></button>
                                <button class="action-btn block" title="${user.status === 'blocked' ? 'Unblock' : 'Block'}" onclick="AdminDashboard.toggleBlockUser('${user.email}')"><i class="fas fa-${user.status === 'blocked' ? 'unlock' : 'ban'}"></i></button>
                            </div>
                        </td>
                    </tr>
                `;
            }).join('');
        }

        // Draw simple charts
        this.drawUserGrowthChart();
        this.drawDeviceChart();
    },

    /* ============================================
       Users Section
       ============================================ */
    loadAllUsers() {
        const users = UserStorage.getAll();
        this.renderUsersTable(users);
    },

    renderUsersTable(users) {
        const table = document.getElementById('allUsersTable');
        if (!table) return;

        table.innerHTML = users.map(user => {
            const initials = user.firstName[0] + user.lastName[0];
            const gradients = [
                'linear-gradient(135deg, #667eea, #764ba2)',
                'linear-gradient(135deg, #f093fb, #f5576c)',
                'linear-gradient(135deg, #4facfe, #00f2fe)',
                'linear-gradient(135deg, #43e97b, #38f9d7)',
                'linear-gradient(135deg, #ffd93d, #ff6b6b)'
            ];
            const gradient = gradients[Math.abs(user.firstName.charCodeAt(0)) % gradients.length];

            return `
                <tr>
                    <td><input type="checkbox" class="user-checkbox" data-email="${user.email}"></td>
                    <td>
                        <div class="user-cell">
                            <div class="table-avatar" style="background:${gradient};">${initials}</div>
                            <div><strong>${user.firstName} ${user.lastName}</strong><span>${user.email}</span></div>
                        </div>
                    </td>
                    <td>${user.email}</td>
                    <td>${user.gender}</td>
                    <td>${user.location}</td>
                    <td><i class="fas fa-${user.device?.type === 'mobile' ? 'mobile-screen' : user.device?.type === 'tablet' ? 'tablet-screen-button' : 'desktop'}"></i> ${user.device?.type || 'desktop'}</td>
                    <td>${user.device?.browser || 'Chrome'}</td>
                    <td><span class="status-badge ${user.status}">${user.status}</span></td>
                    <td>${SearchEngine.formatTimeAgo(user.lastActive)}</td>
                    <td>
                        <div class="action-btns">
                            <button class="action-btn view" title="View" onclick="AdminDashboard.viewUser('${user.email}')"><i class="fas fa-eye"></i></button>
                            <button class="action-btn warn" title="Warn" onclick="AdminDashboard.warnUser('${user.email}')"><i class="fas fa-exclamation-triangle"></i></button>
                            <button class="action-btn block" title="${user.status === 'blocked' ? 'Unblock' : 'Block'}" onclick="AdminDashboard.toggleBlockUser('${user.email}')"><i class="fas fa-${user.status === 'blocked' ? 'unlock' : 'ban'}"></i></button>
                        </div>
                    </td>
                </tr>
            `;
        }).join('');

        // Select all checkbox
        const selectAll = document.getElementById('selectAllUsers');
        if (selectAll) {
            selectAll.onchange = function() {
                document.querySelectorAll('.user-checkbox').forEach(cb => cb.checked = this.checked);
            };
        }
    },

    /* ============================================
       User Actions
       ============================================ */
    viewUser(email) {
        const user = UserStorage.getByEmail(email);
        if (!user) return;

        const modal = document.getElementById('userDetailModal');
        const content = document.getElementById('userDetailContent');
        const actionBtn = document.getElementById('modalActionBtn');

        if (!modal || !content) return;

        const initials = user.firstName[0] + user.lastName[0];
        const age = UserStorage.calculateAge(user.dob);
        const isOnline = Date.now() - user.lastActive < 300000;
        const devices = SessionManager.getUserDevices(email);

        content.innerHTML = `
            <div style="text-align:center;margin-bottom:24px;">
                <div style="width:80px;height:80px;border-radius:50%;background:var(--gradient-primary);display:flex;align-items:center;justify-content:center;color:white;font-size:2rem;font-weight:700;margin:0 auto 12px;">${initials}</div>
                <h3 style="margin-bottom:4px;">${user.firstName} ${user.lastName}</h3>
                <p style="color:var(--gray-500);">${user.location}</p>
                <span class="status-badge ${user.status}" style="margin-top:8px;">${user.status}</span>
                ${isOnline ? '<span style="margin-left:8px;color:var(--success);font-size:0.85rem;"><i class="fas fa-circle" style="font-size:8px;"></i> Online</span>' : ''}
            </div>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:16px;margin-bottom:24px;">
                <div style="padding:12px;background:var(--gray-50);border-radius:8px;">
                    <strong style="display:block;font-size:0.8rem;color:var(--gray-400);">Email</strong>
                    <span style="font-size:0.9rem;">${user.email}</span>
                </div>
                <div style="padding:12px;background:var(--gray-50);border-radius:8px;">
                    <strong style="display:block;font-size:0.8rem;color:var(--gray-400);">Age</strong>
                    <span style="font-size:0.9rem;">${age || 'N/A'} years</span>
                </div>
                <div style="padding:12px;background:var(--gray-50);border-radius:8px;">
                    <strong style="display:block;font-size:0.8rem;color:var(--gray-400);">Gender</strong>
                    <span style="font-size:0.9rem;text-transform:capitalize;">${user.gender || 'N/A'}</span>
                </div>
                <div style="padding:12px;background:var(--gray-50);border-radius:8px;">
                    <strong style="display:block;font-size:0.8rem;color:var(--gray-400);">Looking For</strong>
                    <span style="font-size:0.9rem;text-transform:capitalize;">${user.lookingFor || 'N/A'}</span>
                </div>
                <div style="padding:12px;background:var(--gray-50);border-radius:8px;">
                    <strong style="display:block;font-size:0.8rem;color:var(--gray-400);">Device</strong>
                    <span style="font-size:0.9rem;text-transform:capitalize;"><i class="fas fa-${user.device?.type === 'mobile' ? 'mobile-screen' : user.device?.type === 'tablet' ? 'tablet-screen-button' : 'desktop'}"></i> ${user.device?.type || 'desktop'} · ${user.device?.browser || 'Chrome'}</span>
                </div>
                <div style="padding:12px;background:var(--gray-50);border-radius:8px;">
                    <strong style="display:block;font-size:0.8rem;color:var(--gray-400);">Cookie ID</strong>
                    <span style="font-size:0.75rem;font-family:monospace;">${user.cookieId || 'N/A'}</span>
                </div>
                <div style="padding:12px;background:var(--gray-50);border-radius:8px;">
                    <strong style="display:block;font-size:0.8rem;color:var(--gray-400);">Join Date</strong>
                    <span style="font-size:0.9rem;">${user.joinDate}</span>
                </div>
                <div style="padding:12px;background:var(--gray-50);border-radius:8px;">
                    <strong style="display:block;font-size:0.8rem;color:var(--gray-400);">Last Active</strong>
                    <span style="font-size:0.9rem;">${SearchEngine.formatTimeAgo(user.lastActive)}</span>
                </div>
            </div>
            ${user.bio ? `<div style="padding:12px;background:var(--gray-50);border-radius:8px;margin-bottom:16px;"><strong style="display:block;font-size:0.8rem;color:var(--gray-400);margin-bottom:4px;">Bio</strong><span style="font-size:0.9rem;">${user.bio}</span></div>` : ''}
            <div style="margin-bottom:16px;">
                <strong style="display:block;font-size:0.8rem;color:var(--gray-400);margin-bottom:8px;">Interests</strong>
                <div style="display:flex;gap:6px;flex-wrap:wrap;">
                    ${user.interests.map(i => `<span style="padding:4px 10px;background:rgba(102,126,234,0.1);border-radius:20px;font-size:0.8rem;color:var(--primary);">${i}</span>`).join('')}
                </div>
            </div>
            <div>
                <strong style="display:block;font-size:0.8rem;color:var(--gray-400);margin-bottom:8px;">Devices Used</strong>
                ${devices.length > 0 ? devices.map(d => `
                    <div style="display:flex;align-items:center;gap:8px;padding:8px;background:var(--gray-50);border-radius:8px;margin-bottom:4px;">
                        <i class="fas fa-${d.type === 'mobile' ? 'mobile-screen' : d.type === 'tablet' ? 'tablet-screen-button' : 'desktop'}"></i>
                        <span style="font-size:0.85rem;">${d.type} · ${d.browser} · ${d.os}</span>
                        <span style="margin-left:auto;font-size:0.75rem;color:var(--gray-400);">${d.screenWidth}x${d.screenHeight}</span>
                    </div>
                `).join('') : '<p style="font-size:0.85rem;color:var(--gray-400);">No device data available.</p>'}
            </div>
        `;

        // Set action button
        if (actionBtn) {
            const isBlocked = user.status === 'blocked';
            actionBtn.textContent = isBlocked ? 'Unblock User' : 'Block User';
            actionBtn.style.background = isBlocked ? 'var(--gradient-success)' : 'var(--gradient-secondary)';
            actionBtn.onclick = () => {
                this.toggleBlockUser(email);
                closeUserDetail();
            };
        }

        modal.classList.add('active');
    },

    toggleBlockUser(email) {
        const user = UserStorage.toggleBlock(email);
        if (user) {
            // Refresh the current table
            const activeSection = document.querySelector('.admin-section.active');
            if (activeSection) {
                const sectionId = activeSection.id.replace('section-', '');
                if (sectionId === 'overview') this.loadOverview();
                if (sectionId === 'users') this.loadAllUsers();
            }
            this.showToast(`${user.firstName} ${user.lastName} has been ${user.status === 'blocked' ? 'blocked' : 'unblocked'}.`, user.status === 'blocked' ? 'warning' : 'success');
        }
    },

    warnUser(email) {
        const user = UserStorage.getByEmail(email);
        if (user) {
            this.showToast(`Warning sent to ${user.firstName} ${user.lastName}.`, 'warning');
        }
    },

    /* ============================================
       Device Info
       ============================================ */
    loadDeviceInfo() {
        const stats = UserStorage.getStats();

        this.animateCounter('mobileCount', stats.mobile);
        this.animateCounter('tabletCount', stats.tablet);
        this.animateCounter('desktopCount', stats.desktop);

        // Device table
        const table = document.getElementById('deviceTable');
        if (table) {
            const users = UserStorage.getAll();
            table.innerHTML = users.map(user => {
                const initials = user.firstName[0] + user.lastName[0];
                const gradients = [
                    'linear-gradient(135deg, #667eea, #764ba2)',
                    'linear-gradient(135deg, #f093fb, #f5576c)',
                    'linear-gradient(135deg, #4facfe, #00f2fe)',
                    'linear-gradient(135deg, #43e97b, #38f9d7)',
                    'linear-gradient(135deg, #ffd93d, #ff6b6b)'
                ];
                const gradient = gradients[Math.abs(user.firstName.charCodeAt(0)) % gradients.length];

                return `
                    <tr>
                        <td>
                            <div class="user-cell">
                                <div class="table-avatar" style="background:${gradient};">${initials}</div>
                                <div><strong>${user.firstName} ${user.lastName}</strong></div>
                            </div>
                        </td>
                        <td><i class="fas fa-${user.device?.type === 'mobile' ? 'mobile-screen' : user.device?.type === 'tablet' ? 'tablet-screen-button' : 'desktop'}"></i> ${user.device?.type || 'desktop'}</td>
                        <td>${user.device?.browser || 'Chrome'}</td>
                        <td>${user.device?.os || 'Unknown'}</td>
                        <td>${user.device?.screenWidth || '?'}x${user.device?.screenHeight || '?'}</td>
                        <td style="font-family:monospace;font-size:0.75rem;">${user.cookieId || 'N/A'}</td>
                        <td>${SearchEngine.formatTimeAgo(user.lastActive)}</td>
                    </tr>
                `;
            }).join('');
        }
    },

    /* ============================================
       Analytics
       ============================================ */
    loadAnalytics() {
        this.drawRegistrationsChart();
        this.drawMatchStatsChart();
        this.drawBrowserChart();
        this.drawAgeChart();
    },

    /* ============================================
       Chart Drawing (Canvas-based, no external lib)
       ============================================ */
    drawUserGrowthChart() {
        const canvas = document.getElementById('userGrowthChart');
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        const rect = canvas.parentElement.getBoundingClientRect();
        canvas.width = rect.width;
        canvas.height = rect.height;

        const data = [12, 19, 25, 32, 40, 55, 68];
        const labels = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
        this.drawLineChart(ctx, canvas, data, labels, '#667eea', '#764ba2');
    },

    drawDeviceChart() {
        const canvas = document.getElementById('deviceChart');
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        const rect = canvas.parentElement.getBoundingClientRect();
        canvas.width = rect.width;
        canvas.height = rect.height;

        const stats = UserStorage.getStats();
        const data = [stats.mobile, stats.tablet, stats.desktop];
        const labels = ['Mobile', 'Tablet', 'Desktop'];
        const colors = ['#667eea', '#f093fb', '#4facfe'];
        this.drawPieChart(ctx, canvas, data, labels, colors);
    },

    drawRegistrationsChart() {
        const canvas = document.getElementById('registrationsChart');
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        const rect = canvas.parentElement.getBoundingClientRect();
        canvas.width = rect.width;
        canvas.height = rect.height;

        const data = [5, 8, 12, 15, 20, 18, 25];
        const labels = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul'];
        this.drawBarChart(ctx, canvas, data, labels, '#667eea');
    },

    drawMatchStatsChart() {
        const canvas = document.getElementById('matchStatsChart');
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        const rect = canvas.parentElement.getBoundingClientRect();
        canvas.width = rect.width;
        canvas.height = rect.height;

        const data = [30, 45, 60, 55, 80, 70, 95];
        const labels = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul'];
        this.drawLineChart(ctx, canvas, data, labels, '#f5576c', '#f093fb');
    },

    drawBrowserChart() {
        const canvas = document.getElementById('browserChart');
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        const rect = canvas.parentElement.getBoundingClientRect();
        canvas.width = rect.width;
        canvas.height = rect.height;

        const data = [5, 2, 1, 1];
        const labels = ['Chrome', 'Safari', 'Firefox', 'Edge'];
        const colors = ['#667eea', '#4facfe', '#ffd93d', '#43e97b'];
        this.drawPieChart(ctx, canvas, data, labels, colors);
    },

    drawAgeChart() {
        const canvas = document.getElementById('ageChart');
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        const rect = canvas.parentElement.getBoundingClientRect();
        canvas.width = rect.width;
        canvas.height = rect.height;

        const data = [2, 4, 3, 1];
        const labels = ['18-24', '25-34', '35-44', '45+'];
        this.drawBarChart(ctx, canvas, data, labels, '#f093fb');
    },

    /* Chart Primitives */
    drawLineChart(ctx, canvas, data, labels, color1, color2) {
        const w = canvas.width;
        const h = canvas.height;
        const padding = 40;
        const maxVal = Math.max(...data) * 1.2;

        ctx.clearRect(0, 0, w, h);

        // Grid lines
        ctx.strokeStyle = '#f0f0f8';
        ctx.lineWidth = 1;
        for (let i = 0; i <= 5; i++) {
            const y = padding + (h - 2 * padding) * (i / 5);
            ctx.beginPath();
            ctx.moveTo(padding, y);
            ctx.lineTo(w - padding, y);
            ctx.stroke();
        }

        // Labels
        ctx.fillStyle = '#9e9ebc';
        ctx.font = '11px Poppins, sans-serif';
        ctx.textAlign = 'center';
        const stepX = (w - 2 * padding) / (data.length - 1);
        data.forEach((_, i) => {
            ctx.fillText(labels[i], padding + i * stepX, h - 10);
        });

        // Line
        const gradient = ctx.createLinearGradient(0, 0, w, 0);
        gradient.addColorStop(0, color1);
        gradient.addColorStop(1, color2);

        ctx.strokeStyle = gradient;
        ctx.lineWidth = 3;
        ctx.lineJoin = 'round';
        ctx.beginPath();

        const points = data.map((val, i) => ({
            x: padding + i * stepX,
            y: padding + (h - 2 * padding) * (1 - val / maxVal)
        }));

        // Smooth curve
        ctx.moveTo(points[0].x, points[0].y);
        for (let i = 1; i < points.length; i++) {
            const cp1x = (points[i - 1].x + points[i].x) / 2;
            const cp1y = points[i - 1].y;
            const cp2x = (points[i - 1].x + points[i].x) / 2;
            const cp2y = points[i].y;
            ctx.bezierCurveTo(cp1x, cp1y, cp2x, cp2y, points[i].x, points[i].y);
        }
        ctx.stroke();

        // Fill area
        const fillGradient = ctx.createLinearGradient(0, padding, 0, h - padding);
        fillGradient.addColorStop(0, color1 + '30');
        fillGradient.addColorStop(1, color1 + '00');

        ctx.lineTo(points[points.length - 1].x, h - padding);
        ctx.lineTo(points[0].x, h - padding);
        ctx.closePath();
        ctx.fillStyle = fillGradient;
        ctx.fill();

        // Dots
        points.forEach(p => {
            ctx.beginPath();
            ctx.arc(p.x, p.y, 5, 0, Math.PI * 2);
            ctx.fillStyle = 'white';
            ctx.fill();
            ctx.strokeStyle = color1;
            ctx.lineWidth = 2;
            ctx.stroke();
        });
    },

    drawBarChart(ctx, canvas, data, labels, color) {
        const w = canvas.width;
        const h = canvas.height;
        const padding = 40;
        const maxVal = Math.max(...data) * 1.2;
        const barWidth = (w - 2 * padding) / data.length * 0.6;
        const gap = (w - 2 * padding) / data.length;

        ctx.clearRect(0, 0, w, h);

        // Grid lines
        ctx.strokeStyle = '#f0f0f8';
        ctx.lineWidth = 1;
        for (let i = 0; i <= 5; i++) {
            const y = padding + (h - 2 * padding) * (i / 5);
            ctx.beginPath();
            ctx.moveTo(padding, y);
            ctx.lineTo(w - padding, y);
            ctx.stroke();
        }

        // Bars
        data.forEach((val, i) => {
            const barH = (h - 2 * padding) * (val / maxVal);
            const x = padding + i * gap + (gap - barWidth) / 2;
            const y = h - padding - barH;

            const gradient = ctx.createLinearGradient(x, y, x, h - padding);
            gradient.addColorStop(0, color);
            gradient.addColorStop(1, color + '60');

            ctx.fillStyle = gradient;
            ctx.beginPath();
            ctx.roundRect(x, y, barWidth, barH, [6, 6, 0, 0]);
            ctx.fill();

            // Label
            ctx.fillStyle = '#9e9ebc';
            ctx.font = '11px Poppins, sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText(labels[i], x + barWidth / 2, h - 10);

            // Value
            ctx.fillStyle = color;
            ctx.font = 'bold 12px Poppins, sans-serif';
            ctx.fillText(val, x + barWidth / 2, y - 8);
        });
    },

    drawPieChart(ctx, canvas, data, labels, colors) {
        const w = canvas.width;
        const h = canvas.height;
        const centerX = w / 2;
        const centerY = h / 2 - 10;
        const radius = Math.min(w, h) / 2 - 60;
        const total = data.reduce((a, b) => a + b, 0);

        ctx.clearRect(0, 0, w, h);

        let startAngle = -Math.PI / 2;

        data.forEach((val, i) => {
            const sliceAngle = (val / total) * Math.PI * 2;
            const endAngle = startAngle + sliceAngle;

            ctx.beginPath();
            ctx.moveTo(centerX, centerY);
            ctx.arc(centerX, centerY, radius, startAngle, endAngle);
            ctx.closePath();
            ctx.fillStyle = colors[i];
            ctx.fill();

            // Label
            const midAngle = startAngle + sliceAngle / 2;
            const labelX = centerX + (radius + 30) * Math.cos(midAngle);
            const labelY = centerY + (radius + 30) * Math.sin(midAngle);

            ctx.fillStyle = '#555';
            ctx.font = '11px Poppins, sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText(labels[i], labelX, labelY);

            // Percentage
            const percent = Math.round((val / total) * 100);
            ctx.fillStyle = colors[i];
            ctx.font = 'bold 11px Poppins, sans-serif';
            ctx.fillText(percent + '%', labelX, labelY + 14);

            startAngle = endAngle;
        });

        // Center circle (donut)
        ctx.beginPath();
        ctx.arc(centerX, centerY, radius * 0.55, 0, Math.PI * 2);
        ctx.fillStyle = 'white';
        ctx.fill();

        // Center text
        ctx.fillStyle = '#1a1a2e';
        ctx.font = 'bold 20px Poppins, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(total, centerX, centerY + 2);
        ctx.font = '11px Poppins, sans-serif';
        ctx.fillStyle = '#9e9ebc';
        ctx.fillText('Total', centerX, centerY + 18);
    },

    /* ============================================
       Utilities
       ============================================ */
    animateCounter(id, target) {
        const el = document.getElementById(id);
        if (!el) return;
        
        let current = 0;
        const duration = 1500;
        const step = target / (duration / 16);

        const animate = () => {
            current += step;
            if (current >= target) {
                el.textContent = target.toLocaleString();
                return;
            }
            el.textContent = Math.floor(current).toLocaleString();
            requestAnimationFrame(animate);
        };

        animate();
    },

    showToast(message, type = 'info') {
        const toast = document.createElement('div');
        toast.style.cssText = `
            position: fixed;
            top: 24px;
            right: 24px;
            padding: 14px 24px;
            border-radius: 12px;
            color: white;
            font-weight: 600;
            font-size: 0.9rem;
            z-index: 9999;
            animation: slideInRight 0.3s ease;
            box-shadow: 0 8px 30px rgba(0,0,0,0.15);
            max-width: 360px;
        `;

        const bgColors = {
            success: 'linear-gradient(135deg, #43e97b, #38f9d7)',
            warning: 'linear-gradient(135deg, #ffd93d, #ff6b6b)',
            error: 'linear-gradient(135deg, #f5576c, #ff6b9d)',
            info: 'linear-gradient(135deg, #667eea, #764ba2)'
        };

        toast.style.background = bgColors[type] || bgColors.info;
        toast.innerHTML = `<i class="fas fa-${type === 'success' ? 'check-circle' : type === 'warning' ? 'exclamation-triangle' : type === 'error' ? 'times-circle' : 'info-circle'}"></i> ${message}`;

        document.body.appendChild(toast);

        setTimeout(() => {
            toast.style.animation = 'fadeIn 0.3s ease reverse';
            setTimeout(() => toast.remove(), 300);
        }, 3000);
    },

    initLogout() {
        const logoutBtn = document.getElementById('adminLogout');
        if (logoutBtn) {
            logoutBtn.addEventListener('click', (e) => {
                e.preventDefault();
                SessionManager.endSession();
                window.location.href = 'login.html';
            });
        }
    }
};

/* Close User Detail Modal */
function closeUserDetail() {
    const modal = document.getElementById('userDetailModal');
    if (modal) modal.classList.remove('active');
}

// Initialize when DOM ready
document.addEventListener('DOMContentLoaded', () => {
    if (document.querySelector('.admin-page')) {
        AdminDashboard.init();
    }
});
