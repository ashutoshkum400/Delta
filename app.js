/* ============================================
   DeltaConnect - Main Application Logic
   ============================================ */

document.addEventListener('DOMContentLoaded', () => {
    initParticles();
    initScrollAnimations();
    initCounterAnimations();
    initMobileMenu();
    initDashboardNav();
    initDashboardUI();
    initCreatePost();
    initChatWidget();
    protectRoutes();
    handleProfileEditHash();
    initPageLoading();
    handleChatOpenFromProfile();
});

/* ============================================
   Page Loading Animation
   ============================================ */
function initPageLoading() {
    /* Add loading overlay */
    const overlay = document.createElement('div');
    overlay.className = 'page-loading-overlay';
    overlay.innerHTML = '<div class="page-loading-spinner"></div>';
    document.body.appendChild(overlay);

    /* Remove after page loads */
    requestAnimationFrame(() => {
        setTimeout(() => overlay.classList.add('loaded'), 100);
        setTimeout(() => overlay.remove(), 600);
    });
}

/* ============================================
   Handle Chat Open from Profile Page
   ============================================ */
function handleChatOpenFromProfile() {
    const chatOpenEmail = localStorage.getItem('delta_chat_open');
    if (chatOpenEmail && typeof ChatEngine !== 'undefined') {
        localStorage.removeItem('delta_chat_open');
        setTimeout(() => {
            ChatEngine.openWidget();
            setTimeout(() => ChatEngine.openChat(chatOpenEmail), 300);
        }, 500);
    }
}

/* ============================================
   Particles Background
   ============================================ */
function initParticles() {
    const container = document.getElementById('particles');
    if (!container) return;

    const colors = ['#667eea', '#f093fb', '#4facfe', '#43e97b', '#ffd93d'];
    
    for (let i = 0; i < 20; i++) {
        const particle = document.createElement('div');
        particle.className = 'particle';
        const size = Math.random() * 20 + 5;
        const color = colors[Math.floor(Math.random() * colors.length)];
        
        particle.style.cssText = `
            width: ${size}px;
            height: ${size}px;
            background: ${color};
            left: ${Math.random() * 100}%;
            top: ${Math.random() * 100}%;
            animation-duration: ${Math.random() * 10 + 10}s;
            animation-delay: ${Math.random() * 5}s;
        `;
        
        container.appendChild(particle);
    }
}

/* ============================================
   Scroll Animations
   ============================================ */
function initScrollAnimations() {
    const elements = document.querySelectorAll('.animate-on-scroll');
    if (elements.length === 0) return;

    const observer = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                entry.target.classList.add('visible');
            }
        });
    }, {
        threshold: 0.1,
        rootMargin: '0px 0px -50px 0px'
    });

    elements.forEach(el => observer.observe(el));
}

/* ============================================
   Counter Animations
   ============================================ */
function initCounterAnimations() {
    const counters = document.querySelectorAll('.stat-number[data-count]');
    if (counters.length === 0) return;

    const observer = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                animateCounter(entry.target);
                observer.unobserve(entry.target);
            }
        });
    }, { threshold: 0.5 });

    counters.forEach(counter => observer.observe(counter));
}

function animateCounter(el) {
    const target = parseInt(el.dataset.count);
    const duration = 2000;
    const startTime = performance.now();

    function update(currentTime) {
        const elapsed = currentTime - startTime;
        const progress = Math.min(elapsed / duration, 1);
        
        // Easing
        const easeOut = 1 - Math.pow(1 - progress, 3);
        const current = Math.floor(target * easeOut);

        if (target >= 1000000) {
            el.textContent = (current / 1000000).toFixed(1) + 'M+';
        } else if (target >= 1000) {
            el.textContent = (current / 1000).toFixed(0) + 'K+';
        } else {
            el.textContent = current + (el.dataset.count === '98' ? '%' : '+');
        }

        if (progress < 1) {
            requestAnimationFrame(update);
        }
    }

    requestAnimationFrame(update);
}

/* ============================================
   Mobile Menu
   ============================================ */
function initMobileMenu() {
    const btn = document.getElementById('mobileMenuBtn');
    const menu = document.getElementById('mobileMenu');
    if (!btn || !menu) return;

    btn.addEventListener('click', () => {
        menu.classList.toggle('active');
        const icon = btn.querySelector('i');
        icon.className = menu.classList.contains('active') ? 'fas fa-times' : 'fas fa-bars';
    });

    // Close on link click
    menu.querySelectorAll('a').forEach(link => {
        link.addEventListener('click', () => {
            menu.classList.remove('active');
            btn.querySelector('i').className = 'fas fa-bars';
        });
    });
}

