/* ============================================
   DeltaConnect - Authentication Logic
   ============================================ */

document.addEventListener('DOMContentLoaded', () => {
    initLoginForm();
    initSignupForm();
    initTogglePassword();
    initPasswordStrength();
    initAvatarUpload();
    initBioCounter();
    checkRememberedUser();
});

/* ============================================
   Login Form
   ============================================ */
function initLoginForm() {
    const form = document.getElementById('loginForm');
    if (!form) return;

    form.addEventListener('submit', (e) => {
        e.preventDefault();
        handleLogin();
    });
}

function handleLogin() {
    const email = document.getElementById('loginEmail').value.trim();
    const password = document.getElementById('loginPassword').value;
    const rememberMe = document.getElementById('rememberMe')?.checked;
    const messageEl = document.getElementById('loginMessage');
    const btn = document.getElementById('loginBtn');

    // Show loading
    btn.querySelector('.btn-text').style.display = 'none';
    btn.querySelector('.btn-loader').style.display = 'inline-block';
    btn.disabled = true;

    // Simulate network delay
    setTimeout(() => {
        const user = UserStorage.getByEmail(email);

        if (!user) {
            showFormMessage(messageEl, 'error', 'No account found with this email.');
            resetButton(btn);
            return;
        }

        if (user.password !== password) {
            showFormMessage(messageEl, 'error', 'Incorrect password. Please try again.');
            resetButton(btn);
            return;
        }

        if (user.status === 'blocked') {
            showFormMessage(messageEl, 'error', 'Your account has been blocked. Contact support.');
            resetButton(btn);
            return;
        }

        // Success - create session
        const session = SessionManager.createSession(user);

        // Update last active
        UserStorage.update(email, { 
            lastActive: Date.now(),
            device: DeviceDetector.getDeviceInfo()
        });
        syncUserToServer(UserStorage.getByEmail(email));

        // Remember me
        if (rememberMe) {
            CookieManager.set('delta_remember', email, 90);
        } else {
            CookieManager.delete('delta_remember');
        }

        showFormMessage(messageEl, 'success', 'Login successful! Redirecting...');

        // Check if admin
        const isAdmin = email.includes('admin');
        
        setTimeout(() => {
            if (isAdmin) {
                window.location.href = 'admin.html';
            } else {
                window.location.href = 'dashboard.html';
            }
        }, 1200);
    }, 1000);
}

function checkRememberedUser() {
    const remembered = CookieManager.get('delta_remember');
    const emailInput = document.getElementById('loginEmail');
    if (remembered && emailInput) {
        emailInput.value = remembered;
    }
}

/* ============================================
   Signup Form
   ============================================ */
function initSignupForm() {
    const form = document.getElementById('signupForm');
    if (!form) return;

    form.addEventListener('submit', (e) => {
        e.preventDefault();
        handleSignup();
    });
}

function handleSignup() {
    const firstName = document.getElementById('firstName').value.trim();
    const lastName = document.getElementById('lastName').value.trim();
    const email = document.getElementById('signupEmail').value.trim();
    const password = document.getElementById('signupPassword').value;
    const confirmPassword = document.getElementById('confirmPassword').value;
    const dob = document.getElementById('dob')?.value;
    const gender = document.getElementById('gender')?.value;
    const location = document.getElementById('location')?.value;
    const bio = document.getElementById('bio')?.value;
    const lookingFor = document.getElementById('lookingFor')?.value;
    const agreeTerms = document.getElementById('agreeTerms')?.checked;
    const messageEl = document.getElementById('signupMessage');
    const btn = document.getElementById('signupBtn');

    // Validation
    if (!firstName || !lastName) {
        showFormMessage(messageEl, 'error', 'Please fill in your full name.');
        return;
    }

    if (!email || !email.includes('@')) {
        showFormMessage(messageEl, 'error', 'Please enter a valid email address.');
        return;
    }

    if (password.length < 8) {
        showFormMessage(messageEl, 'error', 'Password must be at least 8 characters.');
        return;
    }

    if (password !== confirmPassword) {
        showFormMessage(messageEl, 'error', 'Passwords do not match.');
        return;
    }

    // Check if email already exists
    if (UserStorage.getByEmail(email)) {
        showFormMessage(messageEl, 'error', 'An account with this email already exists.');
        return;
    }

    if (!agreeTerms) {
        showFormMessage(messageEl, 'error', 'Please agree to the Terms of Service.');
        return;
    }

    // Get interests
    const interests = [];
    document.querySelectorAll('input[name="interests"]:checked').forEach(cb => {
        interests.push(cb.value);
    });

    if (interests.length < 3) {
        showFormMessage(messageEl, 'error', 'Please select at least 3 interests.');
        return;
    }

    // Show loading
    btn.querySelector('.btn-text').style.display = 'none';
    btn.querySelector('.btn-loader').style.display = 'inline-block';
    btn.disabled = true;

    // Simulate network delay
    setTimeout(() => {
        const newUser = UserStorage.add({
            firstName,
            lastName,
            email,
            password,
            dob: dob || '',
            gender: gender || '',
            location: location || '',
            bio: bio || '',
            lookingFor: lookingFor || '',
            interests,
            avatar: null
        });

        // Create session
        SessionManager.createSession(newUser);
        syncUserToServer(newUser);

        // Save cookie for cross-device tracking
        CookieManager.set('delta_new_user', { email, name: firstName }, 30);

        showFormMessage(messageEl, 'success', 'Account created successfully! Redirecting to dashboard...');

        setTimeout(() => {
            window.location.href = 'dashboard.html';
        }, 1500);
    }, 1200);
}

