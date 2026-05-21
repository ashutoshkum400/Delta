/* ============================================
   DeltaConnect - Cookies & Cache Management
   ============================================ */

const CookieManager = {
    // Set a cookie with expiration
    set(name, value, days = 30) {
        const expires = new Date();
        expires.setTime(expires.getTime() + days * 24 * 60 * 60 * 1000);
        document.cookie = `${name}=${encodeURIComponent(JSON.stringify(value))};expires=${expires.toUTCString()};path=/;SameSite=Lax`;
    },

    // Get a cookie
    get(name) {
        const nameEQ = name + '=';
        const cookies = document.cookie.split(';');
        for (let i = 0; i < cookies.length; i++) {
            let c = cookies[i].trim();
            if (c.indexOf(nameEQ) === 0) {
                try {
                    return JSON.parse(decodeURIComponent(c.substring(nameEQ.length)));
                } catch {
                    return c.substring(nameEQ.length);
                }
            }
        }
        return null;
    },

    // Delete a cookie
    delete(name) {
        document.cookie = `${name}=;expires=Thu, 01 Jan 1970 00:00:00 UTC;path=/;`;
    },

    // Check if cookie exists
    exists(name) {
        return this.get(name) !== null;
    }
};

const CacheManager = {
    // Set data in localStorage with metadata
    set(key, value, ttl = null) {
        const item = {
            value: value,
            timestamp: Date.now(),
            ttl: ttl,
            device: DeviceDetector.getDeviceInfo()
        };
        try {
            localStorage.setItem(key, JSON.stringify(item));
        } catch (e) {
            console.warn('localStorage full, clearing old data');
            this.clearExpired();
            try {
                localStorage.setItem(key, JSON.stringify(item));
            } catch (e2) {
                console.error('Could not save to localStorage:', e2);
            }
        }
    },

    // Get data from localStorage
    get(key) {
        const item = localStorage.getItem(key);
        if (!item) return null;
        try {
            const parsed = JSON.parse(item);
            // Check TTL
            if (parsed.ttl && Date.now() - parsed.timestamp > parsed.ttl) {
                localStorage.removeItem(key);
                return null;
            }
            return parsed.value;
        } catch {
            return null;
        }
    },

    // Remove item
    remove(key) {
        localStorage.removeItem(key);
    },

    // Clear expired items
    clearExpired() {
        const now = Date.now();
        for (let i = 0; i < localStorage.length; i++) {
            const key = localStorage.key(i);
            try {
                const item = JSON.parse(localStorage.getItem(key));
                if (item.ttl && now - item.timestamp > item.ttl) {
                    localStorage.removeItem(key);
                }
            } catch { /* skip non-JSON items */ }
        }
    },

    // Clear all app data
    clearAll() {
        const keysToKeep = []; // Add keys you want to preserve
        for (let i = localStorage.length - 1; i >= 0; i--) {
            const key = localStorage.key(i);
            if (!keysToKeep.includes(key)) {
                localStorage.removeItem(key);
            }
        }
    }
};

/* ============================================
   Device Detection
   ============================================ */