/* ============================================
   Route Protection
   ============================================ */
function protectRoutes() {
    const currentPage = window.location.pathname.split('/').pop();
    const protectedPages = ['dashboard.html', 'admin.html'];

    if (protectedPages.includes(currentPage)) {
        if (!SessionManager.isLoggedIn()) {
            window.location.href = 'login.html';
            return;
        }

        // Update session activity
        SessionManager.updateActivity();

        // Update user's last active & device info
        const session = SessionManager.getSession();
        if (session) {
            UserStorage.update(session.email, {
                lastActive: Date.now(),
                device: DeviceDetector.getDeviceInfo()
            });
        }
    }
}

/* ============================================
   Dashboard Navigation
   ============================================ */
function initDashboardNav() {
    // Notification dropdown
    const notifBtn = document.getElementById('notifBtn');
    const notifDropdown = document.getElementById('notifDropdown');
    if (notifBtn && notifDropdown) {
        notifBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            notifDropdown.classList.toggle('active');
            // Close other dropdowns
            const userDropdown = document.getElementById('userDropdown');
            if (userDropdown) userDropdown.classList.remove('active');
        });
    }

    // User dropdown
    const navUser = document.getElementById('navUser');
    const userDropdown = document.getElementById('userDropdown');
    if (navUser && userDropdown) {
        navUser.addEventListener('click', (e) => {
            e.stopPropagation();
            userDropdown.classList.toggle('active');
            if (notifDropdown) notifDropdown.classList.remove('active');
        });
    }

    // Close dropdowns on click outside
    document.addEventListener('click', () => {
        if (notifDropdown) notifDropdown.classList.remove('active');
        if (userDropdown) userDropdown.classList.remove('active');
    });

    // Logout
    const logoutBtn = document.getElementById('logoutBtn');
    if (logoutBtn) {
        logoutBtn.addEventListener('click', (e) => {
            e.preventDefault();
            handleLogout();
        });
    }

    // Sidebar menu navigation
    document.querySelectorAll('.sidebar-menu .menu-item').forEach(item => {
        item.addEventListener('click', (e) => {
            e.preventDefault();
            document.querySelectorAll('.sidebar-menu .menu-item').forEach(m => m.classList.remove('active'));
            item.classList.add('active');
        });
    });

    // Mobile bottom nav
    document.querySelectorAll('.mobile-nav-item').forEach(item => {
        item.addEventListener('click', (e) => {
            e.preventDefault();
            document.querySelectorAll('.mobile-nav-item').forEach(m => m.classList.remove('active'));
            item.classList.add('active');

            const section = item.dataset.section;
            if (section === 'create') {
                const modal = document.getElementById('createPostModal');
                if (modal) modal.classList.add('active');
            }
        });
    });
}

/* ============================================
   Dashboard UI Population
   ============================================ */
function initDashboardUI() {
    if (!document.querySelector('.dashboard-page')) return;

    const session = SessionManager.getSession();
    if (!session) return;

    const user = UserStorage.getByEmail(session.email) || session;

    // Set user info in nav
    const navAvatar = document.getElementById('navAvatar');
    const navUserName = document.getElementById('navUserName');
    if (navAvatar) navAvatar.textContent = user.firstName?.[0] || 'U';
    if (navUserName) navUserName.textContent = user.firstName || 'User';

    // Set sidebar profile
    const sidebarAvatar = document.getElementById('sidebarAvatar');
    const sidebarName = document.getElementById('sidebarName');
    const sidebarLocation = document.getElementById('sidebarLocation');
    if (sidebarAvatar) sidebarAvatar.textContent = (user.firstName?.[0] || '') + (user.lastName?.[0] || '');
    if (sidebarName) sidebarName.textContent = `${user.firstName || ''} ${user.lastName || ''}`;
    if (sidebarLocation) sidebarLocation.innerHTML = `<i class="fas fa-map-marker-alt"></i> ${user.location || 'Unknown'}`;

    // Set profile stats
    const postCount = document.getElementById('postCount');
    const friendCount = document.getElementById('friendCount');
    const likeCount = document.getElementById('likeCount');
    if (postCount) postCount.textContent = user.posts || 0;
    if (friendCount) friendCount.textContent = user.friends || 0;
    if (likeCount) likeCount.textContent = user.likes || 0;

    // Create post avatar
    const createPostAvatar = document.getElementById('createPostAvatar');
    const modalPostAvatar = document.getElementById('modalPostAvatar');
    const modalPostName = document.getElementById('modalPostName');
    if (createPostAvatar) createPostAvatar.textContent = user.firstName?.[0] || 'U';
    if (modalPostAvatar) modalPostAvatar.textContent = user.firstName?.[0] || 'U';
    if (modalPostName) modalPostName.textContent = `${user.firstName || ''} ${user.lastName || ''}`;

    // Load dynamic content
    loadMatches();
    loadSuggestions();
    loadActiveUsers();
    loadChatList();
    loadFeedPosts();
}