/* ============================================
   Signup Steps Navigation
   ============================================ */
function nextStep(step) {
    // Validate current step
    if (step === 2) {
        const firstName = document.getElementById('firstName').value.trim();
        const lastName = document.getElementById('lastName').value.trim();
        const email = document.getElementById('signupEmail').value.trim();
        const password = document.getElementById('signupPassword').value;
        const confirmPassword = document.getElementById('confirmPassword').value;

        if (!firstName || !lastName) { shakeField('firstName'); return; }
        if (!email || !email.includes('@')) { shakeField('signupEmail'); return; }
        if (password.length < 8) { shakeField('signupPassword'); return; }
        if (password !== confirmPassword) { shakeField('confirmPassword'); return; }
    }

    if (step === 3) {
        const dob = document.getElementById('dob')?.value;
        const gender = document.getElementById('gender')?.value;
        const location = document.getElementById('location')?.value;

        if (!dob) { shakeField('dob'); return; }
        if (!gender) { shakeField('gender'); return; }
        if (!location) { shakeField('location'); return; }
    }

    // Navigate steps
    document.querySelectorAll('.signup-step').forEach(s => s.classList.remove('active'));
    document.getElementById('step' + step).classList.add('active');

    // Update progress
    document.querySelectorAll('.progress-step').forEach(s => {
        const stepNum = parseInt(s.dataset.step);
        s.classList.remove('active', 'completed');
        if (stepNum < step) s.classList.add('completed');
        if (stepNum === step) s.classList.add('active');
    });

    // Update progress bars
    if (step >= 2) {
        document.getElementById('progressFill1').style.width = '100%';
    }
    if (step >= 3) {
        document.getElementById('progressFill2').style.width = '100%';
    }
}

function prevStep(step) {
    document.querySelectorAll('.signup-step').forEach(s => s.classList.remove('active'));
    document.getElementById('step' + step).classList.add('active');

    document.querySelectorAll('.progress-step').forEach(s => {
        const stepNum = parseInt(s.dataset.step);
        s.classList.remove('active', 'completed');
        if (stepNum < step) s.classList.add('completed');
        if (stepNum === step) s.classList.add('active');
    });
}

/* ============================================
   Toggle Password Visibility
   ============================================ */
function initTogglePassword() {
    document.querySelectorAll('.toggle-password').forEach(btn => {
        btn.addEventListener('click', function() {
            const input = this.previousElementSibling?.tagName === 'INPUT' 
                ? this.previousElementSibling 
                : this.parentElement.querySelector('input');
            if (!input) return;
            
            const type = input.type === 'password' ? 'text' : 'password';
            input.type = type;
            this.querySelector('i').className = type === 'password' ? 'fas fa-eye' : 'fas fa-eye-slash';
        });
    });
}

/* ============================================
   Password Strength
   ============================================ */
