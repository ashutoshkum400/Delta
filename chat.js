/* ============================================
   DeltaConnect - Live Chat Engine (Enhanced)
   Full real-time messaging with bot simulation,
   typing indicators, emoji, animations, and
   cross-device mobile/tablet/desktop support
   ============================================ */

const ChatEngine = {
    HISTORY_KEY: 'delta_chat_history',
    TYPING_KEY: 'delta_typing_state',
    activeUser: null,
    socket: null,
    searchTimeout: null,
    typingTimeout: null,
    isTyping: false,
    emojiPickerOpen: false,
    isMobile: /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent),
    isTouchDevice: 'ontouchstart' in window || navigator.maxTouchPoints > 0,

    /* Bot reply engine - simulates realistic responses */
    botReplies: {
        greetings: [
            "Hey there! 😊 How's it going?",
            "Hi! Great to hear from you! 👋",
            "Hello! What's up? 🌟",
            "Hey! So nice to connect with you! 💫"
        ],
        dating: [
            "That sounds wonderful! I'd love to know more about you 😊",
            "You seem really interesting! What are your hobbies? 🎨",
            "I love that! We should definitely hang out sometime ☕",
            "You have great taste! What kind of music do you like? 🎵"
        ],
        travel: [
            "Travel is the best! Where's your dream destination? ✈️",
            "Oh wow! I've always wanted to visit there! 🌍",
            "That's amazing! Any travel tips? 🗺️",
            "Adventure awaits! When's your next trip? 🧳"
        ],
        music: [
            "Love that! Music is life 🎶 What's your current favorite?",
            "Great taste in music! Have you been to any concerts lately? 🎸",
            "That's a vibe! I've been listening to a lot of indie lately 🎵",
            "Oh nice! Do you play any instruments? 🎹"
        ],
        tech: [
            "Tech is fascinating! Are you into AI or more into web dev? 💻",
            "That's really cool! I've been exploring new frameworks lately 🚀",
            "Impressive! What languages do you work with? 🖥️",
            "The tech world moves so fast! What are you building? ⚡"
        ],
        general: [
            "That's really interesting! Tell me more 😊",
            "I totally agree! It's great connecting with like-minded people ✨",
            "Haha that's awesome! You seem really fun to talk to 😄",
            "For sure! So what brings you to DeltaConnect? 🎯",
            "That's cool! I'm always looking to meet new people here 💬",
            "Nice! I've been having some great conversations on here 🌟",
            "Absolutely! It's important to stay connected 🤝",
            "Love that energy! What else are you passionate about? 💫"
        ],
        questions: [
            "What do you do for fun? 🎮",
            "Have you tried any new restaurants lately? 🍕",
            "What's the best book you've read recently? 📚",
            "Are you a morning person or night owl? 🌙",
            "What's your favorite way to unwind? 🧘"
        ]
    },

    init() {
        if (!document.getElementById('chatWidget')) return;

        this.bindElements();
        this.bindEvents();
        this.renderConversationList();
        this.seedDemoConversations();
        this.startPolling();
        this.setupMobileOptimizations();
        this.injectEmojiPicker();
    },

    bindElements() {
        this.widget = document.getElementById('chatWidget');
        this.header = document.getElementById('chatHeader');
        this.body = document.getElementById('chatBody');
        this.searchInput = document.getElementById('chatUserSearch');
        this.liveResults = document.getElementById('chatLiveResults');
        this.list = document.getElementById('chatList');
        this.windowHeader = document.getElementById('chatWindowHeader');
        this.messages = document.getElementById('chatMessages');
        this.compose = document.getElementById('chatCompose');
        this.messageInput = document.getElementById('chatMessageInput');
        this.sendBtn = document.getElementById('chatSendBtn');
        this.badge = document.getElementById('chatBadge');
    },

    bindEvents() {
        /* Message button in nav */
        document.getElementById('msgBtn')?.addEventListener('click', () => {
            this.body?.classList.remove('collapsed');
            this.openWidget();
        });

        /* Sidebar/mobile nav messages link */
        document.querySelectorAll('[data-section="messages"]').forEach(link => {
            link.addEventListener('click', (e) => {
                e.preventDefault();
                this.body?.classList.remove('collapsed');
                this.openWidget();
                if (this.searchInput) this.searchInput.focus();
            });
        });

        /* Chat search with debounce */
        this.searchInput?.addEventListener('input', () => {
            clearTimeout(this.searchTimeout);
            this.searchTimeout = setTimeout(() => this.searchUsers(this.searchInput.value.trim()), 220);
        });

        /* Close search results when clicking outside */
        document.addEventListener('click', (e) => {
            if (this.liveResults && !this.liveResults.contains(e.target) && e.target !== this.searchInput) {
                this.liveResults.classList.remove('active');
            }
        });

        /* Send message */
        this.compose?.addEventListener('submit', (event) => {
            event.preventDefault();
            this.sendMessage();
        });

        /* Typing indicator on input */
        this.messageInput?.addEventListener('input', () => {
            this.handleTyping();
        });

        /* Handle Enter key for send */
        this.messageInput?.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                this.sendMessage();
            }
        });

        /* Mobile: close chat on back gesture */
        window.addEventListener('popstate', () => {
            if (this.isMobile && this.widget?.classList.contains('expanded')) {
                this.closeExpandedChat();
            }
        });
    },

    /* ---- Widget Open/Close with animations ---- */
    openWidget() {
        if (!this.widget) return;
        this.widget.classList.add('open');
        this.widget.classList.remove('collapsed-widget');
        this.updateUnreadBadge();
    },

    /* ---- Mobile Optimizations ---- */
    setupMobileOptimizations() {
        if (!this.isMobile) return;

        /* Auto-expand chat on mobile when opened */
        if (this.messageInput) {
            this.messageInput.addEventListener('focus', () => {
                /* Scroll chat into view on mobile keyboard open */
                setTimeout(() => {
                    this.messages?.scrollTo({ top: this.messages.scrollHeight, behavior: 'smooth' });
                }, 300);
            });
        }

        /* Touch swipe to close chat window */
        if (this.messages) {
            let startY = 0;
            this.messages.addEventListener('touchstart', (e) => {
                startY = e.touches[0].clientY;
            }, { passive: true });

            this.messages.addEventListener('touchend', (e) => {
                const diff = e.changedTouches[0].clientY - startY;
                if (diff > 80 && this.messages.scrollTop === 0) {
                    /* Swipe down at top = close chat window */
                    this.closeActiveChat();
                }
            }, { passive: true });
        }

        /* Touch feedback on send button */
        if (this.sendBtn) {
            this.sendBtn.addEventListener('touchstart', () => {
                this.sendBtn.style.transform = 'scale(0.9)';
            }, { passive: true });
            this.sendBtn.addEventListener('touchend', () => {
                this.sendBtn.style.transform = 'scale(1)';
            }, { passive: true });
        }
    },

    /* ---- Emoji Picker ---- */
    injectEmojiPicker() {
        const emojis = ['😊','😂','❤️','🔥','👍','😍','🎉','✨','😎','🥰','😏','🤔','💪','🙌','💯','👀','🥳','😴','🤗','💕','😘','🌟','☕','🎵','✈️','🌍','🎮','📚','🍕','🧘'];

        const picker = document.createElement('div');
        picker.className = 'chat-emoji-picker';
        picker.id = 'chatEmojiPicker';
        picker.innerHTML = `
            <div class="emoji-picker-header">
                <span>Emoji</span>
                <button type="button" class="emoji-close-btn" onclick="ChatEngine.toggleEmojiPicker()"><i class="fas fa-times"></i></button>
            </div>
            <div class="emoji-grid">
                ${emojis.map(e => `<button type="button" class="emoji-btn" onclick="ChatEngine.insertEmoji('${e}')">${e}</button>`).join('')}
            </div>
        `;

        /* Insert before the compose form */
        if (this.compose?.parentNode) {
            this.compose.parentNode.insertBefore(picker, this.compose);
        }

        /* Add emoji toggle button to compose */
        const emojiToggle = document.createElement('button');
        emojiToggle.type = 'button';
        emojiToggle.className = 'chat-emoji-toggle';
        emojiToggle.id = 'chatEmojiToggle';
        emojiToggle.innerHTML = '<i class="far fa-smile"></i>';
        emojiToggle.addEventListener('click', () => this.toggleEmojiPicker());

        if (this.compose) {
            this.compose.insertBefore(emojiToggle, this.messageInput);
        }
    },

    toggleEmojiPicker() {
        const picker = document.getElementById('chatEmojiPicker');
        if (!picker) return;
        this.emojiPickerOpen = !this.emojiPickerOpen;
        picker.classList.toggle('active', this.emojiPickerOpen);
    },

    insertEmoji(emoji) {
        if (!this.messageInput) return;
        const start = this.messageInput.selectionStart;
        const end = this.messageInput.selectionEnd;
        const value = this.messageInput.value;
        this.messageInput.value = value.substring(0, start) + emoji + value.substring(end);
        this.messageInput.focus();
        this.messageInput.selectionStart = this.messageInput.selectionEnd = start + emoji.length;
        this.emojiPickerOpen = false;
        document.getElementById('chatEmojiPicker')?.classList.remove('active');
    },

    /* ---- User Search ---- */
    async searchUsers(query) {
        if (!this.liveResults) return;

        if (query.length < 2) {
            this.liveResults.innerHTML = '';
            this.liveResults.classList.remove('active');
            return;
        }

        const users = await this.findUsers(query);
        this.liveResults.classList.add('active');

        if (!users.length) {
            this.liveResults.innerHTML = '<div class="chat-empty-row">No users found.</div>';
            return;
        }

        this.liveResults.innerHTML = users.slice(0, 8).map(user => `
            <button type="button" class="chat-search-result" onclick="ChatEngine.openChat('${this.escapeAttr(user.email)}')">
                <span class="chat-avatar" style="background:${this.getGradient(user)};">${this.getInitials(user)}</span>
                <span>
                    <strong>${this.escapeHtml(user.firstName)} ${this.escapeHtml(user.lastName)}</strong>
                    <small>${this.escapeHtml(user.location || 'Unknown location')} · ${this.escapeHtml(user.device?.type || 'web')}</small>
                </span>
            </button>
        `).join('');
    },

    async findUsers(query) {
        const currentEmail = SessionManager.getSession()?.email;
        const q = query.toLowerCase();
        return UserStorage.getAll()
            .filter(user => user.email !== currentEmail && user.status !== 'blocked')
            .filter(user => [user.firstName, user.lastName, user.email, user.location, ...(user.interests || [])].join(' ').toLowerCase().includes(q));
    },

    /* ---- Open Chat Thread ---- */
    async openChat(email) {
        const user = UserStorage.getByEmail(email) || (await this.findUsers(email))[0];
        if (!user) return;

        this.activeUser = this.normalizeUser(user);
        this.liveResults.innerHTML = '';
        this.liveResults.classList.remove('active');
        if (this.searchInput) this.searchInput.value = '';

        const isOnline = Date.now() - (this.activeUser.lastActive || 0) < 300000;
        this.windowHeader.innerHTML = `
            <button type="button" class="chat-back-btn" onclick="ChatEngine.closeActiveChat()" title="Back"><i class="fas fa-arrow-left"></i></button>
            <div class="chat-window-user">
                <span class="chat-avatar" style="background:${this.getGradient(this.activeUser)};">${this.getInitials(this.activeUser)}
                    ${isOnline ? '<span class="online-dot"></span>' : ''}
                </span>
                <span>
                    <strong>${this.escapeHtml(this.activeUser.firstName)} ${this.escapeHtml(this.activeUser.lastName)}</strong>
                    <small>${isOnline ? '🟢 Online' : this.escapeHtml(this.activeUser.device?.type || 'desktop')} · ${this.escapeHtml(this.activeUser.location || '')}</small>
                </span>
            </div>
            <button type="button" class="chat-profile-btn" onclick="window.open('profile.html?user=${encodeURIComponent(this.activeUser.email)}','_blank')" title="View Profile"><i class="fas fa-user"></i></button>
        `;

        this.messageInput.disabled = false;
        this.sendBtn.disabled = false;
        this.messageInput.focus();

        /* Show chat window, hide list */
        const chatWindow = document.getElementById('chatWindow');
        if (chatWindow) chatWindow.classList.add('active');
        if (this.list) this.list.classList.add('hidden');

        this.markConversationRead(this.activeUser.email);
        this.renderMessages();
        this.renderConversationList();
    },

    closeActiveChat() {
        this.activeUser = null;
        const chatWindow = document.getElementById('chatWindow');
        if (chatWindow) chatWindow.classList.remove('active');
        if (this.list) this.list.classList.remove('hidden');
        if (this.windowHeader) this.windowHeader.innerHTML = '<span>Select a chat</span>';
        if (this.messageInput) { this.messageInput.disabled = true; this.messageInput.value = ''; }
        if (this.sendBtn) this.sendBtn.disabled = true;
        if (this.messages) this.messages.innerHTML = '';
    },

    /* ---- Typing Indicator ---- */
    handleTyping() {
        if (!this.activeUser) return;
        this.isTyping = true;
        clearTimeout(this.typingTimeout);
        this.typingTimeout = setTimeout(() => {
            this.isTyping = false;
        }, 2000);
    },

    showTypingIndicator() {
        if (!this.messages) return;
        /* Remove existing indicator first */
        const existing = this.messages.querySelector('.typing-indicator');
        if (existing) return;

        const indicator = document.createElement('div');
        indicator.className = 'chat-message theirs typing-indicator';
        indicator.innerHTML = `
            <div class="chat-bubble typing-bubble">
                <span class="typing-dot"></span>
                <span class="typing-dot"></span>
                <span class="typing-dot"></span>
            </div>
        `;
        this.messages.appendChild(indicator);
        this.messages.scrollTop = this.messages.scrollHeight;
    },

    hideTypingIndicator() {
        const indicator = this.messages?.querySelector('.typing-indicator');
        if (indicator) indicator.remove();
    },

    /* ---- Send Message ---- */
    async sendMessage() {
        const text = this.messageInput?.value.trim();
        const session = SessionManager.getSession();
        if (!text || !session || !this.activeUser) return;

        const currentUser = UserStorage.getByEmail(session.email) || session;
        const message = this.normalizeMessage({
            id: `local_${Date.now()}_${Math.random().toString(36).slice(2)}`,
            senderEmail: session.email,
            senderName: `${currentUser.firstName || session.firstName || 'User'} ${currentUser.lastName || ''}`.trim(),
            receiverEmail: this.activeUser.email,
            receiverName: `${this.activeUser.firstName} ${this.activeUser.lastName}`.trim(),
            body: text,
            createdAt: Date.now(),
            status: 'sent',
            device: DeviceDetector.getDeviceInfo()
        });

        this.storeMessage(message);
        this.messageInput.value = '';
        this.renderMessages();
        this.renderConversationList();

        /* Simulate bot reply after a delay */
        this.simulateBotReply(this.activeUser, message);
    },

    /* ---- Bot Reply Simulation ---- */
    simulateBotReply(peerUser, userMessage) {
        const delay = 1000 + Math.random() * 2500;

        /* Show typing indicator */
        setTimeout(() => this.showTypingIndicator(), delay * 0.4);

        setTimeout(() => {
            this.hideTypingIndicator();

            const replyText = this.generateBotReply(peerUser, userMessage);
            const botMessage = this.normalizeMessage({
                id: `bot_${Date.now()}_${Math.random().toString(36).slice(2)}`,
                senderEmail: peerUser.email,
                senderName: `${peerUser.firstName} ${peerUser.lastName}`.trim(),
                receiverEmail: SessionManager.getSession()?.email,
                receiverName: SessionManager.getSession()?.firstName || 'User',
                body: replyText,
                createdAt: Date.now(),
                status: 'delivered',
                readAt: null,
                device: peerUser.device || { type: 'web' }
            });

            this.storeMessage(botMessage);
            this.renderMessages();
            this.renderConversationList();

            /* Update badge if not the active chat */
            if (!this.activeUser || this.activeUser.email !== peerUser.email) {
                this.updateUnreadBadge();
            }

            /* Sometimes send a follow-up question */
            if (Math.random() > 0.6) {
                setTimeout(() => {
                    this.showTypingIndicator();
                    setTimeout(() => {
                        this.hideTypingIndicator();
                        const question = this.botReplies.questions[Math.floor(Math.random() * this.botReplies.questions.length)];
                        const followUp = this.normalizeMessage({
                            id: `bot_fq_${Date.now()}_${Math.random().toString(36).slice(2)}`,
                            senderEmail: peerUser.email,
                            senderName: `${peerUser.firstName} ${peerUser.lastName}`.trim(),
                            receiverEmail: SessionManager.getSession()?.email,
                            receiverName: SessionManager.getSession()?.firstName || 'User',
                            body: question,
                            createdAt: Date.now(),
                            status: 'delivered',
                            readAt: null,
                            device: peerUser.device || { type: 'web' }
                        });
                        this.storeMessage(followUp);
                        this.renderMessages();
                        this.renderConversationList();
                    }, 1500 + Math.random() * 2000);
                }, 800);
            }
        }, delay);
    },

    generateBotReply(peerUser, userMessage) {
        const text = (userMessage.body || '').toLowerCase();
        const name = peerUser.firstName || 'Friend';

        /* Context-aware replies */
        if (/^(hi|hey|hello|sup|yo|howdy|hola)/i.test(text)) {
            return this.pickRandom(this.botReplies.greetings);
        }
        if (/(date|dating|love|relationship|match|crush|cute|beautiful|handsome)/i.test(text)) {
            return this.pickRandom(this.botReplies.dating);
        }
        if (/(travel|trip|vacation|beach|mountain|flight|city|country)/i.test(text)) {
            return this.pickRandom(this.botReplies.travel);
        }
        if (/(music|song|band|concert|guitar|piano|sing|spotify)/i.test(text)) {
            return this.pickRandom(this.botReplies.music);
        }
        if (/(code|tech|program|computer|app|software|develop|web|ai|javascript)/i.test(text)) {
            return this.pickRandom(this.botReplies.tech);
        }

        return this.pickRandom(this.botReplies.general);
    },

    pickRandom(arr) {
        return arr[Math.floor(Math.random() * arr.length)];
    },

    /* ---- Render Messages ---- */
    renderMessages() {
        if (!this.messages || !this.activeUser) return;

        const session = SessionManager.getSession();
        const items = this.getConversation(this.activeUser.email);

        if (!items.length) {
            this.messages.innerHTML = `
                <div class="chat-thread-empty">
                    <div class="chat-empty-illustration">
                        <i class="far fa-comment-dots"></i>
                    </div>
                    <p>Start a conversation with ${this.escapeHtml(this.activeUser.firstName)}!</p>
                    <small>Say hello and make a new connection ✨</small>
                </div>`;
            return;
        }

        this.messages.innerHTML = items.map((message, index) => {
            const mine = message.senderEmail === session?.email;
            const prevMessage = items[index - 1];
            const showAvatar = !prevMessage || prevMessage.senderEmail !== message.senderEmail;
            const timeStr = this.formatTime(message.createdAt);
            const dateStr = this.formatDate(message.createdAt);
            const prevDateStr = prevMessage ? this.formatDate(prevMessage.createdAt) : null;
            const showDateDivider = dateStr !== prevDateStr;

            let html = '';

            /* Date divider */
            if (showDateDivider) {
                html += `<div class="chat-date-divider"><span>${dateStr}</span></div>`;
            }

            html += `
                <div class="chat-message ${mine ? 'mine' : 'theirs'} ${showAvatar ? 'new-sender' : ''} chat-msg-animate" style="animation-delay:${Math.min(index * 0.03, 0.3)}s">
                    ${!mine && showAvatar ? `<span class="chat-msg-avatar" style="background:${this.getGradient(this.normalizeUser({firstName: message.senderName?.split(' ')[0] || 'U', lastName: message.senderName?.split(' ')[1] || ''}))}">${(message.senderName?.[0] || 'U').toUpperCase()}</span>` : ''}
                    <div class="chat-bubble">${this.linkify(this.escapeHtml(message.body))}</div>
                    <span class="chat-msg-time">${timeStr} ${mine ? '<i class="fas fa-check' + (message.readAt ? '-double' : '') + '"></i>' : ''} · ${this.escapeHtml(message.device?.type || 'web')}</span>
                </div>
            `;

            return html;
        }).join('');

        this.messages.scrollTop = this.messages.scrollHeight;
    },

    /* Convert URLs to links */
    linkify(text) {
        const urlRegex = /(https?:\/\/[^\s]+)/g;
        return text.replace(urlRegex, '<a href="$1" target="_blank" rel="noopener">$1</a>');
    },

    /* ---- Render Conversation List ---- */
    renderConversationList() {
        if (!this.list) return;

        const conversations = this.getConversations();
        this.updateUnreadBadge();

        if (!conversations.length) {
            this.list.innerHTML = `
                <div class="chat-empty-row">
                    <i class="far fa-comments" style="font-size:2rem;color:var(--gray-300);display:block;margin-bottom:8px;"></i>
                    Search a user and start chatting 💬
                </div>`;
            return;
        }

        this.list.innerHTML = conversations.map(item => {
            const isOnline = Date.now() - (item.user.lastActive || 0) < 300000;
            const isActive = this.activeUser?.email === item.user.email;
            return `
                <button type="button" class="chat-item ${item.unread ? 'unread' : ''} ${isActive ? 'active-chat' : ''}" onclick="ChatEngine.openChat('${this.escapeAttr(item.user.email)}')">
                    <span class="chat-avatar" style="background:${this.getGradient(item.user)};">
                        ${this.getInitials(item.user)}
                        ${isOnline ? '<span class="online-dot"></span>' : ''}
                    </span>
                    <span class="chat-item-info">
                        <strong>${this.escapeHtml(item.user.firstName)} ${this.escapeHtml(item.user.lastName)}</strong>
                        <p>${this.escapeHtml(item.lastMessage.body).substring(0, 50)}${item.lastMessage.body.length > 50 ? '...' : ''}</p>
                    </span>
                    <span class="chat-time">${this.formatTimeShort(item.lastMessage.createdAt)}</span>
                    ${item.unread ? '<span class="chat-unread-dot"></span>' : ''}
                </button>
            `;
        }).join('');
    },

    /* ---- Seed Demo Conversations ---- */
    seedDemoConversations() {
        const history = this.getHistory();
        if (history.length > 0) return; /* Only seed if empty */

        const session = SessionManager.getSession();
        if (!session) return;

        const users = UserStorage.getAll().filter(u => u.email !== session.email && u.status === 'active');
        if (!users.length) return;

        /* Create 2-3 demo conversations */
        const demoUsers = users.slice(0, Math.min(3, users.length));
        const now = Date.now();

        const demoMessages = [];
        demoUsers.forEach((user, idx) => {
            const messages = [
                {
                    body: `Hey ${session.firstName || 'there'}! I saw we have some interests in common 😊`,
                    delay: 7200000 + idx * 3600000
                },
                {
                    body: `I'm from ${user.location || 'around here'} - you should visit sometime!`,
                    delay: 7100000 + idx * 3600000
                }
            ];

            messages.forEach(msg => {
                demoMessages.push(this.normalizeMessage({
                    id: `demo_${idx}_${Date.now()}_${Math.random().toString(36).slice(2)}`,
                    senderEmail: user.email,
                    senderName: `${user.firstName} ${user.lastName}`,
                    receiverEmail: session.email,
                    receiverName: `${session.firstName || ''} ${session.lastName || ''}`,
                    body: msg.body,
                    createdAt: now - msg.delay,
                    status: 'delivered',
                    readAt: idx === 0 ? now : null,
                    device: user.device || { type: 'web' }
                }));
            });
        });

        CacheManager.set(this.HISTORY_KEY, demoMessages);
        this.renderConversationList();
    },

    /* ---- Polling ---- */
    startPolling() {
        if (this.pollingTimer) return;

        this.pollingTimer = setInterval(() => {
            if (!SessionManager.getSession() || document.hidden) return;
            this.renderConversationList();
        }, 5000);
    },

    /* ---- Conversations ---- */
    getConversations() {
        const session = SessionManager.getSession();
        if (!session) return [];

        const map = new Map();
        this.getHistory()
            .filter(message => message.senderEmail === session.email || message.receiverEmail === session.email)
            .sort((a, b) => b.createdAt - a.createdAt)
            .forEach(message => {
                const peerEmail = message.senderEmail === session.email ? message.receiverEmail : message.senderEmail;
                if (map.has(peerEmail)) return;

                const storedUser = UserStorage.getByEmail(peerEmail);
                const user = storedUser || {
                    firstName: message.senderEmail === session.email ? (message.receiverName || 'User').split(' ')[0] : (message.senderName || 'User').split(' ')[0],
                    lastName: message.senderEmail === session.email ? (message.receiverName || '').split(' ').slice(1).join(' ') : (message.senderName || '').split(' ').slice(1).join(' '),
                    email: peerEmail,
                    location: '',
                    lastActive: message.createdAt,
                    device: message.device || { type: 'web' }
                };

                map.set(peerEmail, {
                    user: this.normalizeUser(user),
                    lastMessage: message,
                    unread: message.receiverEmail === session.email && !message.readAt
                });
            });

        return Array.from(map.values());
    },

    getConversation(peerEmail) {
        const session = SessionManager.getSession();
        if (!session) return [];

        return this.getHistory()
            .filter(message => (
                (message.senderEmail === session.email && message.receiverEmail === peerEmail) ||
                (message.senderEmail === peerEmail && message.receiverEmail === session.email)
            ))
            .sort((a, b) => a.createdAt - b.createdAt);
    },

    markConversationRead(peerEmail) {
        const session = SessionManager.getSession();
        const history = this.getHistory().map(message => {
            if (message.senderEmail === peerEmail && message.receiverEmail === session?.email) {
                return { ...message, readAt: message.readAt || Date.now() };
            }
            return message;
        });
        CacheManager.set(this.HISTORY_KEY, history);
        this.updateUnreadBadge();
    },

    updateUnreadBadge() {
        if (!this.badge) return;
        const session = SessionManager.getSession();
        const unread = this.getHistory().filter(message => message.receiverEmail === session?.email && !message.readAt).length;
        this.badge.textContent = unread;
        this.badge.style.display = unread ? 'inline-flex' : 'none';

        /* Also update nav message badge */
        const navBadge = document.querySelector('#msgBtn .badge');
        if (navBadge) {
            navBadge.textContent = unread;
            navBadge.style.display = unread ? 'inline-flex' : 'none';
        }
    },

    /* ---- Storage ---- */
    getHistory() {
        return CacheManager.get(this.HISTORY_KEY) || [];
    },

    storeMessage(message) {
        const history = this.getHistory();
        const index = history.findIndex(item => item.id === message.id);
        if (index >= 0) history[index] = { ...history[index], ...message };
        else history.push(message);
        CacheManager.set(this.HISTORY_KEY, history);
    },

    /* ---- Helpers ---- */
    normalizeMessage(message) {
        return {
            id: message.id || String(message.message_id || `msg_${Date.now()}`),
            senderEmail: message.senderEmail || message.sender_email || '',
            senderName: message.senderName || message.sender_name || 'User',
            receiverEmail: message.receiverEmail || message.receiver_email || '',
            receiverName: message.receiverName || message.receiver_name || 'User',
            body: message.body || message.message || '',
            createdAt: Number(message.createdAt || message.created_at || Date.now()),
            readAt: message.readAt || message.read_at || null,
            status: message.status || 'sent',
            device: message.device || { type: message.device_type || 'web' }
        };
    },

    normalizeUser(user) {
        return {
            id: user.id || user.email,
            firstName: user.firstName || user.first_name || 'User',
            lastName: user.lastName || user.last_name || '',
            email: user.email,
            location: user.location || '',
            lastActive: Number(user.lastActive || user.last_active || Date.now() - 7200000),
            device: user.device || { type: user.device_type || 'web' },
            interests: user.interests || []
        };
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

    formatTime(timestamp) {
        const date = new Date(Number(timestamp));
        return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    },

    formatTimeShort(timestamp) {
        const now = Date.now();
        const diff = now - Number(timestamp);

        if (diff < 60000) return 'now';
        if (diff < 3600000) return Math.floor(diff / 60000) + 'm';
        if (diff < 86400000) return Math.floor(diff / 3600000) + 'h';
        if (diff < 604800000) return Math.floor(diff / 86400000) + 'd';
        return new Date(Number(timestamp)).toLocaleDateString([], { month: 'short', day: 'numeric' });
    },

    formatDate(timestamp) {
        const date = new Date(Number(timestamp));
        const today = new Date();
        const yesterday = new Date(today);
        yesterday.setDate(yesterday.getDate() - 1);

        if (date.toDateString() === today.toDateString()) return 'Today';
        if (date.toDateString() === yesterday.toDateString()) return 'Yesterday';
        return date.toLocaleDateString([], { weekday: 'long', month: 'short', day: 'numeric' });
    },

    showToast(message) {
        if (typeof showDashboardToast === 'function') showDashboardToast(message);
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

document.addEventListener('DOMContentLoaded', () => ChatEngine.init());