/* ============================================
   Load Matches
   ============================================ */
function loadMatches() {
    const container = document.getElementById('matchList');
    if (!container) return;

    const users = UserStorage.getAll().filter(u => u.status === 'active');
    const matches = users.sort(() => Math.random() - 0.5).slice(0, 4);

    const gradients = [
        'linear-gradient(135deg, #667eea, #764ba2)',
        'linear-gradient(135deg, #f093fb, #f5576c)',
        'linear-gradient(135deg, #4facfe, #00f2fe)',
        'linear-gradient(135deg, #43e97b, #38f9d7)'
    ];

    container.innerHTML = matches.map((user, i) => {
        const initials = user.firstName[0] + user.lastName[0];
        return `
            <div class="match-item">
                <div class="match-avatar" style="background:${gradients[i % 4]};">${initials}</div>
                <div class="match-info">
                    <strong>${user.firstName} ${user.lastName}</strong>
                    <span>${user.location}</span>
                </div>
                <button class="match-btn" onclick="this.textContent='Liked!';this.style.background='var(--gradient-secondary)';"><i class="fas fa-heart"></i></button>
            </div>
        `;
    }).join('');
}

/* ============================================
   Load Suggestions
   ============================================ */
function loadSuggestions() {
    const container = document.getElementById('suggestList');
    if (!container) return;

    const users = UserStorage.getAll().filter(u => u.status === 'active');
    const suggestions = users.sort(() => Math.random() - 0.5).slice(0, 4);

    const gradients = [
        'linear-gradient(135deg, #4facfe, #00f2fe)',
        'linear-gradient(135deg, #ffd93d, #ff6b6b)',
        'linear-gradient(135deg, #43e97b, #38f9d7)',
        'linear-gradient(135deg, #667eea, #764ba2)'
    ];

    container.innerHTML = suggestions.map((user, i) => {
        const initials = user.firstName[0] + user.lastName[0];
        return `
            <div class="suggest-item">
                <div class="suggest-avatar" style="background:${gradients[i % 4]};">${initials}</div>
                <div class="suggest-info">
                    <strong>${user.firstName} ${user.lastName}</strong>
                    <span>${user.interests.slice(0, 3).join(', ')}</span>
                </div>
                <button class="add-friend-btn" onclick="this.textContent='Added';this.style.background='var(--primary)';this.style.color='white';">Add</button>
            </div>
        `;
    }).join('');
}

/* ============================================
   Load Active Users
   ============================================ */
function loadActiveUsers() {
    const container = document.getElementById('activeList');
    if (!container) return;

    const users = UserStorage.getAll().filter(u => Date.now() - u.lastActive < 3600000);

    container.innerHTML = users.slice(0, 5).map(user => `
        <div class="active-item">
            <div class="active-dot"></div>
            <span>${user.firstName} ${user.lastName}</span>
        </div>
    `).join('');
}

/* ============================================
   Load Chat List
   ============================================ */
