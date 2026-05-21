/* ============================================
   DeltaConnect - Live People Search
   ============================================ */

const SearchEngine = {
    searchTimeout: null,
    socket: null,
    RELATION_KEY: 'delta_relationship_actions',

    init() {
        this.initSocket();
        this.initGlobalSearch();
        this.initAdvancedSearch();
        this.initPeopleDirectoryLinks();
        this.initAdminSearch();
    },

    initSocket() {
        if (typeof io === 'undefined') {
            this.loadSocketClient();
            return;
        }

        /* Connect to the Node.js server (cross-origin for Render/Railway/Koyeb) */
        const apiOrigin = this.getApiOrigins()[0] || '';
        this.socket = io(apiOrigin || undefined, {
            transports: ['websocket', 'polling'],
            withCredentials: true
        });

        const session = SessionManager.getSession();
        if (session?.email) this.socket.emit('join', session.email);

        this.socket.on('connect', () => {
            console.log('🔗 Socket.IO connected to', apiOrigin || 'same origin');
            if (session?.email) this.socket.emit('join', session.email);
        });

        this.socket.on('connect_error', (err) => {
            console.warn('❌ Socket.IO connection error:', err.message);
        });

        this.socket.on('friendRequestReceived', () => this.showToast('New friend request received.'));
        this.socket.on('followAdded', () => this.showToast('You have a new follower.'));
        this.socket.on('likeCountUpdated', () => this.showToast('Someone liked your profile.'));
    },

    loadSocketClient() {
        const socketOrigin = this.getApiOrigins()[0] || '';
        if (!socketOrigin) {
            console.warn('Socket.IO client unavailable — no API origin configured.');
            return;
        }
        const script = document.createElement('script');
        script.src = `${socketOrigin}/socket.io/socket.io.js`;
        script.async = true;
        script.onload = () => this.initSocket();
        script.onerror = () => console.warn('Socket.IO client unavailable for live updates.');
        document.head.appendChild(script);
    },

    initGlobalSearch() {
        const input = document.getElementById('globalSearch');
        const results = document.getElementById('searchResults');
        const filtersToggle = document.getElementById('searchFiltersToggle');
        const searchPanel = document.getElementById('advancedSearchPanel');
        const closePanel = document.getElementById('closeSearchPanel');

        if (!input) return;

        input.addEventListener('input', () => {
            clearTimeout(this.searchTimeout);
            this.searchTimeout = setTimeout(() => {
                const query = input.value.trim();
                if (query.length < 2) {
                    results?.classList.remove('active');
                    return;
                }
                this.performGlobalSearch(query, results);
            }, 220);
        });

        input.addEventListener('focus', () => {
            if (input.value.trim().length >= 2) this.performGlobalSearch(input.value.trim(), results);
        });

        document.addEventListener('click', (e) => {
            if (results && !e.target.closest('.search-bar')) results.classList.remove('active');
        });

        filtersToggle?.addEventListener('click', (e) => {
            e.stopPropagation();
            searchPanel?.classList.toggle('active');
        });

        closePanel?.addEventListener('click', () => searchPanel?.classList.remove('active'));
    },

    async performGlobalSearch(query, resultsEl) {
        if (!resultsEl) return;

        resultsEl.innerHTML = this.createStateRow('Searching people...', 'fa-circle-notch fa-spin');
        resultsEl.classList.add('active');

        try {
            const users = await this.searchPeople({ query, limit: 8 });
            this.renderGlobalResults(users, resultsEl, query);
        } catch (error) {
            console.error('Search error:', error);
            resultsEl.innerHTML = this.createStateRow('Search is unavailable right now.', 'fa-triangle-exclamation');
        }
    },

    async searchPeople({ query = '', limit = 24, filters = {} } = {}) {
        const apiUsers = await this.fetchApiUsers(query, limit, filters);
        const localUsers = this.searchLocalUsers(query, filters);
        const merged = this.mergeUsers([...apiUsers, ...localUsers]);
        const currentEmail = SessionManager.getSession()?.email;

        return merged
            .filter(user => user.email !== currentEmail)
            .filter(user => user.status !== 'blocked')
            .slice(0, limit);
    },

    async fetchApiUsers(query, limit, filters = {}) {
        if (!query && !Object.values(filters).some(Boolean)) return [];

        const params = new URLSearchParams();
        params.set('q', query || filters.name || filters.location || filters.interests || '');
        params.set('limit', String(limit));

        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 1200);

        try {
            const response = await this.apiFetch(`/api/search?${params.toString()}`, { signal: controller.signal });
            if (!response.ok) return [];
            const users = await response.json();
            return users.map(user => this.normalizeUser(user));
        } catch {
            return [];
        } finally {
            clearTimeout(timeout);
        }
    },

    searchLocalUsers(query, filters = {}) {
        const localFilters = { ...filters };
        if (query) localFilters.name = query;

        let users = UserStorage.search(localFilters);

        if (query) {
            const q = query.toLowerCase();
            users = users.filter(user => {
                const haystack = [
                    user.firstName,
                    user.lastName,
                    user.email,
                    user.location,
                    user.bio,
                    user.lookingFor,
                    ...(user.interests || [])
                ].join(' ').toLowerCase();
                return haystack.includes(q);
            });
        }

        return users.map(user => this.normalizeUser(user));
    },

    mergeUsers(users) {
        const seen = new Map();
        users.forEach(user => {
            const key = user.email || user.id;
            if (key && !seen.has(key)) seen.set(key, user);
        });
        return Array.from(seen.values());
    },

    normalizeUser(user) {
        return {
            id: user.id || user.email,
            firstName: user.firstName || user.first_name || 'User',
            lastName: user.lastName || user.last_name || '',
            email: user.email || '',
            location: user.location || 'Unknown location',
            bio: user.bio || '',
            dob: user.dob || '',
            gender: user.gender || '',
            lookingFor: user.lookingFor || user.looking_for || '',
            interests: Array.isArray(user.interests) ? user.interests : [],
            lastActive: Number(user.lastActive || user.last_active || Date.now() - 7200000),
            device: user.device || { type: user.device_type || 'desktop' },
            status: user.status || 'active',
            posts: Number(user.posts || 0),
            friends: Number(user.friends || 0),
            likes: Number(user.likes || 0)
        };
    },

    renderGlobalResults(users, resultsEl, query) {
        if (users.length === 0) {
            resultsEl.innerHTML = this.createStateRow(`No people found for "${this.escapeHtml(query)}".`, 'fa-user-slash');
            return;
        }

        resultsEl.innerHTML = `
            <div class="search-result-heading">
                <span>People</span>
                <button type="button" onclick="SearchEngine.showPeopleDirectory('${this.escapeAttr(query)}')">View all</button>
            </div>
            ${users.map(user => this.createSearchResult(user)).join('')}
        `;
    },

    createSearchResult(user) {
        const initials = this.getInitials(user);
        const age = UserStorage.calculateAge(user.dob);
        const isOnline = Date.now() - user.lastActive < 300000;
        const relation = this.getRelationship(user.id);

        return `
            <div class="search-result-item live-search-person">
                <div class="search-result-avatar" style="background:${this.getGradient(user)};">${initials}</div>
                <div class="search-result-info" onclick="SearchEngine.viewUserProfile('${this.escapeAttr(user.email)}')">
                    <strong>${this.escapeHtml(user.firstName)} ${this.escapeHtml(user.lastName)} ${isOnline ? '<i class="fas fa-circle online-dot-inline"></i>' : ''}</strong>
                    <span>${this.escapeHtml(user.location)}${age ? ' - ' + age + ' yrs' : ''} - ${this.escapeHtml(user.device?.type || 'desktop')}</span>
                </div>
                <div class="search-result-actions">
                    <button type="button" title="Add friend" onclick="SearchEngine.addFriend('${this.escapeAttr(user.id)}', this)">
                        <i class="fas ${relation.friend ? 'fa-check' : 'fa-user-plus'}"></i>
                    </button>
                    <button type="button" title="Follow" onclick="SearchEngine.followUser('${this.escapeAttr(user.id)}', this)">
                        <i class="fas ${relation.follow ? 'fa-check' : 'fa-rss'}"></i>
                    </button>
                    <button type="button" title="Like" onclick="SearchEngine.likeUser('${this.escapeAttr(user.id)}', this)">
                        <i class="fas ${relation.like ? 'fa-heart' : 'fa-heart'}"></i>
                    </button>
                </div>
            </div>
        `;
    },

    initAdvancedSearch() {
        document.getElementById('applyFilters')?.addEventListener('click', () => this.applyAdvancedFilters());
        document.getElementById('resetFilters')?.addEventListener('click', () => this.resetAdvancedFilters());
    },

    initPeopleDirectoryLinks() {
        document.querySelectorAll('[data-section="discover"], [data-section="friends"], [data-section="matches"]').forEach(link => {
            link.addEventListener('click', () => {
                const title = link.dataset.section === 'matches' ? 'Potential Matches' : 'People Directory';
                this.showPeopleDirectory('', title);
            });
        });
    },

    async applyAdvancedFilters() {
        const filters = {
            name: document.getElementById('searchName')?.value.trim() || '',
            location: document.getElementById('searchLocation')?.value.trim() || '',
            ageMin: document.getElementById('searchAgeMin')?.value || '',
            ageMax: document.getElementById('searchAgeMax')?.value || '',
            gender: document.getElementById('searchGender')?.value || '',
            lookingFor: document.getElementById('searchLookingFor')?.value || '',
            interests: document.getElementById('searchInterests')?.value.trim() || '',
            online: document.getElementById('searchOnline')?.value || '',
            device: document.getElementById('searchDevice')?.value || ''
        };

        const query = filters.name || filters.location || filters.interests;
        const results = await this.searchPeople({ query, limit: 50, filters });
        this.displayAdvancedResults(results, 'Search Results');
        document.getElementById('advancedSearchPanel')?.classList.remove('active');
    },

    resetAdvancedFilters() {
        ['searchName', 'searchLocation', 'searchAgeMin', 'searchAgeMax', 'searchInterests'].forEach(id => {
            const el = document.getElementById(id);
            if (el) el.value = '';
        });

        ['searchGender', 'searchLookingFor', 'searchOnline', 'searchDevice'].forEach(id => {
            const el = document.getElementById(id);
            if (el) el.selectedIndex = 0;
        });
    },

    async showPeopleDirectory(query = '', title = '') {
        const users = await this.searchPeople({ query, limit: 50 });
        this.displayAdvancedResults(users, title || (query ? `People matching "${query}"` : 'People Directory'));
        document.getElementById('searchResults')?.classList.remove('active');
    },

    displayAdvancedResults(results, title) {
        const feedMain = document.getElementById('feedMain');
        if (!feedMain) return;

        document.getElementById('searchResultsContainer')?.remove();

        const container = document.createElement('div');
        container.id = 'searchResultsContainer';
        container.className = 'search-results-container';
        container.innerHTML = `
            <div class="people-results-header">
                <div>
                    <h3><i class="fas fa-users"></i> ${this.escapeHtml(title)}</h3>
                    <p>${results.length} active profile${results.length === 1 ? '' : 's'} found across saved signup records.</p>
                </div>
                <button class="btn-secondary btn-sm" onclick="this.closest('#searchResultsContainer').remove()">
                    <i class="fas fa-times"></i> Close
                </button>
            </div>
            <div class="people-card-grid">
                ${results.length ? results.map(user => this.createUserCard(user)).join('') : this.createEmptyPeopleCard()}
            </div>
        `;

        const postsContainer = document.getElementById('feedPosts');
        if (postsContainer) feedMain.insertBefore(container, postsContainer);
        else feedMain.appendChild(container);
    },

    createUserCard(user) {
        const age = UserStorage.calculateAge(user.dob);
        const isOnline = Date.now() - user.lastActive < 300000;
        const relation = this.getRelationship(user.id);
        const interests = (user.interests || []).slice(0, 5);

        return `
            <article class="people-card">
                <div class="people-card-top">
                    <div class="people-card-avatar" style="background:${this.getGradient(user)};">${this.getInitials(user)}</div>
                    <div>
                        <h4>${this.escapeHtml(user.firstName)} ${this.escapeHtml(user.lastName)}</h4>
                        <span>${isOnline ? 'Online now' : this.formatTimeAgo(user.lastActive)} - ${this.escapeHtml(user.device?.type || 'desktop')}</span>
                    </div>
                </div>
                <p class="people-card-meta">${this.escapeHtml(user.location)}${age ? ' - ' + age : ''}${user.lookingFor ? ' - ' + this.escapeHtml(user.lookingFor) : ''}</p>
                ${user.bio ? `<p class="people-card-bio">${this.escapeHtml(user.bio)}</p>` : ''}
                <div class="people-card-tags">
                    ${interests.map(interest => `<span>${this.escapeHtml(interest)}</span>`).join('')}
                </div>
                <div class="people-card-stats">
                    <span><strong>${user.posts}</strong> Posts</span>
                    <span><strong>${user.friends}</strong> Friends</span>
                    <span><strong>${user.likes}</strong> Likes</span>
                </div>
                <div class="people-card-actions">
                    <a href="profile.html?user=${encodeURIComponent(user.email)}" class="btn-secondary btn-sm"><i class="fas fa-user"></i> View Profile</a>
                    <button class="btn-primary btn-sm" onclick="SearchEngine.addFriend('${this.escapeAttr(user.id)}', this)">
                        <i class="fas ${relation.friend ? 'fa-check' : 'fa-user-plus'}"></i> ${relation.friend ? 'Requested' : 'Add Friend'}
                    </button>
                    <button class="btn-secondary btn-sm" onclick="SearchEngine.followUser('${this.escapeAttr(user.id)}', this)">
                        <i class="fas ${relation.follow ? 'fa-check' : 'fa-rss'}"></i> ${relation.follow ? 'Following' : 'Follow'}
                    </button>
                    <button class="btn-secondary btn-sm" onclick="SearchEngine.likeUser('${this.escapeAttr(user.id)}', this)">
                        <i class="fas fa-heart"></i> ${relation.like ? 'Liked' : 'Like'}
                    </button>
                </div>
            </article>
        `;
    },

    createEmptyPeopleCard() {
        return `
            <div class="people-empty-card">
                <i class="fas fa-user-magnifying-glass"></i>
                <strong>No matching users found</strong>
                <span>Try a different name, city, interest, device, or age range.</span>
            </div>
        `;
    },

    async addFriend(targetId, button) {
        await this.saveRelationshipAction(targetId, 'friend', button, 'Requested', 'Friend request sent.');
    },

    async followUser(targetId, button) {
        await this.saveRelationshipAction(targetId, 'follow', button, 'Following', 'You are now following this user.');
    },

    async likeUser(targetId, button) {
        await this.saveRelationshipAction(targetId, 'like', button, 'Liked', 'Profile liked.');
    },

    async saveRelationshipAction(targetId, action, button, label, toast) {
        const session = SessionManager.getSession();
        if (!session) {
            alert('Login required.');
            return;
        }

        const senderId = session.userId || session.id || session.email;
        const relationships = CacheManager.get(this.RELATION_KEY) || [];
        const existing = relationships.find(item => item.senderId === senderId && item.targetId === targetId && item.action === action);

        if (!existing) {
            relationships.push({
                senderId,
                targetId,
                action,
                status: action === 'friend' ? 'pending' : 'active',
                createdAt: Date.now(),
                device: DeviceDetector.getDeviceInfo()
            });
            CacheManager.set(this.RELATION_KEY, relationships);
        }

        this.updateActionButton(button, label);
        this.showToast(toast);

        try {
            await this.apiFetch(`/api/${action === 'friend' ? 'friend' : action}`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ senderId, targetId })
            });
        } catch {
            // Local storage keeps the interaction available when the API server is not running.
        }
    },

    getRelationship(targetId) {
        const session = SessionManager.getSession();
        const senderId = session?.userId || session?.id || session?.email;
        const relationships = CacheManager.get(this.RELATION_KEY) || [];

        return {
            friend: relationships.some(item => item.senderId === senderId && item.targetId === targetId && item.action === 'friend'),
            follow: relationships.some(item => item.senderId === senderId && item.targetId === targetId && item.action === 'follow'),
            like: relationships.some(item => item.senderId === senderId && item.targetId === targetId && item.action === 'like')
        };
    },

    updateActionButton(button, label) {
        if (!button) return;
        const icon = button.querySelector('i');
        if (icon) icon.className = label === 'Liked' ? 'fas fa-heart' : 'fas fa-check';
        if (button.textContent.trim()) {
            button.innerHTML = `${icon ? icon.outerHTML : '<i class="fas fa-check"></i>'} ${label}`;
        }
        button.classList.add('is-complete');
    },

    viewUserProfile(email) {
        document.getElementById('searchResults')?.classList.remove('active');
        const user = UserStorage.getByEmail(email);
        if (user) {
            window.location.href = `profile.html?user=${encodeURIComponent(email)}`;
            return;
        }
        this.showToast('Profile not found.');
    },

    initAdminSearch() {
        const searchBtn = document.getElementById('adminSearchBtn');
        const resetBtn = document.getElementById('adminResetSearch');
        const quickSearch = document.getElementById('adminQuickSearch');
        const userFilterStatus = document.getElementById('userFilterStatus');
        const userFilterDevice = document.getElementById('userFilterDevice');
        const userSearchInput = document.getElementById('userSearchInput');

        searchBtn?.addEventListener('click', () => this.performAdminSearch());
        resetBtn?.addEventListener('click', () => this.resetAdminSearch());

        quickSearch?.addEventListener('input', () => {
            clearTimeout(this.searchTimeout);
            this.searchTimeout = setTimeout(() => this.performAdminQuickSearch(quickSearch.value.trim()), 300);
        });

        userFilterStatus?.addEventListener('change', () => this.filterUsersPage());
        userFilterDevice?.addEventListener('change', () => this.filterUsersPage());
        userSearchInput?.addEventListener('input', () => {
            clearTimeout(this.searchTimeout);
            this.searchTimeout = setTimeout(() => this.filterUsersPage(), 300);
        });

        document.getElementById('exportUsersBtn')?.addEventListener('click', () => this.exportUsers());
    },

    performAdminSearch() {
        const filters = {
            name: document.getElementById('adminSearchName')?.value || '',
            email: document.getElementById('adminSearchEmail')?.value || '',
            location: document.getElementById('adminSearchLocation')?.value || '',
            gender: document.getElementById('adminSearchGender')?.value || '',
            ageMin: document.getElementById('adminSearchAgeMin')?.value || '',
            ageMax: document.getElementById('adminSearchAgeMax')?.value || '',
            lookingFor: document.getElementById('adminSearchLookingFor')?.value || '',
            interests: document.getElementById('adminSearchInterests')?.value || '',
            device: document.getElementById('adminSearchDevice')?.value || '',
            status: document.getElementById('adminSearchStatus')?.value || '',
            date: document.getElementById('adminSearchDate')?.value || ''
        };

        const results = UserStorage.search(filters);
        const searchInfo = document.getElementById('adminSearchInfo');
        const searchResults = document.getElementById('adminSearchResults');
        const resultCount = document.getElementById('adminResultCount');
        const searchTable = document.getElementById('adminSearchTable');

        if (searchInfo) searchInfo.textContent = `Found ${results.length} user(s) matching your criteria.`;
        if (resultCount) resultCount.textContent = `${results.length} results`;
        if (searchResults) searchResults.style.display = 'block';
        if (searchTable) searchTable.innerHTML = results.map(user => this.createAdminUserRow(user)).join('');
    },

    resetAdminSearch() {
        ['adminSearchName', 'adminSearchEmail', 'adminSearchLocation', 'adminSearchAgeMin', 'adminSearchAgeMax', 'adminSearchInterests', 'adminSearchDate'].forEach(id => {
            const el = document.getElementById(id);
            if (el) el.value = '';
        });

        ['adminSearchGender', 'adminSearchLookingFor', 'adminSearchDevice', 'adminSearchStatus'].forEach(id => {
            const el = document.getElementById(id);
            if (el) el.selectedIndex = 0;
        });

        const searchInfo = document.getElementById('adminSearchInfo');
        const searchResults = document.getElementById('adminSearchResults');
        if (searchInfo) searchInfo.textContent = '';
        if (searchResults) searchResults.style.display = 'none';
    },

    performAdminQuickSearch(query) {
        if (query.length < 2) {
            AdminDashboard.loadAllUsers();
            return;
        }

        AdminDashboard.renderUsersTable(UserStorage.search({ name: query }));
    },

    filterUsersPage() {
        const filters = {
            status: document.getElementById('userFilterStatus')?.value || '',
            device: document.getElementById('userFilterDevice')?.value || '',
            name: document.getElementById('userSearchInput')?.value || ''
        };

        AdminDashboard.renderUsersTable(UserStorage.search(filters));
    },

    createAdminUserRow(user) {
        const normalized = this.normalizeUser(user);
        return `
            <tr>
                <td>
                    <div class="user-cell">
                        <div class="table-avatar" style="background:${this.getGradient(normalized)};">${this.getInitials(normalized)}</div>
                        <div><strong>${this.escapeHtml(normalized.firstName)} ${this.escapeHtml(normalized.lastName)}</strong><span>${this.escapeHtml(normalized.email)}</span></div>
                    </div>
                </td>
                <td>${this.escapeHtml(normalized.email)}</td>
                <td><span class="status-badge ${this.escapeAttr(normalized.gender)}">${this.escapeHtml(normalized.gender)}</span></td>
                <td>${this.escapeHtml(normalized.location)}</td>
                <td><i class="fas fa-${this.getDeviceIcon(normalized.device?.type)}"></i> ${this.escapeHtml(normalized.device?.type || 'desktop')}</td>
                <td><span class="status-badge ${this.escapeAttr(normalized.status)}">${this.escapeHtml(normalized.status)}</span></td>
                <td>${this.formatTimeAgo(normalized.lastActive)}</td>
                <td>
                    <div class="action-btns">
                        <button class="action-btn view" title="View" onclick="AdminDashboard.viewUser('${this.escapeAttr(normalized.email)}')"><i class="fas fa-eye"></i></button>
                        <button class="action-btn block" title="Block" onclick="AdminDashboard.toggleBlockUser('${this.escapeAttr(normalized.email)}')"><i class="fas fa-ban"></i></button>
                    </div>
                </td>
            </tr>
        `;
    },

    exportUsers() {
        const users = UserStorage.getAll();
        const csv = [
            ['Name', 'Email', 'Gender', 'Location', 'Device', 'Status', 'Join Date'].join(','),
            ...users.map(u => [
                `"${u.firstName} ${u.lastName}"`,
                u.email,
                u.gender,
                `"${u.location}"`,
                u.device?.type || 'desktop',
                u.status,
                u.joinDate
            ].join(','))
        ].join('\n');

        const blob = new Blob([csv], { type: 'text/csv' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'delta_users_export.csv';
        a.click();
        URL.revokeObjectURL(url);
    },

    getInitials(user) {
        return `${user.firstName?.[0] || 'U'}${user.lastName?.[0] || ''}`.toUpperCase();
    },

    getGradient(user) {
        const gradients = [
            'linear-gradient(135deg, #667eea, #764ba2)',
            'linear-gradient(135deg, #f093fb, #f5576c)',
            'linear-gradient(135deg, #4facfe, #00f2fe)',
            'linear-gradient(135deg, #43e97b, #38f9d7)',
            'linear-gradient(135deg, #ffd93d, #ff6b6b)'
        ];
        return gradients[Math.abs((user.firstName || 'U').charCodeAt(0)) % gradients.length];
    },

    getDeviceIcon(type = 'desktop') {
        if (type === 'mobile') return 'mobile-screen';
        if (type === 'tablet') return 'tablet-screen-button';
        return 'desktop';
    },

    createStateRow(text, icon) {
        return `
            <div class="search-result-item search-result-state">
                <i class="fas ${icon}"></i>
                <div class="search-result-info"><span>${this.escapeHtml(text)}</span></div>
            </div>
        `;
    },

    formatTimeAgo(timestamp) {
        const diff = Date.now() - Number(timestamp || Date.now());
        const minutes = Math.floor(diff / 60000);
        if (minutes < 1) return 'Just now';
        if (minutes < 60) return `${minutes}m ago`;
        const hours = Math.floor(minutes / 60);
        if (hours < 24) return `${hours}h ago`;
        return `${Math.floor(hours / 24)}d ago`;
    },

    showToast(message) {
        if (typeof showDashboardToast === 'function') {
            showDashboardToast(message);
            return;
        }
        console.log(message);
    },

    async apiFetch(path, options = {}) {
        let lastError;

        for (const origin of this.getApiOrigins()) {
            for (const url of this.getApiUrls(origin, path)) {
                try {
                    const response = await fetch(url, options);
                    if (response.ok) return response;
                    lastError = new Error(`API responded with ${response.status}`);
                } catch (error) {
                    lastError = error;
                }
            }
        }

        throw lastError || new Error('API unavailable');
    },

    getApiUrls(origin, path) {
        const urls = [`${origin}${path}`];
        if (path.startsWith('/api/')) {
            urls.push(`${origin}/api.php/${path.slice(5)}`);
        }
        return urls;
    },

    getApiOrigins() {
        const configured = window.DELTA_API_URL ? [window.DELTA_API_URL.replace(/\/$/, '')] : [];
        const isLocal = ['localhost', '127.0.0.1', ''].includes(window.location.hostname);
        const localFallback = isLocal ? ['http://localhost:3001'] : [];

        return [...configured, '', ...localFallback].filter((origin, index, all) => all.indexOf(origin) === index);
    },

    escapeHtml(value = '') {
        return String(value)
            .replaceAll('&', '&amp;')
            .replaceAll('<', '&lt;')
            .replaceAll('>', '&gt;')
            .replaceAll('"', '&quot;')
            .replaceAll("'", '&#039;');
    },

    escapeAttr(value = '') {
        return this.escapeHtml(value).replaceAll('`', '&#096;');
    }
};

document.addEventListener('DOMContentLoaded', () => {
    SearchEngine.init();
});
