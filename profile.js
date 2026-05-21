/* ============================================
   DeltaConnect - Profile Page Logic
   ============================================ */

const ProfileManager = {
    currentUser: null,
    profileData: null,
    isOwnProfile: true,
    viewedUserEmail: null,

    init() {
        if (!document.querySelector('.profile-page')) return;

        const session = SessionManager.getSession();
        if (!session) {
            window.location.href = 'login.html';
            return;
        }

        this.currentUser = session;

        /* Check if viewing another user's profile */
        const urlParams = new URLSearchParams(window.location.search);
        this.viewedUserEmail = urlParams.get('user');
        this.isOwnProfile = !this.viewedUserEmail || this.viewedUserEmail === session.email;

        this.profileData = this.loadProfileData();
        this.populateProfile();
        this.initTabs();
        this.initEditProfile();
        this.initCoverPhoto();
        this.initAvatarPhoto();
        this.initCreatePost();
        this.loadFriends();
        this.loadProfilePosts();
    },

    /* ============================================
       Load Profile Data
       ============================================ */
    loadProfileData() {
        const email = this.isOwnProfile ? this.currentUser.email : this.viewedUserEmail;
        const user = UserStorage.getByEmail(email);
        if (!user) return null;

        // Merge with any extra profile data stored separately
        const extraData = CacheManager.get('delta_profile_' + user.email) || {};
        return { ...user, ...extraData };
    },

    saveProfileData(updates) {
        if (!this.profileData) return;

        // Save to user storage
        UserStorage.update(this.profileData.email, updates);

        // Save extra profile fields
        const extraFields = {};
        const basicFields = ['firstName', 'lastName', 'email', 'password', 'dob', 'gender', 
                           'location', 'bio', 'lookingFor', 'interests', 'avatar', 'status',
                           'joinDate', 'lastActive', 'device', 'cookieId', 'posts', 'friends', 'likes'];

        Object.keys(updates).forEach(key => {
            if (!basicFields.includes(key)) {
                extraFields[key] = updates[key];
            }
        });

        CacheManager.set('delta_profile_' + this.profileData.email, extraFields);

        // Update local state
        this.profileData = { ...this.profileData, ...updates };
    },

    /* ============================================
       Populate Profile
       ============================================ */
    populateProfile() {
        const data = this.profileData;
        if (!data) return;

        const firstName = data.firstName || '';
        const lastName = data.lastName || '';
        const fullName = `${firstName} ${lastName}`.trim();
        const initials = (firstName[0] || '') + (lastName[0] || '');
        const age = UserStorage.calculateAge(data.dob);
        const isOnline = Date.now() - (data.lastActive || 0) < 300000;

        // Avatar & Name
        this.setText('avatarInitials', initials);
        this.setText('navAvatar', initials);
        this.setText('navUserName', firstName);
        this.setText('profileDisplayName', fullName);
        this.setText('profilePostAvatar', initials);

        // Online badge
        const onlineBadge = document.getElementById('avatarOnlineBadge');
        if (onlineBadge) {
            onlineBadge.style.background = isOnline ? 'var(--success)' : 'var(--gray-400)';
        }

        // Tagline
        this.setText('profileFriendsCount', data.friends || 0);
        this.setText('profileMatchCount', data.likes || 0);

        // Quick info
        const quickLocation = document.getElementById('profileQuickLocation');
        const quickWork = document.getElementById('profileQuickWork');
        const quickEducation = document.getElementById('profileQuickEducation');
        if (quickLocation) quickLocation.innerHTML = `<i class="fas fa-map-marker-alt"></i> ${data.location || 'Add location'}`;
        if (quickWork) quickWork.innerHTML = `<i class="fas fa-briefcase"></i> ${data.workplace || data.jobTitle || 'Add workplace'}`;
        if (quickEducation) quickEducation.innerHTML = `<i class="fas fa-graduation-cap"></i> ${data.education || 'Add education'}`;

        // Intro card
        this.setText('profileBio', data.bio || 'Tell people about yourself...');
        this.setText('introLocationText', data.location || '-');
        this.setText('introDOBText', data.dob ? new Date(data.dob).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }) : '-');
        this.setText('introGenderText', data.gender ? data.gender.charAt(0).toUpperCase() + data.gender.slice(1) : '-');
        this.setText('introLookingForText', data.lookingFor ? data.lookingFor.charAt(0).toUpperCase() + data.lookingFor.slice(1) : '-');
        this.setText('introJoinedText', data.joinDate || '-');
        this.setText('introDeviceText', data.device ? `${data.device.type} · ${data.device.browser}` : 'Desktop');

        // Friends sidebar count
        this.setText('friendsCountSidebar', data.friends || 0);
        this.setText('friendsCountMain', data.friends || 0);

        // About tab
        this.setText('aboutFullName', fullName);
        this.setText('aboutEmail', data.email);
        this.setText('aboutDOB', data.dob ? new Date(data.dob).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }) : '-');
        this.setText('aboutGender', data.gender ? data.gender.charAt(0).toUpperCase() + data.gender.slice(1) : '-');
        this.setText('aboutLocation', data.location || '-');
        this.setText('aboutLookingFor', data.lookingFor ? data.lookingFor.charAt(0).toUpperCase() + data.lookingFor.slice(1) : '-');
        this.setText('aboutBio', data.bio || '-');
        this.setText('aboutWorkplace', data.workplace || 'Add your workplace');
        this.setText('aboutEducation', data.education || 'Add your school/college');
        this.setText('aboutPhone', data.phone || 'Add phone number');
        this.setText('aboutWebsite', data.website || 'Add website');
        this.setText('aboutInstagram', data.instagram || 'Add Instagram');
        this.setText('aboutTwitter', data.twitter || 'Add Twitter');

        // Activity
        this.setText('activityDevice', DeviceDetector.getDeviceInfo().type + ' · ' + DeviceDetector.getBrowser());
        this.setText('activityJoinDate', data.joinDate || 'Today');

        // Dating profile
        this.setText('datingBioText', data.bio || data.datingBio || 'Write something about yourself that makes you stand out...');
        this.setText('datingLookingTag', data.lookingFor || 'Not specified');

        // Dating info grid
        this.setDatingInfo('datingHeight', data.height);
        this.setDatingInfo('datingJob', data.jobTitle);
        this.setDatingInfo('datingCompany', data.company || data.workplace);
        this.setDatingInfo('datingEducation', data.education);
        this.setDatingInfo('datingDrinking', data.drinking);
        this.setDatingInfo('datingSmoking', data.smoking);
        this.setDatingInfo('datingZodiac', data.zodiac);
        this.setDatingInfo('datingKids', data.kids);

        // Anthem
        this.setText('datingAnthemTitle', data.anthemTitle || 'Add your favorite song');
        this.setText('datingAnthemArtist', data.anthemArtist || '');

        // Prompts
        this.setText('prompt1Answer', data.prompt1 || 'Add your answer');
        this.setText('prompt2Answer', data.prompt2 || 'Add your answer');
        this.setText('prompt3Answer', data.prompt3 || 'Add your answer');

        // Interests display
        this.renderInterests(data.interests || []);

        // Dating interests
        this.renderDatingInterests(data.interests || []);

        // Cover photo
        if (data.coverPhoto) {
            const coverEl = document.getElementById('profileCoverPhoto');
            if (coverEl) coverEl.style.backgroundImage = `url(${data.coverPhoto})`;
        }

        // Avatar photo
        if (data.avatarPhoto) {
            const avatarEl = document.getElementById('profileAvatarLarge');
            if (avatarEl) {
                avatarEl.style.backgroundImage = `url(${data.avatarPhoto})`;
                avatarEl.style.backgroundSize = 'cover';
                avatarEl.style.backgroundPosition = 'center';
                avatarEl.querySelector('span').style.display = 'none';
            }
        }

        // Handle viewing another user's profile
        this.applyProfileViewMode();
    },

    setText(id, text) {
        const el = document.getElementById(id);
        if (el) el.textContent = text;
    },

    /* ============================================
       Profile View Mode (Own vs. Other User)
       ============================================ */
    applyProfileViewMode() {
        if (this.isOwnProfile) return;

        /* Hide edit buttons when viewing another user */
        const editElements = document.querySelectorAll('#editProfileBtn, #editCoverBtn, #editAvatarBtn, .btn-text, .dating-edit-btn');
        editElements.forEach(el => {
            if (el) el.style.display = 'none';
        });

        /* Change page title to reflect viewing another user */
        const data = this.profileData;
        if (data) {
            document.title = `${data.firstName} ${data.lastName} - DeltaConnect`;
        }

        /* Replace edit button area with Add Friend / Message buttons */
        const editBtn = document.getElementById('editProfileBtn');
        if (editBtn && editBtn.parentNode) {
            const actionBtns = document.createElement('div');
            actionBtns.className = 'profile-view-actions';
            actionBtns.innerHTML = `
                <a href="dashboard.html" class="btn-primary btn-sm"><i class="fas fa-user-plus"></i> Add Friend</a>
                <a href="dashboard.html" class="btn-secondary btn-sm" onclick="localStorage.setItem('delta_chat_open','${this.viewedUserEmail}');"><i class="fas fa-comment-dots"></i> Message</a>
                <a href="dashboard.html" class="btn-secondary btn-sm"><i class="fas fa-heart"></i> Like</a>
            `;
            editBtn.parentNode.replaceChild(actionBtns, editBtn);
        }

        /* Hide create post on other user's profile */
        const createPost = document.querySelector('.create-post-card');
        if (createPost) createPost.style.display = 'none';
    },

    setDatingInfo(id, value) {
        const el = document.getElementById(id);
        if (!el) return;
        if (value) {
            el.textContent = value;
            el.classList.remove('placeholder');
        } else {
            el.textContent = el.getAttribute('data-field') ? `Add ${el.getAttribute('data-field')}` : 'Add';
            el.classList.add('placeholder');
        }
    },

    renderInterests(interests) {
        const container = document.getElementById('profileInterestsDisplay');
        if (!container) return;

        const iconMap = {
            travel: 'plane', music: 'music', sports: 'futbol', cooking: 'utensils',
            photography: 'camera-retro', reading: 'book', gaming: 'gamepad', fitness: 'dumbbell',
            art: 'palette', movies: 'film', tech: 'laptop-code', nature: 'leaf',
            dancing: 'person-walking', pets: 'paw', fashion: 'shirt', yoga: 'spa'
        };

        container.innerHTML = interests.map(i => `
            <span class="interest-pill">
                <i class="fas fa-${iconMap[i] || 'star'}"></i> ${i.charAt(0).toUpperCase() + i.slice(1)}
            </span>
        `).join('');
    },

    renderDatingInterests(interests) {
        const container = document.getElementById('datingInterests');
        if (!container) return;

        const iconMap = {
            travel: 'plane', music: 'music', sports: 'futbol', cooking: 'utensils',
            photography: 'camera-retro', reading: 'book', gaming: 'gamepad', fitness: 'dumbbell',
            art: 'palette', movies: 'film', tech: 'laptop-code', nature: 'leaf',
            dancing: 'person-walking', pets: 'paw', fashion: 'shirt', yoga: 'spa'
        };

        container.innerHTML = interests.map(i => `
            <span class="interest-pill" style="background:rgba(240,147,251,0.1);color:var(--secondary);">
                <i class="fas fa-${iconMap[i] || 'star'}"></i> ${i.charAt(0).toUpperCase() + i.slice(1)}
            </span>
        `).join('');
    },

    /* ============================================
       Profile Tabs
       ============================================ */
    initTabs() {
        document.querySelectorAll('.profile-tab').forEach(tab => {
            tab.addEventListener('click', () => {
                // Update tab active state
                document.querySelectorAll('.profile-tab').forEach(t => t.classList.remove('active'));
                tab.classList.add('active');

                // Show tab content
                const tabName = tab.dataset.tab;
                document.querySelectorAll('.profile-tab-content').forEach(tc => tc.classList.remove('active'));
                const target = document.getElementById('tab-' + tabName);
                if (target) target.classList.add('active');
            });
        });

        // View all links that switch tabs
        document.querySelectorAll('[data-tab].view-all-link').forEach(link => {
            link.addEventListener('click', (e) => {
                e.preventDefault();
                const tabName = link.dataset.tab;
                const tab = document.querySelector(`.profile-tab[data-tab="${tabName}"]`);
                if (tab) tab.click();
            });
        });
    },

    /* ============================================
       Edit Profile Modal
       ============================================ */
    initEditProfile() {
        const editBtn = document.getElementById('editProfileBtn');
        const editDetailsBtn = document.getElementById('editDetailsBtn');
        const editOverviewBtn = document.getElementById('editOverviewBtn');
        const editProfileLinkNav = document.getElementById('editProfileLinkNav');
        const modal = document.getElementById('editProfileModal');
        const closeBtn = document.getElementById('closeEditProfile');
        const cancelBtn = document.getElementById('cancelEditProfile');
        const saveBtn = document.getElementById('saveEditProfile');

        const openModal = () => {
            this.populateEditForm();
            modal?.classList.add('active');
        };

        editBtn?.addEventListener('click', openModal);
        editDetailsBtn?.addEventListener('click', openModal);
        editOverviewBtn?.addEventListener('click', openModal);
        editProfileLinkNav?.addEventListener('click', (e) => { e.preventDefault(); openModal(); });

        closeBtn?.addEventListener('click', () => modal?.classList.remove('active'));
        cancelBtn?.addEventListener('click', () => modal?.classList.remove('active'));
        modal?.addEventListener('click', (e) => { if (e.target === modal) modal.classList.remove('active'); });

        saveBtn?.addEventListener('click', () => this.saveEditProfile());

        // Bio counter
        const editBio = document.getElementById('editBio');
        const editBioCount = document.getElementById('editBioCount');
        if (editBio && editBioCount) {
            editBio.addEventListener('input', () => {
                editBioCount.textContent = editBio.value.length;
            });
        }

        // Section edit buttons
        document.querySelectorAll('.edit-section-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                const section = btn.dataset.section;
                openModal();
                // Scroll to the relevant section after modal opens
                setTimeout(() => {
                    const sectionMap = { work: 1, contact: 2 };
                    const targetIndex = sectionMap[section];
                    if (targetIndex !== undefined) {
                        const sections = modal?.querySelectorAll('.edit-profile-section');
                        sections?.[targetIndex]?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                    }
                }, 300);
            });
        });

        // Editable fields (inline click-to-edit)
        document.querySelectorAll('.editable-field').forEach(field => {
            field.addEventListener('click', () => {
                const fieldName = field.dataset.field;
                if (fieldName) {
                    this.editDatingField(fieldName === 'workplace' ? 'aboutWorkplace' : 
                                        fieldName === 'education' ? 'aboutEducation' :
                                        fieldName === 'phone' ? 'aboutPhone' :
                                        fieldName === 'website' ? 'aboutWebsite' :
                                        fieldName === 'instagram' ? 'aboutInstagram' :
                                        fieldName === 'twitter' ? 'aboutTwitter' : fieldName);
                }
            });
        });

        // Dating info items (click to edit)
        document.querySelectorAll('.dating-info-item').forEach(item => {
            item.addEventListener('click', () => {
                const valueEl = item.querySelector('.dating-info-value');
                if (valueEl) {
                    const field = valueEl.id;
                    const label = item.querySelector('.dating-info-label').textContent;
                    this.quickEdit(field, label, 'text', this.profileData[valueEl.dataset.field] || '');
                }
            });
        });
    },

    populateEditForm() {
        const data = this.profileData;
        if (!data) return;

        this.setInput('editFirstName', data.firstName || '');
        this.setInput('editLastName', data.lastName || '');
        this.setInput('editBio', data.bio || '');
        this.setInput('editDOB', data.dob || '');
        this.setInput('editGender', data.gender || '');
        this.setInput('editLocation', data.location || '');
        this.setInput('editWorkplace', data.workplace || '');
        this.setInput('editEducation', data.education || '');
        this.setInput('editJobTitle', data.jobTitle || '');
        this.setInput('editPhone', data.phone || '');
        this.setInput('editWebsite', data.website || '');
        this.setInput('editInstagram', data.instagram || '');
        this.setInput('editTwitter', data.twitter || '');
        this.setInput('editLookingFor', data.lookingFor || '');
        this.setInput('editHeight', data.height || '');
        this.setInput('editDrinking', data.drinking || '');
        this.setInput('editSmoking', data.smoking || '');
        this.setInput('editZodiac', data.zodiac || '');
        this.setInput('editKids', data.kids || '');

        // Bio counter
        const editBio = document.getElementById('editBio');
        const editBioCount = document.getElementById('editBioCount');
        if (editBio && editBioCount) editBioCount.textContent = editBio.value.length;

        // Interests
        this.populateEditInterests(data.interests || []);
    },

    setInput(id, value) {
        const el = document.getElementById(id);
        if (el) el.value = value;
    },

    populateEditInterests(currentInterests) {
        const grid = document.getElementById('editInterestsGrid');
        if (!grid) return;

        const allInterests = [
            { value: 'travel', icon: 'plane', label: 'Travel' },
            { value: 'music', icon: 'music', label: 'Music' },
            { value: 'sports', icon: 'futbol', label: 'Sports' },
            { value: 'cooking', icon: 'utensils', label: 'Cooking' },
            { value: 'photography', icon: 'camera-retro', label: 'Photography' },
            { value: 'reading', icon: 'book', label: 'Reading' },
            { value: 'gaming', icon: 'gamepad', label: 'Gaming' },
            { value: 'fitness', icon: 'dumbbell', label: 'Fitness' },
            { value: 'art', icon: 'palette', label: 'Art' },
            { value: 'movies', icon: 'film', label: 'Movies' },
            { value: 'tech', icon: 'laptop-code', label: 'Tech' },
            { value: 'nature', icon: 'leaf', label: 'Nature' },
            { value: 'dancing', icon: 'person-walking', label: 'Dancing' },
            { value: 'pets', icon: 'paw', label: 'Pets' },
            { value: 'fashion', icon: 'shirt', label: 'Fashion' },
            { value: 'yoga', icon: 'spa', label: 'Yoga' }
        ];

        grid.innerHTML = allInterests.map(interest => {
            const checked = currentInterests.includes(interest.value);
            return `
                <label class="interest-tag">
                    <input type="checkbox" value="${interest.value}" name="editInterests" ${checked ? 'checked' : ''}>
                    <span><i class="fas fa-${interest.icon}"></i> ${interest.label}</span>
                </label>
            `;
        }).join('');
    },

    saveEditProfile() {
        const updates = {
            firstName: document.getElementById('editFirstName')?.value.trim() || '',
            lastName: document.getElementById('editLastName')?.value.trim() || '',
            bio: document.getElementById('editBio')?.value.trim() || '',
            dob: document.getElementById('editDOB')?.value || '',
            gender: document.getElementById('editGender')?.value || '',
            location: document.getElementById('editLocation')?.value.trim() || '',
            workplace: document.getElementById('editWorkplace')?.value.trim() || '',
            education: document.getElementById('editEducation')?.value.trim() || '',
            jobTitle: document.getElementById('editJobTitle')?.value.trim() || '',
            phone: document.getElementById('editPhone')?.value.trim() || '',
            website: document.getElementById('editWebsite')?.value.trim() || '',
            instagram: document.getElementById('editInstagram')?.value.trim() || '',
            twitter: document.getElementById('editTwitter')?.value.trim() || '',
            lookingFor: document.getElementById('editLookingFor')?.value || '',
            height: document.getElementById('editHeight')?.value.trim() || '',
            drinking: document.getElementById('editDrinking')?.value || '',
            smoking: document.getElementById('editSmoking')?.value || '',
            zodiac: document.getElementById('editZodiac')?.value || '',
            kids: document.getElementById('editKids')?.value || ''
        };

        // Get selected interests
        const interests = [];
        document.querySelectorAll('input[name="editInterests"]:checked').forEach(cb => {
            interests.push(cb.value);
        });
        updates.interests = interests;

        // Save
        this.saveProfileData(updates);

        // Refresh profile display
        this.populateProfile();

        // Close modal
        document.getElementById('editProfileModal')?.classList.remove('active');

        // Show success
        this.showToast('Profile updated successfully!');
    },

    /* ============================================
       Quick Edit (Inline)
       ============================================ */
    quickEdit(fieldId, label, type = 'text', currentValue = '') {
        const modal = document.getElementById('quickEditModal');
        const title = document.getElementById('quickEditTitle');
        const labelEl = document.getElementById('quickEditLabel');
        const input = document.getElementById('quickEditInput');
        const select = document.getElementById('quickEditSelect');
        const saveBtn = document.getElementById('quickEditSave');

        if (!modal) return;

        title.textContent = `Edit ${label}`;
        labelEl.textContent = label;

        if (type === 'select') {
            input.style.display = 'none';
            select.style.display = 'block';
            select.innerHTML = currentValue.options.map(opt => 
                `<option value="${opt}" ${opt === currentValue.value ? 'selected' : ''}>${opt}</option>`
            ).join('');
        } else {
            input.style.display = 'block';
            select.style.display = 'none';
            input.value = currentValue;
            input.type = type;
            input.placeholder = `Enter ${label.toLowerCase()}...`;
        }

        modal.classList.add('active');

        // Focus input
        setTimeout(() => input.focus(), 200);

        // Save handler
        const newSaveHandler = () => {
            const value = type === 'select' ? select.value : input.value.trim();
            this.saveQuickEdit(fieldId, value);
            modal.classList.remove('active');
            saveBtn.removeEventListener('click', newSaveHandler);
        };

        // Remove previous listeners by cloning
        const newSaveBtn = saveBtn.cloneNode(true);
        saveBtn.parentNode.replaceChild(newSaveBtn, saveBtn);
        newSaveBtn.addEventListener('click', newSaveHandler);

        // Enter key
        input.onkeydown = (e) => {
            if (e.key === 'Enter') newSaveBtn.click();
        };
    },

    saveQuickEdit(fieldId, value) {
        // Map field ID to data field
        const fieldMap = {
            aboutWorkplace: 'workplace',
            aboutEducation: 'education',
            aboutPhone: 'phone',
            aboutWebsite: 'website',
            aboutInstagram: 'instagram',
            aboutTwitter: 'twitter',
            datingBioText: 'bio',
            datingHeight: 'height',
            datingJob: 'jobTitle',
            datingCompany: 'company',
            datingEducation: 'education',
            datingDrinking: 'drinking',
            datingSmoking: 'smoking',
            datingZodiac: 'zodiac',
            datingKids: 'kids',
            datingAnthemTitle: 'anthemTitle',
            datingAnthemArtist: 'anthemArtist',
            prompt1Answer: 'prompt1',
            prompt2Answer: 'prompt2',
            prompt3Answer: 'prompt3'
        };

        const dataField = fieldMap[fieldId];
        if (!dataField) return;

        this.saveProfileData({ [dataField]: value });

        // Update display
        const el = document.getElementById(fieldId);
        if (el) {
            el.textContent = value || (el.classList.contains('dating-info-value') ? `Add ${dataField}` : 'Add');
            if (value) {
                el.classList.remove('placeholder');
            } else {
                el.classList.add('placeholder');
            }
        }

        this.showToast('Updated!');
    },

    /* ============================================
       Dating Profile Helpers
       ============================================ */
    editDatingField(fieldId) {
        const el = document.getElementById(fieldId);
        if (!el) return;
        
        const labelMap = {
            datingBioText: 'Bio',
            aboutWorkplace: 'Workplace',
            aboutEducation: 'Education',
            aboutPhone: 'Phone',
            aboutWebsite: 'Website',
            aboutInstagram: 'Instagram',
            aboutTwitter: 'Twitter'
        };

        const dataFieldMap = {
            datingBioText: 'bio',
            aboutWorkplace: 'workplace',
            aboutEducation: 'education',
            aboutPhone: 'phone',
            aboutWebsite: 'website',
            aboutInstagram: 'instagram',
            aboutTwitter: 'twitter'
        };

        const currentVal = this.profileData[dataFieldMap[fieldId]] || '';
        this.quickEdit(fieldId, labelMap[fieldId] || 'Value', 'text', currentVal);
    },

    editLookingFor() {
        const options = ['friends', 'dating', 'networking', 'relationships', 'casual'];
        const current = this.profileData.lookingFor || '';
        const modal = document.getElementById('quickEditModal');
        const title = document.getElementById('quickEditTitle');
        const labelEl = document.getElementById('quickEditLabel');
        const input = document.getElementById('quickEditInput');
        const select = document.getElementById('quickEditSelect');

        title.textContent = 'Edit Looking For';
        labelEl.textContent = 'Looking For';
        input.style.display = 'none';
        select.style.display = 'block';
        select.innerHTML = options.map(opt => 
            `<option value="${opt}" ${opt === current ? 'selected' : ''}>${opt.charAt(0).toUpperCase() + opt.slice(1)}</option>`
        ).join('');

        modal?.classList.add('active');

        const saveBtn = document.getElementById('quickEditSave');
        const newSaveBtn = saveBtn.cloneNode(true);
        saveBtn.parentNode.replaceChild(newSaveBtn, saveBtn);
        
        newSaveBtn.addEventListener('click', () => {
            const value = select.value;
            this.saveProfileData({ lookingFor: value });
            this.setText('datingLookingTag', value);
            this.setText('introLookingForText', value.charAt(0).toUpperCase() + value.slice(1));
            this.setText('aboutLookingFor', value.charAt(0).toUpperCase() + value.slice(1));
            modal?.classList.remove('active');
            this.showToast('Updated!');
        });
    },

    editInterests() {
        // Open full edit modal and scroll to interests
        const modal = document.getElementById('editProfileModal');
        if (modal) {
            this.populateEditForm();
            modal.classList.add('active');
            setTimeout(() => {
                const interestSection = modal.querySelectorAll('.edit-profile-section');
                interestSection[interestSection.length - 1]?.scrollIntoView({ behavior: 'smooth' });
            }, 300);
        }
    },

    editAnthem() {
        // Two-step: first title, then artist
        const currentTitle = this.profileData.anthemTitle || '';
        this.quickEdit('datingAnthemTitle', 'Song Title', 'text', currentTitle);
    },

    editPrompt(promptId) {
        const el = document.getElementById(promptId);
        if (!el) return;
        const questionMap = {
            prompt1Answer: 'A non-negotiable...',
            prompt2Answer: 'I\'m looking for...',
            prompt3Answer: 'The way to my heart is...'
        };
        const currentVal = this.profileData[el.dataset.field] || '';
        this.quickEdit(promptId, questionMap[promptId] || 'Answer', 'text', currentVal);
    },

    saveDatingProfile() {
        this.showToast('Dating profile saved!');
    },

    /* ============================================
       Cover Photo Upload
       ============================================ */
    initCoverPhoto() {
        const editBtn = document.getElementById('editCoverBtn');
        const input = document.getElementById('coverPhotoInput');
        if (!editBtn || !input) return;

        editBtn.addEventListener('click', () => input.click());

        input.addEventListener('change', (e) => {
            const file = e.target.files[0];
            if (!file) return;

            const reader = new FileReader();
            reader.onload = (ev) => {
                const coverEl = document.getElementById('profileCoverPhoto');
                if (coverEl) {
                    coverEl.style.backgroundImage = `url(${ev.target.result})`;
                    coverEl.style.backgroundSize = 'cover';
                    coverEl.style.backgroundPosition = 'center';
                }
                this.saveProfileData({ coverPhoto: ev.target.result });
                this.showToast('Cover photo updated!');
            };
            reader.readAsDataURL(file);
        });
    },

    /* ============================================
       Avatar Photo Upload
       ============================================ */
    initAvatarPhoto() {
        const editBtn = document.getElementById('editAvatarBtn');
        const input = document.getElementById('avatarPhotoInput');
        if (!editBtn || !input) return;

        editBtn.addEventListener('click', () => input.click());

        input.addEventListener('change', (e) => {
            const file = e.target.files[0];
            if (!file) return;

            const reader = new FileReader();
            reader.onload = (ev) => {
                const avatarEl = document.getElementById('profileAvatarLarge');
                if (avatarEl) {
                    avatarEl.style.backgroundImage = `url(${ev.target.result})`;
                    avatarEl.style.backgroundSize = 'cover';
                    avatarEl.style.backgroundPosition = 'center';
                    avatarEl.querySelector('span').style.display = 'none';
                }
                // Update nav avatar
                const navAvatar = document.getElementById('navAvatar');
                if (navAvatar) {
                    navAvatar.style.backgroundImage = `url(${ev.target.result})`;
                    navAvatar.style.backgroundSize = 'cover';
                    navAvatar.textContent = '';
                }
                this.saveProfileData({ avatarPhoto: ev.target.result });
                this.showToast('Profile photo updated!');
            };
            reader.readAsDataURL(file);
        });
    },

    /* ============================================
       Create Post (Profile Page)
       ============================================ */
    initCreatePost() {
        const trigger = document.getElementById('profileCreatePostTrigger');
        if (!trigger) return;

        trigger.addEventListener('click', () => {
            const content = prompt('Write something about yourself...');
            if (!content?.trim()) return;

            const postCard = document.createElement('div');
            postCard.className = 'post-card';
            postCard.style.animation = 'fadeSlideIn 0.5s ease';

            const user = this.profileData;
            const initials = (user.firstName?.[0] || '') + (user.lastName?.[0] || '');
            const fullName = `${user.firstName || ''} ${user.lastName || ''}`;

            postCard.innerHTML = `
                <div class="post-header">
                    <div class="profile-avatar-sm" style="background:var(--gradient-primary);">${initials}</div>
                    <div class="post-user-info">
                        <strong>${fullName}</strong>
                        <span>Just now · <i class="fas fa-globe"></i> Public</span>
                    </div>
                </div>
                <div class="post-content">${content}</div>
                <div class="post-stats">
                    <span><i class="fas fa-heart" style="color:var(--accent);"></i> 0</span>
                    <span>0 comments</span>
                </div>
                <div class="post-actions">
                    <button class="post-action like-btn" onclick="toggleLike(this)"><i class="far fa-heart"></i> Like</button>
                    <button class="post-action"><i class="far fa-comment"></i> Comment</button>
                    <button class="post-action"><i class="fas fa-share"></i> Share</button>
                </div>
            `;

            const feed = document.getElementById('profileFeedPosts');
            if (feed) feed.insertBefore(postCard, feed.firstChild);
        });
    },

    /* ============================================
       Load Friends
       ============================================ */
    loadFriends() {
        const users = UserStorage.getAll().filter(u => u.email !== this.profileData?.email);
        const gradients = [
            'linear-gradient(135deg, #667eea, #764ba2)',
            'linear-gradient(135deg, #f093fb, #f5576c)',
            'linear-gradient(135deg, #4facfe, #00f2fe)',
            'linear-gradient(135deg, #43e97b, #38f9d7)',
            'linear-gradient(135deg, #ffd93d, #ff6b6b)',
            'linear-gradient(135deg, #a18cd1, #fbc2eb)'
        ];

        // Sidebar friends grid
        const sidebarGrid = document.getElementById('profileFriendsGrid');
        if (sidebarGrid) {
            sidebarGrid.innerHTML = users.slice(0, 6).map((user, i) => {
                const initials = user.firstName[0] + user.lastName[0];
                return `
                    <div class="friend-item">
                        <div class="friend-avatar-sm" style="background:${gradients[i % 6]};">${initials}</div>
                        <span>${user.firstName}</span>
                    </div>
                `;
            }).join('');
        }

        // Full friends grid
        const fullGrid = document.getElementById('friendsFullGrid');
        if (fullGrid) {
            fullGrid.innerHTML = users.map((user, i) => {
                const initials = user.firstName[0] + user.lastName[0];
                const age = UserStorage.calculateAge(user.dob);
                return `
                    <div class="friend-card">
                        <div class="friend-card-avatar" style="background:${gradients[i % 6]};">${initials}</div>
                        <div class="friend-card-info">
                            <strong>${user.firstName} ${user.lastName}</strong>
                            <button class="add-friend-btn">Friends</button>
                        </div>
                    </div>
                `;
            }).join('');
        }

        // Friend search
        const searchInput = document.getElementById('friendSearchInput');
        if (searchInput) {
            searchInput.addEventListener('input', () => {
                const query = searchInput.value.toLowerCase();
                const filtered = users.filter(u => 
                    (u.firstName + ' ' + u.lastName).toLowerCase().includes(query)
                );
                if (fullGrid) {
                    fullGrid.innerHTML = filtered.map((user, i) => {
                        const initials = user.firstName[0] + user.lastName[0];
                        return `
                            <div class="friend-card">
                                <div class="friend-card-avatar" style="background:${gradients[i % 6]};">${initials}</div>
                                <div class="friend-card-info">
                                    <strong>${user.firstName} ${user.lastName}</strong>
                                    <button class="add-friend-btn">Friends</button>
                                </div>
                            </div>
                        `;
                    }).join('');
                }
            });
        }
    },

    /* ============================================
       Load Profile Posts
       ============================================ */
    loadProfilePosts() {
        const container = document.getElementById('profileFeedPosts');
        if (!container) return;

        const user = this.profileData;
        if (!user) return;

        const posts = [
            { content: user.bio || 'Welcome to my profile! 👋', time: 'Recently', likes: 24, comments: 5 },
            { content: 'Just updated my profile! Check it out and let me know what you think. ✨', time: '1 day ago', likes: 12, comments: 3 },
            { content: `Living my best life in ${user.location || 'my city'}! 🌟`, time: '3 days ago', likes: 45, comments: 8 }
        ];

        const initials = (user.firstName?.[0] || '') + (user.lastName?.[0] || '');
        const fullName = `${user.firstName || ''} ${user.lastName || ''}`;

        container.innerHTML = posts.map(post => `
            <div class="post-card">
                <div class="post-header">
                    <div class="profile-avatar-sm" style="background:var(--gradient-primary);">${initials}</div>
                    <div class="post-user-info">
                        <strong>${fullName}</strong>
                        <span>${post.time} · <i class="fas fa-globe"></i> Public</span>
                    </div>
                    <button class="post-more"><i class="fas fa-ellipsis-h"></i></button>
                </div>
                <div class="post-content">${post.content}</div>
                <div class="post-stats">
                    <span><i class="fas fa-heart" style="color:var(--accent);"></i> ${post.likes}</span>
                    <span>${post.comments} comments</span>
                </div>
                <div class="post-actions">
                    <button class="post-action like-btn" onclick="toggleLike(this)"><i class="far fa-heart"></i> Like</button>
                    <button class="post-action"><i class="far fa-comment"></i> Comment</button>
                    <button class="post-action"><i class="fas fa-share"></i> Share</button>
                </div>
            </div>
        `).join('');
    },

    /* ============================================
       Toast Notification
       ============================================ */
    showToast(message) {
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
};

/* Initialize */
document.addEventListener('DOMContentLoaded', () => {
    ProfileManager.init();
});