const DeviceDetector = {
    // Get full device info
    getDeviceInfo() {
        return {
            type: this.getDeviceType(),
            browser: this.getBrowser(),
            os: this.getOS(),
            screenWidth: window.screen.width,
            screenHeight: window.screen.height,
            userAgent: navigator.userAgent,
            language: navigator.language,
            cookieEnabled: navigator.cookieEnabled,
            online: navigator.onLine,
            timestamp: Date.now()
        };
    },

    // Detect device type
    getDeviceType() {
        const ua = navigator.userAgent;
        if (/tablet|ipad|playbook|silk/i.test(ua) || 
            (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) {
            return 'tablet';
        }
        if (/mobile|iphone|ipod|android.*mobile|blackberry|opera mini|iemobile/i.test(ua)) {
            return 'mobile';
        }
        return 'desktop';
    },

    // Detect browser
    getBrowser() {
        const ua = navigator.userAgent;
        if (ua.indexOf('Chrome') > -1 && ua.indexOf('Edg') === -1) return 'Chrome';
        if (ua.indexOf('Edg') > -1) return 'Edge';
        if (ua.indexOf('Firefox') > -1) return 'Firefox';
        if (ua.indexOf('Safari') > -1 && ua.indexOf('Chrome') === -1) return 'Safari';
        if (ua.indexOf('Opera') > -1 || ua.indexOf('OPR') > -1) return 'Opera';
        return 'Unknown';
    },

    // Detect OS
    getOS() {
        const ua = navigator.userAgent;
        if (ua.indexOf('Windows') > -1) return 'Windows';
        if (ua.indexOf('Mac') > -1) return 'macOS';
        if (ua.indexOf('Linux') > -1) return 'Linux';
        if (ua.indexOf('Android') > -1) return 'Android';
        if (ua.indexOf('iPhone') > -1 || ua.indexOf('iPad') > -1) return 'iOS';
        return 'Unknown';
    },

    // Get screen size category
    getScreenCategory() {
        const width = window.screen.width;
        if (width < 768) return 'small';
        if (width < 1024) return 'medium';
        if (width < 1440) return 'large';
        return 'xlarge';
    },

    // Generate unique device fingerprint
    getFingerprint() {
        const info = this.getDeviceInfo();
        const raw = `${info.type}-${info.browser}-${info.os}-${info.screenWidth}x${info.screenHeight}-${info.language}`;
        // Simple hash
        let hash = 0;
        for (let i = 0; i < raw.length; i++) {
            const char = raw.charCodeAt(i);
            hash = ((hash << 5) - hash) + char;
            hash = hash & hash;
        }
        return Math.abs(hash).toString(36);
    }
};

/* ============================================
   Session Manager (Cross-Device)
   ============================================ */
const SessionManager = {
    SESSION_KEY: 'delta_session',
    DEVICES_KEY: 'delta_devices',

    // Create new session
    createSession(user) {
        const deviceInfo = DeviceDetector.getDeviceInfo();
        const fingerprint = DeviceDetector.getFingerprint();
        const session = {
            userId: user.id || user.email,
            email: user.email,
            firstName: user.firstName,
            lastName: user.lastName,
            loginTime: Date.now(),
            device: deviceInfo,
            fingerprint: fingerprint,
            token: this.generateToken()
        };

        // Save to cookies for cross-page access
        CookieManager.set(this.SESSION_KEY, session, 30);
        
        // Save to localStorage for persistence
        CacheManager.set(this.SESSION_KEY, session);

        // Track device
        this.trackDevice(user, deviceInfo, fingerprint);

        return session;
    },

    // Get current session
    getSession() {
        return CookieManager.get(this.SESSION_KEY) || CacheManager.get(this.SESSION_KEY);
    },

    // Check if user is logged in
    isLoggedIn() {
        return this.getSession() !== null;
    },

    // Get current user
    getCurrentUser() {
        const session = this.getSession();
        if (!session) return null;
        
        // Get full user data from localStorage
        const users = CacheManager.get('delta_users') || [];
        return users.find(u => u.email === session.email) || session;
    },

    // End session
    endSession() {
        CookieManager.delete(this.SESSION_KEY);
        CacheManager.remove(this.SESSION_KEY);
    },

    // Track device used by user
    trackDevice(user, deviceInfo, fingerprint) {
        const devices = CacheManager.get(this.DEVICES_KEY) || {};
        const userEmail = user.email;
        
        if (!devices[userEmail]) {
            devices[userEmail] = [];
        }

        // Check if device already tracked
        const existingIndex = devices[userEmail].findIndex(d => d.fingerprint === fingerprint);
        const deviceRecord = {
            type: deviceInfo.type,
            browser: deviceInfo.browser,
            os: deviceInfo.os,
            screenWidth: deviceInfo.screenWidth,
            screenHeight: deviceInfo.screenHeight,
            fingerprint: fingerprint,
            lastActive: Date.now(),
            firstSeen: existingIndex >= 0 ? devices[userEmail][existingIndex].firstSeen : Date.now()
        };

        if (existingIndex >= 0) {
            devices[userEmail][existingIndex] = deviceRecord;
        } else {
            devices[userEmail].push(deviceRecord);
        }

        CacheManager.set(this.DEVICES_KEY, devices);
    },

    // Get devices for a user
    getUserDevices(email) {
        const devices = CacheManager.get(this.DEVICES_KEY) || {};
        return devices[email] || [];
    },

    // Generate session token
    generateToken() {
        return 'dt_' + Date.now().toString(36) + '_' + Math.random().toString(36).substring(2);
    },

    // Update last active time
    updateActivity() {
        const session = this.getSession();
        if (session) {
            session.lastActive = Date.now();
            CookieManager.set(this.SESSION_KEY, session, 30);
            CacheManager.set(this.SESSION_KEY, session);
        }
    }
};

/* ============================================
   User Storage (Simulated Database)
   ============================================ */
const UserStorage = {
    USERS_KEY: 'delta_users',

    // Initialize with sample users
    init() {
        if (!CacheManager.get(this.USERS_KEY)) {
            const sampleUsers = [
                {
                    id: 'u1',
                    firstName: 'Sarah',
                    lastName: 'Mitchell',
                    email: 'sarah@example.com',
                    password: 'password123',
                    dob: '1998-05-15',
                    gender: 'female',
                    location: 'New York, USA',
                    bio: 'Travel lover & coffee addict. Living life one adventure at a time!',
                    lookingFor: 'dating',
                    interests: ['travel', 'music', 'photography', 'cooking'],
                    avatar: null,
                    status: 'active',
                    joinDate: '2025-12-01',
                    lastActive: Date.now() - 300000,
                    device: { type: 'mobile', browser: 'Safari', os: 'iOS' },
                    cookieId: 'dt_sarah_001',
                    posts: 24,
                    friends: 156,
                    likes: 89
                },
                {
                    id: 'u2',
                    firstName: 'James',
                    lastName: 'Kim',
                    email: 'james@example.com',
                    password: 'password123',
                    dob: '1995-08-22',
                    gender: 'male',
                    location: 'San Francisco, USA',
                    bio: 'Software engineer by day, guitarist by night.',
                    lookingFor: 'relationships',
                    interests: ['tech', 'music', 'gaming', 'fitness'],
                    avatar: null,
                    status: 'active',
                    joinDate: '2025-11-15',
                    lastActive: Date.now() - 600000,
                    device: { type: 'desktop', browser: 'Chrome', os: 'macOS' },
                    cookieId: 'dt_james_002',
                    posts: 18,
                    friends: 203,
                    likes: 142
                },
                {
                    id: 'u3',
                    firstName: 'Priya',
                    lastName: 'Sharma',
                    email: 'priya@example.com',
                    password: 'password123',
                    dob: '1997-03-10',
                    gender: 'female',
                    location: 'London, UK',
                    bio: 'Dance like nobody is watching! Bharatanatyam & Bollywood lover.',
                    lookingFor: 'friends',
                    interests: ['dancing', 'travel', 'reading', 'yoga'],
                    avatar: null,
                    status: 'active',
                    joinDate: '2026-01-20',
                    lastActive: Date.now() - 1800000,
                    device: { type: 'tablet', browser: 'Safari', os: 'iOS' },
                    cookieId: 'dt_priya_003',
                    posts: 31,
                    friends: 278,
                    likes: 215
                },
                {
                    id: 'u4',
                    firstName: 'Alex',
                    lastName: 'Rivera',
                    email: 'alex@example.com',
                    password: 'password123',
                    dob: '1994-11-30',
                    gender: 'male',
                    location: 'Austin, USA',
                    bio: 'Photographer & nature enthusiast. Always chasing golden hour.',
                    lookingFor: 'networking',
                    interests: ['photography', 'nature', 'travel', 'art'],
                    avatar: null,
                    status: 'active',
                    joinDate: '2026-02-14',
                    lastActive: Date.now() - 3600000,
                    device: { type: 'mobile', browser: 'Chrome', os: 'Android' },
                    cookieId: 'dt_alex_004',
                    posts: 42,
                    friends: 189,
                    likes: 324
                },
                {
                    id: 'u5',
                    firstName: 'Emma',
                    lastName: 'Watson',
                    email: 'emma@example.com',
                    password: 'password123',
                    dob: '1996-07-08',
                    gender: 'female',
                    location: 'Sydney, Australia',
                    bio: 'Bookworm and tea enthusiast. Let\'s discuss our favorite novels!',
                    lookingFor: 'dating',
                    interests: ['reading', 'movies', 'cooking', 'yoga'],
                    avatar: null,
                    status: 'active',
                    joinDate: '2026-03-01',
                    lastActive: Date.now() - 7200000,
                    device: { type: 'desktop', browser: 'Firefox', os: 'Windows' },
                    cookieId: 'dt_emma_005',
                    posts: 15,
                    friends: 92,
                    likes: 67
                },
                {
                    id: 'u6',
                    firstName: 'Marcus',
                    lastName: 'Chen',
                    email: 'marcus@example.com',
                    password: 'password123',
                    dob: '1993-01-25',
                    gender: 'male',
                    location: 'Toronto, Canada',
                    bio: 'Fitness coach and healthy living advocate.',
                    lookingFor: 'friends',
                    interests: ['fitness', 'sports', 'cooking', 'nature'],
                    avatar: null,
                    status: 'blocked',
                    joinDate: '2025-10-10',
                    lastActive: Date.now() - 86400000,
                    device: { type: 'desktop', browser: 'Chrome', os: 'Windows' },
                    cookieId: 'dt_marcus_006',
                    posts: 8,
                    friends: 45,
                    likes: 23
                },
                {
                    id: 'u7',
                    firstName: 'Luna',
                    lastName: 'Petrova',
                    email: 'luna@example.com',
                    password: 'password123',
                    dob: '1999-09-18',
                    gender: 'female',
                    location: 'Berlin, Germany',
                    bio: 'Art student exploring the world through colors.',
                    lookingFor: 'dating',
                    interests: ['art', 'photography', 'music', 'fashion'],
                    avatar: null,
                    status: 'active',
                    joinDate: '2026-04-05',
                    lastActive: Date.now() - 600000,
                    device: { type: 'mobile', browser: 'Chrome', os: 'Android' },
                    cookieId: 'dt_luna_007',
                    posts: 56,
                    friends: 312,
                    likes: 489
                },
                {
                    id: 'u8',
                    firstName: 'David',
                    lastName: 'Okafor',
                    email: 'david@example.com',
                    password: 'password123',
                    dob: '1992-12-03',
                    gender: 'male',
                    location: 'Lagos, Nigeria',
                    bio: 'Entrepreneur building the future of fintech in Africa.',
                    lookingFor: 'networking',
                    interests: ['tech', 'reading', 'travel', 'fitness'],
                    avatar: null,
                    status: 'active',
                    joinDate: '2026-01-12',
                    lastActive: Date.now() - 14400000,
                    device: { type: 'mobile', browser: 'Chrome', os: 'Android' },
                    cookieId: 'dt_david_008',
                    posts: 22,
                    friends: 167,
                    likes: 134
                }
            ];
            CacheManager.set(this.USERS_KEY, sampleUsers);
        }
    },

    // Get all users
    getAll() {
        this.init();
        return CacheManager.get(this.USERS_KEY) || [];
    },

    // Get user by email
    getByEmail(email) {
        return this.getAll().find(u => u.email === email);
    },

    // Get user by ID
    getById(id) {
        return this.getAll().find(u => u.id === id);
    },

    // Add new user
    add(user) {
        const users = this.getAll();
        const newUser = {
            id: 'u' + Date.now(),
            ...user,
            status: 'active',
            joinDate: new Date().toISOString().split('T')[0],
            lastActive: Date.now(),
            device: DeviceDetector.getDeviceInfo(),
            cookieId: 'dt_' + user.firstName.toLowerCase() + '_' + Date.now().toString(36),
            posts: 0,
            friends: 0,
            likes: 0
        };
        users.push(newUser);
        CacheManager.set(this.USERS_KEY, users);
        return newUser;
    },

    // Update user
    update(email, updates) {
        const users = this.getAll();
        const index = users.findIndex(u => u.email === email);
        if (index >= 0) {
            users[index] = { ...users[index], ...updates };
            CacheManager.set(this.USERS_KEY, users);
            return users[index];
        }
        return null;
    },

    // Delete user
    delete(email) {
        const users = this.getAll().filter(u => u.email !== email);
        CacheManager.set(this.USERS_KEY, users);
    },

    // Block/Unblock user
    toggleBlock(email) {
        const user = this.getByEmail(email);
        if (user) {
            const newStatus = user.status === 'blocked' ? 'active' : 'blocked';
            return this.update(email, { status: newStatus });
        }
        return null;
    },

    // Search users
    search(filters) {
        let users = this.getAll();
        
        if (filters.name) {
            const nameLower = filters.name.toLowerCase();
            users = users.filter(u => 
                (u.firstName + ' ' + u.lastName).toLowerCase().includes(nameLower)
            );
        }
        if (filters.email) {
            users = users.filter(u => u.email.toLowerCase().includes(filters.email.toLowerCase()));
        }
        if (filters.location) {
            users = users.filter(u => u.location.toLowerCase().includes(filters.location.toLowerCase()));
        }
        if (filters.gender) {
            users = users.filter(u => u.gender === filters.gender);
        }
        if (filters.lookingFor) {
            users = users.filter(u => u.lookingFor === filters.lookingFor);
        }
        if (filters.interests) {
            const searchInterests = filters.interests.toLowerCase().split(',').map(i => i.trim());
            users = users.filter(u => 
                searchInterests.some(si => u.interests.some(ui => ui.includes(si)))
            );
        }
        if (filters.device) {
            users = users.filter(u => u.device && u.device.type === filters.device);
        }
        if (filters.status) {
            users = users.filter(u => u.status === filters.status);
        }
        if (filters.ageMin || filters.ageMax) {
            users = users.filter(u => {
                const age = this.calculateAge(u.dob);
                if (filters.ageMin && age < parseInt(filters.ageMin)) return false;
                if (filters.ageMax && age > parseInt(filters.ageMax)) return false;
                return true;
            });
        }
        if (filters.date) {
            users = users.filter(u => u.joinDate === filters.date);
        }
        if (filters.online) {
            if (filters.online === 'online') {
                users = users.filter(u => Date.now() - u.lastActive < 300000);
            } else if (filters.online === 'recently') {
                users = users.filter(u => Date.now() - u.lastActive < 3600000);
            }
        }

        return users;
    },

    // Calculate age from DOB
    calculateAge(dob) {
        if (!dob) return 0;
        const birthDate = new Date(dob);
        const today = new Date();
        let age = today.getFullYear() - birthDate.getFullYear();
        const m = today.getMonth() - birthDate.getMonth();
        if (m < 0 || (m === 0 && today.getDate() < birthDate.getDate())) age--;
        return age;
    },

    // Get stats
    getStats() {
        const users = this.getAll();
        const now = Date.now();
        return {
            total: users.length,
            active: users.filter(u => u.status === 'active').length,
            blocked: users.filter(u => u.status === 'blocked').length,
            onlineToday: users.filter(u => now - u.lastActive < 86400000).length,
            mobile: users.filter(u => u.device && u.device.type === 'mobile').length,
            tablet: users.filter(u => u.device && u.device.type === 'tablet').length,
            desktop: users.filter(u => u.device && u.device.type === 'desktop').length,
            totalMatches: users.reduce((sum, u) => sum + (u.likes || 0), 0)
        };
    }
};

// Initialize sample data
UserStorage.init();