function initPasswordStrength() {
    const passwordInput = document.getElementById('signupPassword');
    if (!passwordInput) return;

    passwordInput.addEventListener('input', function() {
        const password = this.value;
        const strength = calculatePasswordStrength(password);
        const fill = document.getElementById('strengthFill');
        const text = document.getElementById('strengthText');

        if (fill && text) {
            fill.style.width = strength.percent + '%';
            fill.style.background = strength.color;
            text.textContent = strength.label;
            text.style.color = strength.color;
        }
    });
}

function calculatePasswordStrength(password) {
    let score = 0;
    if (password.length >= 8) score++;
    if (password.length >= 12) score++;
    if (/[a-z]/.test(password) && /[A-Z]/.test(password)) score++;
    if (/\d/.test(password)) score++;
    if (/[^a-zA-Z0-9]/.test(password)) score++;

    const levels = [
        { percent: 0, label: 'Password Strength', color: '#ddd' },
        { percent: 20, label: 'Very Weak', color: '#f5576c' },
        { percent: 40, label: 'Weak', color: '#ff6b6b' },
        { percent: 60, label: 'Fair', color: '#ffd93d' },
        { percent: 80, label: 'Strong', color: '#43e97b' },
        { percent: 100, label: 'Very Strong', color: '#38f9d7' }
    ];

    return levels[score] || levels[0];
}

/* ============================================
   Avatar Upload
   ============================================ */
function initAvatarUpload() {
    const upload = document.getElementById('avatarUpload');
    const input = document.getElementById('avatarInput');
    const preview = document.getElementById('avatarPreview');

    if (!upload || !input) return;

    upload.addEventListener('click', () => input.click());

    input.addEventListener('change', function() {
        const file = this.files[0];
        if (file) {
            const reader = new FileReader();
            reader.onload = (e) => {
                if (preview) {
                    preview.innerHTML = '';
                    preview.style.backgroundImage = `url(${e.target.result})`;
                    preview.style.backgroundSize = 'cover';
                    preview.style.backgroundPosition = 'center';
                    preview.style.borderStyle = 'solid';
                    preview.style.borderColor = 'var(--primary)';
                }
                // Store avatar data
                CacheManager.set('delta_avatar_temp', e.target.result);
            };
            reader.readAsDataURL(file);
        }
    });
}

/* ============================================
   Bio Character Counter
   ============================================ */
function initBioCounter() {
    const bio = document.getElementById('bio');
    const counter = document.getElementById('bioCount');
    if (!bio || !counter) return;

    bio.addEventListener('input', function() {
        counter.textContent = this.value.length;
        if (this.value.length > 280) {
            counter.style.color = 'var(--accent)';
        } else {
            counter.style.color = '';
        }
    });
}

/* ============================================
   Helpers
   ============================================ */
function showFormMessage(el, type, message) {
    if (!el) return;
    el.className = 'form-message ' + type;
    el.textContent = message;
    el.style.display = 'block';
    
    // Auto-hide after 5s
    setTimeout(() => {
        el.style.display = 'none';
    }, 5000);
}

function resetButton(btn) {
    if (!btn) return;
    btn.querySelector('.btn-text').style.display = 'inline';
    btn.querySelector('.btn-loader').style.display = 'none';
    btn.disabled = false;
}

async function syncUserToServer(user) {
    if (!user) return;

    const origins = getApiOriginsForAuth();
    for (const origin of origins) {
        const urls = [`${origin}/api/users/sync`, `${origin}/api.php/users/sync`];
        for (const url of urls) {
            try {
                const response = await fetch(url, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(user)
                });
                if (response.ok) return;
            } catch {
                // Try next URL. Static/local mode still keeps the user in localStorage.
            }
        }
    }
}

function getApiOriginsForAuth() {
    const configured = window.DELTA_API_URL ? [window.DELTA_API_URL.replace(/\/$/, '')] : [];
    const isLocal = ['localhost', '127.0.0.1', ''].includes(window.location.hostname);
    return [...configured, '', ...(isLocal ? ['http://localhost:3001'] : [])]
        .filter((origin, index, all) => all.indexOf(origin) === index);
}

function shakeField(id) {
    const field = document.getElementById(id);
    if (!field) return;
    field.style.borderColor = 'var(--accent)';
    field.style.animation = 'shake 0.5s ease';
    field.focus();
    setTimeout(() => {
        field.style.borderColor = '';
        field.style.animation = '';
    }, 600);
}

// Logout function
function handleLogout() {
    SessionManager.endSession();
    CookieManager.delete('delta_session');
    window.location.href = 'login.html';
}