function loadChatList() {
    const container = document.getElementById('chatList');
    if (!container) return;

    const users = UserStorage.getAll().filter(u => u.status === 'active');
    const chatUsers = users.sort(() => Math.random() - 0.5).slice(0, 5);

    const gradients = [
        'linear-gradient(135deg, #667eea, #764ba2)',
        'linear-gradient(135deg, #f093fb, #f5576c)',
        'linear-gradient(135deg, #4facfe, #00f2fe)',
        'linear-gradient(135deg, #43e97b, #38f9d7)',
        'linear-gradient(135deg, #ffd93d, #ff6b6b)'
    ];

    const messages = [
        'Hey! How are you? 😊',
        'That sounds amazing!',
        'Would love to grab coffee ☕',
        'Just saw your post!',
        'Are you free this weekend?'
    ];

    container.innerHTML = chatUsers.map((user, i) => {
        const initials = user.firstName[0] + user.lastName[0];
        const isOnline = Date.now() - user.lastActive < 300000;
        const times = ['2m', '15m', '1h', '3h', '1d'];

        return `
            <div class="chat-item">
                <div class="chat-avatar" style="background:${gradients[i]};">
                    ${initials}
                    ${isOnline ? '<div class="online-dot"></div>' : ''}
                </div>
                <div class="chat-item-info">
                    <strong>${user.firstName} ${user.lastName}</strong>
                    <p>${messages[i]}</p>
                </div>
                <span class="chat-time">${times[i]}</span>
            </div>
        `;
    }).join('');
}

/* ============================================
   Load Feed Posts
   ============================================ */
function loadFeedPosts() {
    const container = document.getElementById('feedPosts');
    if (!container) return;

    const posts = [
        {
            user: UserStorage.getAll()[0],
            time: '2 hours ago',
            content: 'Just got back from an amazing trip to Bali! The sunsets there are absolutely breathtaking. Who else loves traveling? ✈️🌅',
            likes: 42,
            comments: 8,
            shares: 3,
            hasImage: true,
            imageGradient: 'linear-gradient(135deg, #667eea, #764ba2)',
            imageIcon: 'fa-plane'
        },
        {
            user: UserStorage.getAll()[1],
            time: '5 hours ago',
            content: 'Just released my new single on Spotify! Check it out if you love acoustic music. Link in bio! 🎸🎵',
            likes: 128,
            comments: 24,
            shares: 15,
            hasImage: true,
            imageGradient: 'linear-gradient(135deg, #f093fb, #f5576c)',
            imageIcon: 'fa-music'
        },
        {
            user: UserStorage.getAll()[2],
            time: '8 hours ago',
            content: 'Morning yoga session done! Starting the day with mindfulness and gratitude. Remember, your body is your temple. 🧘‍♀️✨',
            likes: 67,
            comments: 12,
            shares: 5,
            hasImage: false
        },
        {
            user: UserStorage.getAll()[3],
            time: '1 day ago',
            content: 'Golden hour at the Grand Canyon. Nature never disappoints. 📸💛',
            likes: 256,
            comments: 38,
            shares: 42,
            hasImage: true,
            imageGradient: 'linear-gradient(135deg, #4facfe, #00f2fe)',
            imageIcon: 'fa-camera-retro'
        }
    ];

    container.innerHTML = posts.map(post => createPostCard(post)).join('');
}

function createPostCard(post) {
    const user = post.user;
    if (!user) return '';
    
    const initials = user.firstName[0] + user.lastName[0];
    const gradients = [
        'linear-gradient(135deg, #667eea, #764ba2)',
        'linear-gradient(135deg, #f093fb, #f5576c)',
        'linear-gradient(135deg, #4facfe, #00f2fe)',
        'linear-gradient(135deg, #43e97b, #38f9d7)'
    ];
    const gradient = gradients[Math.abs(user.firstName.charCodeAt(0)) % gradients.length];

    return `
        <div class="post-card">
            <div class="post-header">
                <div class="profile-avatar-sm" style="background:${gradient};">${initials}</div>
                <div class="post-user-info">
                    <strong>${user.firstName} ${user.lastName}</strong>
                    <span>${post.time} · <i class="fas fa-globe"></i> Public</span>
                </div>
                <button class="post-more"><i class="fas fa-ellipsis-h"></i></button>
            </div>
            <div class="post-content">${post.content}</div>
            ${post.hasImage ? `
                <div class="post-image">
                    <div class="post-image-placeholder" style="background:${post.imageGradient};">
                        <i class="fas ${post.imageIcon}"></i>
                    </div>
                </div>
            ` : ''}
            <div class="post-stats">
                <span><i class="fas fa-heart" style="color:var(--accent);"></i> ${post.likes}</span>
                <span>${post.comments} comments · ${post.shares} shares</span>
            </div>
            <div class="post-actions">
                <button class="post-action like-btn" onclick="toggleLike(this)">
                    <i class="far fa-heart"></i> Like
                </button>
                <button class="post-action">
                    <i class="far fa-comment"></i> Comment
                </button>
                <button class="post-action">
                    <i class="fas fa-share"></i> Share
                </button>
            </div>
        </div>
    `;
}

