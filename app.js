import { initializeApp } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-app.js";
import { 
    getAuth, 
    onAuthStateChanged, 
    GoogleAuthProvider, 
    signInWithPopup,
    signInWithEmailAndPassword,
    createUserWithEmailAndPassword,
    sendEmailVerification,
    signOut as firebaseSignOut 
} from "https://www.gstatic.com/firebasejs/10.7.1/firebase-auth.js";
import { 
    getFirestore, 
    collection, 
    doc, 
    setDoc,
    getDoc, 
    getDocs, 
    query, 
    orderBy, 
    limit,
    where,
    addDoc,
    serverTimestamp,
    updateDoc,
    onSnapshot,
    deleteDoc
} from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";

// ============================================
// FIREBASE CONFIG
// ============================================
const firebaseConfig = {
    apiKey: "AIzaSyDT8VfyUR374ed-1bcPDaYoNLFVi0DDad8",
    authDomain: "tanimeid-fb2cc.firebaseapp.com",
    projectId: "tanimeid-fb2cc",
    storageBucket: "tanimeid-fb2cc.firebasestorage.app",
    messagingSenderId: "856350366442",
    appId: "1:856350366442:web:234070bcada01941315593",
    measurementId: "G-YF0VQDLSEQ"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

// ============================================
// STATE
// ============================================
let currentUser = null;
let currentPage = 'home';
let unsubscribeFeed = null;
let tempEmail = null;
let generatedOTP = null;

// ============================================
// CONSTANTS
// ============================================
const BAD_WORDS = ['anjing', 'babi', 'kontol', 'memek', 'bangsat', 'ngentot', 'fuck', 'shit', 'bitch', 'asshole', 'tolol', 'goblok'];

const SHOP_ITEMS = {
    borders: [
        { id: 'border_bronze', name: 'Border Bronze', price: 500, type: 'border', icon: '🥉', color: '#CD7F32' },
        { id: 'border_silver', name: 'Border Silver', price: 1000, type: 'border', icon: '🥈', color: '#C0C0C0', effect: 'glow' },
        { id: 'border_gold', name: 'Border Gold', price: 2500, type: 'border', icon: '🥇', color: '#FFD700', effect: 'animate' },
        { id: 'border_diamond', name: 'Border Diamond', price: 5000, type: 'border', icon: '💎', color: '#B9F2FF', effect: 'rainbow' },
        { id: 'border_legendary', name: 'Border Legendary', price: 10000, type: 'border', icon: '🔥', color: '#FF4500', effect: 'fire' }
    ],
    badges: [
        { id: 'badge_otaku', name: 'Otaku', price: 1000, type: 'badge', title: 'Otaku' },
        { id: 'badge_weeb', name: 'Weeb Lord', price: 5000, type: 'badge', title: 'Weeb Lord' },
        { id: 'badge_god', name: 'Anime God', price: 10000, type: 'badge', title: 'Anime God' }
    ],
    banners: [
        { id: 'banner_static', name: 'Static Banner', price: 2000, type: 'banner' },
        { id: 'banner_animated', name: 'Animated Banner', price: 5000, type: 'banner', effect: 'animate' }
    ]
};

const VIP_TIERS = {
    bronze: { name: 'VIP Bronze', price: 15000, color: '#CD7F32', benefits: ['No ads', 'Badge Bronze', '1.000 coins/month'] },
    silver: { name: 'VIP Silver', price: 35000, color: '#C0C0C0', benefits: ['No ads', 'Badge Silver', '2.500 coins/month', 'Early access'] },
    gold: { name: 'VIP Gold', price: 75000, color: '#FFD700', benefits: ['No ads', 'Badge Gold', '5.000 coins/month', 'Early access', 'Exclusive content'] },
    diamond: { name: 'VIP Diamond', price: 150000, color: '#B9F2FF', benefits: ['No ads', 'Badge Diamond', '10.000 coins/month', 'Early access', 'Exclusive', 'Priority support'] },
    master: { name: 'VIP Master', price: 300000, color: 'rainbow', benefits: ['All benefits', 'Custom color name', 'Priority request'] }
};

// ============================================
// UI COMPONENTS
// ============================================
const UI = {
    createElement(tag, className, html = '') {
        const el = document.createElement(tag);
        if (className) el.className = className;
        if (html) el.innerHTML = html;
        return el;
    },

    showToast(message, duration = 3000) {
        const existing = document.querySelector('.toast');
        if (existing) existing.remove();
        
        const toast = this.createElement('div', 'toast', message);
        document.body.appendChild(toast);
        
        requestAnimationFrame(() => toast.classList.add('show'));
        setTimeout(() => {
            toast.classList.remove('show');
            setTimeout(() => toast.remove(), 300);
        }, duration);
    },

    createButton(text, onClick, variant = 'primary') {
        const btn = this.createElement('button', `btn btn-${variant}`, text);
        btn.onclick = onClick;
        return btn;
    },

    createModal(title, content, buttons = []) {
        this.closeModal();
        
        const overlay = this.createElement('div', 'modal-overlay');
        overlay.id = 'active-modal';
        
        const modal = this.createElement('div', 'modal');
        
        const header = this.createElement('div', 'modal-header', `<h3>${title}</h3>`);
        
        const body = this.createElement('div', 'modal-body');
        if (typeof content === 'string') {
            body.innerHTML = content;
        } else {
            body.appendChild(content);
        }
        
        const footer = this.createElement('div', 'modal-footer');
        
        if (buttons.length === 0) {
            footer.appendChild(this.createButton('Tutup', () => this.closeModal(), 'secondary'));
        } else {
            buttons.forEach(btn => {
                const button = this.createButton(btn.text, btn.action, btn.primary ? 'primary' : 'secondary');
                footer.appendChild(button);
            });
        }
        
        modal.appendChild(header);
        modal.appendChild(body);
        modal.appendChild(footer);
        overlay.appendChild(modal);
        document.body.appendChild(overlay);
        
        overlay.onclick = (e) => { if(e.target === overlay) this.closeModal(); };
    },

    closeModal() {
        const modal = document.getElementById('active-modal');
        if (modal) modal.remove();
    }
};

// ============================================
// AUTHENTICATION
// ============================================
function showAuth() {
    const container = document.getElementById('app');
    container.innerHTML = '';
    
    const authScreen = UI.createElement('div', 'auth-screen');
    authScreen.innerHTML = `
        <div class="auth-logo">
            <h1>NanimeX</h1>
            <p>Streaming Anime Terbaik</p>
        </div>
        <div class="auth-form">
            <div class="auth-tabs">
                <button class="auth-tab active" onclick="window.switchAuthTab('google')">Google</button>
                <button class="auth-tab" onclick="window.switchAuthTab('email')">Email</button>
                <button class="auth-tab" onclick="window.switchAuthTab('otp')">OTP</button>
            </div>
            
            <!-- Google Login -->
            <div id="panel-google" class="auth-panel active">
                <button class="btn btn-primary" onclick="window.signInGoogle()">
                    <span>🔍</span> Masuk dengan Google
                </button>
            </div>
            
            <!-- Email/Password Login -->
            <div id="panel-email" class="auth-panel">
                <div class="input-group">
                    <input type="email" id="email-input" placeholder="Email address">
                </div>
                <div class="input-group">
                    <input type="password" id="password-input" placeholder="Password">
                </div>
                <button class="btn btn-primary" onclick="window.signInEmail()" style="margin-bottom: 10px;">
                    Login
                </button>
                <button class="btn btn-secondary" onclick="window.signUpEmail()">
                    Daftar Baru
                </button>
            </div>
            
            <!-- OTP Login -->
            <div id="panel-otp" class="auth-panel">
                <div id="otp-step-1">
                    <div class="input-group">
                        <input type="email" id="otp-email" placeholder="Masukkan email Anda">
                    </div>
                    <button class="btn btn-primary" onclick="window.sendOTP()">
                        Kirim Kode Verifikasi
                    </button>
                </div>
                
                <div id="otp-step-2" style="display: none;">
                    <div class="otp-display">
                        <div style="font-size: 14px; color: var(--text-secondary); margin-bottom: 10px;">Kode verifikasi telah dikirim ke email</div>
                        <div class="otp-code" id="otp-display-code">------</div>
                        <div style="font-size: 12px; color: var(--text-secondary); margin-top: 10px;">(Simulasi: Cek kode di atas)</div>
                    </div>
                    <div class="input-group">
                        <input type="text" id="otp-input" placeholder="Masukkan 6 digit kode" maxlength="6">
                    </div>
                    <button class="btn btn-primary" onclick="window.verifyOTP()">
                        Verifikasi
                    </button>
                </div>
            </div>
            
            <button class="btn btn-outline" style="margin-top: 16px;" onclick="window.showOwnerLogin()">
                👑 Masuk sebagai Owner
            </button>
            
            <div class="auth-links">
                <a onclick="navigate('dmca')">📋 DMCA</a>
                <span>•</span>
                <a onclick="navigate('terms')">📜 Syarat</a>
                <span>•</span>
                <a onclick="navigate('privacy')">🔒 Privasi</a>
            </div>
        </div>
    `;
    
    container.appendChild(authScreen);
    hideTabBar();
}

window.switchAuthTab = (tab) => {
    document.querySelectorAll('.auth-tab').forEach(t => t.classList.remove('active'));
    document.querySelectorAll('.auth-panel').forEach(p => p.classList.remove('active'));
    
    event.target.classList.add('active');
    document.getElementById(`panel-${tab}`).classList.add('active');
};

window.signInGoogle = async () => {
    try {
        const provider = new GoogleAuthProvider();
        const result = await signInWithPopup(auth, provider);
        await createUserIfNotExists(result.user);
        UI.showToast('Login berhasil!');
        navigate('home');
    } catch (error) {
        UI.showToast('Login gagal: ' + error.message);
    }
};

window.signInEmail = async () => {
    const email = document.getElementById('email-input').value;
    const password = document.getElementById('password-input').value;
    
    if (!email || !password) {
        UI.showToast('Isi email dan password!');
        return;
    }
    
    try {
        const result = await signInWithEmailAndPassword(auth, email, password);
        await createUserIfNotExists(result.user);
        UI.showToast('Login berhasil!');
        navigate('home');
    } catch (error) {
        UI.showToast('Login gagal: ' + error.message);
    }
};

window.signUpEmail = async () => {
    const email = document.getElementById('email-input').value;
    const password = document.getElementById('password-input').value;
    
    if (!email || !password) {
        UI.showToast('Isi email dan password!');
        return;
    }
    
    if (password.length < 6) {
        UI.showToast('Password minimal 6 karakter!');
        return;
    }
    
    try {
        const result = await createUserWithEmailAndPassword(auth, email, password);
        await sendEmailVerification(result.user);
        await createUserIfNotExists(result.user);
        UI.showToast('Daftar berhasil! Verifikasi email dikirim.');
        navigate('home');
    } catch (error) {
        UI.showToast('Daftar gagal: ' + error.message);
    }
};

window.sendOTP = () => {
    const email = document.getElementById('otp-email').value;
    if (!email || !email.includes('@')) {
        UI.showToast('Masukkan email valid!');
        return;
    }
    
    generatedOTP = Math.floor(100000 + Math.random() * 900000).toString();
    tempEmail = email;
    
    document.getElementById('otp-step-1').style.display = 'none';
    document.getElementById('otp-step-2').style.display = 'block';
    document.getElementById('otp-display-code').textContent = generatedOTP;
    
    UI.showToast('Kode verifikasi dibuat!');
    
    setTimeout(() => {
        document.getElementById('otp-input').value = generatedOTP;
    }, 1000);
};

window.verifyOTP = async () => {
    const input = document.getElementById('otp-input').value;
    
    if (input !== generatedOTP) {
        UI.showToast('Kode salah!');
        return;
    }
    
    const userId = 'otp_' + Date.now();
    const userData = {
        uid: userId,
        email: tempEmail,
        username: tempEmail.split('@')[0],
        type: 'user',
        balance: 1000,
        level: 1,
        xp: 0,
        xpNeeded: 100,
        vipTier: null,
        inventory: [],
        equipped: { border: null, badge: null, banner: null },
        watchHistory: [],
        favorites: [],
        createdAt: serverTimestamp()
    };
    
    await setDoc(doc(db, 'users', userId), userData);
    
    currentUser = userData;
    localStorage.setItem('nanime_user_id', userId);
    
    UI.showToast('Login OTP berhasil!');
    navigate('home');
};

window.showOwnerLogin = () => {
    const code = prompt('Kode Owner:');
    if (code === 'NANIMEX2024') {
        currentUser = { 
            uid: 'owner_001',
            type: 'owner', 
            username: 'Owner', 
            email: 'owner@nanime.id',
            level: 999, 
            balance: 999999,
            avatar: null,
            inventory: [],
            equipped: { border: 'border_legendary', badge: 'badge_god', banner: null }
        };
        localStorage.setItem('nanime_owner', 'true');
        localStorage.setItem('nanime_user_id', 'owner_001');
        UI.showToast('Login Owner berhasil!');
        navigate('home');
    } else {
        UI.showToast('Kode salah!');
    }
};

async function createUserIfNotExists(user) {
    const userRef = doc(db, 'users', user.uid);
    const userSnap = await getDoc(userRef);
    
    if (!userSnap.exists()) {
        const allUsers = await getDocs(collection(db, 'users'));
        const userCount = allUsers.size + 1;
        
        await setDoc(userRef, {
            uid: user.uid,
            email: user.email,
            username: user.displayName || `User${userCount}`,
            avatar: user.photoURL,
            type: userCount === 1 ? 'owner' : 'user',
            balance: 1000,
            level: 1,
            xp: 0,
            xpNeeded: 100,
            vipTier: null,
            vipExpires: null,
            inventory: [],
            equipped: { border: null, badge: null, banner: null },
            watchHistory: [],
            favorites: [],
            ageConfirmed: false,
            createdAt: serverTimestamp()
        });
    }
};

function signOut() {
    firebaseSignOut(auth);
    currentUser = null;
    localStorage.removeItem('nanime_owner');
    localStorage.removeItem('nanime_user_id');
    UI.showToast('Logout berhasil');
    navigate('home');
}

// ============================================
// LEGAL PAGES
// ============================================
function showDMCA() {
    const container = document.getElementById('app');
    container.innerHTML = `
        <button class="legal-back" onclick="navigate('home')">‹ Kembali</button>
        <div class="legal-page">
            <h1>📋 DMCA / Copyright</h1>
            <h2>1. Kebijakan Hak Cipta</h2>
            <p>NanimeX menghormati hak cipta. Konten dikumpulkan dari internet.</p>
            <h2>2. Pelaporan</h2>
            <p>Email: dmca@nanime.id</p>
            <h2>3. Informasi Diperlukan</h2>
            <ul>
                <li>Identitas pemilik hak cipta</li>
                <li>Deskripsi karya</li>
                <li>URL konten</li>
            </ul>
        </div>
    `;
    hideTabBar();
}

function showTerms() {
    const container = document.getElementById('app');
    container.innerHTML = `
        <button class="legal-back" onclick="navigate('home')">‹ Kembali</button>
        <div class="legal-page">
            <h1>📜 Syarat Penggunaan</h1>
            <h2>1. Penerimaan</h2>
            <p>Dengan menggunakan NanimeX, Anda menyetujui syarat ini.</p>
            <h2>2. Penggunaan</h2>
            <ul>
                <li>Minimal 13 tahun</li>
                <li>Tidak menyalahgunakan layanan</li>
                <li>Tidak spam</li>
            </ul>
        </div>
    `;
    hideTabBar();
}

function showPrivacy() {
    const container = document.getElementById('app');
    container.innerHTML = `
        <button class="legal-back" onclick="navigate('home')">‹ Kembali</button>
        <div class="legal-page">
            <h1>🔒 Kebijakan Privasi</h1>
            <h2>1. Data Dikumpulkan</h2>
            <ul>
                <li>Email, username</li>
                <li>Riwayat tontonan</li>
            </ul>
            <h2>2. Penggunaan</h2>
            <p>Untuk autentikasi dan personalisasi konten.</p>
        </div>
    `;
    hideTabBar();
}

// ============================================
// OTHER FUNCTIONS (sama kaya sebelumnya)
// ============================================
function moderateText(text) {
    let clean = text;
    let hasBadWord = false;
    BAD_WORDS.forEach(word => {
        const regex = new RegExp(word, 'gi');
        if (regex.test(clean)) hasBadWord = true;
        clean = clean.replace(regex, '***');
    });
    return { text: clean, flagged: hasBadWord };
}

function checkAgeRestriction(anime) {
    const isAdult = anime.rating === 'R-18' || anime.genre?.includes('Ecchi');
    if (isAdult && !currentUser?.ageConfirmed && !localStorage.getItem('ageConfirmed')) {
        showAgeVerification(anime);
        return false;
    }
    return true;
}

function showAgeVerification(anime) {
    UI.createModal('🔞 Konten Dewasa', `
        <p>Anime ini mengandung konten 18+</p>
        <div style="background: var(--bg-tertiary); padding: 16px; border-radius: 12px; margin: 16px 0;">
            <strong>${anime.title}</strong>
        </div>
    `, [
        { text: 'Tidak', action: () => { UI.closeModal(); navigate('home'); }},
        { text: 'Ya, 18+', primary: true, action: () => {
            localStorage.setItem('ageConfirmed', 'true');
            UI.closeModal();
            navigate('watch', { animeId: anime.id });
        }}
    ]);
}

async function buyItem(item) {
    if (!currentUser) { UI.showToast('Silakan login'); return; }
    if (currentUser.balance < item.price) { UI.showToast('Koin tidak cukup!'); return; }
    if (currentUser.inventory?.includes(item.id)) { UI.showToast('Item sudah dimiliki'); return; }
    
    const newBalance = currentUser.balance - item.price;
    const newInventory = [...(currentUser.inventory || []), item.id];
    
    if (!currentUser.uid.startsWith('otp_') && currentUser.uid !== 'owner_001') {
        await updateDoc(doc(db, 'users', currentUser.uid), { balance: newBalance, inventory: newInventory });
    }
    
    currentUser.balance = newBalance;
    currentUser.inventory = newInventory;
    UI.showToast(`Berhasil membeli ${item.name}!`);
    navigate('store');
}

async function equipItem(item) {
    if (!currentUser) return;
    const equipped = { ...currentUser.equipped };
    if (item.type === 'border') equipped.border = item.id;
    if (item.type === 'badge') equipped.badge = item.id;
    if (item.type === 'banner') equipped.banner = item.id;
    
    if (!currentUser.uid.startsWith('otp_') && currentUser.uid !== 'owner_001') {
        await updateDoc(doc(db, 'users', currentUser.uid), { equipped });
    }
    currentUser.equipped = equipped;
    UI.showToast(`${item.name} dipasang!`);
}

async function buyVIP(tier) {
    if (!currentUser) { UI.showToast('Silakan login'); return; }
    const vip = VIP_TIERS[tier];
    
    UI.createModal('💳 Pembayaran', `
        <p>Anda akan membeli:</p>
        <div style="background: var(--bg-tertiary); padding: 16px; border-radius: 12px; margin: 16px 0;">
            <h4>${vip.name}</h4>
            <p style="color: ${vip.color === 'rainbow' ? '#FFD700' : vip.color}; font-size: 24px; font-weight: bold;">
                Rp ${vip.price.toLocaleString()}
            </p>
        </div>
    `, [
        { text: 'Batal', action: () => UI.closeModal() },
        { text: 'Bayar', primary: true, action: async () => {
            const expires = new Date();
            expires.setMonth(expires.getMonth() + 1);
            
            if (!currentUser.uid.startsWith('otp_') && currentUser.uid !== 'owner_001') {
                await updateDoc(doc(db, 'users', currentUser.uid), { vipTier: tier, vipExpires: expires.toISOString() });
            }
            
            currentUser.vipTier = tier;
            currentUser.vipExpires = expires.toISOString();
            UI.closeModal();
            UI.showToast(`Selamat! Anda menjadi ${vip.name}!`);
            navigate('store');
        }}
    ]);
}

// ============================================
// PAGES
// ============================================
function showHome() {
    const container = document.getElementById('app');
    container.innerHTML = '<div class="loading">Memuat...</div>';
    
    const sampleAnime = [
        { id: '1', title: 'Attack on Titan', episodes: [{}, {}, {}], poster: 'https://cdn.myanimelist.net/images/anime/10/47347.jpg', genre: ['Action'], rating: 'R-17+', views: 10000, year: '2013', description: 'Humanity fights against Titans.' },
        { id: '2', title: 'Demon Slayer', episodes: [{}, {}], poster: 'https://cdn.myanimelist.net/images/anime/1286/99889.jpg', genre: ['Action'], rating: 'R-17+', views: 8000, year: '2019', description: 'Tanjiro becomes a demon slayer.' },
        { id: '3', title: 'Jujutsu Kaisen', episodes: [{}], poster: 'https://cdn.myanimelist.net/images/anime/1171/109222.jpg', genre: ['Action'], rating: 'R-17+', views: 7500, year: '2020', description: 'Yuji Itadori swallows a cursed finger.' },
        { id: '4', title: 'One Piece', episodes: [{}, {}, {}, {}], poster: 'https://cdn.myanimelist.net/images/anime/6/73245.jpg', genre: ['Adventure'], rating: 'PG-13', views: 20000, year: '1999', description: 'Pirate King journey.' }
    ];
    
    setTimeout(() => {
        container.innerHTML = '';
        
        const searchContainer = UI.createElement('div', 'search-container');
        searchContainer.innerHTML = `<input type="text" class="search-input" placeholder="Cari anime..." onkeyup="if(event.key==='Enter') window.searchAnime(this.value)">`;
        container.appendChild(searchContainer);
        
        const banner = UI.createElement('div', 'event-banner');
        banner.innerHTML = `
            <div style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); aspect-ratio: 16/9; border-radius: 16px; display: flex; align-items: flex-end; padding: 24px;">
                <div>
                    <span style="background: var(--primary); color: white; padding: 6px 14px; border-radius: 20px; font-size: 12px; font-weight: 700;">🎉 EVENT</span>
                    <h3 style="margin-top: 8px;">Grand Opening NanimeX!</h3>
                </div>
            </div>
        `;
        container.appendChild(banner);
        
        container.appendChild(createAnimeSection('🔥 Trending', sampleAnime));
        container.appendChild(createAnimeSection('✨ Terbaru', sampleAnime.slice().reverse()));
        
        const footer = UI.createElement('div', 'legal-footer');
        footer.innerHTML = `
            <a onclick="navigate('dmca')">DMCA</a>
            <a onclick="navigate('terms')">Syarat</a>
            <a onclick="navigate('privacy')">Privasi</a>
            <p>© 2024 NanimeX</p>
        `;
        container.appendChild(footer);
        
    }, 500);
    
    showTabBar();
}

function createAnimeSection(title, animeList) {
    const section = UI.createElement('div', 'anime-section');
    section.innerHTML = `<h2 class="section-title">${title}</h2>`;
    
    const grid = UI.createElement('div', 'anime-grid');
    
    animeList.forEach(anime => {
        const card = UI.createElement('div', 'anime-card');
        const isAdult = anime.rating === 'R-18' || anime.genre?.includes('Ecchi');
        
        card.innerHTML = `
            <div class="poster-container">
                <img src="${anime.poster}" alt="${anime.title}" loading="lazy">
                ${isAdult ? '<span class="age-badge">18+</span>' : ''}
                <span class="ep-badge">${anime.episodes?.length || 0} EP</span>
            </div>
            <div class="anime-info">
                <h4>${anime.title}</h4>
                <span>${anime.genre?.[0] || 'Anime'}</span>
            </div>
        `;
        
        card.onclick = () => {
            if (checkAgeRestriction(anime)) {
                navigate('watch', { animeId: anime.id });
            }
        };
        
        grid.appendChild(card);
    });
    
    section.appendChild(grid);
    return section;
}

function showSearch() {
    const container = document.getElementById('app');
    container.innerHTML = `
        <div class="search-container" style="padding: 16px;">
            <input type="text" class="search-input" id="search-input" placeholder="Cari anime..." 
                onkeyup="if(event.key==='Enter') window.performSearch(this.value)">
            <button class="btn btn-primary" style="margin-top: 12px;" onclick="window.performSearch(document.getElementById('search-input').value)">Cari</button>
        </div>
        <div id="search-results"></div>
    `;
    showTabBar();
}

window.performSearch = async (query) => {
    if (!query.trim()) return;
    const container = document.getElementById('search-results');
    container.innerHTML = '<div class="loading">Mencari...</div>';
    
    const sampleAnime = [
        { id: '1', title: 'Attack on Titan', poster: 'https://cdn.myanimelist.net/images/anime/10/47347.jpg', genre: ['Action'], rating: 'R-17+' },
        { id: '2', title: 'Demon Slayer', poster: 'https://cdn.myanimelist.net/images/anime/1286/99889.jpg', genre: ['Action'], rating: 'R-17+' }
    ];
    
    const results = sampleAnime.filter(a => a.title.toLowerCase().includes(query.toLowerCase()));
    
    container.innerHTML = '';
    if (results.length === 0) {
        container.innerHTML = '<div class="loading">Tidak ditemukan</div>';
        return;
    }
    
    const grid = UI.createElement('div', 'anime-grid');
    results.forEach(anime => {
        const card = UI.createElement('div', 'anime-card');
        card.innerHTML = `
            <div class="poster-container">
                <img src="${anime.poster}" alt="${anime.title}">
            </div>
            <div class="anime-info"><h4>${anime.title}</h4></div>
        `;
        card.onclick = () => navigate('watch', { animeId: anime.id });
        grid.appendChild(card);
    });
    
    container.appendChild(grid);
};

function showStore() {
    const container = document.getElementById('app');
    container.innerHTML = '';
    
    if (!currentUser) {
        container.innerHTML = '<div class="loading">Silakan login untuk mengakses toko</div>';
        showTabBar();
        return;
    }
    
    const balanceCard = UI.createElement('div', 'balance-card');
    balanceCard.innerHTML = `
        <div class="balance-info">
            <span>Saldo Anda</span>
            <h2>${currentUser.balance?.toLocaleString() || 0} 🪙</h2>
        </div>
        <button class="btn btn-primary" onclick="window.showTopup()">+ Topup</button>
    `;
    container.appendChild(balanceCard);
    
    const vipSection = UI.createElement('div', 'store-section');
    vipSection.innerHTML = '<h3>👑 VIP Membership</h3>';
    
    const vipGrid = UI.createElement('div', 'vip-grid');
    Object.entries(VIP_TIERS).forEach(([key, vip]) => {
        const isActive = currentUser.vipTier === key;
        const card = UI.createElement('div', 'vip-card');
        if (isActive) card.classList.add('active');
        card.style.borderColor = vip.color === 'rainbow' ? '#FFD700' : vip.color;
        
        card.innerHTML = `
            <div class="vip-icon" style="color: ${vip.color === 'rainbow' ? '#FFD700' : vip.color}">👑</div>
            <h4>${vip.name}</h4>
            <p class="vip-price">Rp ${vip.price.toLocaleString()}/bulan</p>
            <ul>${vip.benefits.slice(0, 3).map(b => `<li>✓ ${b}</li>`).join('')}</ul>
            ${isActive ? '<span class="vip-active">AKTIF</span>' : `<button class="btn btn-primary" onclick="window.buyVIP('${key}')">Beli</button>`}
        `;
        
        vipGrid.appendChild(card);
    });
    
    vipSection.appendChild(vipGrid);
    container.appendChild(vipSection);
    
    const itemsSection = UI.createElement('div', 'store-section');
    itemsSection.innerHTML = '<h3>🎨 Item Shop</h3>';
    
    const bordersDiv = UI.createElement('div', 'item-category');
    bordersDiv.innerHTML = '<h4>Border Avatar</h4>';
    const bordersGrid = UI.createElement('div', 'items-grid');
    
    SHOP_ITEMS.borders.forEach(item => {
        const owned = currentUser.inventory?.includes(item.id);
        const equipped = currentUser.equipped?.border === item.id;
        
        const itemCard = UI.createElement('div', 'item-card');
        itemCard.innerHTML = `
            <div class="item-icon" style="color: ${item.color}">${item.icon}</div>
            <h5>${item.name}</h5>
            <p class="item-price">${owned ? (equipped ? '✓ Dipasang' : 'Dimiliki') : item.price + ' 🪙'}</p>
            ${owned 
                ? (equipped ? '' : `<button class="btn btn-secondary btn-small" onclick="window.equipItemById('${item.id}')">Pasang</button>`)
                : `<button class="btn btn-primary btn-small" onclick="window.buyItemById('${item.id}')">Beli</button>`
            }
        `;
        bordersGrid.appendChild(itemCard);
    });
    
    bordersDiv.appendChild(bordersGrid);
    itemsSection.appendChild(bordersDiv);
    container.appendChild(itemsSection);
    
    showTabBar();
}

window.buyItemById = (id) => {
    const item = [...SHOP_ITEMS.borders, ...SHOP_ITEMS.badges, ...SHOP_ITEMS.banners].find(i => i.id === id);
    if (item) buyItem(item);
};

window.equipItemById = (id) => {
    const item = [...SHOP_ITEMS.borders, ...SHOP_ITEMS.badges, ...SHOP_ITEMS.banners].find(i => i.id === id);
    if (item) equipItem(item);
};

window.buyVIP = buyVIP;

window.showTopup = () => {
    const amounts = [
        { coins: 1000, price: 10000, bonus: 0 },
        { coins: 5000, price: 45000, bonus: 500 },
        { coins: 10000, price: 85000, bonus: 1500 },
        { coins: 50000, price: 400000, bonus: 10000 }
    ];
    
    const content = UI.createElement('div', 'topup-options');
    amounts.forEach(a => {
        const btn = UI.createElement('button', 'topup-btn');
        btn.innerHTML = `
            <span class="coins">${a.coins.toLocaleString()} 🪙</span>
            <span class="price">Rp ${a.price.toLocaleString()}</span>
            ${a.bonus ? `<span class="bonus">+${a.bonus} bonus</span>` : ''}
        `;
        btn.onclick = () => processTopup(a);
        content.appendChild(btn);
    });
    
    UI.createModal('💰 Topup Coins', content, [{ text: 'Batal', action: () => UI.closeModal() }]);
};

async function processTopup(amount) {
    UI.closeModal();
    UI.showToast('Memproses pembayaran...');
    
    setTimeout(async () => {
        const newBalance = (currentUser.balance || 0) + amount.coins + amount.bonus;
        
        if (!currentUser.uid.startsWith('otp_') && currentUser.uid !== 'owner_001') {
            await updateDoc(doc(db, 'users', currentUser.uid), { balance: newBalance });
        }
        
        currentUser.balance = newBalance;
        UI.showToast(`Berhasil! +${(amount.coins + amount.bonus).toLocaleString()} coins`);
        navigate('store');
    }, 1500);
}

function showFeed() {
    const container = document.getElementById('app');
    container.innerHTML = '';
    
    if (!currentUser) {
        container.innerHTML = '<div class="loading">Silakan login</div>';
        showTabBar();
        return;
    }
    
    const inputArea = UI.createElement('div', 'feed-input-area');
    inputArea.innerHTML = `
        <div class="feed-input-box">
            <input type="text" id="feed-input" placeholder="Apa yang kamu pikirkan?" maxlength="280">
            <button onclick="window.postFeed()">Kirim</button>
        </div>
        <div class="feed-rules">🛡️ Auto-moderasi aktif</div>
    `;
    container.appendChild(inputArea);
    
    const feedList = UI.createElement('div', 'feed-list');
    feedList.id = 'feed-list';
    feedList.innerHTML = `
        <div class="feed-item">
            <div class="feed-header">
                <div class="feed-avatar">A</div>
                <div class="feed-meta">
                    <span class="feed-username">Admin</span>
                    <span class="feed-time">Baru saja</span>
                </div>
            </div>
            <div class="feed-content"><p>Selamat datang di NanimeX! 🎉</p></div>
        </div>
    `;
    container.appendChild(feedList);
    
    showTabBar();
}

window.postFeed = async () => {
    const input = document.getElementById('feed-input');
    if (!input?.value.trim()) return;
    
    const original = input.value.trim();
    const moderated = moderateText(original);
    
    if (moderated.flagged) {
        UI.showToast('Pesan mengandung kata tidak pantas.');
    }
    
    const feedList = document.getElementById('feed-list');
    const newPost = UI.createElement('div', 'feed-item');
    newPost.innerHTML = `
        <div class="feed-header">
            <div class="feed-avatar">${currentUser.username?.[0] || 'U'}</div>
            <div class="feed-meta">
                <span class="feed-username">${currentUser.username}</span>
                <span class="feed-time">Baru saja</span>
            </div>
        </div>
        <div class="feed-content"><p>${moderated.text}</p></div>
    `;
    feedList.insertBefore(newPost, feedList.firstChild);
    
    input.value = '';
};

async function showWatch(params) {
    const container = document.getElementById('app');
    container.innerHTML = '<div class="loading">Memuat...</div>';
    hideTabBar();
    
    const sampleAnime = {
        '1': { title: 'Attack on Titan', poster: 'https://cdn.myanimelist.net/images/anime/10/47347.jpg', rating: 'R-17+', views: 10000, year: '2013', description: 'Humanity fights against Titans.', videoUrl: 'https://www.w3schools.com/html/mov_bbb.mp4' },
        '2': { title: 'Demon Slayer', poster: 'https://cdn.myanimelist.net/images/anime/1286/99889.jpg', rating: 'R-17+', views: 8000, year: '2019', description: 'Tanjiro becomes a demon slayer.', videoUrl: 'https://www.w3schools.com/html/mov_bbb.mp4' }
    };
    
    const anime = sampleAnime[params.animeId] || sampleAnime['1'];
    
    container.innerHTML = `
        <div class="watch-nav">
            <button class="back-btn" onclick="navigate('home')">‹ Kembali</button>
            <div class="watch-actions">
                <button onclick="window.reportContent('anime', '${params.animeId}', '${anime.title}')">🚨</button>
            </div>
        </div>
        <div class="video-container">
            <video controls poster="${anime.poster}">
                <source src="${anime.videoUrl}" type="video/mp4">
            </video>
        </div>
        <div class="watch-info">
            <h1>${anime.title}</h1>
            <div class="watch-meta">
                <span>⭐ ${anime.rating}</span>
                <span>👁️ ${anime.views}</span>
                <span>📅 ${anime.year}</span>
            </div>
            <p class="watch-desc">${anime.description}</p>
            <div class="legal-notice">
                ⚠️ Konten untuk edukasi. <a onclick="navigate('dmca')">Ajukan DMCA</a>
            </div>
        </div>
    `;
}

function showProfile() {
    const container = document.getElementById('app');
    
    if (!currentUser) {
        showAuth();
        return;
    }
    
    const userClass = getUsernameClass(currentUser.level, currentUser.vipTier, currentUser.type);
    const tierName = getTierName(currentUser.level);
    
    container.innerHTML = `
        <div class="profile-header">
            <div class="profile-avatar" style="${currentUser.equipped?.border ? `border: 3px solid ${SHOP_ITEMS.borders.find(b => b.id === currentUser.equipped.border)?.color || '#fff'}` : ''}">
                ${currentUser.avatar ? `<img src="${currentUser.avatar}">` : (currentUser.username?.[0] || 'U')}
            </div>
            <h2 class="${userClass}">[${tierName}] ${currentUser.username}</h2>
            <p>Level ${currentUser.level} • ${currentUser.balance?.toLocaleString() || 0} 🪙</p>
            ${currentUser.type === 'owner' ? '<span class="owner-badge">👑 OWNER</span>' : ''}
            ${currentUser.vipTier ? `<span class="vip-badge" style="background: ${VIP_TIERS[currentUser.vipTier]?.color || '#FFD700'}">👑 ${VIP_TIERS[currentUser.vipTier]?.name}</span>` : ''}
        </div>
        
        <div class="profile-stats">
            <div><span>${currentUser.watchHistory?.length || 0}</span><label>Ditonton</label></div>
            <div><span>${currentUser.xp || 0}</span><label>XP</label></div>
            <div><span>${currentUser.inventory?.length || 0}</span><label>Item</label></div>
        </div>
        
        <div class="menu-list">
            <div class="menu-item" onclick="navigate('settings')">⚙️ Pengaturan</div>
            ${currentUser.type === 'owner' ? '<div class="menu-item" onclick="alert(\'Owner Panel\')">👑 Owner Panel</div>' : ''}
            <div class="menu-item" onclick="navigate('dmca')">📋 DMCA / Copyright</div>
            <div class="menu-item" onclick="navigate('terms')">📜 Syarat & Privasi</div>
            <div class="menu-item" onclick="window.signOut()" style="color: #ef4444;">🚪 Keluar</div>
        </div>
    `;
    
    showTabBar();
}

function showSettings() {
    const container = document.getElementById('app');
    
    container.innerHTML = `
        <div class="settings-header">
            <button class="back-btn" onclick="navigate('profile')">‹ Kembali</button>
            <h2>⚙️ Pengaturan</h2>
        </div>
        
        <div class="settings-section">
            <h3>Akun</h3>
            <div class="settings-item" onclick="window.editProfile()">
                <span>Edit Profil</span>
                <span>›</span>
            </div>
        </div>
        
        <div class="settings-section">
            <h3>Legal</h3>
            <div class="settings-item" onclick="navigate('dmca')">
                <span>📋 DMCA / Copyright</span>
                <span>›</span>
            </div>
            <div class="settings-item" onclick="navigate('terms')">
                <span>📜 Syarat Penggunaan</span>
                <span>›</span>
            </div>
            <div class="settings-item" onclick="navigate('privacy')">
                <span>🔒 Kebijakan Privasi</span>
                <span>›</span>
            </div>
        </div>
    `;
    
    showTabBar();
}

// ============================================
// USERNAME TIER SYSTEM
// ============================================
function getUsernameClass(level, vipTier = null, role = null) {
    if (role === 'owner') return 'role-owner';
    if (role === 'admin') return 'role-admin';
    if (role === 'moderator') return 'role-mod';
    if (vipTier) return `vip-${vipTier}`;
    
    if (level >= 500) return 'tier-SSS-plus';
    if (level >= 301) return 'tier-SSS';
    if (level >= 201) return 'tier-SS-plus';
    if (level >= 151) return 'tier-SS';
    if (level >= 121) return 'tier-S-plus';
    if (level >= 91) return 'tier-S';
    if (level >= 71) return 'tier-A-plus';
    if (level >= 51) return 'tier-A';
    if (level >= 36) return 'tier-B';
    if (level >= 21) return 'tier-C';
    if (level >= 11) return 'tier-D';
    if (level >= 6) return 'tier-E';
    return 'tier-F';
}

function getTierName(level) {
    if (level >= 500) return 'SSS+';
    if (level >= 301) return 'SSS';
    if (level >= 201) return 'SS+';
    if (level >= 151) return 'SS';
    if (level >= 121) return 'S+';
    if (level >= 91) return 'S';
    if (level >= 71) return 'A+';
    if (level >= 51) return 'A';
    if (level >= 36) return 'B';
    if (level >= 21) return 'C';
    if (level >= 11) return 'D';
    if (level >= 6) return 'E';
    return 'F';
}

// ============================================
// REPORT SYSTEM
// ============================================
window.reportContent = async (type, id, title) => {
    const reasons = [
        'Pelanggaran hak cipta (DMCA)',
        'Konten tidak pantas (18+)',
        'Kekerasan/gore',
        'Ujaran kebencian',
        'Spam/iklan',
        'Lainnya'
    ];
    
    const content = document.createElement('div');
    reasons.forEach(r => {
        const btn = UI.createElement('button', 'report-reason-btn', r);
        btn.onclick = async () => {
            try {
                await addDoc(collection(db, 'reports'), {
                    type, contentId: id, contentTitle: title, reason: r,
                    reportedBy: currentUser?.uid || 'anonymous',
                    status: 'pending', createdAt: serverTimestamp()
                });
            } catch (e) {
                console.log('Report saved locally');
            }
            UI.closeModal();
            UI.showToast('Laporan terkirim!');
        };
        content.appendChild(btn);
    });
    
    UI.createModal('🚨 Laporkan', content, [{ text: 'Batal', action: () => UI.closeModal() }]);
};

// ============================================
// NAVIGATION
// ============================================
function navigate(page, params = {}) {
    currentPage = page;
    
    document.querySelectorAll('.tab-item').forEach(tab => {
        tab.classList.toggle('active', tab.dataset.page === page);
    });
    
    if (unsubscribeFeed && page !== 'feed') {
        unsubscribeFeed();
        unsubscribeFeed = null;
    }
    
    switch(page) {
        case 'home': showHome(); break;
        case 'search': showSearch(); break;
        case 'store': showStore(); break;
        case 'feed': showFeed(); break;
        case 'profile': showProfile(); break;
        case 'settings': showSettings(); break;
        case 'watch': showWatch(params); break;
        case 'dmca': showDMCA(); break;
        case 'terms': showTerms(); break;
        case 'privacy': showPrivacy(); break;
        default: showHome();
    }
    
    window.scrollTo(0, 0);
}

function showTabBar() {
    document.getElementById('tab-bar').style.display = 'flex';
}

function hideTabBar() {
    document.getElementById('tab-bar').style.display = 'none';
}

// ============================================
// GLOBAL EXPORTS
// ============================================
window.signInGoogle = window.signInGoogle;
window.signOut = signOut;
window.navigate = navigate;
window.reportContent = reportContent;
window.postFeed = window.postFeed;
window.buyItemById = window.buyItemById;
window.equipItemById = window.equipItemById;
window.buyVIP = buyVIP;
window.showTopup = window.showTopup;
window.likePost = () => UI.showToast('Coming soon');
window.replyPost = () => UI.showToast('Coming soon');
window.shareAnime = (id) => {
    navigator.clipboard.writeText(`${window.location.origin}/?watch=${id}`);
    UI.showToast('Link disalin!');
};
window.showOwnerLogin = window.showOwnerLogin;
window.editProfile = () => UI.showToast('Coming soon');

// ============================================
// INIT
// ============================================
onAuthStateChanged(auth, async (user) => {
    if (user) {
        const userRef = doc(db, 'users', user.uid);
        const userSnap = await getDoc(userRef);
        currentUser = userSnap.data() || {};
        currentUser.uid = user.uid;
    } else {
        const savedUserId = localStorage.getItem('nanime_user_id');
        const isOwner = localStorage.getItem('nanime_owner') === 'true';
        
        if (isOwner && savedUserId === 'owner_001') {
            currentUser = { 
                uid: 'owner_001',
                type: 'owner', 
                username: 'Owner', 
                email: 'owner@nanime.id',
                level: 999, 
                balance: 999999,
                avatar: null,
                inventory: [],
                equipped: { border: 'border_legendary', badge: 'badge_god', banner: null }
            };
        } else {
            currentUser = null;
        }
    }
});

document.addEventListener('DOMContentLoaded', () => {
    setTimeout(() => {
        document.getElementById('splash-screen').classList.add('fade-out');
        setTimeout(() => {
            document.getElementById('splash-screen').remove();
            navigate('home');
        }, 500);
    }, 2000);
});