function toggleLike(btn) {
    btn.classList.toggle('liked');
    const icon = btn.querySelector('i');
    
    if (btn.classList.contains('liked')) {
        icon.className = 'fas fa-heart';
        btn.innerHTML = '<i class="fas fa-heart"></i> Liked';
        // Create heart burst effect
        createHeartBurst(btn);
    } else {
        icon.className = 'far fa-heart';
        btn.innerHTML = '<i class="far fa-heart"></i> Like';
    }
}

function createHeartBurst(btn) {
    for (let i = 0; i < 6; i++) {
        const heart = document.createElement('i');
        heart.className = 'fas fa-heart';
        heart.style.cssText = `
            position: absolute;
            color: var(--accent);
            font-size: ${Math.random() * 12 + 8}px;
            pointer-events: none;
            z-index: 999;
            --tx: ${(Math.random() - 0.5) * 80}px;
            --ty: ${-Math.random() * 60 - 20}px;
            animation: burstOut 0.6s ease forwards;
        `;
        btn.style.position = 'relative';
        btn.appendChild(heart);
        setTimeout(() => heart.remove(), 600);
    }
}

/* ============================================
   Create Post
   ============================================ */
function initCreatePost() {
    const trigger = document.getElementById('createPostTrigger');
    const modal = document.getElementById('createPostModal');
    const closeBtn = document.getElementById('closeCreatePost');
    const publishBtn = document.getElementById('publishPost');
    const addPhotoBtn = document.getElementById('addPhotoBtn');
    const photoInput = document.getElementById('postPhotoInput');

    if (trigger && modal) {
        trigger.addEventListener('click', () => modal.classList.add('active'));
    }

    if (closeBtn && modal) {
        closeBtn.addEventListener('click', () => modal.classList.remove('active'));
    }

    if (modal) {
        modal.addEventListener('click', (e) => {
            if (e.target === modal) modal.classList.remove('active');
        });
    }

    if (addPhotoBtn && photoInput) {
        addPhotoBtn.addEventListener('click', () => photoInput.click());

        photoInput.addEventListener('change', function() {
            const preview = document.getElementById('postMediaPreview');
            if (!preview) return;
            
            Array.from(this.files).forEach(file => {
                const reader = new FileReader();
                reader.onload = (e) => {
                    const img = document.createElement('img');
                    img.src = e.target.result;
                    preview.appendChild(img);
                };
                reader.readAsDataURL(file);
            });
        });
    }

    if (publishBtn) {
        publishBtn.addEventListener('click', () => {
            const content = document.getElementById('postContent')?.value;
            if (!content?.trim()) return;

            const session = SessionManager.getSession();
            if (!session) return;

            // Create new post
            const postCard = document.createElement('div');
            postCard.className = 'post-card';
            postCard.style.animation = 'fadeSlideIn 0.5s ease';

            const user = UserStorage.getByEmail(session.email) || { firstName: session.firstName, lastName: session.lastName };
            const initials = (user.firstName?.[0] || 'U') + (user.lastName?.[0] || '');

            postCard.innerHTML = `
                <div class="post-header">
                    <div class="profile-avatar-sm" style="background:var(--gradient-primary);">${initials}</div>
                    <div class="post-user-info">
                        <strong>${user.firstName || ''} ${user.lastName || ''}</strong>
                        <span>Just now · <i class="fas fa-globe"></i> Public</span>
                    </div>
                    <button class="post-more"><i class="fas fa-ellipsis-h"></i></button>
                </div>
                <div class="post-content">${content}</div>
                <div class="post-stats">
                    <span><i class="fas fa-heart" style="color:var(--accent);"></i> 0</span>
                    <span>0 comments · 0 shares</span>
                </div>
                <div class="post-actions">
                    <button class="post-action like-btn" onclick="toggleLike(this)">
                        <i class="far fa-heart"></i> Like
                    </button>
                    <button class="post-action">
                        <i class="far fa-comment"></i> Comment
                    </button>
                    <button class="post-action">
                        <i class="fas fa-share"></i> Share
                    </button>
                </div>
            `;

            const feedPosts = document.getElementById('feedPosts');
            if (feedPosts) {
                feedPosts.insertBefore(postCard, feedPosts.firstChild);
            }

            // Clear form and close modal
            const postContent = document.getElementById('postContent');
            if (postContent) postContent.value = '';
            const mediaPreview = document.getElementById('postMediaPreview');
            if (mediaPreview) mediaPreview.innerHTML = '';
            if (modal) modal.classList.remove('active');

            showDashboardToast('Post published successfully!');
        });
    }
}

/* ============================================
   Chat Widget
   ============================================ */
function initChatWidget() {
    const chatHeader = document.getElementById('chatHeader');
    const chatBody = document.getElementById('chatBody');

    if (chatHeader && chatBody) {
        chatHeader.addEventListener('click', () => {
            chatBody.classList.toggle('collapsed');
            const toggle = chatHeader.querySelector('.chat-toggle');
            if (toggle) {
                toggle.style.transform = chatBody.classList.contains('collapsed') ? 'rotate(180deg)' : 'rotate(0)';
            }
            /* Also open the widget */
            const widget = document.getElementById('chatWidget');
            if (widget && !chatBody.classList.contains('collapsed')) {
                widget.classList.add('open');
            }
        });
    }
}

/* ============================================
   Dashboard Toast
   ============================================ */
function showDashboardToast(message) {
    const toast = document.createElement('div');
    toast.style.cssText = `
        position: fixed;
        bottom: 24px;
        left: 50%;
        transform: translateX(-50%) translateY(100px);
        padding: 14px 28px;
        background: var(--gradient-primary);
        color: white;
        border-radius: 12px;
        font-weight: 600;
        font-size: 0.9rem;
        z-index: 9999;
        box-shadow: 0 8px 30px rgba(102, 126, 234, 0.4);
        transition: transform 0.4s cubic-bezier(0.68, -0.55, 0.27, 1.55);
        display: flex;
        align-items: center;
        gap: 8px;
    `;
    toast.innerHTML = `<i class="fas fa-check-circle"></i> ${message}`;
    document.body.appendChild(toast);

    requestAnimationFrame(() => {
        toast.style.transform = 'translateX(-50%) translateY(0)';
    });

    setTimeout(() => {
        toast.style.transform = 'translateX(-50%) translateY(100px)';
        setTimeout(() => toast.remove(), 400);
    }, 3000);
}

/* ============================================
   Handle #edit hash on profile page
   ============================================ */
function handleProfileEditHash() {
    if (window.location.hash === '#edit' && document.querySelector('.profile-page')) {
        setTimeout(() => {
            const editBtn = document.getElementById('editProfileBtn');
            if (editBtn) editBtn.click();
        }, 500);
    }
}

/* ============================================
   Window Resize Handler
   ============================================ */
let resizeTimeout;
window.addEventListener('resize', () => {
    clearTimeout(resizeTimeout);
    resizeTimeout = setTimeout(() => {
        // Redraw charts if on admin page
        if (document.querySelector('.admin-page')) {
            const activeSection = document.querySelector('.admin-section.active');
            if (activeSection) {
                const sectionId = activeSection.id.replace('section-', '');
                if (sectionId === 'overview') AdminDashboard.loadOverview();
                if (sectionId === 'analytics') AdminDashboard.loadAnalytics();
            }
        }
    }, 250);
});

/* ============================================
   Keyboard Shortcuts
   ============================================ */
document.addEventListener('keydown', (e) => {
    // Ctrl/Cmd + K for search
    if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
        e.preventDefault();
        const searchInput = document.getElementById('globalSearch') || document.getElementById('adminQuickSearch');
        if (searchInput) searchInput.focus();
    }
    
    // Escape to close modals
    if (e.key === 'Escape') {
        document.querySelectorAll('.modal-overlay.active').forEach(m => m.classList.remove('active'));
        document.querySelectorAll('.dropdown.active').forEach(d => d.classList.remove('active'));
        const searchResults = document.getElementById('searchResults');
        if (searchResults) searchResults.classList.remove('active');
    }
});

/* ============================================
   Service Worker Registration (for caching)
   ============================================ */
if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
        navigator.serviceWorker.register('sw.js')
            .then(reg => {
                console.log('SW registered:', reg.scope);
                /* Check for updates every 30 minutes */
                setInterval(() => reg.update(), 1800000);
            })
            .catch(err => console.log('SW registration failed:', err));
    });
}

/* ============================================
   Online/Offline Detection
   ============================================ */
window.addEventListener('online', () => {
    showDashboardToast('You are back online!');
});

window.addEventListener('offline', () => {
    showDashboardToast('You are offline. Some features may not work.');
});
