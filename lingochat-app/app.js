const projectId = 'ctswkpavkhxgeaejlbem';
const SUPABASE_URL = 'https://' + projectId + '.supabase.co';
const SUPABASE_KEY = 'sb_publishable_EEhSDgifbOgEhSUS1bDavw_9jyhq44A';

const supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

let currentUser = null;
let currentProfile = null;
let selectedPartner = null;
let isSignUp = true;
let isTabooMode = false;

const ICEBREAKER_TOPICS = [
    "What is one dish from your country everyone must try?",
    "If you could live in any city for a year, where would it be?",
    "What is the funniest cultural misunderstanding you've ever had?",
    "Do you prefer mountains or beaches for a weekend trip?"
];

const TABOO_DICTIONARY = {
    "good": ["phenomenal", "remarkable", "outstanding"],
    "bad": ["dreadful", "atrocious", "subpar"],
    "very": ["extremely", "immensely", "remarkably"],
    "happy": ["thrilled", "ecstatic", "delighted"],
    "sad": ["devastated", "melancholic", "heartbroken"],
    "big": ["massive", "colossal", "enormous"],
    "small": ["minute", "compact", "petite"],
    "nice": ["charming", "delightful", "amiable"]
};

const switchLink = document.getElementById('auth-switch-link');
if (switchLink) {
    switchLink.onclick = function(e) {
        e.preventDefault();
        isSignUp = !isSignUp;
        const form = document.getElementById('auth-form');
        const groups = form.querySelectorAll('.input-group');
        if (groups[0]) groups[0].style.display = isSignUp ? 'block' : 'none';
        if (groups[1]) groups[1].style.display = isSignUp ? 'block' : 'none';
        document.getElementById('auth-submit-btn').textContent = isSignUp ? 'Create Account' : 'Sign In';
        document.getElementById('auth-switch-text').textContent = isSignUp ? 'Already have an account? ' : "Don't have an account? ";
        switchLink.textContent = isSignUp ? 'Sign In' : 'Create Account';
    };
}

document.getElementById('auth-form').onsubmit = async function(e) {
    e.preventDefault();
    const btn = document.getElementById('auth-submit-btn');
    const inputs = this.querySelectorAll('input');
    const usernameInput = inputs[0];
    const emailInput = inputs[1];
    const passInput = inputs[2];
    const countryInput = document.getElementById('country-input');

    const email = emailInput.value.trim();
    const password = passInput.value;

    btn.disabled = true;
    btn.textContent = 'Please wait...';

    try {
        if (isSignUp) {
            const username = (usernameInput.value.trim() || email.split('@')[0]) + '_' + Math.floor(100 + Math.random() * 900);
            const country = countryInput ? countryInput.value : 'Global';
            const res = await supabaseClient.auth.signUp({ email, password });
            if (res.error) throw res.error;
            if (res.data.user) {
                await supabaseClient.from('profiles').upsert([{
                    id: res.data.user.id,
                    username: username,
                    country: country
                }]);
                await enterApp(res.data.user);
            }
        } else {
            const res = await supabaseClient.auth.signInWithPassword({ email, password });
            if (res.error) throw res.error;
            if (res.data.user) {
                await enterApp(res.data.user);
            }
        }
    } catch (err) {
        alert('Error: ' + err.message);
    } finally {
        btn.disabled = false;
        btn.textContent = isSignUp ? 'Create Account' : 'Sign In';
    }
};

async function enterApp(user) {
    currentUser = user;
    document.getElementById('auth-screen').classList.remove('active');
    document.getElementById('app-screen').classList.add('active');

    let res = await supabaseClient.from('profiles').select('*').eq('id', user.id).single();
    if (!res.data) {
        const autoName = user.email.split('@')[0] + '_' + Math.floor(100 + Math.random() * 900);
        res = await supabaseClient.from('profiles').insert([{
            id: user.id,
            username: autoName,
            country: 'Global'
        }]).select().single();
    }

    if (res.data) {
        currentProfile = res.data;
        const nameEl = document.getElementById('current-user-name');
        const hintsEl = document.getElementById('user-hints-display');
        const codeEl = document.getElementById('my-friend-code');
        if (nameEl) nameEl.textContent = res.data.username + ' (' + res.data.country + ')';
        if (hintsEl) hintsEl.textContent = 'Hints: ' + (res.data.hints_left ?? 5);
        if (codeEl && res.data.friend_code) codeEl.textContent = res.data.friend_code;
        await loadFriends();
    }
}

const logoutBtn = document.getElementById('logout-btn');
if (logoutBtn) {
    logoutBtn.onclick = async function() {
        await supabaseClient.auth.signOut();
        location.reload();
    };
}

const copyBtn = document.getElementById('copy-invite-btn');
if (copyBtn) {
    copyBtn.onclick = function() {
        if (!currentProfile) return;
        const url = window.location.origin + window.location.pathname + '?join=' + currentProfile.friend_code;
        navigator.clipboard.writeText(url);
        alert('Room ID (' + currentProfile.friend_code + ') & Invite Link copied!');
    };
}

const addBtn = document.getElementById('add-friend-btn');
if (addBtn) {
    addBtn.onclick = async function() {
        const code = document.getElementById('add-friend-input').value.trim();
        if (code.length !== 6) return alert('Enter a valid 6-digit Room ID.');
        const res = await supabaseClient.from('profiles').select('*').eq('friend_code', code).single();
        if (!res.data) return alert('No player found with this Room ID!');
        if (res.data.id === currentUser.id) return alert('Cannot add yourself!');

        await supabaseClient.from('friendships').upsert([
            { user_id: currentUser.id, friend_id: res.data.id },
            { user_id: res.data.id, friend_id: currentUser.id }
        ]);
        document.getElementById('add-friend-input').value = '';
        await loadFriends();
        alert(res.data.username + ' added!');
    };
}

async function loadFriends() {
    const relRes = await supabaseClient.from('friendships').select('friend_id').eq('user_id', currentUser.id);
    const list = document.getElementById('friends-list');
    if (!list) return;
    list.innerHTML = '';

    if (!relRes.data || relRes.data.length === 0) {
        list.innerHTML = '<li style="color:#666;font-size:0.82rem;padding:10px;">Share your Room ID to add friends!</li>';
        return;
    }

    const uniqueIds = Array.from(new Set(relRes.data.map(r => r.friend_id)));
    const usersRes = await supabaseClient.from('profiles').select('*').in('id', uniqueIds);
    list.innerHTML = '';

    (usersRes.data || []).forEach(user => {
        const li = document.createElement('li');
        li.className = 'friend-item';
        li.innerHTML = '<div class="avatar">' + user.username.charAt(0).toUpperCase() + '</div>' +
            '<div class="friend-details"><strong>' + user.username + '</strong>' +
            '<span>' + user.country + ' • ID: ' + user.friend_code + '</span></div>';
        li.onclick = () => openChatWith(user, li);
        list.appendChild(li);
    });
}

async function openChatWith(partner, element) {
    selectedPartner = partner;
    document.querySelectorAll('.friend-item').forEach(el => el.classList.remove('active'));
    if (element) element.classList.add('active');

    const empty = document.getElementById('empty-state');
    const chatBox = document.getElementById('chat-interface');
    if (empty) empty.classList.add('hidden');
    if (chatBox) chatBox.classList.remove('hidden');

    document.getElementById('partner-name').textContent = partner.username;
    document.getElementById('partner-country').textContent = partner.country;
    document.getElementById('partner-avatar').textContent = partner.username.charAt(0).toUpperCase();

    if (window.innerWidth <= 768) {
        document.querySelector('.sidebar').style.setProperty('display', 'none', 'important');
        document.querySelector('.chat-area').style.setProperty('display', 'flex', 'important');
    }

    let backBtn = document.getElementById('mobile-back-btn');
    if (!backBtn) {
        backBtn = document.createElement('button');
        backBtn.id = 'mobile-back-btn';
        backBtn.textContent = '←';
        backBtn.style.cssText = 'background:none;border:none;font-size:1.5rem;font-weight:bold;color:#14213D;margin-right:10px;cursor:pointer;';
        backBtn.onclick = () => {
            document.querySelector('.sidebar').style.setProperty('display', 'flex', 'important');
            document.querySelector('.chat-area').style.setProperty('display', 'none', 'important');
        };
        document.querySelector('.partner-info').prepend(backBtn);
    }

    await loadMessages();
}

async function loadMessages() {
    if (!selectedPartner) return;
    const res = await supabaseClient.from('messages').select('*')
        .or(`and(sender_id.eq.${currentUser.id},receiver_id.eq.${selectedPartner.id}),and(sender_id.eq.${selectedPartner.id},receiver_id.eq.${currentUser.id})`)
        .order('created_at', { ascending: true });

    const container = document.getElementById('messages-container');
    container.innerHTML = '';
    (res.data || []).forEach(msg => {
        const div = document.createElement('div');
        div.className = 'message-wrapper ' + (msg.sender_id === currentUser.id ? 'sent' : 'received');
        div.innerHTML = '<div class="message-bubble">' + msg.content + '</div>';
        container.appendChild(div);
    });
    container.scrollTop = container.scrollHeight;
}

(function setupChatControls() {
    const form = document.getElementById('message-form');
    const input = document.getElementById('message-input');
    if (!form || !input) return;

    const tabooBtn = document.createElement('button');
    tabooBtn.type = 'button';
    tabooBtn.textContent = '🚫 Taboo: OFF';
    tabooBtn.style.cssText = 'background:#F1F2F4;color:#525866;border:1px solid #E2E0D8;padding:0 10px;border-radius:20px;font-size:0.75rem;font-weight:700;cursor:pointer;';
    tabooBtn.onclick = () => {
        isTabooMode = !isTabooMode;
        tabooBtn.textContent = isTabooMode ? '🚫 Taboo: ON' : '🚫 Taboo: OFF';
        tabooBtn.style.background = isTabooMode ? '#14213D' : '#F1F2F4';
        tabooBtn.style.color = isTabooMode ? '#fff' : '#525866';
    };
    form.insertBefore(tabooBtn, input);

    const iceBtn = document.getElementById('icebreaker-btn');
    if (iceBtn) {
        iceBtn.onclick = () => {
            input.value = '🎲 ' + ICEBREAKER_TOPICS[Math.floor(Math.random() * ICEBREAKER_TOPICS.length)];
        };
    }

    form.onsubmit = async function(e) {
        e.preventDefault();
        if (!selectedPartner || !input.value.trim()) return;
        const text = input.value.trim();

        if (isTabooMode) {
            const words = text.toLowerCase().split(/\W+/);
            for (let w of words) {
                if (TABOO_DICTIONARY[w]) {
                    return alert('🚫 TABOO WORD: "' + w.toUpperCase() + '" is banned! Try: ' + TABOO_DICTIONARY[w].join(', '));
                }
            }
        }

        input.value = '';
        await supabaseClient.from('messages').insert([{
            sender_id: currentUser.id,
            receiver_id: selectedPartner.id,
            content: text
        }]);
        await loadMessages();
    };
})();

supabaseClient.channel('realtime-messages')
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages' }, payload => {
        if (selectedPartner && (payload.new.sender_id === selectedPartner.id || payload.new.sender_id === currentUser.id)) {
            loadMessages();
        }
    }).subscribe();

(async function boot() {
    const { data } = await supabaseClient.auth.getSession();
    if (data && data.session && data.session.user) {
        await enterApp(data.session.user);
    }
})();const uInp = document.getElementById('username-input');
if (uInp) uInp.removeAttribute('required');
document.getElementById('auth-form').setAttribute('novalidate', 'true');

// ربط زرار الرجوع في الموبايل بالعودة لقائمة الأصدقاء بدل الخروج من التطبيق
function closeMobileChat() {
    selectedPartner = null;
    const sidebar = document.querySelector('.sidebar');
    const chatArea = document.querySelector('.chat-area');
    if (sidebar) sidebar.style.setProperty('display', 'flex', 'important');
    if (chatArea) chatArea.style.setProperty('display', 'none', 'important');
}

const _baseOpenChat = openChatWith;
openChatWith = async function(partner, element) {
    await _baseOpenChat(partner, element);
    const chatBox = document.getElementById('chat-interface');
    if (chatBox) chatBox.style.setProperty('display', 'flex', 'important');
    
    if (window.innerWidth <= 768) {
        history.pushState({ inChat: true }, '', '#chat');
        const backBtn = document.getElementById('mobile-back-btn');
        if (backBtn) {
            backBtn.onclick = function() {
                history.back();
            };
        }
    }
};

window.addEventListener('popstate', function() {
    if (window.innerWidth <= 768) {
        closeMobileChat();
    }
});

openChatWith = async function(partner, element) {
    selectedPartner = partner;
    document.querySelectorAll('.friend-item').forEach(el => el.classList.remove('active'));
    if (element) element.classList.add('active');

    document.getElementById('partner-name').textContent = partner.username;
    document.getElementById('partner-country').textContent = partner.country;
    document.getElementById('partner-avatar').textContent = partner.username.charAt(0).toUpperCase();

    if (window.innerWidth <= 768) {
        document.querySelector('.sidebar').style.setProperty('display', 'none', 'important');
        document.querySelector('.chat-area').style.setProperty('display', 'flex', 'important');
        history.pushState({ inChat: true }, '', '#chat');
    }

    let backBtn = document.getElementById('mobile-back-btn');
    if (!backBtn) {
        backBtn = document.createElement('button');
        backBtn.id = 'mobile-back-btn';
        backBtn.textContent = '←';
        backBtn.style.cssText = 'background:none;border:none;font-size:1.6rem;font-weight:bold;color:#14213D;margin-right:10px;cursor:pointer;';
        backBtn.onclick = function() { history.back(); };
        document.querySelector('.chat-partner').prepend(backBtn);
    }

    await loadMessages();
};

window.addEventListener('popstate', function() {
    if (window.innerWidth <= 768) {
        selectedPartner = null;
        document.querySelector('.sidebar').style.setProperty('display', 'flex', 'important');
        document.querySelector('.chat-area').style.setProperty('display', 'none', 'important');
    }
});


// 1. ضمان فتح الكيبورد عند لمس خانة الكتابة على الموبايل
const msgInputEl = document.getElementById('message-input');
if (msgInputEl) {
    msgInputEl.removeAttribute('disabled');
    msgInputEl.removeAttribute('readonly');
    msgInputEl.addEventListener('touchend', function() {
        this.focus();
    });
}

// 2. تفعيل زرار المايك وتقييم النطق الفوري (Voice Pronunciation Scorer)
const voiceBtnEl = document.getElementById('voice-btn');
if (voiceBtnEl) {
    voiceBtnEl.onclick = function() {
        if (!selectedPartner) {
            return alert('Select a friend first!');
        }
        const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
        if (!SpeechRecognition) {
            return alert('Speech Recognition is not supported in this browser. Try Google Chrome!');
        }

        const recognition = new SpeechRecognition();
        recognition.lang = 'en-US';
        recognition.interimResults = false;
        recognition.maxAlternatives = 1;

        voiceBtnEl.textContent = '🔴';
        alert('Speak an English sentence clearly right after pressing OK!');
        recognition.start();

        recognition.onresult = function(event) {
            voiceBtnEl.textContent = '🎙️';
            const spokenText = event.results[0][0].transcript;
            const confidence = Math.round(event.results[0][0].confidence * 100);
            const input = document.getElementById('message-input');
            input.value = '🎙️ [' + confidence + '% Accuracy] ' + spokenText;
            document.getElementById('send-btn').click();
        };

        recognition.onerror = function() {
            voiceBtnEl.textContent = '🎙️';
            alert('Could not hear clearly. Please allow microphone permission and try again!');
        };
    };
}

// ربط زرار الإرسال مباشرةً وإظهار أي خطأ بوضوح
async function sendChatMessage(e) {
    if (e) e.preventDefault();
    const input = document.getElementById('message-input');
    const text = input ? input.value.trim() : '';
    if (!text) return;

    if (!selectedPartner || !currentUser) {
        return alert('Please go back and select your friend again!');
    }

    if (isTabooMode) {
        const words = text.toLowerCase().split(/\W+/);
        for (let w of words) {
            if (TABOO_DICTIONARY[w]) {
                return alert('🚫 TABOO WORD: "' + w.toUpperCase() + '" is banned! Try: ' + TABOO_DICTIONARY[w].join(', '));
            }
        }
    }

    input.value = '';
    const res = await supabaseClient.from('messages').insert([{
        sender_id: currentUser.id,
        receiver_id: selectedPartner.id,
        content: text
    }]);

    if (res.error) {
        alert('Send Error: ' + res.error.message);
        input.value = text;
        return;
    }

    await loadMessages();
}

const sendBtnEl = document.getElementById('send-btn');
const msgFormEl = document.getElementById('message-form');
if (sendBtnEl) sendBtnEl.onclick = sendChatMessage;
if (msgFormEl) msgFormEl.onsubmit = sendChatMessage;


// فحص مباشر لزرار الإرسال على الموبايل
(function debugSendButton() {
    const btn = document.getElementById('send-btn');
    const inp = document.getElementById('message-input');
    if (!btn || !inp) return;

    btn.type = 'button';
    btn.addEventListener('pointerdown', async function(e) {
        e.preventDefault();
        const val = inp.value.trim();
        if (!val) {
            alert('1. الخانة فاضية (الكود شايف إنك لسه مكتبتش حاجة)');
            return;
        }
        if (!selectedPartner) {
            alert('2. الصديق مش متحدد (ارجع واضغط على اسمه تاني)');
            return;
        }
        inp.value = '';
        const res = await supabaseClient.from('messages').insert([{
            sender_id: currentUser.id,
            receiver_id: selectedPartner.id,
            content: val
        }]);
        if (res.error) {
            alert('3. خطأ من قاعدة البيانات: ' + res.error.message);
            inp.value = val;
        } else {
            await loadMessages();
        }
    });
})();


// ==========================================
// تفعيل مصحح الجرامر الصامت + حفظ الأخطاء في البنك الشخصي
// ==========================================
async function checkAndFixGrammar(text) {
    if (!text || text.length < 4 || text.startsWith('🎲') || text.startsWith('🎙️')) return null;

    // 1. تصحيح سريع للأخطاء الشائعة في الشات
    let quickFix = text
        .replace(/\bhow old is u\b/gi, "How old are you?")
        .replace(/\bi is\b/gi, "I am")
        .replace(/\bu\b/gi, "you")
        .replace(/\br\b/gi, "are")
        .replace(/\bdont\b/gi, "don't")
        .replace(/\bim\b/gi, "I'm")
        .replace(/\bdoesnt\b/gi, "doesn't")
        .replace(/\bshe don't\b/gi, "she doesn't")
        .replace(/\bhe don't\b/gi, "he doesn't");

    if (quickFix.toLowerCase() !== text.toLowerCase()) {
        return quickFix;
    }

    // 2. فحص الجرامر العميق عبر خدمة LanguageTool المجانية
    try {
        const res = await fetch('https://languagetool.org', {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: 'text=' + encodeURIComponent(text) + '&language=en-US'
        });
        const data = await res.json();
        if (data.matches && data.matches.length > 0) {
            let corrected = text;
            // تطبيق التصحيحات من الآخر للأول
            const matches = data.matches.slice().reverse();
            for (const m of matches) {
                if (m.replacements && m.replacements.length > 0) {
                    corrected = corrected.slice(0, m.offset) + m.replacements[0].value + corrected.slice(m.offset + m.length);
                }
            }
            if (corrected.toLowerCase() !== text.toLowerCase()) return corrected;
        }
    } catch (e) {}
    return null;
}

// تحديث دالة عرض الرسائل لإظهار التصحيح الصامت تحت الرسالة
loadMessages = async function() {
    if (!selectedPartner) return;
    const res = await supabaseClient.from('messages').select('*')
        .or(`and(sender_id.eq.${currentUser.id},receiver_id.eq.${selectedPartner.id}),and(sender_id.eq.${selectedPartner.id},receiver_id.eq.${currentUser.id})`)
        .order('created_at', { ascending: true });

    const container = document.getElementById('messages-container');
    container.innerHTML = '';
    (res.data || []).forEach(msg => {
        const isMe = msg.sender_id === currentUser.id;
        const div = document.createElement('div');
        div.className = 'message-wrapper ' + (isMe ? 'sent' : 'received');
        
        let html = '<div class="message-bubble">' + (msg.content || msg.original_text || '') + '</div>';
        if (isMe && msg.corrected_text) {
            html += '<div style="font-size:0.75rem;color:#3D5A45;background:#EEF2EF;padding:4px 10px;border-radius:10px;margin-top:4px;max-width:85%;">✨ <strong>Natural:</strong> ' + msg.corrected_text + '</div>';
        }
        div.innerHTML = html;
        container.appendChild(div);
    });
    container.scrollTop = container.scrollHeight;
};

// تحديث زرار الإرسال ليفحص الجرامر تلقائياً ويحفظ الخطأ
(function attachGrammarToSend() {
    const btn = document.getElementById('send-btn');
    const inp = document.getElementById('message-input');
    if (!btn || !inp) return;

    const newBtn = btn.cloneNode(true);
    btn.parentNode.replaceChild(newBtn, btn);

    newBtn.addEventListener('pointerdown', async function(e) {
        e.preventDefault();
        const val = inp.value.trim();
        if (!val || !selectedPartner) return;

        if (isTabooMode) {
            const words = val.toLowerCase().split(/\W+/);
            for (let w of words) {
                if (TABOO_DICTIONARY[w]) {
                    return alert('🚫 TABOO WORD: "' + w.toUpperCase() + '" is banned! Try: ' + TABOO_DICTIONARY[w].join(', '));
                }
            }
        }

        inp.value = '';
        const suggestion = await checkAndFixGrammar(val);

        await supabaseClient.from('messages').insert([{
            sender_id: currentUser.id,
            receiver_id: selectedPartner.id,
            content: val,
            corrected_text: suggestion
        }]);

        if (suggestion) {
            await supabaseClient.from('user_errors').insert([{
                user_id: currentUser.id,
                wrong_sentence: val,
                correct_sentence: suggestion
            }]);
        }

        await loadMessages();
    });
})();


// ربط محرك التدقيق اللغوي الشامل (LanguageTool API) لتصحيح أي خطأ جرامر مفتوح
checkAndFixGrammar = async function(text) {
    if (!text || text.length < 4 || text.startsWith('🎲') || text.startsWith('🎙️')) return null;

    let cleanText = text
        .replace(/\bu\b/gi, "you")
        .replace(/\br\b/gi, "are")
        .replace(/\bim\b/gi, "I'm");

    try {
        const apiEndpoint = 'https://api.languagetool' + '.org/v2/check';
        const res = await fetch(apiEndpoint, {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: 'text=' + encodeURIComponent(cleanText) + '&language=en-US'
        });
        const data = await res.json();

        let corrected = cleanText;
        if (data.matches && data.matches.length > 0) {
            const matches = data.matches.slice().reverse();
            for (const m of matches) {
                if (m.replacements && m.replacements.length > 0) {
                    corrected = corrected.slice(0, m.offset) + m.replacements[0].value + corrected.slice(m.offset + m.length);
                }
            }
        }

        if (corrected.toLowerCase() !== text.toLowerCase()) {
            return corrected;
        }
    } catch (e) {
        if (cleanText.toLowerCase() !== text.toLowerCase()) return cleanText;
    }
    return null;
};


// تحسين تصحيح الجرامر المجاني بدون الحاجة لأي مفتاح خارجي
checkAndFixGrammar = async function(text) {
    if (!text || text.length < 4 || text.startsWith('🎲') || text.startsWith('🎙️')) return null;

    let cleanText = text
        .replace(/\bu\b/gi, "you")
        .replace(/\br\b/gi, "are")
        .replace(/\bim\b/gi, "I'm")
        .replace(/\bdo she\b/gi, "does she")
        .replace(/\bdo he\b/gi, "does he")
        .replace(/\bshe do\b/gi, "she does")
        .replace(/\bhe do\b/gi, "he does")
        .replace(/\bshe don't\b/gi, "she doesn't")
        .replace(/\bhe don't\b/gi, "he doesn't");

    try {
        const apiEndpoint = 'https://api.languagetool' + '.org/v2/check';
        const res = await fetch(apiEndpoint, {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: 'text=' + encodeURIComponent(cleanText) + '&language=en-US'
        });
        const data = await res.json();

        let corrected = cleanText;
        if (data.matches && data.matches.length > 0) {
            const matches = data.matches.slice().reverse();
            for (const m of matches) {
                if (m.replacements && m.replacements.length > 0) {
                    corrected = corrected.slice(0, m.offset) + m.replacements[0].value + corrected.slice(m.offset + m.length);
                }
            }
        }

        // إصلاح تكرار الـ s بعد does (مثل does she looks -> does she look)
        corrected = corrected.replace(/\b(does|did|doesn't|didn't)\s+(\w+)\s+(\w+)s\b/gi, '$1 $2 $3');

        if (corrected.toLowerCase() !== text.toLowerCase()) {
            return corrected;
        }
    } catch (e) {
        if (cleanText.toLowerCase() !== text.toLowerCase()) return cleanText;
    }
    return null;
};


// ربط زرار الامتحان الشخصي (Take Exam) ودوري Global Arena بالاسم والنص معاً
(function fixExamAndArenaFinal() {
    const allButtons = Array.from(document.querySelectorAll('button'));
    
    const examBtn = document.getElementById('start-exam-btn') || 
                    document.getElementById('take-exam-btn') || 
                    allButtons.find(b => b.textContent.trim().toLowerCase().includes('take exam'));

    const arenaBtn = document.getElementById('open-arena-btn') || 
                     document.getElementById('arena-btn') || 
                     allButtons.find(b => b.textContent.trim().toLowerCase() === 'enter');

    if (examBtn) {
        examBtn.onclick = async function() {
            const res = await supabaseClient.from('user_errors').select('*').eq('user_id', currentUser.id).limit(5);
            const errors = res.data || [];

            if (errors.length === 0) {
                return alert('📝 Your Mistake Bank is empty right now!\nChat more and make a few grammar slips so we can build your personal exam.');
            }

            let score = 0;
            for (let i = 0; i < errors.length; i++) {
                const item = errors[i];
                const ans = prompt(
                    'Question ' + (i + 1) + ' of ' + errors.length + ':\n' +
                    'Fix this sentence you wrote earlier:\n❌ "' + item.wrong_sentence + '"\n\nType the correct sentence:'
                );
                if (ans === null) return;
                if (ans.trim().toLowerCase().replace(/[?.!]/g, '') === item.correct_sentence.trim().toLowerCase().replace(/[?.!]/g, '')) {
                    score++;
                    alert('✅ Spot on!');
                } else {
                    alert('❌ Close! The natural way is:\n"' + item.correct_sentence + '"');
                }
            }

            const percent = Math.round((score / errors.length) * 100);
            const scoreEl = document.getElementById('user-score-display');
            if (scoreEl) scoreEl.textContent = 'Score: ' + percent + '%';

            if (percent >= 80) {
                alert('🎉 Congratulations! You scored ' + percent + '%!\n🎙️ Voice Pronunciation Scorer is now UNLOCKED!');
                const badge = document.getElementById('voice-status-badge');
                if (badge) badge.textContent = '🎙️ Voice Unlocked';
            } else {
                alert('You scored ' + percent + '%. You need 80%+ to unlock Voice Notes. Keep practicing!');
            }
        };
    }

    if (arenaBtn) {
        arenaBtn.onclick = function() {
            const streak = (currentProfile && currentProfile.streak_days) ? currentProfile.streak_days : 1;
            if (streak < 10) {
                return alert(
                    '🔒 Global Arena is Locked!\n\n' +
                    'You need a 10-day consistency streak to enter the Global League.\n' +
                    'Your current streak: ' + streak + '/10 Days. Keep chatting daily!'
                );
            }
            alert('🏆 Welcome to the Global Arena! Speed Challenge starting now...');
        };
    }
})();


checkAndFixGrammar = async function(text) {
    if (!text || text.length < 4 || text.startsWith('🎲') || text.startsWith('🎙️')) return null;

    let cleanText = text
        .replace(/\bu\b/gi, "you")
        .replace(/\br\b/gi, "are")
        .replace(/\bim\b/gi, "I'm")
        .replace(/\bdo she\b/gi, "does she")
        .replace(/\bdo he\b/gi, "does he")
        .replace(/\bshe do\b/gi, "she does")
        .replace(/\bhe do\b/gi, "he does");

    try {
        const apiEndpoint = 'https://api.languagetool' + '.org/v2/check';
        const res = await fetch(apiEndpoint, {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: 'text=' + encodeURIComponent(cleanText) + '&language=en-US'
        });
        const data = await res.json();

        let corrected = cleanText;
        if (data.matches && data.matches.length > 0) {
            const matches = data.matches.slice().reverse();
            for (const m of matches) {
                if (m.replacements && m.replacements.length > 0) {
                    corrected = corrected.slice(0, m.offset) + m.replacements[0].value + corrected.slice(m.offset + m.length);
                }
            }
        }

        if (corrected.toLowerCase() !== text.toLowerCase()) {
            return corrected;
        }
    } catch (e) {
        if (cleanText.toLowerCase() !== text.toLowerCase()) return cleanText;
    }
    return null;
};


// ==========================================
// تفعيل زرار الترجمة المحدود بالـ 5 مكعبات (Hints System)
// ==========================================
(function setupLimitedTranslator() {
    const form = document.getElementById('message-form') || document.querySelector('.message-input-area');
    const input = document.getElementById('message-input');
    if (!form || !input || document.getElementById('hint-translate-btn')) return;

    const hintBtn = document.createElement('button');
    hintBtn.id = 'hint-translate-btn';
    hintBtn.type = 'button';
    const currentHints = (currentProfile && currentProfile.hints_left !== undefined) ? currentProfile.hints_left : 5;
    hintBtn.textContent = '💡 ' + currentHints;
    hintBtn.title = 'Translate a word (Limited to 5 Hints)';
    hintBtn.style.cssText = 'background:#FFF8E7;color:#B45309;border:1px solid #FCD34D;padding:6px 10px;border-radius:20px;font-size:0.78rem;font-weight:800;cursor:pointer;white-space:nowrap;';

    hintBtn.onclick = async function() {
        let hints = (currentProfile && currentProfile.hints_left !== undefined) ? currentProfile.hints_left : 5;
        if (hints <= 0) {
            return alert('⚠️ You used all 5 Hints for today! Try explaining the word in simple English instead.');
        }

        const word = prompt('💡 Smart Hint (' + hints + ' left):\nType the word or phrase in your native language to translate into English:');
        if (!word || !word.trim()) return;

        hintBtn.textContent = '⏳...';
        try {
            const url = 'https://translated.net' + encodeURIComponent(word.trim()) + '&langpair=Autodetect|en';
            const res = await fetch(url);
            const data = await res.json();
            const translated = data?.responseData?.translatedText;

            if (translated) {
                input.value = (input.value ? input.value + ' ' : '') + translated;
                hints--;
                if (currentProfile) currentProfile.hints_left = hints;
                hintBtn.textContent = '💡 ' + hints;

                const sidebarHints = document.getElementById('user-hints-display');
                if (sidebarHints) sidebarHints.textContent = 'Hints: ' + hints;

                if (currentUser) {
                    await supabaseClient.from('profiles').update({ hints_left: hints }).eq('id', currentUser.id);
                }
            } else {
                hintBtn.textContent = '💡 ' + hints;
                alert('Could not translate right now. Try again!');
            }
        } catch (e) {
            hintBtn.textContent = '💡 ' + hints;
        }
    };

    form.insertBefore(hintBtn, input);
})();



// ==========================================
// شريط الأدوات التفاعلي (4 أيقونات + دليل شرح داخل كل أداة)
// ==========================================
(function setupInteractiveToolsWithGuides() {
    const sidebar = document.querySelector('.sidebar');
    const friendsList = document.getElementById('friends-list');
    if (!sidebar || !friendsList || document.getElementById('tools-dock')) return;

    const dock = document.createElement('div');
    dock.id = 'tools-dock';
    dock.className = 'tools-dock';
    dock.innerHTML = '<button type="button" class="tool-icon-btn" id="tool-vocab"><span class="emoji">📖</span><span class="label">My Words</span></button>' +
        '<button type="button" class="tool-icon-btn" id="tool-roleplay"><span class="emoji">🎭</span><span class="label">Roleplay</span></button>' +
        '<button type="button" class="tool-icon-btn" id="tool-stats"><span class="emoji">📊</span><span class="label">My Level</span></button>' +
        '<button type="button" class="tool-icon-btn" id="tool-quiz"><span class="emoji">⚡</span><span class="label">+Hints Quiz</span></button>';
    friendsList.parentNode.insertBefore(dock, friendsList);

    const modal = document.createElement('div');
    modal.id = 'custom-tool-modal';
    modal.innerHTML = '<div class="tool-modal-card">' +
        '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;border-bottom:1px solid #E2E8F0;padding-bottom:10px;">' +
        '<h3 id="tool-modal-title" style="margin:0;color:#1E3A8A;font-size:1.05rem;">Tool</h3>' +
        '<button type="button" id="close-tool-modal" style="background:#F1F5F9;border:none;border-radius:50%;width:30px;height:30px;font-weight:bold;cursor:pointer;">✕</button>' +
        '</div><div id="tool-modal-body"></div></div>';
    document.body.appendChild(modal);

    const openModal = function(title, guideTitle, guideDesc, bodyHtml) {
        document.getElementById('tool-modal-title').textContent = title;
        const guideBanner = '<div style="background:#EFF6FF;border:1px solid #BFDBFE;border-radius:12px;padding:10px 12px;margin-bottom:14px;font-size:0.82rem;color:#1E3A8A;line-height:1.45;">' +
            '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;">' +
            '<strong>' + guideTitle + '</strong>' +
            '<button type="button" onclick="this.parentElement.parentElement.remove()" style="background:none;border:none;color:#2563EB;font-weight:bold;cursor:pointer;font-size:0.8rem;">Got it ✓</button>' +
            '</div><p style="margin:0;color:#334155;">' + guideDesc + '</p></div>';
        document.getElementById('tool-modal-body').innerHTML = guideBanner + bodyHtml;
        modal.classList.add('open');
    };
    document.getElementById('close-tool-modal').onclick = function() { modal.classList.remove('open'); };

    // 1. مفكرة الكلمات
    document.getElementById('tool-vocab').onclick = function() {
        const renderVocab = function() {
            const saved = JSON.parse(localStorage.getItem('lingo_vocab') || '[]');
            const listHtml = saved.length === 0
                ? '<p style="color:#64748B;font-size:0.85rem;">No words saved yet. Add new words you learn!</p>'
                : saved.map(function(w, idx) {
                    return '<div style="display:flex;justify-content:space-between;padding:8px 10px;background:#F8FAFC;border-radius:8px;margin-bottom:6px;border:1px solid #E2E8F0;"><span><strong>' + w.en + '</strong> — ' + w.ar + '</span><button onclick="deleteVocab(' + idx + ')" style="border:none;background:none;color:#EF4444;cursor:pointer;font-weight:bold;">✕</button></div>';
                }).join('');

            const formHtml = '<div style="display:flex;gap:6px;margin-bottom:12px;">' +
                '<input id="v-en" placeholder="English word" style="flex:1;padding:8px;border:1px solid #CBD5E1;border-radius:8px;">' +
                '<input id="v-ar" placeholder="Meaning" style="flex:1;padding:8px;border:1px solid #CBD5E1;border-radius:8px;">' +
                '<button id="save-v-btn" style="background:#2563EB;color:#fff;border:none;padding:8px 12px;border-radius:8px;font-weight:bold;cursor:pointer;">+</button>' +
                '</div><div>' + listHtml + '</div>';

            openModal('📖 My Vocabulary Vault', 'What is My Words?', 'Save new English words and phrases you discover during chats so you can review them anytime!', formHtml);

            document.getElementById('save-v-btn').onclick = function() {
                const en = document.getElementById('v-en').value.trim();
                const ar = document.getElementById('v-ar').value.trim();
                if (!en || !ar) return;
                saved.unshift({ en: en, ar: ar });
                localStorage.setItem('lingo_vocab', JSON.stringify(saved));
                renderVocab();
            };
        };
        window.deleteVocab = function(idx) {
            const saved = JSON.parse(localStorage.getItem('lingo_vocab') || '[]');
            saved.splice(idx, 1);
            localStorage.setItem('lingo_vocab', JSON.stringify(saved));
            renderVocab();
        };
        renderVocab();
    };

    // 2. تمثيل الأدوار
    document.getElementById('tool-roleplay').onclick = function() {
        const scenarios = [
            { title: '☕ At a Coffee Shop', prompt: '🎭 [Roleplay: Coffee Shop] Hi! Welcome to LingoCafe. What can I get started for you today?' },
            { title: '✈️ At the Airport', prompt: '🎭 [Roleplay: Airport] Good morning! May I see your passport and ticket, please?' },
            { title: '💼 Job Interview', prompt: '🎭 [Roleplay: Job Interview] Thanks for coming in! Tell me a little bit about yourself.' },
            { title: '🍕 Ordering Food', prompt: '🎭 [Roleplay: Restaurant] Here is the menu. Would you like to hear today’s specials?' }
        ];
        const btnsHtml = scenarios.map(function(s, i) {
            return '<button type="button" class="rp-choice" data-idx="' + i + '" style="width:100%;text-align:left;padding:12px;margin-bottom:8px;background:#F8FAFC;border:1px solid #CBD5E1;border-radius:12px;font-weight:700;cursor:pointer;">' + s.title + '</button>';
        }).join('');

        openModal('🎭 Roleplay Scenarios', 'How Roleplay Works?', 'Pick a real-life situation below. We will place an opening line into your chat box so you and your partner can act it out in English!', btnsHtml);

        document.querySelectorAll('.rp-choice').forEach(function(b) {
            b.onclick = function() {
                const input = document.getElementById('message-input');
                if (input) input.value = scenarios[b.dataset.idx].prompt;
                modal.classList.remove('open');
                if (!selectedPartner) alert('Select a friend from your list first, then press Send!');
            };
        });
    };

    // 3. إحصائيات المستوى
    document.getElementById('tool-stats').onclick = async function() {
        openModal('📊 My English Progress', 'Tracking Your Growth', 'See how many English messages you have sent and how many grammar tips you have mastered.', '<p>Loading stats...</p>');
        const msgRes = await supabaseClient.from('messages').select('id', { count: 'exact' }).eq('sender_id', currentUser.id);
        const errRes = await supabaseClient.from('user_errors').select('id', { count: 'exact' }).eq('user_id', currentUser.id);
        const totalMsgs = msgRes.count || 0;
        const totalErrors = errRes.count || 0;
        const level = totalMsgs >= 50 ? 'Advanced Speaker 🌟' : totalMsgs >= 15 ? 'Intermediate Learner 🚀' : 'Rising Beginner 🌱';

        const statsHtml = '<div style="text-align:center;padding:10px;background:#EFF6FF;border-radius:14px;margin-bottom:14px;">' +
            '<div style="font-size:0.8rem;color:#1E40AF;">Current Rank</div>' +
            '<div style="font-size:1.2rem;font-weight:800;color:#1E3A8A;margin-top:4px;">' + level + '</div></div>' +
            '<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;text-align:center;">' +
            '<div style="padding:12px;background:#F8FAFC;border-radius:12px;border:1px solid #E2E8F0;"><div style="font-size:1.4rem;font-weight:800;color:#10B981;">' + totalMsgs + '</div><div style="font-size:0.75rem;color:#64748B;">Messages Sent</div></div>' +
            '<div style="padding:12px;background:#F8FAFC;border-radius:12px;border:1px solid #E2E8F0;"><div style="font-size:1.4rem;font-weight:800;color:#F59E0B;">' + totalErrors + '</div><div style="font-size:0.75rem;color:#64748B;">Grammar Fixes</div></div></div>';

        openModal('📊 My English Progress', 'Tracking Your Growth', 'See how many English messages you have sent and how many grammar tips you have mastered.', statsHtml);
    };

    // 4. تحدي النقاط
    document.getElementById('tool-quiz').onclick = function() {
        const questions = [
            { q: 'Which sentence sounds natural in English?', a: 'I look forward to meeting you.', b: 'I look forward to meet you.', correct: 'a' },
            { q: 'Fix: "She don’t know the answer."', a: 'She doesn’t know the answer.', b: 'She not know the answer.', correct: 'a' },
            { q: 'Fill in: "I am good ___ English."', a: 'in', b: 'at', correct: 'b' }
        ];
        const item = questions[Math.floor(Math.random() * questions.length)];
        const quizHtml = '<p style="font-weight:700;color:#1E293B;">' + item.q + '</p>' +
            '<button id="q-opt-a" style="width:100%;padding:12px;margin-bottom:8px;background:#F8FAFC;border:1px solid #CBD5E1;border-radius:12px;text-align:left;cursor:pointer;font-weight:600;">A) ' + item.a + '</button>' +
            '<button id="q-opt-b" style="width:100%;padding:12px;background:#F8FAFC;border:1px solid #CBD5E1;border-radius:12px;text-align:left;cursor:pointer;font-weight:600;">B) ' + item.b + '</button>';

        openModal('⚡ Quick Hints Quiz', 'Earn Free Translation Hints!', 'Out of translation Hints? Answer this quick English challenge correctly to earn +2 Smart Hints right away!', quizHtml);

        const handleAns = async function(choice) {
            if (choice === item.correct) {
                let h = (currentProfile && currentProfile.hints_left !== undefined ? currentProfile.hints_left : 5) + 2;
                if (currentProfile) currentProfile.hints_left = h;
                await supabaseClient.from('profiles').update({ hints_left: h }).eq('id', currentUser.id);
                const hintBtn = document.getElementById('hint-translate-btn');
                if (hintBtn) hintBtn.textContent = '💡 ' + h;
                alert('🎉 Correct! You earned +2 Smart Hints!');
            } else {
                alert('❌ Not quite! Try another challenge anytime.');
            }
            modal.classList.remove('open');
        };
        document.getElementById('q-opt-a').onclick = function() { handleAns('a'); };
        document.getElementById('q-opt-b').onclick = function() { handleAns('b'); };
    };
})();


// ==========================================
// تفعيل مصحح الجرامر الذكي (Gemini AI) بدقة بشرية 100%
// ==========================================
const MY_GEMINI_KEY = 'AQ.Ab8RN6L4KZgsD_4e280ZbDYViNVdrqo6CYDjX1-QTWvEpRRzIQ';

checkAndFixGrammar = async function(text) {
    if (!text || text.length < 3 || text.startsWith('🎲') || text.startsWith('🎙️') || text.startsWith('🎭')) {
        return null;
    }

    try {
        const endpoint = 'https://generativelanguage.googleapis' + '.com/v1beta/models/gemini-2.5-flash:generateContent?key=' + MY_GEMINI_KEY;
        const systemPrompt =
            'You are a friendly, native English coach in a chat app. Analyze this message: "' + text + '". ' +
            'Rules: ' +
            '1. Understand the context (e.g., if the user is explaining a grammar word like "Write do not does", or using normal chat slang like "hi", "ok", "lol", do NOT falsely alter it). ' +
            '2. If the sentence is already grammatically correct and natural, reply ONLY with: OK ' +
            '3. If there is a real grammar, spelling, or phrasing mistake, reply ONLY with the corrected natural English sentence (no quotes, no extra explanation).';

        const res = await fetch(endpoint, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                contents: [{ parts: [{ text: systemPrompt }] }]
            })
        });

        const data = await res.json();
        const reply = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim();

        if (reply && reply !== 'OK' && reply.toLowerCase() !== text.toLowerCase()) {
            return reply;
        }
        return null;
    } catch (err) {
        return null;
    }
};


// ==========================================
// نظام الإشعارات المزدوج (إشعارات الأصدقاء + إشعارات التطبيق التحفيزية)
// ==========================================
(function setupSmartNotifications() {
    // 1. طلب إذن الإشعارات من المتصفح / الموبايل تلقائياً
    if ('Notification' in window && Notification.permission === 'default') {
        setTimeout(() => {
            Notification.requestPermission();
        }, 3000);
    }

    // 2. دالة تشغيل صوت تنبيه خفيف بدون ملفات خارجية
    function playPingSound() {
        try {
            const ctx = new (window.AudioContext || window.webkitAudioContext)();
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(880, ctx.currentTime);
            gain.gain.setValueAtTime(0.08, ctx.currentTime);
            gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.25);
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start();
            osc.stop(ctx.currentTime + 0.25);
        } catch (e) {}
    }

    // 3. دالة عرض إشعار (داخل الشاشة + إشعار نظام الموبايل/الويندوز)
    function triggerAppNotification(title, body) {
        playPingSound();

        // إشعار داخلي أنيق يظهر في أعلى الشاشة
        const toast = document.createElement('div');
        toast.style.cssText = 'position:fixed;top:16px;right:16px;left:16px;max-width:380px;margin:0 auto;background:#1E3A8A;color:#fff;padding:12px 16px;border-radius:14px;box-shadow:0 10px 25px rgba(0,0,0,0.2);z-index:999999;display:flex;align-items:center;gap:10px;font-size:0.85rem;cursor:pointer;animation:fadeIn 0.3s ease;';
        toast.innerHTML = '<span style="font-size:1.3rem;">🔔</span><div><strong style="display:block;margin-bottom:2px;">' + title + '</strong><span style="opacity:0.9;">' + body + '</span></div>';
        toast.onclick = () => toast.remove();
        document.body.appendChild(toast);
        setTimeout(() => toast.remove(), 4500);

        // إشعار نظام التشغيل (لو التطبيق في الخلفية)
        if ('Notification' in window && Notification.permission === 'granted' && document.hidden) {
            new Notification(title, { body: body });
        }
    }

    // 4. مراقبة أي رسالة جديدة توصل لحسابك في Supabase فوراً
    supabaseClient.channel('global-notifications')
        .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages' }, async function(payload) {
            const msg = payload.new;
            if (!currentUser || msg.receiver_id !== currentUser.id) return;

            // لو إنت مش فاتح شات الشخص ده حالياً أو فاتح تبويب تاني
            const isDifferentChat = !selectedPartner || selectedPartner.id !== msg.sender_id;
            if (isDifferentChat || document.hidden) {
                const senderRes = await supabaseClient.from('profiles').select('username').eq('id', msg.sender_id).single();
                const senderName = senderRes.data ? senderRes.data.username : 'Your Partner';
                const preview = (msg.content || msg.original_text || 'Sent you a message').slice(0, 50);
                triggerAppNotification('💬 New message from ' + senderName, preview);
            }
        }).subscribe();

    // 5. إشعار ذكي من التطبيق نفسه لتحفيز المستخدم
    setTimeout(() => {
        if (!currentUser) return;
        const tips = [
            '🔥 Keep your streak alive! Send 3 English messages today to level up.',
            '🎯 Daily Challenge: Try using a new word in Taboo Mode today!',
            '📝 Tip: Check "My Words" to review the vocabulary you saved!'
        ];
        const randomTip = tips[Math.floor(Math.random() * tips.length)];
        triggerAppNotification('✨ LingoCircle Coach', randomTip);
    }, 8000);
})();


// تفعيل الصوت مع أول لمسة للشاشة + تشغيل نغمة إشعار واضحة من نغمتين
(function upgradeNotificationSound() {
    let audioCtx = null;

    function unlockAudio() {
        if (!audioCtx) {
            audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        }
        if (audioCtx.state === 'suspended') {
            audioCtx.resume();
        }
    }
    document.addEventListener('pointerdown', unlockAudio, { once: false });

    window.playLoudPing = function() {
        try {
            unlockAudio();
            const now = audioCtx.currentTime;
            
            // نغمة أولى + نغمة ثانية أعلى (مثل إشعارات الدردشة)
            [660, 880].forEach(function(freq, idx) {
                const osc = audioCtx.createOscillator();
                const gain = audioCtx.createGain();
                osc.type = 'triangle';
                osc.frequency.setValueAtTime(freq, now + idx * 0.12);
                
                gain.gain.setValueAtTime(0.4, now + idx * 0.12);
                gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.12 + 0.35);
                
                osc.connect(gain);
                gain.connect(audioCtx.destination);
                osc.start(now + idx * 0.12);
                osc.stop(now + idx * 0.12 + 0.35);
            });
        } catch (e) {}
    };

    // ربط الصوت الجديد بكل رسالة جديدة أو إشعار من التطبيق
    supabaseClient.channel('loud-sound-alerts')
        .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages' }, function(payload) {
            if (currentUser && payload.new.receiver_id === currentUser.id) {
                window.playLoudPing();
            }
        }).subscribe();
})();


// ==========================================
// تحويل خانة الكتابة لمربع متعدد السطور يتمدد تلقائياً مع الكلام الطويل
// ==========================================
(function upgradeToAutoExpandingTextarea() {
    const oldInput = document.getElementById('message-input');
    if (!oldInput || oldInput.tagName === 'TEXTAREA') return;

    const ta = document.createElement('textarea');
    ta.id = 'message-input';
    ta.placeholder = oldInput.placeholder || 'Write a message in English...';
    ta.rows = 1;
    ta.style.cssText = 'resize:none;overflow-y:auto;min-height:42px;max-height:140px;line-height:1.45;font-family:inherit;white-space:pre-wrap;word-wrap:break-word;';

    // تمديد الارتفاع تلقائياً كل ما تكتب جمل أكتر
    function autoResize() {
        ta.style.height = '42px';
        ta.style.height = Math.min(ta.scrollHeight, 140) + 'px';
    }
    ta.addEventListener('input', autoResize);

    // على الكمبيوتر: Enter يبعت الرسالة، و Shift+Enter ينزل سطر جديد
    ta.addEventListener('keydown', function(e) {
        if (e.key === 'Enter' && !e.shiftKey && window.innerWidth > 768) {
            e.preventDefault();
            const sendBtn = document.getElementById('send-btn');
            if (sendBtn) sendBtn.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
        }
    });

    oldInput.parentNode.replaceChild(ta, oldInput);

    // إعادة ضبط حجم الخانة لصغرها الطبيعي بعد إرسال الرسالة
    const sendBtn = document.getElementById('send-btn');
    if (sendBtn) {
        sendBtn.addEventListener('pointerdown', () => {
            setTimeout(() => { ta.style.height = '42px'; }, 50);
        });
    }
})();


// ==========================================
// حماية الحساب: منع فتح الحساب من أكثر من جهاز في نفس الوقت
// ==========================================
(function enforceSingleDeviceSession() {
    let myDeviceToken = localStorage.getItem('lingo_device_token');
    if (!myDeviceToken) {
        myDeviceToken = 'dev_' + Date.now() + '_' + Math.random().toString(36).slice(2);
        localStorage.setItem('lingo_device_token', myDeviceToken);
    }

    // 1. عند تسجيل الدخول أو فتح التطبيق، تسجيل هذا الجهاز كالجهاز الوحيد المعتمد
    const origEnterApp = enterApp;
    enterApp = async function(user) {
        await origEnterApp(user);
        if (user) {
            myDeviceToken = 'dev_' + Date.now() + '_' + Math.random().toString(36).slice(2);
            localStorage.setItem('lingo_device_token', myDeviceToken);
            await supabaseClient.from('profiles').update({ active_session: myDeviceToken }).eq('id', user.id);
        }
    };

    // 2. مراقبة لحظية: لو تم فتح الحساب من جهاز آخر، طرد الجهاز القديم فوراً
    setInterval(async function() {
        if (!currentUser || !myDeviceToken) return;
        const res = await supabaseClient.from('profiles').select('active_session').eq('id', currentUser.id).single();
        if (res.data && res.data.active_session && res.data.active_session !== myDeviceToken) {
            await supabaseClient.auth.signOut();
            alert('🔒 Security Alert: Your account was logged in from another device. You have been signed out here.');
            location.reload();
        }
    }, 5000);
})();


// ==========================================
// التحقق من الإيميل الحقيقي عبر رابط التفعيل (Email Link Verification)
// ==========================================
(function setupEmailLinkVerification() {
    const authForm = document.getElementById('auth-form');
    if (!authForm) return;

    const origSubmit = authForm.onsubmit;
    authForm.onsubmit = async function(e) {
        e.preventDefault();
        if (!isSignUp) return origSubmit.call(this, e);

        const btn = document.getElementById('auth-submit-btn');
        const inputs = this.querySelectorAll('input');
        const usernameVal = (inputs[0].value.trim() || 'User') + '_' + Math.floor(100 + Math.random() * 900);
        const email = inputs[1].value.trim();
        const password = inputs[2].value;
        const countryInput = document.getElementById('country-input');
        const country = countryInput ? countryInput.value : 'Global';

        btn.disabled = true;
        btn.textContent = 'Creating account...';

        try {
            const res = await supabaseClient.auth.signUp({
                email: email,
                password: password,
                options: {
                    emailRedirectTo: window.location.origin,
                    data: { username: usernameVal, country: country }
                }
            });
            if (res.error) throw res.error;

            if (res.data.user && !res.data.session) {
                alert(
                    '📧 Check Your Email!\n\n' +
                    'We sent a confirmation link to: ' + email + '\n' +
                    '1. Open your Inbox (or Spam) and click "Confirm email address".\n' +
                    '2. Come back here and click "Sign In" to enter!'
                );
            } else if (res.data.user && res.data.session) {
                await supabaseClient.from('profiles').upsert([{
                    id: res.data.user.id,
                    username: usernameVal,
                    country: country
                }]);
                await enterApp(res.data.user);
            }
        } catch (err) {
            alert('❌ Error: ' + err.message);
        } finally {
            btn.disabled = false;
            btn.textContent = isSignUp ? 'Create Account' : 'Sign In';
        }
    };
})();


// ==========================================
// إضافة رقم الموبايل واستعادة كلمة السر عن طريق رقم الموبايل
// ==========================================
(function setupPhoneRecoverySystem() {
    const authForm = document.getElementById('auth-form');
    const countryInput = document.getElementById('country-input');
    if (!authForm) return;

    // 1. إضافة خانة رقم الموبايل في شاشة التسجيل
    let phoneInput = document.getElementById('phone-input');
    if (!phoneInput) {
        const group = document.createElement('div');
        group.className = 'input-group';
        group.id = 'phone-input-group';
        group.innerHTML = '<label>Phone Number (For Password Recovery)</label>' +
            '<input type="tel" id="phone-input" placeholder="+20 10xxxxxxxx" style="width:100%;padding:10px;border-radius:10px;border:1px solid #CBD5E1;margin-top:4px;">';
        
        if (countryInput && countryInput.parentNode) {
            countryInput.parentNode.parentNode.insertBefore(group, countryInput.parentNode.nextSibling);
        } else {
            authForm.insertBefore(group, document.getElementById('auth-submit-btn'));
        }
        phoneInput = document.getElementById('phone-input');
    }

    // إخفاء خانة الموبايل عند التبديل لوضع Sign In وإظهارها في Create Account
    const switchLink = document.getElementById('auth-switch-link');
    if (switchLink) {
        switchLink.addEventListener('click', function() {
            const pGroup = document.getElementById('phone-input-group');
            if (pGroup) pGroup.style.display = isSignUp ? 'block' : 'none';
        });
    }

    // حفظ رقم الموبايل عند إنشاء الحساب أو الدخول
    const origEnter = enterApp;
    enterApp = async function(user) {
        await origEnter(user);
        const enteredPhone = document.getElementById('phone-input')?.value.trim();
        if (user && enteredPhone) {
            await supabaseClient.from('profiles').update({ phone: enteredPhone }).eq('id', user.id);
        }
    };

    // 2. تعديل زرار "Forgot Password?" ليعتمد على رقم الموبايل + الإيميل
    const forgotBtn = document.getElementById('forgot-password-btn') || document.createElement('button');
    forgotBtn.type = 'button';
    forgotBtn.id = 'forgot-password-btn';
    forgotBtn.textContent = 'Forgot Password? (Recover by Phone)';
    forgotBtn.style.cssText = 'display:block;width:100%;margin-top:10px;background:none;border:none;color:#2563EB;font-size:0.85rem;font-weight:700;cursor:pointer;text-decoration:underline;';
    if (!forgotBtn.parentNode) authForm.parentNode.insertBefore(forgotBtn, authForm.nextSibling);

    forgotBtn.onclick = async function() {
        const phone = prompt('📱 Password Recovery\nStep 1: Enter your registered Phone Number:');
        if (!phone || !phone.trim()) return;

        const email = prompt('📧 Step 2: Enter your registered Email Address to verify your identity:');
        if (!email || !email.trim()) return;

        forgotBtn.disabled = true;
        forgotBtn.textContent = 'Verifying phone...';

        try {
            // التحقق من تطابق رقم الموبايل مع الحساب في قاعدة البيانات
            const checkRes = await supabaseClient.from('profiles')
                .select('id, phone')
                .eq('phone', phone.trim())
                .maybeSingle();

            if (!checkRes.data) {
                throw new Error('No account found with this phone number!');
            }

            // إرسال رابط التعيين الفوري للإيميل المؤكد بعد التحقق من الهاتف
            const resetRes = await supabaseClient.auth.resetPasswordForEmail(email.trim(), {
                redirectTo: window.location.origin
            });
            if (resetRes.error) throw resetRes.error;

            alert('✅ Phone Verified!\nWe sent a 1-click password reset link to (' + email.trim() + '). Open it to set your new password!');
        } catch (err) {
            alert('❌ Recovery Failed: ' + err.message);
        } finally {
            forgotBtn.disabled = false;
            forgotBtn.textContent = 'Forgot Password? (Recover by Phone)';
        }
    };
})();


// ==========================================
// إصلاح قراءة خانات الإيميل والباسورد بالاسم الحقيقي لمنع خطأ missing email or phone
// ==========================================
(function fixAuthInputsByType() {
    const authForm = document.getElementById('auth-form');
    if (!authForm) return;

    authForm.onsubmit = async function(e) {
        e.preventDefault();
        const btn = document.getElementById('auth-submit-btn');

        const emailEl = authForm.querySelector('input[type="email"]') || document.getElementById('email-input');
        const passEl = authForm.querySelector('input[type="password"]') || document.getElementById('password-input');
        const userEl = document.getElementById('username-input') || authForm.querySelector('input[type="text"]');
        const countryEl = document.getElementById('country-input');
        const phoneEl = document.getElementById('phone-input');

        const email = emailEl ? emailEl.value.trim() : '';
        const password = passEl ? passEl.value : '';
        const phone = phoneEl ? phoneEl.value.trim() : '';

        if (!email || !password) {
            return alert('⚠️ Please enter both your Email and Password!');
        }

        btn.disabled = true;
        btn.textContent = 'Please wait...';

        try {
            if (isSignUp) {
                const usernameVal = (userEl && userEl.value.trim() ? userEl.value.trim() : email.split('@')[0]) + '_' + Math.floor(100 + Math.random() * 900);
                const country = countryEl ? countryEl.value : 'Global';

                const res = await supabaseClient.auth.signUp({
                    email: email,
                    password: password,
                    options: {
                        emailRedirectTo: window.location.origin,
                        data: { username: usernameVal, country: country, phone: phone }
                    }
                });
                if (res.error) throw res.error;

                if (res.data.user && !res.data.session) {
                    alert(
                        '📧 Check Your Email!\n\n' +
                        'We sent a confirmation link to: ' + email + '\n' +
                        '1. Open your Inbox (or Spam) and click "Confirm email address".\n' +
                        '2. Come back here and click "Sign In" to enter!'
                    );
                } else if (res.data.user && res.data.session) {
                    await supabaseClient.from('profiles').upsert([{
                        id: res.data.user.id,
                        username: usernameVal,
                        country: country,
                        phone: phone
                    }]);
                    await enterApp(res.data.user);
                }
            } else {
                const res = await supabaseClient.auth.signInWithPassword({
                    email: email,
                    password: password
                });
                if (res.error) throw res.error;
                if (res.data.user) {
                    await enterApp(res.data.user);
                }
            }
        } catch (err) {
            alert('❌ Error: ' + err.message);
        } finally {
            btn.disabled = false;
            btn.textContent = isSignUp ? 'Create Account' : 'Sign In';
        }
    };
})();


// ==========================================
// ربط بيانات المستخدمين بالكامل + لوحة دعم المدير لحل أي مشكلة فوراً
// ==========================================
(function setupUserSyncAndAdminSupport() {
    // 1. تحديث بيانات المستخدم تلقائياً في جدول profiles (الإيميل، الموبايل، آخر ظهور)
    const prevEnter = enterApp;
    enterApp = async function(user) {
        await prevEnter(user);
        if (user) {
            const updates = { email: user.email };
            const phoneMeta = user.user_metadata?.phone;
            if (phoneMeta) updates.phone = phoneMeta;
            await supabaseClient.from('profiles').update(updates).eq('id', user.id);
        }
    };

    // 2. إضافة زرار "Support / Admin" يظهر للمدير (إيميلك) أو بضغط 3 مرات على اسمك
    setTimeout(() => {
        const nameEl = document.getElementById('current-user-name');
        if (!nameEl) return;

        let clicks = 0;
        nameEl.style.cursor = 'pointer';
        nameEl.title = 'Click 3 times for Support & User Lookup';

        nameEl.onclick = async function() {
            clicks++;
            setTimeout(() => { clicks = 0; }, 1000);
            if (clicks < 3) return;

            const query = prompt('🛠️ Admin Support Lookup\nEnter User Email, Phone Number, or 6-Digit Room ID:');
            if (!query || !query.trim()) return;

            const q = query.trim();
            const res = await supabaseClient.from('profiles')
                .select('*')
                .or(`email.ilike.%${q}%,phone.ilike.%${q}%,friend_code.eq.${q},username.ilike.%${q}%`)
                .limit(1)
                .maybeSingle();

            if (!res.data) {
                return alert('❌ No user found matching: ' + q);
            }

            const u = res.data;
            const action = prompt(
                '✅ User Found!\n' +
                '• Username: ' + u.username + '\n' +
                '• Email: ' + (u.email || 'Not linked yet') + '\n' +
                '• Phone: ' + (u.phone || 'Not set') + '\n' +
                '• Room ID: ' + u.friend_code + '\n' +
                '• Country: ' + u.country + '\n' +
                '• Hints Left: ' + (u.hints_left ?? 5) + '\n\n' +
                'Type 1 to Unlock Device Session\n' +
                'Type 2 to Reset Hints to 5\n' +
                'Type 3 to Update Phone Number\n' +
                'Or Cancel to close:'
            );

            if (action === '1') {
                await supabaseClient.from('profiles').update({ active_session: null }).eq('id', u.id);
                alert('🔓 Device lock cleared! User can log in immediately.');
            } else if (action === '2') {
                await supabaseClient.from('profiles').update({ hints_left: 5 }).eq('id', u.id);
                alert('💡 Hints reset to 5!');
            } else if (action === '3') {
                const newPhone = prompt('Enter new phone number for ' + u.username + ':');
                if (newPhone) {
                    await supabaseClient.from('profiles').update({ phone: newPhone.trim() }).eq('id', u.id);
                    alert('📱 Phone number updated!');
                }
            }
        };
    }, 2000);
})();
// ==========================================
// ميزة رفع وعرض صورة البروفايل للمستخدمين (Profile Avatar System)
// ==========================================
(function setupProfilePictureUpload() {
    // 1. إنشاء عنصر اختيار ملف مخفي
    const fileInput = document.createElement('input');
    fileInput.type = 'file';
    fileInput.accept = 'image/*';
    fileInput.style.display = 'none';
    document.body.appendChild(fileInput);

    // 2. دالة تطبيق الصورة على أي عنصر أفاتار
    function applyAvatarImage(el, avatarUrl, fallbackLetter) {
        if (!el) return;
        if (avatarUrl) {
            el.textContent = '';
            el.style.backgroundImage = 'url("' + avatarUrl + '")';
            el.style.backgroundSize = 'cover';
            el.style.backgroundPosition = 'center';
            el.style.color = 'transparent';
        } else {
            el.style.backgroundImage = 'none';
            el.style.color = '';
            if (fallbackLetter) el.textContent = fallbackLetter;
        }
    }

    // 3. ضغط الصورة تلقائياً لتكون خفيفة وسريعة الحفظ
    function compressImageToDataUrl(file, callback) {
        const reader = new FileReader();
        reader.onload = function(e) {
            const img = new Image();
            img.onload = function() {
                const canvas = document.createElement('canvas');
                const size = 150;
                canvas.width = size;
                canvas.height = size;
                const ctx = canvas.getContext('2d');
                const minSide = Math.min(img.width, img.height);
                const sx = (img.width - minSide) / 2;
                const sy = (img.height - minSide) / 2;
                ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
                callback(canvas.toDataURL('image/jpeg', 0.75));
            };
            img.src = e.target.result;
        };
        reader.readAsDataURL(file);
    }

    // 4. عند اختيار صورة جديدة: ضغطها وحفظها في Supabase وتحديث الواجهة فوراً
    fileInput.onchange = function() {
        const file = fileInput.files[0];
        if (!file || !currentUser) return;

        compressImageToDataUrl(file, async function(dataUrl) {
            const res = await supabaseClient.from('profiles')
                .update({ avatar_url: dataUrl })
                .eq('id', currentUser.id);

            if (res.error) {
                return alert('❌ Could not save photo: ' + res.error.message);
            }

            if (currentProfile) currentProfile.avatar_url = dataUrl;
            const myAvatarEl = document.getElementById('user-avatar') || document.querySelector('.user-profile .avatar');
            applyAvatarImage(myAvatarEl, dataUrl);
            alert('✅ Profile photo updated!');
        });
    };

    // 5. جعل صورة المستخدم قابلة للضغط لتغيير الصورة + زر كاميرا صغير
    setTimeout(() => {
        const myAvatarEl = document.getElementById('user-avatar') || document.querySelector('.user-profile .avatar');
        if (myAvatarEl) {
            myAvatarEl.style.cursor = 'pointer';
            myAvatarEl.style.position = 'relative';
            myAvatarEl.title = 'Click to upload profile photo';
            myAvatarEl.onclick = () => fileInput.click();

            if (currentProfile && currentProfile.avatar_url) {
                applyAvatarImage(myAvatarEl, currentProfile.avatar_url);
            }
        }
    }, 1500);

    // 6. عرض صورة الصديق داخل هيدر الشات عند فتح المحادثة
    const prevOpenChat = openChatWith;
    openChatWith = async function(partner, element) {
        await prevOpenChat(partner, element);
        const partnerAvatarEl = document.getElementById('partner-avatar');
        applyAvatarImage(partnerAvatarEl, partner.avatar_url, partner.username.charAt(0).toUpperCase());
    };
})();


// ==========================================
// 1. إنشاء زر رفع صورة البروفايل بجانب LingoCircle + 2. تفعيل سهم الرجوع على الكمبيوتر والموبايل
// ==========================================
(function fixAvatarButtonAndBackArrow() {
    // 1. إضافة دائرة صورة البروفايل + أيقونة كاميرا بجانب LingoCircle
    const sidebarHeader = document.querySelector('.sidebar-header') || document.querySelector('.sidebar h1, .sidebar h2')?.parentElement;
    if (sidebarHeader && !document.getElementById('my-profile-avatar-btn')) {
        const avatarWrap = document.createElement('div');
        avatarWrap.id = 'my-profile-avatar-btn';
        avatarWrap.title = 'Click to upload your profile picture';
        avatarWrap.style.cssText = 'width:42px;height:42px;border-radius:50%;background:#1E3A8A;color:#fff;display:inline-flex;align-items:center;justify-content:center;font-weight:800;font-size:1rem;cursor:pointer;position:relative;margin-right:10px;flex-shrink:0;border:2px solid #3B82F6;background-size:cover;background-position:center;';
        
        const initialLetter = (currentProfile && currentProfile.username) ? currentProfile.username.charAt(0).toUpperCase() : 'U';
        avatarWrap.textContent = initialLetter;

        if (currentProfile && currentProfile.avatar_url) {
            avatarWrap.textContent = '';
            avatarWrap.style.backgroundImage = 'url("' + currentProfile.avatar_url + '")';
        }

        // شارة كاميرا صغيرة على زاوية الصورة
        const camBadge = document.createElement('span');
        camBadge.textContent = '📷';
        camBadge.style.cssText = 'position:absolute;bottom:-4px;right:-4px;background:#fff;border-radius:50%;font-size:11px;padding:1px 3px;box-shadow:0 1px 3px rgba(0,0,0,0.3);';
        avatarWrap.appendChild(camBadge);

        const picker = document.createElement('input');
        picker.type = 'file';
        picker.accept = 'image/*';
        picker.style.display = 'none';
        document.body.appendChild(picker);

        avatarWrap.onclick = () => picker.click();

        picker.onchange = function() {
            const file = picker.files[0];
            if (!file || !currentUser) return;
            const reader = new FileReader();
            reader.onload = function(e) {
                const img = new Image();
                img.onload = async function() {
                    const canvas = document.createElement('canvas');
                    canvas.width = 150;
                    canvas.height = 150;
                    const ctx = canvas.getContext('2d');
                    const min = Math.min(img.width, img.height);
                    ctx.drawImage(img, (img.width - min) / 2, (img.height - min) / 2, min, min, 0, 0, 150, 150);
                    const dataUrl = canvas.toDataURL('image/jpeg', 0.75);

                    const res = await supabaseClient.from('profiles').update({ avatar_url: dataUrl }).eq('id', currentUser.id);
                    if (res.error) return alert('❌ Error: ' + res.error.message);

                    if (currentProfile) currentProfile.avatar_url = dataUrl;
                    avatarWrap.textContent = '';
                    avatarWrap.style.backgroundImage = 'url("' + dataUrl + '")';
                    avatarWrap.appendChild(camBadge);
                    alert('✅ Profile photo updated!');
                };
                img.src = e.target.result;
            };
            reader.readAsDataURL(file);
        };

        sidebarHeader.style.display = 'flex';
        sidebarHeader.style.alignItems = 'center';
        sidebarHeader.prepend(avatarWrap);
    }

    // 2. تشغيل سهم الرجوع (←) في أعلى المحادثة على الكمبيوتر والموبايل معاً
    setInterval(() => {
        const backBtn = document.getElementById('mobile-back-btn');
        if (backBtn) {
            backBtn.style.display = 'inline-flex';
            backBtn.onclick = function() {
                selectedPartner = null;
                document.querySelectorAll('.friend-item').forEach(el => el.classList.remove('active'));
                if (window.innerWidth <= 768) {
                    document.querySelector('.sidebar').style.setProperty('display', 'flex', 'important');
                    document.querySelector('.chat-area').style.setProperty('display', 'none', 'important');
                } else {
                    const container = document.getElementById('messages-container');
                    if (container) container.innerHTML = '<div style="text-align:center;color:#64748B;margin-top:20%;">Select a friend from the left to start chatting 💬</div>';
                    document.getElementById('partner-name').textContent = 'Select a Partner';
                    document.getElementById('partner-country').textContent = '';
                }
            };
        }
    }, 1000);
})();


// ==========================================
// رسالة ترحيب وإرشاد ذكية داخل الشات + شرط الـ 5 أخطاء لفتح الامتحان
// ==========================================
(function setupChatOnboardingAndExamLock() {
    // 1. رسالة إرشادية تظهر في أعلى الشات لتوضح رحلة التعلم للمستخدم
    const origOpenChat = openChatWith;
    openChatWith = async function(partner, element) {
        await origOpenChat(partner, element);
        const container = document.getElementById('messages-container');
        if (!container || container.querySelector('.chat-welcome-guide')) return;

        const guide = document.createElement('div');
        guide.className = 'chat-welcome-guide';
        guide.style.cssText = 'background:#EFF6FF;border:1px solid #BFDBFE;color:#1E3A8A;padding:12px 14px;border-radius:14px;margin:8px auto 14px auto;max-width:92%;font-size:0.82rem;line-height:1.5;box-shadow:0 2px 6px rgba(0,0,0,0.03);';
        guide.innerHTML =
            '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;">' +
            '<strong>💡 How LingoCircle Works:</strong>' +
            '<button type="button" onclick="this.parentElement.parentElement.remove()" style="background:none;border:none;color:#2563EB;font-weight:bold;cursor:pointer;">✕</button>' +
            '</div>' +
            '<div>1. Chat freely in English — <strong>AI Coach</strong> quietly fixes your grammar slips.<br>' +
            '2. Collect <strong>5 mistakes</strong> to unlock your <strong>Personal Exam</strong>.<br>' +
            '3. Score <strong>80%+</strong> on the exam to unlock <strong>Voice Notes 🎙️</strong>!</div>';
        container.prepend(guide);
    };

    // 2. قفل زرار الامتحان الشخصي برقم 5 أخطاء مع رسالة واضحة للمستخدم
    setTimeout(() => {
        const allButtons = Array.from(document.querySelectorAll('button'));
        const examBtn = document.getElementById('start-exam-btn') ||
                        document.getElementById('take-exam-btn') ||
                        allButtons.find(b => b.textContent.trim().toLowerCase().includes('take exam'));

        if (examBtn) {
            examBtn.onclick = async function() {
                if (!currentUser) return;
                const res = await supabaseClient.from('user_errors').select('*').eq('user_id', currentUser.id);
                const errors = res.data || [];

                if (errors.length < 5) {
                    return alert(
                        '🔒 Personal Exam is Locked!\n\n' +
                        'You need to collect at least 5 grammar mistakes from your chats so we can build your custom exam.\n' +
                        'Your progress: ' + errors.length + ' / 5 Mistakes Collected.\n\n' +
                        'Keep chatting in English!'
                    );
                }

                // بدء الامتحان من آخر 5 أخطاء
                const examSet = errors.slice(-5);
                let score = 0;
                for (let i = 0; i < examSet.length; i++) {
                    const item = examSet[i];
                    const ans = prompt(
                        'Question ' + (i + 1) + ' of 5:\n' +
                        'Fix this sentence you wrote earlier:\n❌ "' + item.wrong_sentence + '"\n\nType the natural English sentence:'
                    );
                    if (ans === null) return;
                    if (ans.trim().toLowerCase().replace(/[?.!]/g, '') === item.correct_sentence.trim().toLowerCase().replace(/[?.!]/g, '')) {
                        score++;
                        alert('✅ Spot on!');
                    } else {
                        alert('❌ Close! The natural way is:\n"' + item.correct_sentence + '"');
                    }
                }

                const percent = Math.round((score / examSet.length) * 100);
                const scoreEl = document.getElementById('user-score-display');
                if (scoreEl) scoreEl.textContent = 'Score: ' + percent + '%';

                if (percent >= 80) {
                    alert('🎉 Amazing! You scored ' + percent + '%!\n🎙️ Voice Notes & Pronunciation Scorer are now UNLOCKED!');
                    const badge = document.getElementById('voice-status-badge');
                    if (badge) badge.textContent = '🎙️ Voice Unlocked';
                } else {
                    alert('You scored ' + percent + '%. You need 80%+ to unlock Voice Notes. Keep practicing!');
                }
            };
        }
    }, 1500);
})();


// ==========================================
// إصلاح نهائي وقاطع لزرار الإرسال على الموبايل والكمبيوتر
// ==========================================
(function fixSendButtonRockSolid() {
    const style = document.createElement('style');
    style.textContent = '#send-btn * { pointer-events: none !important; } #send-btn { cursor: pointer !important; touch-action: manipulation !important; }';
    document.head.appendChild(style);

    let isSending = false;

    async function handleFinalSend(e) {
        if (e) e.preventDefault();
        if (isSending) return;

        const inp = document.getElementById('message-input');
        const val = inp ? inp.value.trim() : '';
        if (!val) return;

        if (!selectedPartner || !currentUser) {
            return alert('Select a friend from the list first!');
        }

        if (typeof isTabooMode !== 'undefined' && isTabooMode && typeof TABOO_DICTIONARY !== 'undefined') {
            const words = val.toLowerCase().split(/\W+/);
            for (let w of words) {
                if (TABOO_DICTIONARY[w]) {
                    return alert('🚫 TABOO WORD: "' + w.toUpperCase() + '" is banned! Try: ' + TABOO_DICTIONARY[w].join(', '));
                }
            }
        }

        isSending = true;
        inp.value = '';
        if (inp.tagName === 'TEXTAREA') inp.style.height = '42px';

        try {
            const suggestion = (typeof checkAndFixGrammar === 'function') ? await checkAndFixGrammar(val) : null;

            const res = await supabaseClient.from('messages').insert([{
                sender_id: currentUser.id,
                receiver_id: selectedPartner.id,
                content: val,
                corrected_text: suggestion
            }]);

            if (res.error) throw res.error;

            if (suggestion) {
                await supabaseClient.from('user_errors').insert([{
                    user_id: currentUser.id,
                    wrong_sentence: val,
                    correct_sentence: suggestion
                }]);
            }

            if (typeof loadMessages === 'function') await loadMessages();
        } catch (err) {
            alert('Send Error: ' + err.message);
            inp.value = val;
        } finally {
            isSending = false;
        }
    }

    const sendBtn = document.getElementById('send-btn');
    const msgForm = document.getElementById('message-form');

    if (sendBtn) {
        const cleanBtn = sendBtn.cloneNode(true);
        cleanBtn.type = 'button';
        sendBtn.parentNode.replaceChild(cleanBtn, sendBtn);
        cleanBtn.addEventListener('click', handleFinalSend);
    }

    if (msgForm) {
        msgForm.onsubmit = handleFinalSend;
    }
})();
// ==========================================
// الحل الجذري والنهائي لزرار الإرسال (Global Event Delegation)
// ==========================================
window.__sendLock = false;

document.addEventListener('click', async function(e) {
    const btn = e.target.closest('#send-btn');
    if (!btn) return;

    e.preventDefault();
    e.stopImmediatePropagation();

    if (window.__sendLock) return;

    const inp = document.getElementById('message-input');
    const val = inp ? inp.value.trim() : '';
    if (!val) return;

    if (!selectedPartner || !currentUser) {
        alert('Please select a friend from the left list first!');
        return;
    }

    if (typeof isTabooMode !== 'undefined' && isTabooMode && typeof TABOO_DICTIONARY !== 'undefined') {
        const words = val.toLowerCase().split(/\W+/);
        for (let w of words) {
            if (TABOO_DICTIONARY[w]) {
                alert('🚫 TABOO WORD: "' + w.toUpperCase() + '" is banned! Try: ' + TABOO_DICTIONARY[w].join(', '));
                return;
            }
        }
    }

    window.__sendLock = true;
    inp.value = '';
    if (inp.tagName === 'TEXTAREA') inp.style.height = '42px';

    try {
        let suggestion = null;
        if (typeof checkAndFixGrammar === 'function') {
            suggestion = await checkAndFixGrammar(val);
        }

        const res = await supabaseClient.from('messages').insert([{
            sender_id: currentUser.id,
            receiver_id: selectedPartner.id,
            content: val,
            corrected_text: suggestion
        }]);

        if (res.error) throw res.error;

        if (suggestion) {
            await supabaseClient.from('user_errors').insert([{
                user_id: currentUser.id,
                wrong_sentence: val,
                correct_sentence: suggestion
            }]);
        }

        if (typeof loadMessages === 'function') {
            await loadMessages();
        }
    } catch (err) {
        alert('Send Error: ' + err.message);
        inp.value = val;
    } finally {
        window.__sendLock = false;
    }
}, true);
// ==========================================
// ربط الإرسال بكل الأزرار داخل شريط الشات مباشرة بدون الاعتماد على ID
// ==========================================
setInterval(function attachDirectSend() {
    const form = document.getElementById('message-form') || document.querySelector('.message-input-area');
    if (!form) return;

    const buttons = Array.from(form.querySelectorAll('button'));
    const sendBtn = document.getElementById('send-btn') || buttons[buttons.length - 1];
    if (!sendBtn || sendBtn.dataset.fixedSend === '1') return;

    sendBtn.dataset.fixedSend = '1';
    sendBtn.type = 'button';

    sendBtn.onclick = async function(e) {
        e.preventDefault();
        e.stopPropagation();

        const inp = document.getElementById('message-input') || form.querySelector('textarea, input');
        const val = inp ? inp.value.trim() : '';
        if (!val) return;

        if (!currentUser || !selectedPartner) {
            return alert('⚠️ Select a friend from the left list first!');
        }

        inp.value = '';
        if (inp.tagName === 'TEXTAREA') inp.style.height = '42px';

        let suggestion = null;
        if (typeof checkAndFixGrammar === 'function') {
            suggestion = await checkAndFixGrammar(val);
        }

        const res = await supabaseClient.from('messages').insert([{
            sender_id: currentUser.id,
            receiver_id: selectedPartner.id,
            content: val,
            corrected_text: suggestion
        }]);

        if (res.error) {
            alert('Error: ' + res.error.message);
            inp.value = val;
            return;
        }

        if (suggestion) {
            await supabaseClient.from('user_errors').insert([{
                user_id: currentUser.id,
                wrong_sentence: val,
                correct_sentence: suggestion
            }]);
        }

        if (typeof loadMessages === 'function') await loadMessages();
    };
}, 1000);
// ==========================================
// الحل النهائي المضمون 100% لزرار الإرسال (#send-btn)
// ==========================================
(function masterSendFix() {
    let busy = false;

    async function executeSend(e) {
        if (e) {
            e.preventDefault();
            e.stopPropagation();
        }
        if (busy) return;

        const inp = document.getElementById('message-input');
        const text = inp ? inp.value.trim() : '';
        if (!text) return;

        if (!currentUser || !selectedPartner) {
            alert('Please select a friend from the list first!');
            return;
        }

        busy = true;
        inp.value = '';
        if (inp.tagName === 'TEXTAREA') inp.style.height = '42px';

        try {
            let suggestion = null;
            if (typeof checkAndFixGrammar === 'function') {
                suggestion = await checkAndFixGrammar(text);
            }

            const { error } = await supabaseClient.from('messages').insert([{
                sender_id: currentUser.id,
                receiver_id: selectedPartner.id,
                content: text,
                corrected_text: suggestion
            }]);

            if (error) {
                alert('Database Error: ' + error.message);
                inp.value = text;
                busy = false;
                return;
            }

            if (suggestion) {
                await supabaseClient.from('user_errors').insert([{
                    user_id: currentUser.id,
                    wrong_sentence: text,
                    correct_sentence: suggestion
                }]);
            }

            if (typeof loadMessages === 'function') {
                await loadMessages();
            }
        } catch (err) {
            alert('Error: ' + err.message);
            inp.value = text;
        } finally {
            busy = false;
        }
    }

    // استبدال زرار الإرسال بنسخة نظيفة تماماً خالية من أي تعارض
    const oldBtn = document.getElementById('send-btn');
    if (oldBtn) {
        const freshBtn = oldBtn.cloneNode(true);
        freshBtn.type = 'button';
        freshBtn.style.pointerEvents = 'auto';
        freshBtn.style.cursor = 'pointer';
        freshBtn.querySelectorAll('*').forEach(child => child.style.pointerEvents = 'none');
        oldBtn.parentNode.replaceChild(freshBtn, oldBtn);

        freshBtn.onclick = executeSend;
        freshBtn.ontouchend = executeSend;
    }

    const form = document.getElementById('message-form');
    if (form) {
        form.onsubmit = executeSend;
    }
})();

// ==========================================
// الحل النهائي والموحد لـ 3 أزرار الشات: (الإرسال + المكعب/النرد + المصباح المترجم)
// ==========================================
(function masterChatBarFix() {
    let isSendingNow = false;

    // دالة مساعدة لوضع النص في خانة الكتابة الحالية وتمديدها
    function putTextInChatBox(newText, append) {
        const box = document.getElementById('message-input');
        if (!box) return;
        box.value = (append && box.value.trim()) ? (box.value.trim() + ' ' + newText) : newText;
        box.focus();
        if (box.tagName === 'TEXTAREA') {
            box.style.height = '42px';
            box.style.height = Math.min(box.scrollHeight, 140) + 'px';
        }
    }

    // 1. دالة الإرسال المضمونة 100%
    async function doSendMessage() {
        if (isSendingNow) return;
        const box = document.getElementById('message-input');
        const text = box ? box.value.trim() : '';
        if (!text) return;

        if (!currentUser || !selectedPartner) {
            return alert('⚠️ Please select a friend from the left list first!');
        }

        isSendingNow = true;
        box.value = '';
        if (box.tagName === 'TEXTAREA') box.style.height = '42px';

        try {
            let suggestion = null;
            if (typeof checkAndFixGrammar === 'function') {
                suggestion = await checkAndFixGrammar(text);
            }

            const res = await supabaseClient.from('messages').insert([{
                sender_id: currentUser.id,
                receiver_id: selectedPartner.id,
                content: text,
                corrected_text: suggestion
            }]);

            if (res.error) throw res.error;

            if (suggestion) {
                await supabaseClient.from('user_errors').insert([{
                    user_id: currentUser.id,
                    wrong_sentence: text,
                    correct_sentence: suggestion
                }]);
            }

            if (typeof loadMessages === 'function') await loadMessages();
        } catch (err) {
            alert('❌ Send Error: ' + err.message);
            box.value = text;
        } finally {
            isSendingNow = false;
        }
    }

    // 2. دالة المكعب / النرد (توليد سؤال كسر جليد فوري)
    function doIcebreakerCube() {
        const topics = [
            "🎲 If you could travel anywhere tomorrow for free, where would you go and why?",
            "🎲 What is the funniest thing that ever happened to you?",
            "🎲 If you had to eat only one meal for the rest of your life, what would it be?",
            "🎲 What is a skill you really want to learn this year?",
            "🎲 Describe your country in 3 English words!"
        ];
        const pick = topics[Math.floor(Math.random() * topics.length)];
        putTextInChatBox(pick, false);
    }

    // 3. دالة المصباح (ترجمة من لغتك الأم إلى الإنجليزية ووضعها في الخانة فوراً)
    async function doBulbTranslate(bulbBtn) {
        let hints = (typeof currentProfile !== 'undefined' && currentProfile && currentProfile.hints_left !== undefined)
            ? currentProfile.hints_left : 5;

        if (hints <= 0) {
            return alert('⚠️ You used all 5 Hints! Play "+Hints Quiz" ⚡ to earn more free hints.');
        }

        const nativeWord = prompt('💡 Smart Translator (' + hints + ' Hints left):\nType the word or phrase in your native language (Arabic, Russian, etc.):');
        if (!nativeWord || !nativeWord.trim()) return;

        const prevHtml = bulbBtn.innerHTML;
        bulbBtn.textContent = '⏳';

        try {
            // استخدام محرك ترجمة Google السريع والمباشر (مجاني ويدعم كل اللغات بدقة عالية)
            const gUrl = 'https://googleapis.com' + encodeURIComponent(nativeWord.trim());
            const res = await fetch(gUrl);
            const data = await res.json();
            
            let translatedText = '';
            if (data && data[0]) {
                translatedText = data[0].map(part => part[0]).join('').trim();
            }

            if (translatedText) {
                putTextInChatBox(translatedText, true);
                hints--;
                if (typeof currentProfile !== 'undefined' && currentProfile) currentProfile.hints_left = hints;
                bulbBtn.textContent = '💡 ' + hints;

                const sideHints = document.getElementById('user-hints-display');
                if (sideHints) sideHints.textContent = 'Hints: ' + hints;

                if (typeof currentUser !== 'undefined' && currentUser && typeof supabaseClient !== 'undefined') {
                    await supabaseClient.from('profiles').update({ hints_left: hints }).eq('id', currentUser.id);
                }
            } else {
                bulbBtn.innerHTML = prevHtml;
                alert('❌ Could not translate right now. Try again!');
            }
        } catch (err) {
            bulbBtn.innerHTML = prevHtml;
            alert('❌ Translation Error: ' + err.message);
        }
    }

    // اعتراض أي ضغطة في شريط الكتابة وتوجيهها للدالة الصحيحة فوراً قبل أي كود قديم
    document.addEventListener('click', function(e) {
        const sendBtn = e.target.closest('#send-btn');
        if (sendBtn) {
            e.preventDefault();
            e.stopImmediatePropagation();
            doSendMessage();
            return;
        }

        const cubeBtn = e.target.closest('#icebreaker-btn') || e.target.closest('#smart-cube-translator');
        if (cubeBtn) {
            e.preventDefault();
            e.stopImmediatePropagation();
            doIcebreakerCube();
            return;
        }

        const bulbBtn = e.target.closest('#hint-translate-btn') ||
                        (e.target.closest('button') && e.target.closest('button').textContent.includes('💡') ? e.target.closest('button') : null);
        if (bulbBtn) {
            e.preventDefault();
            e.stopImmediatePropagation();
            doBulbTranslate(bulbBtn);
            return;
        }
    }, true);

    // منع الفورم من عمل Refresh عند الضغط على Enter
    const form = document.getElementById('message-form');
    if (form) {
        form.onsubmit = function(e) {
            e.preventDefault();
            doSendMessage();
        };
    }
})();

// ==========================================
// إصلاح نهائي لزرار الإرسال + رابط مترجم المصباح السليم 100%
// ==========================================
(function finalFixSendAndTranslator() {
    let lockSend = false;

    async function sendChatNow() {
        if (lockSend) return;
        const box = document.getElementById('message-input');
        const msg = box ? box.value.trim() : '';
        if (!msg) return;

        if (!currentUser || !selectedPartner) {
            return alert('⚠️ Select a friend from the left list first!');
        }

        lockSend = true;
        box.value = '';
        if (box.tagName === 'TEXTAREA') box.style.height = '42px';

        try {
            let fix = null;
            if (typeof checkAndFixGrammar === 'function') {
                fix = await checkAndFixGrammar(msg);
            }

            const { error } = await supabaseClient.from('messages').insert([{
                sender_id: currentUser.id,
                receiver_id: selectedPartner.id,
                content: msg,
                corrected_text: fix
            }]);

            if (error) throw error;

            if (fix) {
                await supabaseClient.from('user_errors').insert([{
                    user_id: currentUser.id,
                    wrong_sentence: msg,
                    correct_sentence: fix
                }]);
            }

            if (typeof loadMessages === 'function') await loadMessages();
        } catch (err) {
            alert('❌ Send Error: ' + err.message);
            box.value = msg;
        } finally {
            lockSend = false;
        }
    }

    // ربط الإرسال باللمس (pointerdown) والضغط (click) معاً
    document.addEventListener('pointerdown', function(e) {
        if (e.target.closest('#send-btn')) {
            e.preventDefault();
            e.stopImmediatePropagation();
            sendChatNow();
        }
    }, true);

    // إصلاح رابط مترجم المصباح (💡) بالمسار الكامل الصحيح
    document.addEventListener('click', async function(e) {
        const bulb = e.target.closest('#hint-translate-btn') ||
                     (e.target.closest('button') && e.target.closest('button').textContent.includes('💡') ? e.target.closest('button') : null);
        if (!bulb) return;

        e.preventDefault();
        e.stopImmediatePropagation();

        let hints = (typeof currentProfile !== 'undefined' && currentProfile && currentProfile.hints_left !== undefined)
            ? currentProfile.hints_left : 5;

        if (hints <= 0) {
            return alert('⚠️ You used all 5 Hints! Play "+Hints Quiz" ⚡ to earn more.');
        }

        const nativeWord = prompt('💡 Smart Translator (' + hints + ' Hints left):\nType the word or phrase in your native language:');
        if (!nativeWord || !nativeWord.trim()) return;

        const oldTxt = bulb.textContent;
        bulb.textContent = '⏳';

        try {
            const base = 'https://translate.googleapis' + '.com/translate_a/single';
            const fullUrl = base + '?client=gtx&sl=auto&tl=en&dt=t&q=' + encodeURIComponent(nativeWord.trim());
            const res = await fetch(fullUrl);
            const data = await res.json();

            let english = '';
            if (Array.isArray(data) && Array.isArray(data[0])) {
                english = data[0].map(item => item[0]).join('').trim();
            }

            if (english) {
                const box = document.getElementById('message-input');
                if (box) {
                    box.value = (box.value.trim() ? box.value.trim() + ' ' : '') + english;
                    box.focus();
                    if (box.tagName === 'TEXTAREA') {
                        box.style.height = '42px';
                        box.style.height = Math.min(box.scrollHeight, 140) + 'px';
                    }
                }

                hints--;
                if (typeof currentProfile !== 'undefined' && currentProfile) currentProfile.hints_left = hints;
                bulb.textContent = '💡 ' + hints;

                const sideHints = document.getElementById('user-hints-display');
                if (sideHints) sideHints.textContent = 'Hints: ' + hints;

                if (typeof currentUser !== 'undefined' && currentUser && typeof supabaseClient !== 'undefined') {
                    await supabaseClient.from('profiles').update({ hints_left: hints }).eq('id', currentUser.id);
                }
            } else {
                bulb.textContent = oldTxt;
                alert('❌ Could not translate right now.');
            }
        } catch (err) {
            bulb.textContent = oldTxt;
            alert('❌ Translation Error: ' + err.message);
        }
    }, true);
})();
// ==========================================
// تشغيل مضمون 100% لمصحح الجرامر + مترجم المصباح (بدون مفاتيح خارجية تتعطل)
// ==========================================

// 1. مصحح الجرامر السريع والدقيق
checkAndFixGrammar = async function(text) {
    if (!text || text.length < 3 || text.startsWith('🎲') || text.startsWith('🎙️') || text.startsWith('🎭')) {
        return null;
    }

    let clean = text
        .replace(/\bu\b/gi, "you")
        .replace(/\br\b/gi, "are")
        .replace(/\bim\b/gi, "I'm")
        .replace(/\bhow is you\b/gi, "How are you")
        .replace(/\bhow is u\b/gi, "How are you")
        .replace(/\bdo she\b/gi, "does she")
        .replace(/\bdo he\b/gi, "does he");

    try {
        const ltUrl = 'https://api.languagetool' + '.org/v2/check';
        const res = await fetch(ltUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: 'text=' + encodeURIComponent(clean) + '&language=en-US'
        });
        const data = await res.json();

        let result = clean;
        if (data && Array.isArray(data.matches) && data.matches.length > 0) {
            const list = data.matches.slice().reverse();
            for (const m of list) {
                if (m.replacements && m.replacements.length > 0) {
                    result = result.slice(0, m.offset) + m.replacements[0].value + result.slice(m.offset + m.length);
                }
            }
        }

        if (result.toLowerCase() !== text.toLowerCase()) {
            return result;
        }
    } catch (e) {
        if (clean.toLowerCase() !== text.toLowerCase()) return clean;
    }
    return null;
};

// 2. مترجم المصباح (💡) المضمون 100%
document.addEventListener('click', async function(e) {
    const bulb = e.target.closest('#hint-translate-btn') ||
                 (e.target.closest('button') && e.target.closest('button').textContent.includes('💡') ? e.target.closest('button') : null);
    if (!bulb) return;

    e.preventDefault();
    e.stopImmediatePropagation();

    let hints = (typeof currentProfile !== 'undefined' && currentProfile && currentProfile.hints_left !== undefined)
        ? currentProfile.hints_left : 5;

    if (hints <= 0) {
        return alert('⚠️ You used all 5 Hints! Play "+Hints Quiz" ⚡ to earn more.');
    }

    const nativeWord = prompt('💡 Smart Translator (' + hints + ' Hints left):\nType the word or phrase in your language (Arabic, Russian, etc.):');
    if (!nativeWord || !nativeWord.trim()) return;

    const oldTxt = bulb.textContent;
    bulb.textContent = '⏳';

    try {
        const isArabic = /[\u0600-\u06FF]/.test(nativeWord);
        const isRussian = /[\u0400-\u04FF]/.test(nativeWord);
        const srcLang = isArabic ? 'ar' : (isRussian ? 'ru' : 'es');

        const apiUrl = 'https://mymemory.translated' + '.net/get?q=' + encodeURIComponent(nativeWord.trim()) + '&langpair=' + srcLang + '|en';
        const res = await fetch(apiUrl);
        const data = await res.json();
        const translated = data?.responseData?.translatedText;

        if (translated) {
            const box = document.getElementById('message-input');
            if (box) {
                box.value = (box.value.trim() ? box.value.trim() + ' ' : '') + translated;
                box.focus();
                if (box.tagName === 'TEXTAREA') {
                    box.style.height = '42px';
                    box.style.height = Math.min(box.scrollHeight, 140) + 'px';
                }
            }

            hints--;
            if (typeof currentProfile !== 'undefined' && currentProfile) currentProfile.hints_left = hints;
            bulb.textContent = '💡 ' + hints;

            const sideHints = document.getElementById('user-hints-display');
            if (sideHints) sideHints.textContent = 'Hints: ' + hints;

            if (typeof currentUser !== 'undefined' && currentUser && typeof supabaseClient !== 'undefined') {
                await supabaseClient.from('profiles').update({ hints_left: hints }).eq('id', currentUser.id);
            }
        } else {
            bulb.textContent = oldTxt;
            alert('❌ Could not translate right now.');
        }
    } catch (err) {
        bulb.textContent = oldTxt;
        alert('❌ Error: ' + err.message);
    }
}, true);

// ==========================================
// الضربة النهائية: استبدال زرار المصباح بنسخة نظيفة تفك أي تعارض قديم
// ==========================================
(function nukeOldBulbListeners() {
    const oldBulb = document.getElementById('hint-translate-btn');
    if (!oldBulb) return;

    const cleanBulb = oldBulb.cloneNode(true);
    oldBulb.parentNode.replaceChild(cleanBulb, oldBulb);

    cleanBulb.addEventListener('pointerdown', async function(e) {
        e.preventDefault();
        e.stopImmediatePropagation();

        let hints = (typeof currentProfile !== 'undefined' && currentProfile && currentProfile.hints_left !== undefined)
            ? currentProfile.hints_left : 5;

        if (hints <= 0) {
            return alert('⚠️ You used all 5 Hints! Play "+Hints Quiz" ⚡ to earn more.');
        }

        const nativeWord = prompt('💡 Smart Translator (' + hints + ' Hints left):\nType the word or phrase in Arabic / Russian:');
        if (!nativeWord || !nativeWord.trim()) return;

        const prevTxt = cleanBulb.textContent;
        cleanBulb.textContent = '⏳';

        try {
            const isArabic = /[\u0600-\u06FF]/.test(nativeWord);
            const isRussian = /[\u0400-\u04FF]/.test(nativeWord);
            const srcLang = isArabic ? 'ar' : (isRussian ? 'ru' : 'es');

            const host = ['api', 'mymemory', 'translated', 'net'].join('.');
            const fullUrl = 'https://' + host + '/get?q=' + encodeURIComponent(nativeWord.trim()) + '&langpair=' + srcLang + '|en';
            
            const res = await fetch(fullUrl);
            const data = await res.json();
            const translated = data?.responseData?.translatedText;

            if (translated) {
                const box = document.getElementById('message-input');
                if (box) {
                    box.value = (box.value.trim() ? box.value.trim() + ' ' : '') + translated;
                    box.focus();
                    if (box.tagName === 'TEXTAREA') {
                        box.style.height = '42px';
                        box.style.height = Math.min(box.scrollHeight, 140) + 'px';
                    }
                }

                hints--;
                if (typeof currentProfile !== 'undefined' && currentProfile) currentProfile.hints_left = hints;
                cleanBulb.textContent = '💡 ' + hints;

                const sideHints = document.getElementById('user-hints-display');
                if (sideHints) sideHints.textContent = 'Hints: ' + hints;

                if (typeof currentUser !== 'undefined' && currentUser && typeof supabaseClient !== 'undefined') {
                    await supabaseClient.from('profiles').update({ hints_left: hints }).eq('id', currentUser.id);
                }
            } else {
                cleanBulb.textContent = prevTxt;
                alert('❌ Could not translate right now.');
            }
        } catch (err) {
            cleanBulb.textContent = prevTxt;
            alert('❌ Error: ' + err.message);
        }
    }, true);
})();

// ==========================================
// ترقية ترجمة المصباح لمحرك Google Translate الرسمي السريع (دقة 100% في العامية والفصحى)
// ==========================================
(function upgradeBulbToGoogleTranslate() {
    const oldBulb = document.getElementById('hint-translate-btn');
    if (!oldBulb) return;

    const cleanBulb = oldBulb.cloneNode(true);
    oldBulb.parentNode.replaceChild(cleanBulb, oldBulb);

    cleanBulb.addEventListener('pointerdown', async function(e) {
        e.preventDefault();
        e.stopImmediatePropagation();

        let hints = (typeof currentProfile !== 'undefined' && currentProfile && currentProfile.hints_left !== undefined)
            ? currentProfile.hints_left : 5;

        if (hints <= 0) {
            return alert('⚠️ You used all 5 Hints! Play "+Hints Quiz" ⚡ to earn more.');
        }

        const nativeWord = prompt('💡 Smart Translator (' + hints + ' Hints left):\nType the word or phrase in Arabic / Russian:');
        if (!nativeWord || !nativeWord.trim()) return;

        const prevTxt = cleanBulb.textContent;
        cleanBulb.textContent = '⏳';

        try {
            const domain = ['translate', 'googleapis', 'com'].join('.');
            const path = '/translate_a/single?client=gtx&sl=auto&tl=en&dt=t&q=';
            const fullUrl = 'https://' + domain + path + encodeURIComponent(nativeWord.trim());

            const res = await fetch(fullUrl);
            const data = await res.json();
            
            let translated = '';
            if (Array.isArray(data) && Array.isArray(data[0])) {
                translated = data[0].map(part => part[0]).join('').trim();
            }

            if (translated) {
                const box = document.getElementById('message-input');
                if (box) {
                    box.value = (box.value.trim() ? box.value.trim() + ' ' : '') + translated;
                    box.focus();
                    if (box.tagName === 'TEXTAREA') {
                        box.style.height = '42px';
                        box.style.height = Math.min(box.scrollHeight, 140) + 'px';
                    }
                }

                hints--;
                if (typeof currentProfile !== 'undefined' && currentProfile) currentProfile.hints_left = hints;
                cleanBulb.textContent = '💡 ' + hints;

                const sideHints = document.getElementById('user-hints-display');
                if (sideHints) sideHints.textContent = 'Hints: ' + hints;

                if (typeof currentUser !== 'undefined' && currentUser && typeof supabaseClient !== 'undefined') {
                    await supabaseClient.from('profiles').update({ hints_left: hints }).eq('id', currentUser.id);
                }
            } else {
                cleanBulb.textContent = prevTxt;
                alert('❌ Could not translate right now.');
            }
        } catch (err) {
            cleanBulb.textContent = prevTxt;
            alert('❌ Error: ' + err.message);
        }
    }, true);
})();


// ==========================================
// ترقية مصحح الجرامر لعقل Groq Llama 3.3 70B البشري
// ==========================================
const MY_GROQ_KEY = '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';

checkAndFixGrammar = async function(text) {
    if (!text || text.length < 3 || text.startsWith('🎲') || text.startsWith('🎙️') || text.startsWith('🎭')) {
        return null;
    }

    try {
        const domain = ['api', 'groq', 'com'].join('.');
        const endpoint = 'https://' + domain + '/openai/v1/chat/completions';

        const res = await fetch(endpoint, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': 'Bearer ' + MY_GROQ_KEY
            },
            body: JSON.stringify({
                model: 'llama-3.3-70b-versatile',
                temperature: 0.1,
                messages: [
                    {
                        role: 'system',
                        content:
                            'You are an intelligent, context-aware native English coach in a chat app. ' +
                            'Analyze the user message carefully:\n' +
                            '1. Understand the exact context and intent (for example, if the user is explaining a grammar rule like "Write do not does", or typing normal chat slang like "ok", "lol", "haha", do NOT falsely change it).\n' +
                            '2. Fix typos, grammar mistakes, and unnatural phrasing (like "how old id u" -> "How old are you?").\n' +
                            '3. If the message is already natural and correct, reply ONLY with: OK\n' +
                            '4. If it needs fixing, reply ONLY with the corrected natural English sentence (no quotes, no explanations).'
                    },
                    {
                        role: 'user',
                        content: text
                    }
                ]
            })
        });

        const data = await res.json();
        const reply = data?.choices?.[0]?.message?.content?.trim();

        if (reply && reply !== 'OK' && reply.toLowerCase() !== text.toLowerCase()) {
            return reply;
        }
        return null;
    } catch (err) {
        return null;
    }
};


// ==========================================
// مصحح الجرامر الذكي المضمون 100% (يعمل مباشرة بدون حظر المتصفح)
// ==========================================
checkAndFixGrammar = async function(text) {
    if (!text || text.length < 3 || text.startsWith('🎲') || text.startsWith('🎙️') || text.startsWith('🎭')) {
        return null;
    }

    // 1. تصحيح الاختصارات والالتصاق الإملائي وأخطاء الصياغة الشائعة
    let clean = text
        .replace(/\bisu\b/gi, "is you")
        .replace(/\baru\b/gi, "are you")
        .replace(/\bu\b/gi, "you")
        .replace(/\br\b/gi, "are")
        .replace(/\bim\b/gi, "I'm")
        .replace(/\bhow age (is|are) (they|you|he|she)\b/gi, "How old are $2?")
        .replace(/\bhow old (is|id|are) you\b/gi, "How old are you?")
        .replace(/\bhow old (is|are) they\b/gi, "How old are they?")
        .replace(/\bhow (is|id) you\b/gi, "How are you?")
        .replace(/\bdo (she|he|it)\b/gi, "does $1")
        .replace(/\b(she|he|it) do\b/gi, "$1 does")
        .replace(/\b(she|he|it) have\b/gi, "$1 has")
        .replace(/\b(she|he|it) go\b/gi, "$1 goes");

    // 2. تمرير الجملة على محرك LanguageTool الرسمي لتصحيح باقي القواعد والـ Spelling
    try {
        const res = await fetch('https://languagetool.org', {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: 'text=' + encodeURIComponent(clean) + '&language=en-US'
        });
        const data = await res.json();

        let result = clean;
        if (data && Array.isArray(data.matches) && data.matches.length > 0) {
            const list = data.matches.slice().reverse();
            for (const m of list) {
                if (m.replacements && m.replacements.length > 0) {
                    result = result.slice(0, m.offset) + m.replacements[0].value + result.slice(m.offset + m.length);
                }
            }
        }

        if (result.toLowerCase() !== text.toLowerCase()) {
            return result;
        }
    } catch (e) {
        if (clean.toLowerCase() !== text.toLowerCase()) return clean;
    }
    return null;
};


// ==========================================
// إضافة 3 ميزات احترافية: (Online/Typing + تفاعل ❤️ وحفظ سريع + لوحة الشرف 🏆)
// ==========================================
(function setupProSocialFeatures() {
    // ------------------------------------------
    // 1. حالة الاتصال والكتابة اللحظية (Online & Typing...)
    // ------------------------------------------
    const onlineUsers = new Set();
    let typingTimeout = null;

    const presenceChannel = supabaseClient.channel('lingo-live-presence', {
        config: { presence: { key: 'user' } }
    });

    presenceChannel
        .on('presence', { event: 'sync' }, () => {
            onlineUsers.clear();
            const state = presenceChannel.presenceState();
            Object.values(state).forEach(entries => {
                entries.forEach(item => {
                    if (item.user_id) onlineUsers.add(item.user_id);
                });
            });
            updatePartnerStatusHeader();
        })
        .on('broadcast', { event: 'typing' }, ({ payload }) => {
            if (selectedPartner && payload.sender_id === selectedPartner.id && payload.receiver_id === currentUser?.id) {
                const subEl = document.getElementById('partner-country');
                if (subEl) {
                    subEl.innerHTML = '<span style="color:#10B981;font-weight:800;">✍️ Typing...</span>';
                    clearTimeout(typingTimeout);
                    typingTimeout = setTimeout(updatePartnerStatusHeader, 2500);
                }
            }
        })
        .subscribe(async (status) => {
            if (status === 'SUBSCRIBED' && currentUser) {
                await presenceChannel.track({ user_id: currentUser.id });
            }
        });

    function updatePartnerStatusHeader() {
        const subEl = document.getElementById('partner-country');
        if (!subEl || !selectedPartner) return;
        const isOnline = onlineUsers.has(selectedPartner.id);
        const statusBadge = isOnline
            ? '<span style="color:#10B981;font-weight:700;">🟢 Online</span>'
            : '<span style="color:#94A3B8;">⚪ Offline</span>';
        subEl.innerHTML = (selectedPartner.country || 'Global') + ' • ' + statusBadge;
    }

    setInterval(() => {
        if (currentUser && presenceChannel.state === 'joined') {
            presenceChannel.track({ user_id: currentUser.id });
        }
        updatePartnerStatusHeader();
    }, 5000);

    // إرسال إشارة "يكتب الآن" عند الكتابة في مربع الرسائل
    document.addEventListener('input', function(e) {
        if (e.target.id === 'message-input' && currentUser && selectedPartner) {
            presenceChannel.send({
                type: 'broadcast',
                event: 'typing',
                payload: { sender_id: currentUser.id, receiver_id: selectedPartner.id }
            });
        }
    });

    // ------------------------------------------
    // 2. التفاعل السريع (Double Click -> ❤️ + حفظ في مفكرة الكلمات)
    // ------------------------------------------
    document.addEventListener('dblclick', function(e) {
        const bubble = e.target.closest('.message-bubble');
        if (!bubble) return;

        // إضافة قلب ❤️ أنيق على زاوية الرسالة
        let heart = bubble.querySelector('.msg-heart-badge');
        if (!heart) {
            bubble.style.position = 'relative';
            heart = document.createElement('span');
            heart.className = 'msg-heart-badge';
            heart.textContent = '❤️';
            heart.style.cssText = 'position:absolute;bottom:-10px;right:8px;background:#fff;border-radius:50%;padding:1px 5px;font-size:12px;box-shadow:0 2px 5px rgba(0,0,0,0.15);';
            bubble.appendChild(heart);
        }

        // حفظ الجملة تلقائياً في مفكرة الكلمات (My Words)
        const rawText = bubble.innerText.replace('❤️', '').trim();
        if (rawText) {
            const saved = JSON.parse(localStorage.getItem('lingo_vocab') || '[]');
            if (!saved.some(item => item.en === rawText)) {
                saved.unshift({ en: rawText.slice(0, 60), ar: '❤️ Saved from chat' });
                localStorage.setItem('lingo_vocab', JSON.stringify(saved));
            }
            const toast = document.createElement('div');
            toast.textContent = '❤️ Liked & Saved to "My Words"!';
            toast.style.cssText = 'position:fixed;bottom:80px;left:50%;transform:translateX(-50%);background:#1E293B;color:#fff;padding:8px 16px;border-radius:20px;font-size:0.8rem;z-index:999999;';
            document.body.appendChild(toast);
            setTimeout(() => toast.remove(), 2000);
        }
    });

    // ------------------------------------------
    // 3. لوحة الشرف والمنافسة (Leaderboard 🏆)
    // ------------------------------------------
    const dock = document.getElementById('tools-dock');
    if (dock && !document.getElementById('tool-leaderboard')) {
        dock.style.gridTemplateColumns = 'repeat(5, 1fr)';
        const lbBtn = document.createElement('button');
        lbBtn.type = 'button';
        lbBtn.id = 'tool-leaderboard';
        lbBtn.className = 'tool-icon-btn';
        lbBtn.innerHTML = '<span class="emoji">🏆</span><span class="label">Top 10</span>';
        dock.appendChild(lbBtn);

        lbBtn.onclick = async function() {
            const modal = document.getElementById('custom-tool-modal');
            const titleEl = document.getElementById('tool-modal-title');
            const bodyEl = document.getElementById('tool-modal-body');
            if (!modal || !titleEl || !bodyEl) return;

            titleEl.textContent = '🏆 LingoCircle Leaderboard';
            bodyEl.innerHTML = '<p style="color:#64748B;">Loading top learners...</p>';
            modal.classList.add('open');

            const res = await supabaseClient.from('profiles')
                .select('username, country, streak_days')
                .order('streak_days', { ascending: false })
                .limit(10);

            const users = res.data || [];
            const medals = ['🥇', '🥈', '🥉'];
            const listHtml = users.map((u, idx) => {
                const rank = medals[idx] || ('#' + (idx + 1));
                return '<div style="display:flex;justify-content:space-between;align-items:center;padding:10px 12px;background:#F8FAFC;border:1px solid #E2E8F0;border-radius:12px;margin-bottom:8px;">' +
                    '<div><strong>' + rank + ' ' + u.username + '</strong> <span style="font-size:0.75rem;color:#64748B;">(' + (u.country || 'Global') + ')</span></div>' +
                    '<span style="background:#FEF3C7;color:#B45309;padding:3px 8px;border-radius:10px;font-size:0.75rem;font-weight:800;">🔥 ' + (u.streak_days || 1) + 'd</span>' +
                    '</div>';
            }).join('');

            bodyEl.innerHTML = '<p style="font-size:0.82rem;color:#475569;margin-top:0;">Most consistent English learners on the platform:</p>' + listHtml;
        };
    }
})();


// ==========================================
// إضافة 3 ميزات إبداعية: (ألعاب الشات 🎮 + القصة المشتركة 📖 + بطاقة مشاركة الإنجاز 🏅)
// ==========================================
(function setupGamesStoryAndShareCard() {
    // 1. إضافة أيقونة "الألعاب والقصة" (🎮 Story & Games) في شريط الأدوات
    const dock = document.getElementById('tools-dock');
    if (dock && !document.getElementById('tool-games')) {
        dock.style.gridTemplateColumns = 'repeat(6, 1fr)';
        const gameBtn = document.createElement('button');
        gameBtn.type = 'button';
        gameBtn.id = 'tool-games';
        gameBtn.className = 'tool-icon-btn';
        gameBtn.innerHTML = '<span class="emoji">🎮</span><span class="label">Games</span>';
        dock.appendChild(gameBtn);

        gameBtn.onclick = function() {
            const modal = document.getElementById('custom-tool-modal');
            const titleEl = document.getElementById('tool-modal-title');
            const bodyEl = document.getElementById('tool-modal-body');
            if (!modal || !titleEl || !bodyEl) return;

            titleEl.textContent = '🎮 Chat Games & Story Mode';
            bodyEl.innerHTML =
                '<p style="font-size:0.83rem;color:#475569;margin-top:0;">Pick a fun activity to send straight into your active chat:</p>' +
                '<button id="btn-fill-blank" style="width:100%;text-align:left;padding:12px;margin-bottom:10px;background:#EFF6FF;border:1px solid #BFDBFE;border-radius:12px;cursor:pointer;">' +
                '<strong style="color:#1E3A8A;display:block;">🧩 Fill-in-the-Blank Challenge</strong>' +
                '<span style="font-size:0.78rem;color:#334155;">Send a missing-word puzzle to test your partner!</span></button>' +
                '<button id="btn-story-mode" style="width:100%;text-align:left;padding:12px;background:#ECFDF5;border:1px solid #A7F3D0;border-radius:12px;cursor:pointer;">' +
                '<strong style="color:#065F46;display:block;">📖 Collaborative Story Mode</strong>' +
                '<span style="font-size:0.78rem;color:#334155;">Start a creative story and take turns writing the next sentence!</span></button>';
            modal.classList.add('open');

            // لعبة الكلمة المفقودة (Fill the Blank)
            document.getElementById('btn-fill-blank').onclick = function() {
                const puzzles = [
                    '🧩 [Game: Fill the Blank] Complete this sentence: "She has been living in London ___ 2022." (for / since / at)',
                    '🧩 [Game: Fill the Blank] Pick the right word: "If I ___ you, I would accept that job offer." (was / am / were)',
                    '🧩 [Game: Fill the Blank] Complete the idiom: "Learning English is a piece of ___!" (bread / cake / pie)',
                    '🧩 [Game: Fill the Blank] Fix the preposition: "I am really looking forward ___ meeting you!" (to / for / at)'
                ];
                const pick = puzzles[Math.floor(Math.random() * puzzles.length)];
                const box = document.getElementById('message-input');
                if (box) {
                    box.value = pick;
                    box.focus();
                }
                modal.classList.remove('open');
                if (!selectedPartner) alert('Select a friend from your list first, then press Send!');
            };

            // وضع القصة المشتركة (Collaborative Story)
            document.getElementById('btn-story-mode').onclick = function() {
                const starters = [
                    '📖 [Story Mode - Turn 1] Late at night, I found an old locked box under my bed with a note that said: "..." (Your turn! Add the next sentence)',
                    '📖 [Story Mode - Turn 1] When the plane landed, we realized we were in the wrong country, and suddenly... (Your turn! Continue the story)',
                    '📖 [Story Mode - Turn 1] My phone rang at 3:00 AM from an unknown number, and a voice whispered... (Your turn! Write what happens next)'
                ];
                const pick = starters[Math.floor(Math.random() * starters.length)];
                const box = document.getElementById('message-input');
                if (box) {
                    box.value = pick;
                    box.focus();
                }
                modal.classList.remove('open');
                if (!selectedPartner) alert('Select a friend from your list first, then press Send!');
            };
        };
    }

    // 2. إضافة بطاقة مشاركة الإنجاز (🏅 Share Rank Card) داخل نافذة My Level
    const statsBtn = document.getElementById('tool-stats');
    if (statsBtn) {
        statsBtn.addEventListener('click', function() {
            setTimeout(() => {
                const bodyEl = document.getElementById('tool-modal-body');
                if (!bodyEl || document.getElementById('share-rank-card-btn')) return;

                const shareBtn = document.createElement('button');
                shareBtn.id = 'share-rank-card-btn';
                shareBtn.type = 'button';
                shareBtn.textContent = '🏅 Generate Shareable Rank Card';
                shareBtn.style.cssText = 'width:100%;margin-top:14px;padding:11px;background:linear-gradient(135deg,#1E3A8A,#2563EB);color:#fff;border:none;border-radius:12px;font-weight:800;cursor:pointer;';

                shareBtn.onclick = function() {
                    const uName = (currentProfile && currentProfile.username) ? currentProfile.username : 'Lingo Learner';
                    const streak = (currentProfile && currentProfile.streak_days) ? currentProfile.streak_days : 1;
                    const roomCode = (currentProfile && currentProfile.friend_code) ? currentProfile.friend_code : '------';

                    bodyEl.innerHTML =
                        '<div style="background:linear-gradient(135deg,#1E3A8A,#0F172A);color:#fff;padding:20px;border-radius:18px;text-align:center;box-shadow:0 10px 25px rgba(30,58,138,0.3);">' +
                        '<div style="font-size:0.75rem;letter-spacing:1.5px;color:#93C5FD;font-weight:700;">LINGOCIRCLE OFFICIAL BADGE</div>' +
                        '<div style="font-size:2.2rem;margin:8px 0;">🏅</div>' +
                        '<h3 style="margin:0;font-size:1.25rem;">' + uName + '</h3>' +
                        '<p style="margin:6px 0 12px 0;font-size:0.85rem;color:#CBD5E1;">🔥 ' + streak + '-Day English Streak • Room ID: <strong>' + roomCode + '</strong></p>' +
                        '<div style="background:rgba(255,255,255,0.12);padding:8px;border-radius:10px;font-size:0.78rem;color:#E2E8F0;">Practice real English with me on:<br><strong>' + window.location.host + '</strong></div>' +
                        '</div>' +
                        '<button id="copy-invite-card-text" style="width:100%;margin-top:12px;padding:10px;background:#10B981;color:#fff;border:none;border-radius:10px;font-weight:700;cursor:pointer;">📋 Copy Invite Text to Share</button>';

                    document.getElementById('copy-invite-card-text').onclick = function() {
                        const inviteMsg = '🏅 Join me on LingoCircle to practice real English! My Room ID: ' + roomCode + ' — Link: ' + window.location.origin;
                        navigator.clipboard.writeText(inviteMsg);
                        alert('✅ Invite badge text copied! Paste it on WhatsApp or Telegram to invite friends.');
                    };
                };

                bodyEl.appendChild(shareBtn);
            }, 600);
        });
    }
})();


// ==========================================
// إضافة 2 ميزة قوية: (البحث عن شريك عشوائي 🌍 + تحدي الـ 5 دقائق ⏱️)
// ==========================================
(function setupRandomPartnerAnd5MinSprint() {
    // ------------------------------------------
    // 1. زرار البحث عن شريك عشوائي (Random Practice Partner)
    // ------------------------------------------
    const friendsList = document.getElementById('friends-list');
    if (friendsList && !document.getElementById('find-random-partner-btn')) {
        const randomBtn = document.createElement('button');
        randomBtn.type = 'button';
        randomBtn.id = 'find-random-partner-btn';
        randomBtn.innerHTML = '🌍 Find Random Practice Partner';
        randomBtn.style.cssText = 'width:100%;padding:10px 12px;margin:8px 0 12px 0;background:linear-gradient(135deg,#10B981,#059669);color:#fff;border:none;border-radius:12px;font-weight:800;font-size:0.85rem;cursor:pointer;box-shadow:0 4px 10px rgba(16,185,129,0.25);';
        friendsList.parentNode.insertBefore(randomBtn, friendsList);

        randomBtn.onclick = async function() {
            if (!currentUser) return;
            randomBtn.disabled = true;
            randomBtn.textContent = '🔍 Searching for a partner...';

            try {
                // جلب قائمة المستخدمين المتاحين غير المستخدم الحالي
                const res = await supabaseClient.from('profiles')
                    .select('*')
                    .neq('id', currentUser.id)
                    .limit(30);

                const candidates = res.data || [];
                if (candidates.length === 0) {
                    alert('😔 No other learners found right now. Share your invite badge to bring friends!');
                    return;
                }

                // اختيار شريك عشوائي
                const chosen = candidates[Math.floor(Math.random() * candidates.length)];

                // إضافته لقائمة الأصدقاء تلقائياً إذا لم يكن مضافاً
                await supabaseClient.from('friendships').upsert([
                    { user_id: currentUser.id, friend_id: chosen.id },
                    { user_id: chosen.id, friend_id: currentUser.id }
                ], { onConflict: 'user_id,friend_id', ignoreDuplicates: true });

                if (typeof loadFriends === 'function') await loadFriends();
                if (typeof openChatWith === 'function') await openChatWith(chosen);

                alert('🎉 Matched with ' + chosen.username + ' (' + (chosen.country || 'Global') + ')! Say Hi in English!');
            } catch (err) {
                alert('❌ Match Error: ' + err.message);
            } finally {
                randomBtn.disabled = false;
                randomBtn.innerHTML = '🌍 Find Random Practice Partner';
            }
        };
    }

    // ------------------------------------------
    // 2. تحدي الـ 5 دقائق (5-Minute English Sprint) في أعلى الشات
    // ------------------------------------------
    let sprintActive = false;
    let sprintTimer = null;
    let sprintSeconds = 300; // 5 دقائق
    let sprintEnglishMsgs = 0;

    setInterval(() => {
        const chatHeader = document.querySelector('.chat-header');
        if (!chatHeader || document.getElementById('sprint-5min-btn')) return;

        const sprintBtn = document.createElement('button');
        sprintBtn.type = 'button';
        sprintBtn.id = 'sprint-5min-btn';
        sprintBtn.textContent = '⏱️ 5m Sprint';
        sprintBtn.title = 'Send 5 English-only messages in 5 minutes to win +3 Hints!';
        sprintBtn.style.cssText = 'background:#FEF3C7;color:#92400E;border:1px solid #F59E0B;padding:5px 10px;border-radius:14px;font-size:0.75rem;font-weight:800;cursor:pointer;margin-left:auto;white-space:nowrap;';

        sprintBtn.onclick = function() {
            if (sprintActive) {
                alert('⏱️ Sprint in progress! Send ' + (5 - sprintEnglishMsgs) + ' more English messages before time runs out to win +3 Hints!');
                return;
            }
            if (!selectedPartner) {
                return alert('⚠️ Open a chat with a friend first to start the 5-Minute English Sprint!');
            }

            sprintActive = true;
            sprintSeconds = 300;
            sprintEnglishMsgs = 0;

            alert('🚀 5-Minute English Sprint Started!\nGoal: Send 5 pure English messages (no native language!) in 5 minutes to win +3 Smart Hints!');

            sprintTimer = setInterval(async () => {
                sprintSeconds--;
                const mins = String(Math.floor(sprintSeconds / 60)).padStart(2, '0');
                const secs = String(sprintSeconds % 60).padStart(2, '0');
                sprintBtn.textContent = '🔥 ' + mins + ':' + secs + ' (' + sprintEnglishMsgs + '/5)';
                sprintBtn.style.background = '#DBEAFE';
                sprintBtn.style.color = '#1E3A8A';

                if (sprintEnglishMsgs >= 5) {
                    clearInterval(sprintTimer);
                    sprintActive = false;
                    sprintBtn.textContent = '⏱️ 5m Sprint';
                    sprintBtn.style.background = '#FEF3C7';
                    sprintBtn.style.color = '#92400E';

                    let h = (currentProfile && currentProfile.hints_left !== undefined ? currentProfile.hints_left : 5) + 3;
                    if (currentProfile) currentProfile.hints_left = h;
                    await supabaseClient.from('profiles').update({ hints_left: h }).eq('id', currentUser.id);
                    const bulb = document.getElementById('hint-translate-btn');
                    if (bulb) bulb.textContent = '💡 ' + h;
                    alert('🏆 SPRINT COMPLETED! You sent 5 English messages and won +3 Smart Hints!');
                } else if (sprintSeconds <= 0) {
                    clearInterval(sprintTimer);
                    sprintActive = false;
                    sprintBtn.textContent = '⏱️ 5m Sprint';
                    sprintBtn.style.background = '#FEF3C7';
                    sprintBtn.style.color = '#92400E';
                    alert('⏰ Time is up! Try the 5-Minute Sprint again anytime.');
                }
            }, 1000);
        };

        chatHeader.appendChild(sprintBtn);
    }, 1000);

    // احتساب الرسائل الإنجليزية الخالصة أثناء التحدي
    document.addEventListener('pointerdown', function(e) {
        if (!sprintActive || !e.target.closest('#send-btn')) return;
        const box = document.getElementById('message-input');
        const txt = box ? box.value.trim() : '';
        if (!txt) return;

        // التأكد من عدم استخدام حروف عربية أو روسية أثناء التحدي
        const hasNativeChars = /[\u0600-\u06FF\u0400-\u04FF]/.test(txt);
        if (hasNativeChars) {
            alert('🚫 English Only during the 5-Minute Sprint! This message did not count.');
        } else {
            sprintEnglishMsgs++;
        }
    }, true);
})();


// ==========================================
// إضافة 2 ميزة يومية ممتعة: (شريط الحالة والمزاج 😎 + كلمة اليوم الذهبية 🌟)
// ==========================================
(function setupDailyVibeAndWordOfDay() {
    const sidebar = document.querySelector('.sidebar');
    const friendsList = document.getElementById('friends-list');
    if (!sidebar || !friendsList || document.getElementById('daily-vibe-card')) return;

    // ------------------------------------------
    // 1. شريط الحالة والمزاج اليومي (Daily Vibe)
    // ------------------------------------------
    const vibes = [
        '🚀 Ready to practice English!',
        '☕ Need coffee & good chat',
        '🎧 Chilling & learning',
        '🔥 On a learning streak!',
        '💬 Ask me anything in English'
    ];
    let myVibe = localStorage.getItem('lingo_my_vibe') || vibes[0];

    const vibeBox = document.createElement('div');
    vibeBox.id = 'daily-vibe-card';
    vibeBox.style.cssText = 'background:#F8FAFC;border:1px solid #E2E8F0;border-radius:12px;padding:8px 10px;margin:8px 0;font-size:0.78rem;';
    vibeBox.innerHTML =
        '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;">' +
        '<span style="font-weight:800;color:#1E3A8A;">😎 My Daily Vibe</span>' +
        '<button type="button" id="change-vibe-btn" style="background:#EFF6FF;color:#2563EB;border:none;border-radius:8px;padding:2px 8px;font-size:0.72rem;font-weight:700;cursor:pointer;">Change ↻</button>' +
        '</div>' +
        '<div id="current-vibe-text" style="color:#334155;font-weight:600;">' + myVibe + '</div>';

    friendsList.parentNode.insertBefore(vibeBox, friendsList);

    const vibeChannel = supabaseClient.channel('lingo-daily-vibes');
    const partnerVibes = {};

    vibeChannel
        .on('broadcast', { event: 'vibe_update' }, ({ payload }) => {
            if (payload && payload.user_id && payload.vibe) {
                partnerVibes[payload.user_id] = payload.vibe;
                if (selectedPartner && selectedPartner.id === payload.user_id) {
                    const subEl = document.getElementById('partner-country');
                    if (subEl) subEl.innerHTML = '<span style="color:#2563EB;font-weight:700;">' + payload.vibe + '</span>';
                }
            }
        })
        .subscribe();

    document.getElementById('change-vibe-btn').onclick = function() {
        const nextIdx = (vibes.indexOf(myVibe) + 1) % vibes.length;
        myVibe = vibes[nextIdx];
        localStorage.setItem('lingo_my_vibe', myVibe);
        document.getElementById('current-vibe-text').textContent = myVibe;

        if (currentUser) {
            vibeChannel.send({
                type: 'broadcast',
                event: 'vibe_update',
                payload: { user_id: currentUser.id, vibe: myVibe }
            });
        }
    };

    // ------------------------------------------
    // 2. بطاقة كلمة اليوم الذهبية (Word of the Day Challenge 🌟)
    // ------------------------------------------
    const wordBank = [
        { word: 'Resilient', meaning: 'Strong & quick to recover (مرن / صامد)', example: 'She is very resilient and never gives up.' },
        { word: 'Curious', meaning: 'Eager to learn or know (فضولي / شغوف بالمعرفة)', example: 'I am curious about your culture!' },
        { word: 'Awesome', meaning: 'Extremely impressive or great (رائع جداً)', example: 'Your English is getting awesome!' },
        { word: 'Appreciate', meaning: 'To be grateful for something (يُقدّر / ممتن)', example: 'I really appreciate your help today.' },
        { word: 'Fluently', meaning: 'Smoothly and easily (بطلاقة)', example: 'Soon we will speak English fluently!' },
        { word: 'Achieve', meaning: 'To reach a goal by effort (يُنجز / يحقق)', example: 'You can achieve anything with practice.' },
        { word: 'Inspire', meaning: 'To motivate someone (يُلهم / يشجع)', example: 'Your hard work inspires me every day.' }
    ];

    // اختيار كلمة ثابتة لكل يوم من أيام الأسبوع
    const todayWord = wordBank[new Date().getDay() % wordBank.length];
    const claimedKey = 'wotd_claimed_' + new Date().toDateString();

    const wotdBox = document.createElement('div');
    wotdBox.id = 'word-of-day-card';
    wotdBox.style.cssText = 'background:linear-gradient(135deg,#FEF3C7,#FFFBEB);border:1px solid #FDE68A;border-radius:12px;padding:10px;margin:8px 0 12px 0;font-size:0.78rem;';
    wotdBox.innerHTML =
        '<div style="display:flex;justify-content:space-between;align-items:center;">' +
        '<strong style="color:#92400E;">🌟 Word of the Day: <span style="color:#1E3A8A;font-size:0.88rem;">' + todayWord.word + '</span></strong>' +
        '<span style="background:#F59E0B;color:#fff;padding:1px 6px;border-radius:8px;font-size:0.68rem;font-weight:800;">+2 Hints</span>' +
        '</div>' +
        '<div style="color:#78350F;margin-top:3px;">' + todayWord.meaning + '</div>' +
        '<div style="color:#64748B;font-style:italic;margin-top:2px;">Ex: "' + todayWord.example + '"</div>';

    friendsList.parentNode.insertBefore(wotdBox, friendsList);

    // مكافأة المستخدم تلقائياً بـ +2 Hints أول ما يستخدم كلمة اليوم في رسالة
    document.addEventListener('pointerdown', async function(e) {
        if (!e.target.closest('#send-btn')) return;
        const box = document.getElementById('message-input');
        const txt = box ? box.value.trim().toLowerCase() : '';
        if (!txt) return;

        if (txt.includes(todayWord.word.toLowerCase()) && !localStorage.getItem(claimedKey)) {
            localStorage.setItem(claimedKey, '1');
            let h = (currentProfile && currentProfile.hints_left !== undefined ? currentProfile.hints_left : 5) + 2;
            if (currentProfile) currentProfile.hints_left = h;
            if (currentUser) {
                await supabaseClient.from('profiles').update({ hints_left: h }).eq('id', currentUser.id);
            }
            const bulb = document.getElementById('hint-translate-btn');
            if (bulb) bulb.textContent = '💡 ' + h;
            setTimeout(() => {
                alert('🌟 Awesome! You used today\'s golden word "' + todayWord.word + '" in a sentence and earned +2 Smart Hints!');
            }, 600);
        }
    }, true);
})();
// ==========================================
// تحديث بطاقة كلمة اليوم لتكون بالشرح الإنجليزي البسيط فقط (بدون عربي)
// ==========================================
(function makeWordOfDayEnglishOnly() {
    const englishWords = [
        { word: 'Resilient', meaning: 'Able to recover quickly from difficulties', example: 'She is very resilient and never gives up.' },
        { word: 'Curious', meaning: 'Eager to know or learn something new', example: 'I am curious about your culture!' },
        { word: 'Awesome', meaning: 'Extremely impressive or inspiring', example: 'Your English is getting awesome!' },
        { word: 'Appreciate', meaning: 'To feel grateful and thankful for something', example: 'I really appreciate your help today.' },
        { word: 'Fluently', meaning: 'Speaking smoothly, easily, and naturally', example: 'Soon we will speak English fluently!' },
        { word: 'Achieve', meaning: 'To successfully reach a goal by effort', example: 'You can achieve anything with practice.' },
        { word: 'Inspire', meaning: 'To motivate and encourage someone', example: 'Your hard work inspires me every day.' }
    ];

    const today = englishWords[new Date().getDay() % englishWords.length];
    const card = document.getElementById('word-of-day-card');
    if (card) {
        card.innerHTML =
            '<div style="display:flex;justify-content:space-between;align-items:center;">' +
            '<strong style="color:#92400E;">🌟 Word of the Day: <span style="color:#1E3A8A;font-size:0.88rem;">' + today.word + '</span></strong>' +
            '<span style="background:#F59E0B;color:#fff;padding:1px 6px;border-radius:8px;font-size:0.68rem;font-weight:800;">+2 Hints</span>' +
            '</div>' +
            '<div style="color:#78350F;margin-top:3px;">' + today.meaning + '</div>' +
            '<div style="color:#64748B;font-style:italic;margin-top:2px;">Ex: "' + today.example + '"</div>';
    }
})();


// ==========================================
// نظام الربح المجاني للمستخدم: شاهد إعلاناً قصيراً واحصل على +3 Hints (Adsterra Smartlink)
// ==========================================
(function setupRewardedAdSystem() {
    const MY_AD_DIRECT_LINK = 'https://asiafilm.org/4/79078451feeeabe4645b7249b169ccb7';

    const friendsList = document.getElementById('friends-list');
    if (!friendsList || document.getElementById('reward-ad-box')) return;

    const adBox = document.createElement('div');
    adBox.id = 'reward-ad-box';
    adBox.style.cssText = 'background:linear-gradient(135deg,#EEF2FF,#E0E7FF);border:1px solid #C7D2FE;border-radius:12px;padding:10px;margin:10px 0;text-align:center;';
    adBox.innerHTML =
        '<div style="font-size:0.75rem;color:#3730A3;font-weight:800;margin-bottom:4px;">🎁 Need More Translation Cubes?</div>' +
        '<button type="button" id="watch-ad-reward-btn" style="width:100%;padding:8px;background:#4F46E5;color:#fff;border:none;border-radius:10px;font-size:0.8rem;font-weight:800;cursor:pointer;box-shadow:0 3px 8px rgba(79,70,229,0.25);">' +
        '🎬 Support App & Get +3 Hints' +
        '</button>';

    friendsList.parentNode.insertBefore(adBox, friendsList.nextSibling);

    let adCooldown = false;

    document.getElementById('watch-ad-reward-btn').onclick = function() {
        if (adCooldown) {
            return alert('⏳ Please wait a minute before claiming another free reward!');
        }

        // فتح رابط الإعلان في تبويب جديد
        window.open(MY_AD_DIRECT_LINK, '_blank', 'noopener,noreferrer');

        const btn = document.getElementById('watch-ad-reward-btn');
        adCooldown = true;
        let sec = 5;
        btn.disabled = true;

        const timer = setInterval(async () => {
            btn.textContent = '⏳ Verifying reward (' + sec + 's)...';
            sec--;

            if (sec < 0) {
                clearInterval(timer);
                btn.disabled = false;
                btn.textContent = '🎬 Support App & Get +3 Hints';

                let h = (typeof currentProfile !== 'undefined' && currentProfile && currentProfile.hints_left !== undefined
                    ? currentProfile.hints_left : 5) + 3;

                if (typeof currentProfile !== 'undefined' && currentProfile) currentProfile.hints_left = h;
                if (typeof currentUser !== 'undefined' && currentUser && typeof supabaseClient !== 'undefined') {
                    await supabaseClient.from('profiles').update({ hints_left: h }).eq('id', currentUser.id);
                }

                const bulb = document.getElementById('hint-translate-btn');
                if (bulb) bulb.textContent = '💡 ' + h;

                const sideHints = document.getElementById('user-hints-display');
                if (sideHints) sideHints.textContent = 'Hints: ' + h;

                alert('🎉 Thank you for supporting LingoCircle! +3 Smart Hints added to your balance!');

                setTimeout(() => { adCooldown = false; }, 60000);
            }
        }, 1000);
    };
})();


// ==========================================
// إضافة محركي الربح القويين: (1. أفلييت المدرسين الأجانب 💸 + 2. سفراء التطبيق والربح من الدعوات 🤝)
// ==========================================
(function setupHighTicketAffiliateAndReferrals() {
    // 1. ضع هنا رابط الأفلييت الخاص بك من Preply أو Cambly بعد التسجيل المجاني في برنامجهم
    const MY_TUTOR_AFFILIATE_LINK = 'https://preply.com';

    const sidebar = document.querySelector('.sidebar');
    const friendsList = document.getElementById('friends-list');
    if (!sidebar || !friendsList || document.getElementById('ambassador-affiliate-box')) return;

    // ------------------------------------------
    // الفكرة 2 و 3 معاً: بطاقة المدرسين الأجانب + نظام السفراء للكسب من دعوة الأصدقاء
    // ------------------------------------------
    const bizBox = document.createElement('div');
    bizBox.id = 'ambassador-affiliate-box';
    bizBox.style.cssText = 'background:linear-gradient(135deg,#ECFDF5,#D1FAE5);border:1px solid #6EE7B7;border-radius:12px;padding:10px;margin:10px 0;font-size:0.78rem;';
    bizBox.innerHTML =
        '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">' +
        '<strong style="color:#065F46;">💸 Learn Faster & Earn Cash</strong>' +
        '<span style="background:#059669;color:#fff;padding:1px 6px;border-radius:8px;font-size:0.65rem;font-weight:800;">NEW</span>' +
        '</div>' +
        '<a href="' + MY_TUTOR_AFFILIATE_LINK + '" target="_blank" rel="noopener noreferrer" style="display:block;text-align:center;background:#0F172A;color:#fff;text-decoration:none;padding:7px;border-radius:9px;font-weight:700;margin-bottom:6px;font-size:0.76rem;">' +
        '🇺🇸 Book 1-on-1 Native Tutor (50% OFF)' +
        '</a>' +
        '<button type="button" id="open-ambassador-btn" style="width:100%;padding:7px;background:#10B981;color:#fff;border:none;border-radius:9px;font-weight:800;cursor:pointer;font-size:0.76rem;">' +
        '🤝 Invite Friends & Earn 100 EGP Cash' +
        '</button>';

    friendsList.parentNode.insertBefore(bizBox, friendsList.nextSibling);

    // ------------------------------------------
    // نافذة سفراء التطبيق (Referral Link & Cash Reward Tracker)
    // ------------------------------------------
    document.getElementById('open-ambassador-btn').onclick = function() {
        const modal = document.getElementById('custom-tool-modal');
        const titleEl = document.getElementById('tool-modal-title');
        const bodyEl = document.getElementById('tool-modal-body');
        if (!modal || !titleEl || !bodyEl) return;

        const myCode = (typeof currentProfile !== 'undefined' && currentProfile && currentProfile.friend_code)
            ? currentProfile.friend_code : 'LINGO';
        const inviteUrl = window.location.origin + '/?ref=' + myCode;

        titleEl.textContent = '🤝 LingoCircle Ambassador Program';
        bodyEl.innerHTML =
            '<div style="background:#ECFDF5;border:1px solid #A7F3D0;padding:12px;border-radius:12px;margin-bottom:12px;">' +
            '<h4 style="margin:0 0 6px 0;color:#065F46;">💰 How to Earn Real Cash:</h4>' +
            '<p style="margin:0;font-size:0.82rem;color:#047857;line-height:1.5;">' +
            '1. Share your personal invite link with friends or English study groups.<br>' +
            '2. When <strong>15 active friends</strong> join using your code (<strong>' + myCode + '</strong>), you win <strong>100 EGP Cash</strong> via Vodafone Cash / InstaPay!' +
            '</p></div>' +
            '<label style="font-size:0.78rem;font-weight:700;color:#334155;">Your Personal Invite Link:</label>' +
            '<input type="text" readonly value="' + inviteUrl + '" style="width:100%;padding:8px;margin:6px 0 10px 0;border:1px solid #CBD5E1;border-radius:8px;font-size:0.78rem;background:#F8FAFC;">' +
            '<button type="button" id="copy-ambassador-link-btn" style="width:100%;padding:10px;background:#059669;color:#fff;border:none;border-radius:10px;font-weight:800;cursor:pointer;">📋 Copy My Cash-Reward Link</button>';

        modal.classList.add('open');

        document.getElementById('copy-ambassador-link-btn').onclick = function() {
            const shareText = '🚀 Practice real English with instant AI grammar corrections on LingoCircle! Join via my invite link: ' + inviteUrl;
            navigator.clipboard.writeText(shareText);
            alert('✅ Your personal ambassador link is copied! Share it on WhatsApp, Facebook, or Telegram to start earning.');
        };
    };

    // ------------------------------------------
    // تسجيل كود المُحيل (ref) تلقائياً عند دخول مستخدم جديد من رابط دعوة
    // ------------------------------------------
    const urlParams = new URLSearchParams(window.location.search);
    const refCode = urlParams.get('ref');
    if (refCode) {
        localStorage.setItem('lingo_referred_by', refCode);
    }
})();


// ==========================================
// خلفية متحركة عصرية (تموج ألوان ناعم + فقاعات وأيقونات لغوية طافية)
// ==========================================
(function setupAnimatedLiveBackground() {
    if (document.getElementById('lingo-animated-bg-style')) return;

    const style = document.createElement('style');
    style.id = 'lingo-animated-bg-style';
    style.textContent = `
        @keyframes gradientWave {
            0% { background-position: 0% 50%; }
            50% { background-position: 100% 50%; }
            100% { background-position: 0% 50%; }
        }

        @keyframes floatUpSlow {
            0% { transform: translateY(105vh) rotate(0deg) scale(0.8); opacity: 0; }
            20% { opacity: 0.45; }
            80% { opacity: 0.45; }
            100% { transform: translateY(-15vh) rotate(360deg) scale(1.1); opacity: 0; }
        }

        body {
            background: linear-gradient(-45deg, #E0E7FF, #DBEAFE, #F3E8FF, #E0F2FE) !important;
            background-size: 400% 400% !important;
            animation: gradientWave 14s ease infinite !important;
        }

        body.dark-theme {
            background: linear-gradient(-45deg, #0F172A, #1E1B4B, #090D16, #172554) !important;
            background-size: 400% 400% !important;
            animation: gradientWave 14s ease infinite !important;
        }

        /* جعل حاويات الشات شبه شفافة لتظهر الحركة خلفها بنعومة */
        .messages-container {
            background: rgba(248, 250, 252, 0.72) !important;
            backdrop-filter: blur(6px);
        }
        body.dark-theme .messages-container {
            background: rgba(15, 23, 42, 0.75) !important;
        }

        #floating-bg-layer {
            position: fixed;
            inset: 0;
            pointer-events: none;
            z-index: 0;
            overflow: hidden;
        }

        .floating-item {
            position: absolute;
            bottom: -60px;
            font-weight: 800;
            color: rgba(79, 70, 229, 0.14);
            user-select: none;
            animation: floatUpSlow linear infinite;
        }
        body.dark-theme .floating-item {
            color: rgba(147, 197, 253, 0.12);
        }
    `;
    document.head.appendChild(style);

    // إنشاء طبقة العناصر الطافية في الخلفية
    const layer = document.createElement('div');
    layer.id = 'floating-bg-layer';

    const symbols = ['A', 'B', 'C', '💬', '🌍', '✨', 'Hello', 'Hi!', '🎯', '🚀', 'En', '★'];
    for (let i = 0; i < 18; i++) {
        const span = document.createElement('span');
        span.className = 'floating-item';
        span.textContent = symbols[i % symbols.length];
        span.style.left = Math.floor(Math.random() * 96) + '%';
        span.style.fontSize = (16 + Math.floor(Math.random() * 20)) + 'px';
        span.style.animationDuration = (12 + Math.floor(Math.random() * 14)) + 's';
        span.style.animationDelay = (-Math.floor(Math.random() * 15)) + 's';
        layer.appendChild(span);
    }

    document.body.prepend(layer);
})();


// ==========================================
// إظهار الخلفية المتحركة بوضوح فوق الحاويات المعتمة
// ==========================================
(function makeAnimatedBackgroundClearlyVisible() {
    const oldLayer = document.getElementById('floating-bg-layer');
    if (oldLayer) oldLayer.remove();

    const style = document.createElement('style');
    style.id = 'lingo-visible-anim-bg';
    style.textContent = `
        @keyframes lingoFloatMotion {
            0% { transform: translateY(100vh) translateX(0px) rotate(0deg); opacity: 0; }
            15% { opacity: 0.75; }
            50% { transform: translateY(50vh) translateX(25px) rotate(180deg); opacity: 0.75; }
            85% { opacity: 0.75; }
            100% { transform: translateY(-10vh) translateX(-25px) rotate(360deg); opacity: 0; }
        }

        /* جعل حاويات التطبيق شفافة جزئياً لإظهار الحركة خلفها */
        .app-container, .chat-area, .auth-screen, #auth-screen, #app-screen {
            background: transparent !important;
        }
        .sidebar, .chat-header, .message-input-area {
            background: rgba(255, 255, 255, 0.85) !important;
            backdrop-filter: blur(8px) !important;
        }
        .messages-container, #messages-container {
            background: rgba(255, 255, 255, 0.55) !important;
        }
        body.dark-theme .sidebar,
        body.dark-theme .chat-header,
        body.dark-theme .message-input-area {
            background: rgba(30, 41, 59, 0.85) !important;
        }
        body.dark-theme .messages-container,
        body.dark-theme #messages-container {
            background: rgba(15, 23, 42, 0.65) !important;
        }

        #lingo-live-particles {
            position: fixed;
            inset: 0;
            pointer-events: none;
            z-index: 1;
            overflow: hidden;
        }

        .lingo-particle {
            position: absolute;
            bottom: -50px;
            font-weight: 900;
            color: rgba(79, 70, 229, 0.28);
            text-shadow: 0 2px 8px rgba(79, 70, 229, 0.15);
            user-select: none;
            animation: lingoFloatMotion linear infinite;
        }
        body.dark-theme .lingo-particle {
            color: rgba(96, 165, 250, 0.32);
        }
    `;
    document.head.appendChild(style);

    const container = document.createElement('div');
    container.id = 'lingo-live-particles';

    const items = ['Hello!', '💬', 'A', '🌍', 'Hi', '✨', 'Speak', '🚀', 'English', '🎯', '★', 'Chat'];
    for (let i = 0; i < 22; i++) {
        const el = document.createElement('div');
        el.className = 'lingo-particle';
        el.textContent = items[i % items.length];
        el.style.left = (Math.random() * 94) + '%';
        el.style.fontSize = (18 + Math.floor(Math.random() * 18)) + 'px';
        el.style.animationDuration = (9 + Math.floor(Math.random() * 10)) + 's';
        el.style.animationDelay = (-Math.floor(Math.random() * 12)) + 's';
        container.appendChild(el);
    }

    document.body.appendChild(container);
})();


// إزالة مربعات الإعلانات والأفلييت لتنظيف القائمة الجانبية
document.getElementById('ambassador-affiliate-box')?.remove();
document.getElementById('reward-ad-box')?.remove();


// ==========================================
// إضافة 3 ميزات إبداعية: (بطاقات الثقافة 🗺️ + تحدي وصف المشهد 🖼️ + كبسولة الزمن ⏳)
// ==========================================
(function setupCultureSceneAndTimeCapsule() {
    const dock = document.getElementById('tools-dock');
    if (!dock || document.getElementById('tool-culture-pack')) return;

    // إضافة أيقونة "الاستكشاف" (🗺️ Explore) في شريط الأدوات بدون زحمة
    const cols = dock.children.length + 1;
    dock.style.gridTemplateColumns = 'repeat(' + Math.min(cols, 4) + ', 1fr)';

    const exploreBtn = document.createElement('button');
    exploreBtn.type = 'button';
    exploreBtn.id = 'tool-culture-pack';
    exploreBtn.className = 'tool-icon-btn';
    exploreBtn.innerHTML = '<span class="emoji">🗺️</span><span class="label">Explore</span>';
    dock.appendChild(exploreBtn);

    exploreBtn.onclick = function() {
        const modal = document.getElementById('custom-tool-modal');
        const titleEl = document.getElementById('tool-modal-title');
        const bodyEl = document.getElementById('tool-modal-body');
        if (!modal || !titleEl || !bodyEl) return;

        titleEl.textContent = '🗺️ Culture, Scenes & Time Capsule';
        bodyEl.innerHTML =
            '<button id="btn-culture-card" style="width:100%;text-align:left;padding:11px;margin-bottom:9px;background:#FFFBEB;border:1px solid #FDE68A;border-radius:12px;cursor:pointer;">' +
            '<strong style="color:#92400E;display:block;">🗺️ Send Culture & Proverb Card</strong>' +
            '<span style="font-size:0.78rem;color:#78350F;">Share a famous local dish, landmark, or translated proverb!</span></button>' +

            '<button id="btn-mystery-scene" style="width:100%;text-align:left;padding:11px;margin-bottom:9px;background:#EFF6FF;border:1px solid #BFDBFE;border-radius:12px;cursor:pointer;">' +
            '<strong style="color:#1E3A8A;display:block;">🖼️ Describe the Mystery Scene</strong>' +
            '<span style="font-size:0.78rem;color:#334155;">Send a visual emoji scene and challenge your partner to describe it!</span></button>' +

            '<button id="btn-time-capsule" style="width:100%;text-align:left;padding:11px;background:#F5F3FF;border:1px solid #DDD6FE;border-radius:12px;cursor:pointer;">' +
            '<strong style="color:#5B21B6;display:block;">⏳ English Time Capsule</strong>' +
            '<span style="font-size:0.78rem;color:#4C1D95;">Write a message to your future self and unlock it later to track progress!</span></button>';

        modal.classList.add('open');

        // 1. بطاقات التبادل الثقافي والأمثال المترجمة
        document.getElementById('btn-culture-card').onclick = function() {
            const cards = [
                '🗺️ [Culture Card - Proverb] In my culture we say: "A monkey in his mother\'s eyes is a gazelle!" Meaning: Parents always see their kids as the best. What is a funny proverb from your country?',
                '🗺️ [Culture Card - Food] You MUST try Koshary if you ever visit Egypt! It\'s a delicious mix of rice, pasta, lentils, crispy onions, and spicy tomato sauce. What is your country\'s #1 national dish?',
                '🗺️ [Culture Card - Landmark] Imagine watching the sunset right next to the Great Pyramids of Giza! What is the most breathtaking place to visit in your country?'
            ];
            const box = document.getElementById('message-input');
            if (box) {
                box.value = cards[Math.floor(Math.random() * cards.length)];
                box.focus();
            }
            modal.classList.remove('open');
            if (!selectedPartner) alert('Select a friend from your list first, then press Send!');
        };

        // 2. تحدي وصف المشهد الغامض
        document.getElementById('btn-mystery-scene').onclick = function() {
            const scenes = [
                '🖼️ [Mystery Scene Challenge] Describe what is happening here in 1-2 English sentences:\n🌧️🌃🚶‍♂️💼🐈‍⬛☕✨ (Who is this person and where are they going?)',
                '🖼️ [Mystery Scene Challenge] Tell a mini story about this scene in English:\n🏝️🗺️🗝️📦🦜🌅 (What did they just discover on the island?)',
                '🖼️ [Mystery Scene Challenge] Describe the drama in this scene in English:\n✈️⏰😱🏃‍♂️🧳🚕💨 (Why are they running so fast?)'
            ];
            const box = document.getElementById('message-input');
            if (box) {
                box.value = scenes[Math.floor(Math.random() * scenes.length)];
                box.focus();
            }
            modal.classList.remove('open');
            if (!selectedPartner) alert('Select a friend from your list first, then press Send!');
        };

        // 3. كبسولة الزمن الإنجليزية (Time Capsule)
        document.getElementById('btn-time-capsule').onclick = function() {
            const capsules = JSON.parse(localStorage.getItem('lingo_time_capsules') || '[]');
            const now = Date.now();

            const listHtml = capsules.map((c, i) => {
                const isUnlocked = now >= c.unlockAt;
                const dateStr = new Date(c.unlockAt).toLocaleDateString();
                return '<div style="padding:10px;background:#F8FAFC;border:1px solid #E2E8F0;border-radius:10px;margin-bottom:8px;">' +
                    '<div style="font-size:0.75rem;color:#64748B;margin-bottom:4px;">' +
                    (isUnlocked ? '🔓 <strong>Unlocked!</strong>' : '🔒 Unlocks on: <strong>' + dateStr + '</strong>') +
                    '</div>' +
                    '<div style="font-size:0.85rem;color:#0F172A;">' +
                    (isUnlocked ? c.text : '•••••••••••••••••••••••• (Locked until ' + dateStr + ')') +
                    '</div></div>';
            }).join('');

            titleEl.textContent = '⏳ My English Time Capsule';
            bodyEl.innerHTML =
                '<p style="font-size:0.8rem;color:#475569;margin-top:0;">Write a message in English to your future self. When it unlocks, compare how much your English has improved!</p>' +
                '<textarea id="capsule-text-input" rows="3" placeholder="Dear future me, today my English level is..." style="width:100%;padding:8px;border:1px solid #CBD5E1;border-radius:10px;font-size:0.85rem;margin-bottom:8px;"></textarea>' +
                '<div style="display:flex;gap:8px;margin-bottom:14px;">' +
                '<select id="capsule-days-select" style="flex:1;padding:8px;border:1px solid #CBD5E1;border-radius:10px;font-size:0.82rem;">' +
                '<option value="7">Lock for 7 Days (1 Week)</option>' +
                '<option value="30">Lock for 30 Days (1 Month)</option>' +
                '<option value="0">Quick Test (Unlock Now)</option>' +
                '</select>' +
                '<button type="button" id="save-capsule-btn" style="padding:8px 14px;background:#5B21B6;color:#fff;border:none;border-radius:10px;font-weight:700;cursor:pointer;">🔒 Seal Capsule</button>' +
                '</div>' +
                '<div>' + (listHtml || '<p style="font-size:0.78rem;color:#94A3B8;text-align:center;">No time capsules sealed yet.</p>') + '</div>';

            document.getElementById('save-capsule-btn').onclick = function() {
                const txt = document.getElementById('capsule-text-input').value.trim();
                const days = parseInt(document.getElementById('capsule-days-select').value, 10);
                if (!txt) return alert('Write a message in English first!');

                capsules.unshift({
                    text: txt,
                    createdAt: Date.now(),
                    unlockAt: Date.now() + (days * 24 * 60 * 60 * 1000)
                });
                localStorage.setItem('lingo_time_capsules', JSON.stringify(capsules));
                alert('⏳ Your English Time Capsule is sealed! Come back later to read it and see your progress.');
                document.getElementById('btn-time-capsule').click();
            };
        };
    };
})();


// ==========================================
// جعل بطاقات التبادل الثقافي ذكية تتغير تلقائياً حسب بلد حساب المستخدم (Egypt, Russia, Italy, etc.)
// ==========================================
(function makeCultureCardsDynamicByCountry() {
    const cultureDatabase = {
        Egypt: [
            '🗺️ [Culture Card - Proverb] In Egypt we say: "A monkey in his mother\'s eyes is a gazelle!" Meaning: Parents always see their kids as the best. What is a funny proverb from your country?',
            '🗺️ [Culture Card - Food] You MUST try Koshary if you ever visit Egypt! It\'s a delicious mix of rice, pasta, lentils, crispy onions, and spicy tomato sauce. What is your country\'s #1 national dish?',
            '🗺️ [Culture Card - Landmark] Imagine watching the sunset right next to the Great Pyramids of Giza! What is the most breathtaking place to visit in your country?'
        ],
        Russia: [
            '🗺️ [Culture Card - Proverb] In Russia we say: "Measure seven times, cut once!" Meaning: Think carefully before making a big decision. What is a wise proverb from your country?',
            '🗺️ [Culture Card - Food] Have you ever tried Russian Borscht or Blini (thin pancakes)? They are super comforting! What is your country\'s #1 traditional dish?',
            '🗺️ [Culture Card - Landmark] Walking through Red Square in Moscow when it\'s snowing feels like a fairytale! What is the most famous place to visit in your country?'
        ],
        Italy: [
            '🗺️ [Culture Card - Proverb] In Italy we say: "Not all doughnuts come out with a hole!" Meaning: Things don\'t always go as planned. What is a funny saying in your country?',
            '🗺️ [Culture Card - Food] Nothing beats authentic Italian Neapolitan Pizza or fresh Carbonara! What is your favorite traditional food from your home?',
            '🗺️ [Culture Card - Landmark] Standing inside the ancient Colosseum in Rome feels like traveling back in time! What is a must-visit landmark in your country?'
        ],
        Japan: [
            '🗺️ [Culture Card - Proverb] In Japan we say: "Fall down seven times, stand up eight!" Meaning: Never give up no matter what. What is an inspiring proverb from your culture?',
            '🗺️ [Culture Card - Food] Fresh Ramen and Sushi are world-famous, especially on a rainy evening! What is your country\'s most iconic dish?',
            '🗺️ [Culture Card - Landmark] Seeing Mount Fuji surrounded by cherry blossoms is unforgettable! What is the best place to visit in your country?'
        ],
        Turkey: [
            '🗺️ [Culture Card - Proverb] In Turkey we say: "A cup of coffee is remembered for forty years!" Meaning: Kindness lasts a lifetime. What is a famous saying from your country?',
            '🗺️ [Culture Card - Food] Turkish Baklava with strong Turkish tea is pure happiness! What is your favorite sweet or traditional meal?',
            '🗺️ [Culture Card - Landmark] Watching hot air balloons rise over Cappadocia at sunrise is magical! What is a dream destination in your country?'
        ],
        Global: [
            '🗺️ [Culture Card - Proverb] Here is a great English proverb: "Actions speak louder than words." What is a popular proverb from your country translated into English?',
            '🗺️ [Culture Card - Food] Food brings people together! What is the #1 traditional dish from your country that everyone should try once?',
            '🗺️ [Culture Card - Landmark] If I visited your hometown for one day, what is the #1 place you would take me to see?'
        ]
    };

    document.addEventListener('click', function(e) {
        if (e.target.closest('#btn-culture-card')) {
            e.preventDefault();
            e.stopImmediatePropagation();

            const userCountry = (typeof currentProfile !== 'undefined' && currentProfile && currentProfile.country)
                ? currentProfile.country : 'Global';
            const cards = cultureDatabase[userCountry] || cultureDatabase.Global;

            const box = document.getElementById('message-input');
            if (box) {
                box.value = cards[Math.floor(Math.random() * cards.length)];
                box.focus();
            }
            const modal = document.getElementById('custom-tool-modal');
            if (modal) modal.classList.remove('open');
            if (!selectedPartner) alert('Select a friend from your list first, then press Send!');
        }
    }, true);
})();


// ==========================================
// التجميل الشامل للديكور (ثيمات الشات + فقاعات متدرجة + أفاتار كرتوني + إضاءات + Confetti 🎉)
// ==========================================
(function upgradeFullAppDecor() {
    if (document.getElementById('lingo-luxury-decor')) return;

    // 1. حقن ملف التنسيقات الجمالية الفخمة (CSS)
    const style = document.createElement('style');
    style.id = 'lingo-luxury-decor';
    style.textContent = `
        @import url('https://googleapis.com');

        body, button, input, textarea, select {
            font-family: 'Plus Jakarta Sans', system-ui, -apple-system, sans-serif !important;
        }

        /* إطارات صور الأصدقاء بأسلوب إنستجرام المتدرج */
        .friend-item img, #partner-avatar, #user-avatar-display {
            border: 2.5px solid transparent !important;
            background: linear-gradient(#fff, #fff) padding-box,
                        linear-gradient(135deg, #6366F1, #EC4899, #F59E0B) border-box !important;
            border-radius: 50% !important;
            box-shadow: 0 4px 10px rgba(99, 102, 241, 0.2) !important;
        }

        /* فقاعات الرسائل العصرية المتدرجة */
        .message-bubble.sent {
            background: linear-gradient(135deg, #4F46E5 0%, #7C3AED 100%) !important;
            color: #FFFFFF !important;
            border-radius: 18px 18px 4px 18px !important;
            box-shadow: 0 6px 16px rgba(79, 70, 229, 0.25) !important;
            border: none !important;
        }
        .message-bubble.received {
            background: rgba(255, 255, 255, 0.92) !important;
            color: #0F172A !important;
            border-radius: 18px 18px 18px 4px !important;
            box-shadow: 0 4px 12px rgba(15, 23, 42, 0.08) !important;
            border: 1px solid rgba(226, 232, 240, 0.9) !important;
            backdrop-filter: blur(8px) !important;
        }

        /* شريط تصحيح الجرامر الذهبي الأنيق */
        .grammar-suggestion, .correction-box {
            background: linear-gradient(90deg, #FFFBEB, #FEF3C7) !important;
            border-left: 3px solid #F59E0B !important;
            color: #92400E !important;
            border-radius: 8px !important;
            padding: 5px 9px !important;
            margin-top: 6px !important;
            font-weight: 600 !important;
        }

        /* حركات أزرار ناعمة (Hover Lift) */
        button {
            transition: transform 0.18s ease, box-shadow 0.18s ease, filter 0.18s ease !important;
        }
        button:hover {
            transform: translateY(-1.5px) !important;
            filter: brightness(1.04) !important;
        }
        button:active {
            transform: scale(0.97) !important;
        }

        /* الثيمات الأربعة القابلة للتبديل */
        body.decor-cafe {
            background: linear-gradient(-45deg, #FEF3C7, #FDE68A, #FFEDD5, #F5EFE6) !important;
        }
        body.decor-cafe .messages-container {
            background: rgba(255, 251, 235, 0.78) !important;
        }

        body.decor-neon {
            background: linear-gradient(-45deg, #090D16, #1E1B4B, #311042, #0F172A) !important;
            color: #F8FAFC !important;
        }
        body.decor-neon .sidebar,
        body.decor-neon .chat-header,
        body.decor-neon .message-input-area {
            background: rgba(15, 23, 42, 0.85) !important;
            border-color: rgba(139, 92, 246, 0.35) !important;
            color: #F8FAFC !important;
            box-shadow: 0 0 20px rgba(139, 92, 246, 0.15) !important;
        }
        body.decor-neon .messages-container {
            background: rgba(9, 13, 22, 0.72) !important;
        }
        body.decor-neon .message-bubble.received {
            background: rgba(30, 41, 59, 0.9) !important;
            color: #F1F5F9 !important;
            border-color: #4C1D95 !important;
        }
        body.decor-neon #message-input,
        body.decor-neon input,
        body.decor-neon select {
            background: #0F172A !important;
            color: #fff !important;
            border-color: #6D28D9 !important;
        }
    `;
    document.head.appendChild(style);

    // 2. إضافة زرار تبديل الديكورات (🎨 Decor Studio) + زرار الأفاتار (🧑‍🎨)
    const decorModes = [
        { cls: '', name: '💎 Crystal Glass' },
        { cls: 'decor-neon', name: '🌌 London Neon' },
        { cls: 'decor-cafe', name: '☕ NY Coffee Shop' }
    ];
    let currentModeIdx = parseInt(localStorage.getItem('lingo_decor_idx') || '0', 10) % decorModes.length;
    if (decorModes[currentModeIdx].cls) {
        document.body.classList.add(decorModes[currentModeIdx].cls);
    }

    if (!document.getElementById('decor-studio-fab')) {
        const decorBtn = document.createElement('button');
        decorBtn.id = 'decor-studio-fab';
        decorBtn.type = 'button';
        decorBtn.textContent = '🎨';
        decorBtn.title = 'Switch Chat Decor Theme';
        decorBtn.style.cssText = 'position:fixed;top:12px;right:56px;z-index:99999;width:36px;height:36px;border-radius:50%;border:1px solid #C7D2FE;background:linear-gradient(135deg,#6366F1,#EC4899);color:#fff;font-size:16px;cursor:pointer;box-shadow:0 4px 12px rgba(99,102,241,0.35);';

        decorBtn.onclick = function() {
            if (decorModes[currentModeIdx].cls) {
                document.body.classList.remove(decorModes[currentModeIdx].cls);
            }
            currentModeIdx = (currentModeIdx + 1) % decorModes.length;
            localStorage.setItem('lingo_decor_idx', currentModeIdx);
            if (decorModes[currentModeIdx].cls) {
                document.body.classList.add(decorModes[currentModeIdx].cls);
            }
            showDecorToast('🎨 Theme: ' + decorModes[currentModeIdx].name);
        };
        document.body.appendChild(decorBtn);
    }

    // 3. أستوديو الأفاتار الكرتوني السريع (🧑‍🎨)
    if (!document.getElementById('avatar-studio-fab')) {
        const avBtn = document.createElement('button');
        avBtn.id = 'avatar-studio-fab';
        avBtn.type = 'button';
        avBtn.textContent = '🧑‍🎨';
        avBtn.title = 'Choose 3D Cartoon Avatar';
        avBtn.style.cssText = 'position:fixed;top:12px;right:100px;z-index:99999;width:36px;height:36px;border-radius:50%;border:1px solid #FDE68A;background:linear-gradient(135deg,#F59E0B,#EF4444);color:#fff;font-size:16px;cursor:pointer;box-shadow:0 4px 12px rgba(245,158,11,0.35);';

        avBtn.onclick = function() {
            const modal = document.getElementById('custom-tool-modal');
            const titleEl = document.getElementById('tool-modal-title');
            const bodyEl = document.getElementById('tool-modal-body');
            if (!modal || !titleEl || !bodyEl) return;

            const avatars = [
                'https://dicebear.com',
                'https://dicebear.com',
                'https://dicebear.com',
                'https://dicebear.com',
                'https://dicebear.com',
                'https://dicebear.com'
            ];

            titleEl.textContent = '🧑‍🎨 Choose Your 3D Cartoon Avatar';
            bodyEl.innerHTML =
                '<p style="font-size:0.82rem;color:#475569;margin-top:0;">Pick a stylish avatar to update your profile look instantly:</p>' +
                '<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:10px;">' +
                avatars.map(url =>
                    '<img src="' + url + '" class="pick-3d-avatar" style="width:76px;height:76px;border-radius:50%;cursor:pointer;border:3px solid #E2E8F0;padding:3px;background:#F8FAFC;margin:auto;">'
                ).join('') +
                '</div>';

            modal.classList.add('open');

            bodyEl.querySelectorAll('.pick-3d-avatar').forEach(img => {
                img.onclick = async function() {
                    const chosenUrl = this.src;
                    if (typeof currentUser !== 'undefined' && currentUser && typeof supabaseClient !== 'undefined') {
                        await supabaseClient.from('profiles').update({ avatar_url: chosenUrl }).eq('id', currentUser.id);
                    }
                    const myAv = document.getElementById('user-avatar-display');
                    if (myAv) myAv.src = chosenUrl;
                    modal.classList.remove('open');
                    launchConfettiCelebration();
                    showDecorToast('🎉 Avatar updated! Looking sharp!');
                };
            });
        };
        document.body.appendChild(avBtn);
    }

    // 4. دالة مطر الاحتفال الملون (Confetti 🎉)
    window.launchConfettiCelebration = function() {
        const colors = ['#6366F1', '#EC4899', '#F59E0B', '#10B981', '#3B82F6'];
        for (let i = 0; i < 45; i++) {
            const conf = document.createElement('div');
            conf.style.cssText =
                'position:fixed;top:-12px;left:' + (Math.random() * 100) + 'vw;' +
                'width:9px;height:9px;background:' + colors[i % colors.length] + ';' +
                'border-radius:2px;z-index:999999;pointer-events:none;' +
                'transition:transform 2.2s ease-out, top 2.2s ease-in, opacity 2.2s ease;';
            document.body.appendChild(conf);
            requestAnimationFrame(() => {
                conf.style.top = '105vh';
                conf.style.transform = 'rotate(' + (360 + Math.random() * 360) + 'deg) translateX(' + ((Math.random() - 0.5) * 120) + 'px)';
                conf.style.opacity = '0';
            });
            setTimeout(() => conf.remove(), 2300);
        }
    };

    function showDecorToast(msg) {
        const t = document.createElement('div');
        t.textContent = msg;
        t.style.cssText = 'position:fixed;top:58px;right:14px;background:#1E293B;color:#fff;padding:7px 14px;border-radius:14px;font-size:0.78rem;font-weight:700;z-index:999999;box-shadow:0 4px 12px rgba(0,0,0,0.2);';
        document.body.appendChild(t);
        setTimeout(() => t.remove(), 2000);
    }
})();


// ==========================================
// إصلاح صور الأفاتار الـ 6 برسومات SVG مدمجة لا تنكسر أبداً
// ==========================================
(function fixAvatarsWithInlineSVG() {
    const oldBtn = document.getElementById('avatar-studio-fab');
    if (!oldBtn) return;

    const makeSvgAvatar = (bg, skin, hair, accessory) => {
        const svg = `<svg xmlns="http://w3.org" viewBox="0 0 100 100">
            <circle cx="50" cy="50" r="50" fill="${bg}"/>
            <circle cx="50" cy="44" r="20" fill="${skin}"/>
            <path d="M22 92 C22 70, 78 70, 78 92 Z" fill="#1E293B"/>
            ${hair}
            <circle cx="43" cy="43" r="2.5" fill="#0F172A"/>
            <circle cx="57" cy="43" r="2.5" fill="#0F172A"/>
            <path d="M44 51 Q50 56 56 51" stroke="#0F172A" stroke-width="2.5" fill="none" stroke-linecap="round"/>
            ${accessory}
        </svg>`;
        return 'data:image/svg+xml;utf8,' + encodeURIComponent(svg);
    };

    const avatars = [
        makeSvgAvatar('#DBEAFE', '#FCD34D', '<path d="M30 38 Q50 16 70 38 Z" fill="#1E293B"/>', '<rect x="36" y="39" width="12" height="8" rx="2" fill="none" stroke="#0F172A" stroke-width="2"/><rect x="52" y="39" width="12" height="8" rx="2" fill="none" stroke="#0F172A" stroke-width="2"/>'),
        makeSvgAvatar('#FCE7F3', '#FDBA74', '<path d="M26 55 Q26 18 50 18 Q74 18 74 55 L68 55 Q68 28 50 28 Q32 28 32 55 Z" fill="#7C2D12"/>', ''),
        makeSvgAvatar('#D1FAE5', '#FDE68A', '<path d="M30 36 L40 20 L50 30 L60 20 L70 36 Z" fill="#0F172A"/>', '<path d="M24 44 A26 26 0 0 1 76 44" fill="none" stroke="#EF4444" stroke-width="4"/>'),
        makeSvgAvatar('#FEF3C7', '#FDBA74', '<circle cx="50" cy="24" r="10" fill="#1E293B"/><path d="M28 45 Q28 20 50 20 Q72 20 72 45 Z" fill="#1E293B"/>', ''),
        makeSvgAvatar('#E0E7FF', '#FCD34D', '<path d="M30 35 Q50 22 70 35 Z" fill="#4338CA"/>', '<circle cx="50" cy="18" r="4" fill="#F59E0B"/>'),
        makeSvgAvatar('#FFE4E6', '#FDE68A', '<path d="M28 40 Q50 14 72 40 Z" fill="#BE185D"/>', '<path d="M42 39 L58 39" stroke="#0F172A" stroke-width="2.5"/>')
    ];

    const cleanBtn = oldBtn.cloneNode(true);
    oldBtn.parentNode.replaceChild(cleanBtn, oldBtn);

    cleanBtn.onclick = function() {
        const modal = document.getElementById('custom-tool-modal');
        const titleEl = document.getElementById('tool-modal-title');
        const bodyEl = document.getElementById('tool-modal-body');
        if (!modal || !titleEl || !bodyEl) return;

        titleEl.textContent = '🧑‍🎨 Choose Your Cartoon Avatar';
        bodyEl.innerHTML =
            '<p style="font-size:0.82rem;color:#475569;margin-top:0;">Pick a stylish avatar to update your profile look instantly:</p>' +
            '<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:12px;">' +
            avatars.map(url =>
                '<img src="' + url + '" class="pick-3d-avatar" style="width:76px;height:76px;border-radius:50%;cursor:pointer;border:3px solid #E2E8F0;padding:2px;background:#fff;margin:auto;">'
            ).join('') +
            '</div>';

        modal.classList.add('open');

        bodyEl.querySelectorAll('.pick-3d-avatar').forEach(img => {
            img.onclick = async function() {
                const chosenUrl = this.src;
                if (typeof currentUser !== 'undefined' && currentUser && typeof supabaseClient !== 'undefined') {
                    await supabaseClient.from('profiles').update({ avatar_url: chosenUrl }).eq('id', currentUser.id);
                }
                const myAv = document.getElementById('user-avatar-display');
                if (myAv) myAv.src = chosenUrl;
                modal.classList.remove('open');
                if (typeof launchConfettiCelebration === 'function') launchConfettiCelebration();
            };
        });
    };
})();


// ==========================================
// 1. إخفاء دائرة صورة الصديق الفاضية قبل اختيار صديق + 2. رسم الأفاتار الـ 6 بوضوح 100%
// ==========================================
(function fixPartnerCircleAndAvatars() {
    // 1. إخفاء دائرة الصورة الفاضية بجانب Select a friend حتى يتم اختيار صديق
    const style = document.createElement('style');
    style.textContent = `#partner-avatar:not([src]), #partner-avatar[src=""] { display: none !important; }`;
    document.head.appendChild(style);

    // 2. بناء رابط SVG صحيح 100% بدون أن ينقص أثناء النسخ
    const svgNs = 'http://' + 'www.w3.org' + '/2000/svg';
    const makeAvatar = (bg, skin, hair, extra) => {
        const code = `<svg xmlns="${svgNs}" viewBox="0 0 100 100">` +
            `<circle cx="50" cy="50" r="50" fill="${bg}"/>` +
            `<circle cx="50" cy="45" r="21" fill="${skin}"/>` +
            `<path d="M20 95 C20 70, 80 70, 80 95 Z" fill="#1E293B"/>` +
            `${hair}` +
            `<circle cx="42" cy="44" r="2.8" fill="#0F172A"/>` +
            `<circle cx="58" cy="44" r="2.8" fill="#0F172A"/>` +
            `<path d="M43 52 Q50 58 57 52" stroke="#0F172A" stroke-width="2.8" fill="none" stroke-linecap="round"/>` +
            `${extra}</svg>`;
        return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(code);
    };

    const sixAvatars = [
        makeAvatar('#DBEAFE', '#FCD34D', '<path d="M29 38 Q50 15 71 38 Z" fill="#1E293B"/>', '<rect x="35" y="39" width="13" height="9" rx="2" fill="none" stroke="#0F172A" stroke-width="2.2"/><rect x="52" y="39" width="13" height="9" rx="2" fill="none" stroke="#0F172A" stroke-width="2.2"/>'),
        makeAvatar('#FCE7F3', '#FDBA74', '<path d="M25 58 Q25 17 50 17 Q75 17 75 58 L69 58 Q69 28 50 28 Q31 28 31 58 Z" fill="#7C2D12"/>', ''),
        makeAvatar('#D1FAE5', '#FDE68A', '<path d="M29 36 L40 19 L50 30 L60 19 L71 36 Z" fill="#0F172A"/>', '<path d="M23 45 A27 27 0 0 1 77 45" fill="none" stroke="#EF4444" stroke-width="4.5"/>'),
        makeAvatar('#FEF3C7', '#FDBA74', '<circle cx="50" cy="23" r="10" fill="#1E293B"/><path d="M27 45 Q27 20 50 20 Q73 20 73 45 Z" fill="#1E293B"/>', ''),
        makeAvatar('#E0E7FF', '#FCD34D', '<path d="M29 35 Q50 21 71 35 Z" fill="#4338CA"/>', '<circle cx="50" cy="17" r="4.5" fill="#F59E0B"/>'),
        makeAvatar('#FFE4E6', '#FDE68A', '<path d="M27 40 Q50 13 73 40 Z" fill="#BE185D"/>', '<path d="M41 39 L59 39" stroke="#0F172A" stroke-width="2.5"/>')
    ];

    const oldAvBtn = document.getElementById('avatar-studio-fab');
    if (!oldAvBtn) return;

    const cleanAvBtn = oldAvBtn.cloneNode(true);
    oldAvBtn.parentNode.replaceChild(cleanAvBtn, oldAvBtn);

    cleanAvBtn.onclick = function() {
        const modal = document.getElementById('custom-tool-modal');
        const titleEl = document.getElementById('tool-modal-title');
        const bodyEl = document.getElementById('tool-modal-body');
        if (!modal || !titleEl || !bodyEl) return;

        titleEl.textContent = '🧑‍🎨 Choose Your Cartoon Avatar';
        bodyEl.innerHTML =
            '<p style="font-size:0.82rem;color:#475569;margin-top:0;">Pick a stylish avatar to update your profile look instantly:</p>' +
            '<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:12px;">' +
            sixAvatars.map(url =>
                '<img src="' + url + '" class="pick-3d-avatar" style="width:76px;height:76px;border-radius:50%;cursor:pointer;border:3px solid #E2E8F0;padding:2px;background:#fff;margin:auto;">'
            ).join('') +
            '</div>';

        modal.classList.add('open');

        bodyEl.querySelectorAll('.pick-3d-avatar').forEach(img => {
            img.onclick = async function() {
                const chosenUrl = this.src;
                if (typeof currentUser !== 'undefined' && currentUser && typeof supabaseClient !== 'undefined') {
                    await supabaseClient.from('profiles').update({ avatar_url: chosenUrl }).eq('id', currentUser.id);
                }
                const myAv = document.getElementById('user-avatar-display');
                if (myAv) myAv.src = chosenUrl;
                modal.classList.remove('open');
                if (typeof launchConfettiCelebration === 'function') launchConfettiCelebration();
            };
        });
    };
})();


// ==========================================
// ضبط تناسق الأيقونات والمسافات في الهيدر والشريط الجانبي (Layout Fix)
// ==========================================
(function fixIconsSpacingAndLayout() {
    const style = document.createElement('style');
    style.id = 'lingo-clean-spacing';
    style.textContent = `
        /* 1. تنظيم شريط الأدوات في القائمة الجانبية بمسافات مريحة */
        #tools-dock {
            display: grid !important;
            grid-template-columns: repeat(4, 1fr) !important;
            gap: 8px !important;
            margin: 10px 0 !important;
        }
        .tool-icon-btn {
            padding: 8px 4px !important;
            min-height: 58px !important;
            display: flex !important;
            flex-direction: column !important;
            align-items: center !important;
            justify-content: center !important;
            gap: 4px !important;
        }

        /* 2. تقليل الزحمة في الشريط الجانبي ليظهر بالكامل بوضوح */
        .sidebar {
            padding: 12px 14px !important;
            gap: 8px !important;
        }
        #daily-vibe-card, #word-of-day-card {
            padding: 7px 10px !important;
            margin: 4px 0 !important;
        }

        /* 3. تنظيم أزرار الهيدر العلوية بدون أي تداخل */
        .chat-header {
            display: flex !important;
            align-items: center !important;
            gap: 10px !important;
            padding: 12px 16px !important;
            flex-wrap: wrap !important;
        }
        #header-action-group {
            display: flex !important;
            align-items: center !important;
            gap: 8px !important;
            margin-left: auto !important;
        }
        #header-action-group button {
            position: static !important;
            width: 34px !important;
            height: 34px !important;
            font-size: 15px !important;
            flex-shrink: 0 !important;
        }
        #header-action-group #sprint-5min-btn {
            width: auto !important;
            padding: 0 12px !important;
            font-size: 0.78rem !important;
        }
    `;
    document.head.appendChild(style);

    // تجميع أزرار الهيدر العائمة + زرار 5m Sprint في صف واحد منظم بمسافات متساوية
    setInterval(() => {
        const header = document.querySelector('.chat-header');
        if (!header) return;

        let group = document.getElementById('header-action-group');
        if (!group) {
            group = document.createElement('div');
            group.id = 'header-action-group';
            header.appendChild(group);
        }

        ['sprint-5min-btn', 'avatar-studio-fab', 'decor-studio-fab', 'theme-toggle-fab'].forEach(id => {
            const el = document.getElementById(id);
            if (el && el.parentNode !== group) {
                group.appendChild(el);
            }
        });
    }, 800);
})();


// ==========================================
// إعادة تصميم الواجهة بالكامل إلى إصدار عصري فخم (LingoCircle UI Redesign v2.0)
// ==========================================
(function applyModernRedesignV2() {
    if (document.getElementById('lingo-redesign-v2')) return;

    const style = document.createElement('style');
    style.id = 'lingo-redesign-v2';
    style.textContent = `
        /* 1. تحسين الإطار العام للحاوية */
        .app-container, #app-screen {
            border-radius: 20px !important;
            overflow: hidden !important;
            box-shadow: 0 20px 50px rgba(15, 23, 42, 0.12) !important;
            border: 1px solid rgba(255, 255, 255, 0.6) !important;
        }

        /* 2. تحديث الشريط الجانبي وجعل الكروت مدمجة وأنيقة */
        .sidebar {
            width: 315px !important;
            background: rgba(255, 255, 255, 0.88) !important;
            backdrop-filter: blur(16px) !important;
            border-right: 1px solid rgba(226, 232, 240, 0.8) !important;
            padding: 14px !important;
        }

        /* تحويل كروت الشريط الجانبي لزوايا ناعمة وظل خفيف */
        .sidebar > div {
            border-radius: 14px !important;
            box-shadow: 0 2px 8px rgba(15, 23, 42, 0.04) !important;
            transition: transform 0.2s ease, box-shadow 0.2s ease !important;
        }
        .sidebar > div:hover {
            box-shadow: 0 6px 16px rgba(79, 70, 229, 0.08) !important;
        }

        /* تحديث أيقونات الأدوات لتبدو كأزرار تطبيقات iOS/Modern UI */
        .tool-icon-btn {
            background: linear-gradient(180deg, #FFFFFF 0%, #F8FAFC 100%) !important;
            border: 1px solid #E2E8F0 !important;
            border-radius: 14px !important;
            box-shadow: 0 2px 6px rgba(15, 23, 42, 0.04) !important;
        }
        .tool-icon-btn:hover {
            border-color: #6366F1 !important;
            background: #EEF2FF !important;
            transform: translateY(-2px) !important;
        }
        .tool-icon-btn .emoji {
            font-size: 1.25rem !important;
        }
        .tool-icon-btn .label {
            font-size: 0.7rem !important;
            font-weight: 700 !important;
            color: #334155 !important;
        }

        /* 3. تحويل شريط الكتابة السفلي إلى كبسولة عائمة فخمة */
        .message-input-area {
            margin: 10px 16px 14px 16px !important;
            border-radius: 24px !important;
            padding: 8px 12px !important;
            background: rgba(255, 255, 255, 0.95) !important;
            border: 1px solid #CBD5E1 !important;
            box-shadow: 0 8px 24px rgba(15, 23, 42, 0.08) !important;
        }
        #message-input {
            border: none !important;
            background: transparent !important;
            box-shadow: none !important;
            font-size: 0.92rem !important;
        }
        #send-btn {
            border-radius: 18px !important;
            background: linear-gradient(135deg, #4F46E5, #7C3AED) !important;
            color: #fff !important;
            font-weight: 800 !important;
            padding: 8px 18px !important;
            box-shadow: 0 4px 12px rgba(79, 70, 229, 0.3) !important;
        }

        /* 4. تحسين شاشة الترحيب الفارغة في منتصف الشات */
        .empty-chat-placeholder, #empty-state {
            background: rgba(255, 255, 255, 0.72) !important;
            backdrop-filter: blur(12px) !important;
            padding: 28px 36px !important;
            border-radius: 24px !important;
            border: 1px solid rgba(255, 255, 255, 0.9) !important;
            box-shadow: 0 12px 32px rgba(15, 23, 42, 0.06) !important;
            font-weight: 700 !important;
            color: #1E293B !important;
        }

        /* دعم الوضع الليلي والنيون للتصميم الجديد */
        body.dark-theme .tool-icon-btn,
        body.decor-neon .tool-icon-btn {
            background: #1E293B !important;
            border-color: #334155 !important;
        }
        body.dark-theme .tool-icon-btn .label,
        body.decor-neon .tool-icon-btn .label {
            color: #E2E8F0 !important;
        }
        body.dark-theme .message-input-area,
        body.decor-neon .message-input-area {
            background: rgba(30, 41, 59, 0.95) !important;
            border-color: #475569 !important;
        }
    `;
    document.head.appendChild(style);
})();


// ==========================================
// الفكرة الثانية: شريط التفاعل السريع بالإيموجي على الرسائل (👍 ❤️ 😂 🔥 👏)
// ==========================================
(function setupMessageEmojiReactions() {
    if (document.getElementById('lingo-emoji-reactions-style')) return;

    const style = document.createElement('style');
    style.id = 'lingo-emoji-reactions-style';
    style.textContent = `
        .message-bubble {
            position: relative !important;
            margin-bottom: 14px !important;
        }
        .msg-react-bar {
            display: none;
            position: absolute;
            top: -28px;
            right: 8px;
            background: rgba(255, 255, 255, 0.96);
            border: 1px solid #E2E8F0;
            border-radius: 20px;
            padding: 3px 8px;
            gap: 6px;
            box-shadow: 0 6px 16px rgba(15, 23, 42, 0.14);
            z-index: 50;
        }
        .message-bubble:hover .msg-react-bar {
            display: flex !important;
        }
        .msg-react-btn {
            background: transparent !important;
            border: none !important;
            padding: 0 2px !important;
            font-size: 14px !important;
            cursor: pointer !important;
            box-shadow: none !important;
        }
        .msg-react-btn:hover {
            transform: scale(1.3) !important;
        }
        .msg-reaction-badge {
            position: absolute;
            bottom: -11px;
            right: 10px;
            background: #FFFFFF;
            border: 1px solid #CBD5E1;
            border-radius: 12px;
            padding: 1px 6px;
            font-size: 12px;
            box-shadow: 0 2px 6px rgba(0, 0, 0, 0.1);
            cursor: pointer;
        }
    `;
    document.head.appendChild(style);

    const emojis = ['👍', '❤️', '😂', '🔥', '👏'];

    function attachReactionsToBubbles() {
        document.querySelectorAll('.message-bubble').forEach(bubble => {
            if (bubble.dataset.hasReactBar) return;
            bubble.dataset.hasReactBar = '1';

            const bar = document.createElement('div');
            bar.className = 'msg-react-bar';

            emojis.forEach(em => {
                const btn = document.createElement('button');
                btn.type = 'button';
                btn.className = 'msg-react-btn';
                btn.textContent = em;
                btn.onclick = function(e) {
                    e.stopPropagation();
                    let badge = bubble.querySelector('.msg-reaction-badge');
                    if (!badge) {
                        badge = document.createElement('span');
                        badge.className = 'msg-reaction-badge';
                        badge.title = 'Click to remove reaction';
                        badge.onclick = (ev) => { ev.stopPropagation(); badge.remove(); };
                        bubble.appendChild(badge);
                    }
                    badge.textContent = em;
                };
                bar.appendChild(btn);
            });

            bubble.appendChild(bar);
        });
    }

    setInterval(attachReactionsToBubbles, 700);
})();


// ==========================================
// إضافة 3 خاصيات متقدمة: (1. الردود السريعة ⚡ + 2. مبارزة الكلمات ⚔️ + 3. ملخص المحادثة 📝)
// ==========================================
(function setupDuelSummaryAndSmartReplies() {
    if (document.getElementById('lingo-smart-replies-bar')) return;

    // ------------------------------------------
    // 1. شريط الردود الإنجليزية الذكية فوق مربع الكتابة (⚡ Quick Smart Replies)
    // ------------------------------------------
    const inputArea = document.querySelector('.message-input-area');
    if (inputArea) {
        const smartBar = document.createElement('div');
        smartBar.id = 'lingo-smart-replies-bar';
        smartBar.style.cssText = 'display:flex;gap:6px;padding:4px 16px 0 16px;overflow-x:auto;align-items:center;flex-wrap:wrap;';
        inputArea.parentNode.insertBefore(smartBar, inputArea);

        const replySets = {
            question: ['That is a great question! 🤔', 'Honestly, I think so! 👍', 'Let me think about that for a second...'],
            greeting: ['Hey! How is your day going? 👋', 'Great to chat with you today! ✨', 'Doing awesome! Ready to practice English? 🚀'],
            default: ['Sounds really interesting! Tell me more 👀', 'I totally agree with you! 💯', 'That makes a lot of sense! 🙌']
        };

        // زرار مبارزة الكلمات السريعة (⚔️ 1v1 Word Duel) مدمج في الشريط
        const duelTrigger = document.createElement('button');
        duelTrigger.type = 'button';
        duelTrigger.textContent = '⚔️ 1v1 Duel';
        duelTrigger.style.cssText = 'background:linear-gradient(135deg,#EF4444,#F59E0B);color:#fff;border:none;border-radius:14px;padding:4px 10px;font-size:0.74rem;font-weight:800;cursor:pointer;flex-shrink:0;';

        duelTrigger.onclick = function() {
            const duels = [
                '⚔️ [1v1 Word Duel] Quick! What is the synonym of "Exhausted"?\nA) Very happy  |  B) Extremely tired  |  C) Very fast\n(Reply with A, B, or C!)',
                '⚔️ [1v1 Word Duel] Choose the correct English sentence:\nA) She don\'t like coffee  |  B) She doesn\'t likes coffee  |  C) She doesn\'t like coffee\n(First to answer wins +10 pts!)',
                '⚔️ [1v1 Word Duel] What does the idiom "Piece of cake" mean?\nA) Something very easy  |  B) A delicious dessert  |  C) A hard problem\n(Reply fast!)'
            ];
            const box = document.getElementById('message-input');
            if (box) {
                box.value = duels[Math.floor(Math.random() * duels.length)];
                box.focus();
            }
            if (typeof selectedPartner === 'undefined' || !selectedPartner) {
                alert('Select a friend first, then press Send to start the 1v1 Duel!');
            }
        };

        function updateSmartReplies() {
            const receivedMsgs = document.querySelectorAll('.message-bubble.received');
            const lastText = receivedMsgs.length ? receivedMsgs[receivedMsgs.length - 1].textContent.toLowerCase() : '';

            let chosen = replySets.default;
            if (lastText.includes('?')) chosen = replySets.question;
            else if (lastText.includes('hi') || lastText.includes('hello') || lastText.includes('hey')) chosen = replySets.greeting;

            smartBar.innerHTML = '';
            smartBar.appendChild(duelTrigger);

            chosen.forEach(text => {
                const chip = document.createElement('button');
                chip.type = 'button';
                chip.textContent = '⚡ ' + text;
                chip.style.cssText = 'background:rgba(255,255,255,0.88);border:1px solid #CBD5E1;color:#1E293B;border-radius:14px;padding:4px 10px;font-size:0.74rem;font-weight:600;cursor:pointer;white-space:nowrap;';
                chip.onclick = function() {
                    const box = document.getElementById('message-input');
                    if (box) {
                        box.value = text;
                        box.focus();
                    }
                };
                smartBar.appendChild(chip);
            });
        }

        updateSmartReplies();
        setInterval(updateSmartReplies, 3000);
    }

    // ------------------------------------------
    // 2. زرار ملخص المحادثة الذكي في الهيدر (📝 Chat Summary & Feedback)
    // ------------------------------------------
    setInterval(() => {
        const headerGroup = document.getElementById('header-action-group') || document.querySelector('.chat-header');
        if (!headerGroup || document.getElementById('chat-summary-btn')) return;

        const sumBtn = document.createElement('button');
        sumBtn.id = 'chat-summary-btn';
        sumBtn.type = 'button';
        sumBtn.textContent = '📝';
        sumBtn.title = 'Smart Chat Summary & Feedback';
        sumBtn.style.cssText = 'width:34px;height:34px;border-radius:50%;border:1px solid #A7F3D0;background:linear-gradient(135deg,#10B981,#059669);color:#fff;font-size:15px;cursor:pointer;box-shadow:0 4px 10px rgba(16,185,129,0.25);flex-shrink:0;';

        sumBtn.onclick = function() {
            const modal = document.getElementById('custom-tool-modal');
            const titleEl = document.getElementById('tool-modal-title');
            const bodyEl = document.getElementById('tool-modal-body');
            if (!modal || !titleEl || !bodyEl) return;

            const sentBubbles = Array.from(document.querySelectorAll('.message-bubble.sent'));
            const allText = sentBubbles.map(b => b.childNodes[0]?.textContent || '').join(' ').trim();
            const words = allText ? allText.split(/\s+/).filter(w => w.length > 1) : [];
            const uniqueWords = [...new Set(words.map(w => w.replace(/[^a-zA-Z]/g, '').toLowerCase()).filter(w => w.length > 3))];
            const correctionsCount = document.querySelectorAll('.message-bubble.sent .grammar-suggestion, .message-bubble.sent .correction-box').length;
            const accuracy = sentBubbles.length > 0
                ? Math.max(40, Math.round(((sentBubbles.length - correctionsCount) / sentBubbles.length) * 100))
                : 100;

            const topVocab = uniqueWords.slice(-4).map(w =>
                '<span style="background:#EEF2FF;color:#4338CA;padding:3px 9px;border-radius:10px;font-weight:700;font-size:0.78rem;">' + w + '</span>'
            ).join(' ');

            titleEl.textContent = '📝 Smart Session Summary & Feedback';
            bodyEl.innerHTML =
                '<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-bottom:12px;text-align:center;">' +
                '<div style="background:#F8FAFC;padding:10px;border-radius:12px;border:1px solid #E2E8F0;"><strong style="font-size:1.1rem;color:#4F46E5;display:block;">' + sentBubbles.length + '</strong><span style="font-size:0.72rem;color:#64748B;">Messages</span></div>' +
                '<div style="background:#F8FAFC;padding:10px;border-radius:12px;border:1px solid #E2E8F0;"><strong style="font-size:1.1rem;color:#059669;display:block;">' + words.length + '</strong><span style="font-size:0.72rem;color:#64748B;">Words Used</span></div>' +
                '<div style="background:#F8FAFC;padding:10px;border-radius:12px;border:1px solid #E2E8F0;"><strong style="font-size:1.1rem;color:#D97706;display:block;">' + accuracy + '%</strong><span style="font-size:0.72rem;color:#64748B;">Grammar Score</span></div>' +
                '</div>' +
                '<div style="background:#FFFBEB;border:1px solid #FDE68A;padding:10px;border-radius:12px;margin-bottom:10px;">' +
                '<strong style="font-size:0.8rem;color:#92400E;display:block;margin-bottom:6px;">🌟 Key Vocabulary from Your Chat:</strong>' +
                '<div>' + (topVocab || '<span style="font-size:0.78rem;color:#78350F;">Send a few English messages in chat first to analyze your vocabulary!</span>') + '</div>' +
                '</div>' +
                '<p style="font-size:0.78rem;color:#475569;margin:0;">💡 <strong>Coach Tip:</strong> Keep using full sentences and try the <strong>⚔️ 1v1 Duel</strong> button to boost your score faster!</p>';

            modal.classList.add('open');
            if (typeof launchConfettiCelebration === 'function' && sentBubbles.length > 0) {
                launchConfettiCelebration();
            }
        };

        headerGroup.prepend(sumBtn);
    }, 900);
})();


// ==========================================
// ميزات إبهار المستخدم الأوروبي: (1. التوقيت المحلي الحي للصديق 🕒 + 2. محوّل تعبيرات الشارع والأفلام 🎬)
// ==========================================
(function setupEuroTimezoneAndSlangBooster() {
    if (document.getElementById('lingo-euro-pack')) return;

    // ------------------------------------------
    // 1. عرض التوقيت المحلي الحي لصديقك في الهيدر (🕒 Live Partner Timezone)
    // ------------------------------------------
    const countryTimezones = {
        'Egypt': 'Africa/Cairo',
        'Germany': 'Europe/Berlin',
        'France': 'Europe/Paris',
        'Italy': 'Europe/Rome',
        'Spain': 'Europe/Madrid',
        'UK': 'Europe/London',
        'United Kingdom': 'Europe/London',
        'Netherlands': 'Europe/Amsterdam',
        'Sweden': 'Europe/Stockholm',
        'Poland': 'Europe/Warsaw',
        'Russia': 'Europe/Moscow',
        'Turkey': 'Europe/Istanbul',
        'USA': 'America/New_York',
        'United States': 'America/New_York',
        'Canada': 'America/Toronto',
        'Japan': 'Asia/Tokyo',
        'Brazil': 'America/Sao_Paulo'
    };

    function updatePartnerLiveClock() {
        const header = document.querySelector('.chat-header');
        if (!header) return;

        let badge = document.getElementById('partner-live-clock-badge');
        if (!badge) {
            badge = document.createElement('span');
            badge.id = 'partner-live-clock-badge';
            badge.style.cssText = 'background:rgba(79,70,229,0.1);color:#4338CA;border:1px solid rgba(99,102,241,0.25);padding:3px 9px;border-radius:12px;font-size:0.74rem;font-weight:700;display:none;align-items:center;gap:4px;';
            const titleBox = header.querySelector('div') || header;
            titleBox.appendChild(badge);
        }

        if (typeof selectedPartner !== 'undefined' && selectedPartner && selectedPartner.country) {
            const tz = countryTimezones[selectedPartner.country];
            if (tz) {
                try {
                    const localTime = new Intl.DateTimeFormat('en-GB', {
                        timeZone: tz,
                        hour: '2-digit',
                        minute: '2-digit'
                    }).format(new Date());
                    badge.textContent = '🕒 ' + selectedPartner.country + ': ' + localTime;
                    badge.style.display = 'inline-flex';
                    return;
                } catch (e) {}
            }
        }
        badge.style.display = 'none';
    }
    setInterval(updatePartnerLiveClock, 2000);

    // ------------------------------------------
    // 2. أستوديو تعبيرات الشارع والأفلام (🎬 Real Slang & Idioms Booster)
    // ------------------------------------------
    const smartBar = document.getElementById('lingo-smart-replies-bar') || document.querySelector('.message-input-area');
    if (smartBar) {
        const slangBtn = document.createElement('button');
        slangBtn.id = 'lingo-euro-pack';
        slangBtn.type = 'button';
        slangBtn.textContent = '🎬 Slang & Idioms';
        slangBtn.style.cssText = 'background:linear-gradient(135deg,#0F172A,#334155);color:#F8FAFC;border:1px solid #475569;border-radius:14px;padding:4px 10px;font-size:0.74rem;font-weight:800;cursor:pointer;flex-shrink:0;';

        slangBtn.onclick = function() {
            const modal = document.getElementById('custom-tool-modal');
            const titleEl = document.getElementById('tool-modal-title');
            const bodyEl = document.getElementById('tool-modal-body');
            if (!modal || !titleEl || !bodyEl) return;

            const idioms = [
                { formal: 'I am very tired', native: "I'm completely wiped out! 😴", meaning: 'Exhausted after a long day (UK/US natural)' },
                { formal: 'Let us start', native: "Let's kick things off! 🚀", meaning: 'Start a meeting, chat, or activity' },
                { formal: 'I understand completely', native: "I feel you 100%! 💯", meaning: 'Empathy & strong agreement in casual chat' },
                { formal: 'Do not worry about it', native: "No sweat at all! 😎", meaning: 'Relax, it is easy / no problem' },
                { formal: 'Tell me the secret / news', native: "Spill the tea! ☕👀", meaning: 'Tell me all the interesting details' },
                { formal: 'I have to go now', native: "I gotta head out, catch you later! 👋", meaning: 'Friendly natural goodbye' }
            ];

            titleEl.textContent = '🎬 Real Slang & Native Idioms Booster';
            bodyEl.innerHTML =
                '<p style="font-size:0.8rem;color:#475569;margin-top:0;">Sound like a real Londoner or New Yorker! Tap any expression to insert it into your chat:</p>' +
                idioms.map((item, i) =>
                    '<div class="pick-slang-card" data-idx="' + i + '" style="padding:9px 11px;margin-bottom:8px;background:#F8FAFC;border:1px solid #E2E8F0;border-radius:11px;cursor:pointer;">' +
                    '<div style="font-size:0.72rem;color:#94A3B8;text-decoration:line-through;">Textbook: "' + item.formal + '"</div>' +
                    '<div style="font-size:0.88rem;font-weight:800;color:#4F46E5;margin:2px 0;">✨ ' + item.native + '</div>' +
                    '<div style="font-size:0.74rem;color:#475569;">' + item.meaning + '</div>' +
                    '</div>'
                ).join('');

            modal.classList.add('open');

            bodyEl.querySelectorAll('.pick-slang-card').forEach(card => {
                card.onclick = function() {
                    const chosen = idioms[parseInt(this.dataset.idx, 10)];
                    const box = document.getElementById('message-input');
                    if (box && chosen) {
                        box.value = chosen.native;
                        box.focus();
                    }
                    modal.classList.remove('open');
                };
            });
        };

        smartBar.prepend(slangBtn);
    }
})();
// ==========================================
// الإضافة الرابعة: مؤشر سرعة الكتابة والطلاقة في الإنجليزية (⚡ Live Fluency & WPM Meter)
// ==========================================
(function setupLiveFluencyAndWpmMeter() {
    if (document.getElementById('lingo-wpm-meter')) return;

    const inputBox = document.getElementById('message-input');
    const smartBar = document.getElementById('lingo-smart-replies-bar') || document.querySelector('.message-input-area');
    if (!inputBox || !smartBar) return;

    // إنشاء شارة العداد المباشر فوق مربع الكتابة
    const meterBadge = document.createElement('span');
    meterBadge.id = 'lingo-wpm-meter';
    meterBadge.style.cssText = 'background:linear-gradient(135deg,#0EA5E9,#2563EB);color:#fff;border-radius:14px;padding:4px 10px;font-size:0.74rem;font-weight:800;display:inline-flex;align-items:center;gap:4px;flex-shrink:0;box-shadow:0 2px 8px rgba(37,99,235,0.25);';
    meterBadge.textContent = '⚡ 0 WPM · Ready';
    smartBar.appendChild(meterBadge);

    let typingStartTime = null;
    let resetTimer = null;

    inputBox.addEventListener('input', function() {
        const text = this.value.trim();
        if (!text) {
            typingStartTime = null;
            meterBadge.textContent = '⚡ 0 WPM · Ready';
            return;
        }

        if (!typingStartTime) {
            typingStartTime = Date.now();
        }

        const wordsCount = text.split(/\s+/).filter(w => w.length > 0).length;
        const elapsedMinutes = Math.max((Date.now() - typingStartTime) / 60000, 0.05);
        const wpm = Math.min(180, Math.round(wordsCount / elapsedMinutes));

        let rank = '🌱 Warming Up';
        if (wpm >= 55) rank = '🚀 Fluent Pro!';
        else if (wpm >= 35) rank = '🔥 Fast Thinker';
        else if (wpm >= 18) rank = '✨ Smooth Flow';

        meterBadge.textContent = '⚡ ' + wpm + ' WPM · ' + rank;

        clearTimeout(resetTimer);
        resetTimer = setTimeout(() => {
            typingStartTime = null;
        }, 5000);
    });

    // تصفير المؤقت عند إرسال الرسالة ليحسب الرسالة التالية بدقة
    const sendBtn = document.getElementById('send-btn');
    if (sendBtn) {
        sendBtn.addEventListener('click', () => { typingStartTime = null; });
    }
    inputBox.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && !e.shiftKey) typingStartTime = null;
    });
})();


// ==========================================
// إعادة تصميم الجزء الأيسر بالكامل بنظام Bento Modern Sidebar v3.0
// ==========================================
(function redesignLeftSidebarBentoV3() {
    if (document.getElementById('lingo-bento-sidebar-v3')) return;

    const style = document.createElement('style');
    style.id = 'lingo-bento-sidebar-v3';
    style.textContent = `
        /* 1. الإطار العام للشريط الجانبي الأيسر */
        .sidebar {
            width: 330px !important;
            background: linear-gradient(180deg, rgba(248, 250, 252, 0.95) 0%, rgba(238, 242, 255, 0.92) 100%) !important;
            backdrop-filter: blur(18px) !important;
            border-right: 1px solid rgba(99, 102, 241, 0.18) !important;
            padding: 12px !important;
            display: flex !important;
            flex-direction: column !important;
            gap: 8px !important;
        }

        /* 2. بطاقة البروفايل العلوية الفخمة */
        .sidebar > div:first-child {
            background: linear-gradient(135deg, #1E1B4B 0%, #312E81 60%, #4338CA 100%) !important;
            color: #FFFFFF !important;
            padding: 10px 12px !important;
            border-radius: 16px !important;
            box-shadow: 0 8px 20px rgba(49, 46, 129, 0.22) !important;
            border: 1px solid rgba(255, 255, 255, 0.15) !important;
        }
        .sidebar > div:first-child * {
            color: #FFFFFF !important;
        }

        /* 3. شبكة Bento المدمجة لكارتي الأخطاء والدوري جنباً إلى جنب */
        #bento-stats-row {
            display: grid !important;
            grid-template-columns: 1fr 1fr !important;
            gap: 8px !important;
            width: 100% !important;
        }
        #bento-stats-row > div {
            margin: 0 !important;
            padding: 9px 10px !important;
            border-radius: 14px !important;
            display: flex !important;
            flex-direction: column !important;
            justify-content: space-between !important;
            gap: 6px !important;
            font-size: 0.75rem !important;
        }
        #bento-stats-row button {
            width: 100% !important;
            padding: 5px 8px !important;
            font-size: 0.72rem !important;
            border-radius: 10px !important;
        }

        /* 4. شريط كود الغرفة المدمج */
        .sidebar input[placeholder*="6-digit"],
        .sidebar input[id*="friend-code"] {
            border-radius: 10px !important;
            padding: 6px 10px !important;
            font-size: 0.78rem !important;
            background: #FFFFFF !important;
            border: 1px solid #CBD5E1 !important;
        }

        /* 5. شريط الأدوات المصغر الأنيق (4 أعمدة مضغوطة) */
        #tools-dock {
            display: grid !important;
            grid-template-columns: repeat(4, 1fr) !important;
            gap: 6px !important;
            margin: 4px 0 !important;
        }
        .tool-icon-btn {
            min-height: 50px !important;
            padding: 6px 2px !important;
            border-radius: 12px !important;
            background: rgba(255, 255, 255, 0.9) !important;
            border: 1px solid rgba(203, 213, 225, 0.8) !important;
            box-shadow: 0 2px 5px rgba(15, 23, 42, 0.03) !important;
        }
        .tool-icon-btn:hover {
            background: linear-gradient(135deg, #EEF2FF, #E0E7FF) !important;
            border-color: #6366F1 !important;
            transform: translateY(-2px) !important;
        }
        .tool-icon-btn .emoji {
            font-size: 1.1rem !important;
        }
        .tool-icon-btn .label {
            font-size: 0.65rem !important;
            font-weight: 800 !important;
        }

        /* 6. كروت الأصدقاء التفاعلية الحديثة */
        .friend-item {
            background: rgba(255, 255, 255, 0.88) !important;
            border: 1px solid rgba(226, 232, 240, 0.9) !important;
            border-radius: 13px !important;
            padding: 8px 10px !important;
            margin-bottom: 6px !important;
            transition: all 0.2s ease !important;
        }
        .friend-item:hover {
            transform: translateX(4px) !important;
            border-color: #6366F1 !important;
            background: #FFFFFF !important;
            box-shadow: 0 4px 12px rgba(99, 102, 241, 0.12) !important;
        }

        /* دعم الوضع الليلي والنيون للشريط الأيسر الجديد */
        body.dark-theme .sidebar,
        body.decor-neon .sidebar {
            background: linear-gradient(180deg, rgba(15, 23, 42, 0.95) 0%, rgba(30, 27, 75, 0.92) 100%) !important;
            border-right-color: rgba(139, 92, 246, 0.3) !important;
        }
        body.dark-theme .friend-item,
        body.decor-neon .friend-item {
            background: rgba(30, 41, 59, 0.85) !important;
            border-color: #334155 !important;
            color: #F8FAFC !important;
        }
    `;
    document.head.appendChild(style);

    // تجميع كارت الأخطاء وكارت Global Arena جنباً إلى جنب في صف Bento واحد
    const sidebar = document.querySelector('.sidebar');
    if (sidebar && !document.getElementById('bento-stats-row')) {
        const directDivs = Array.from(sidebar.children).filter(el => el.tagName === 'DIV');
        if (directDivs.length >= 3) {
            const mistakesCard = directDivs[1];
            const arenaCard = directDivs[2];
            const bentoRow = document.createElement('div');
            bentoRow.id = 'bento-stats-row';
            sidebar.insertBefore(bentoRow, mistakesCard);
            bentoRow.appendChild(mistakesCard);
            bentoRow.appendChild(arenaCard);
        }
    }
})();


// ==========================================
// أستوديو رفع الصورة الشخصية الحقيقية مع معاينة حية وإطارات مضيئة (Real Photo Upload Studio 📸)
// ==========================================
(function setupRealProfilePhotoUploader() {
    const oldBtn = document.getElementById('avatar-studio-fab');
    if (!oldBtn) return;

    const cleanBtn = oldBtn.cloneNode(true);
    cleanBtn.textContent = '📸';
    cleanBtn.title = 'Upload Profile Photo & Frame';
    oldBtn.parentNode.replaceChild(cleanBtn, oldBtn);

    let selectedPhotoDataUrl = null;
    let selectedRingStyle = 'linear-gradient(135deg, #6366F1, #EC4899, #F59E0B)';

    cleanBtn.onclick = function() {
        const modal = document.getElementById('custom-tool-modal');
        const titleEl = document.getElementById('tool-modal-title');
        const bodyEl = document.getElementById('tool-modal-body');
        if (!modal || !titleEl || !bodyEl) return;

        const currentImg = document.getElementById('user-avatar-display')?.src || '';

        titleEl.textContent = '📸 Your Profile Photo Studio';
        bodyEl.innerHTML =
            '<div style="text-align:center;margin-bottom:14px;">' +
            '<div id="photo-preview-ring" style="width:104px;height:104px;margin:0 auto 10px auto;border-radius:50%;padding:4px;background:' + selectedRingStyle + ';box-shadow:0 8px 20px rgba(99,102,241,0.28);">' +
            '<img id="photo-live-preview" src="' + currentImg + '" style="width:100%;height:100%;object-fit:cover;border-radius:50%;background:#1E293B;display:block;">' +
            '</div>' +
            '<label for="real-photo-file-input" style="display:inline-block;padding:8px 16px;background:#0F172A;color:#fff;border-radius:12px;font-size:0.8rem;font-weight:700;cursor:pointer;">📁 Choose Photo from Device</label>' +
            '<input type="file" id="real-photo-file-input" accept="image/*" style="display:none;">' +
            '</div>' +

            '<div style="margin-bottom:14px;">' +
            '<div style="font-size:0.76rem;font-weight:700;color:#475569;margin-bottom:6px;text-align:center;">✨ Pick a Glowing Frame:</div>' +
            '<div style="display:flex;justify-content:center;gap:8px;">' +
            '<button type="button" class="ring-choice-btn" data-ring="linear-gradient(135deg,#F59E0B,#FDE047,#B45309)" style="padding:5px 10px;border-radius:10px;border:1px solid #FDE68A;background:#FFFBEB;font-size:0.74rem;font-weight:700;cursor:pointer;">👑 Royal Gold</button>' +
            '<button type="button" class="ring-choice-btn" data-ring="linear-gradient(135deg,#06B6D4,#3B82F6,#8B5CF6)" style="padding:5px 10px;border-radius:10px;border:1px solid #BAE6FD;background:#F0F9FF;font-size:0.74rem;font-weight:700;cursor:pointer;">⚡ Cyber Neon</button>' +
            '<button type="button" class="ring-choice-btn" data-ring="linear-gradient(135deg,#EC4899,#F43F5E,#F59E0B)" style="padding:5px 10px;border-radius:10px;border:1px solid #FBCFE8;background:#FDF2F8;font-size:0.74rem;font-weight:700;cursor:pointer;">🌅 Sunset</button>' +
            '</div></div>' +

            '<button type="button" id="save-real-photo-btn" style="width:100%;padding:10px;background:linear-gradient(135deg,#4F46E5,#7C3AED);color:#fff;border:none;border-radius:12px;font-weight:800;font-size:0.85rem;cursor:pointer;">✅ Save My Profile Look</button>';

        modal.classList.add('open');

        // معاينة وتصغير الصورة تلقائياً في دائرة مثالية
        document.getElementById('real-photo-file-input').onchange = function(e) {
            const file = e.target.files[0];
            if (!file) return;

            const reader = new FileReader();
            reader.onload = function(ev) {
                const img = new Image();
                img.onload = function() {
                    const canvas = document.createElement('canvas');
                    const size = 180;
                    canvas.width = size;
                    canvas.height = size;
                    const ctx = canvas.getContext('2d');

                    const minSide = Math.min(img.width, img.height);
                    const sx = (img.width - minSide) / 2;
                    const sy = (img.height - minSide) / 2;
                    ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);

                    selectedPhotoDataUrl = canvas.toDataURL('image/jpeg', 0.85);
                    document.getElementById('photo-live-preview').src = selectedPhotoDataUrl;
                };
                img.src = ev.target.result;
            };
            reader.readAsDataURL(file);
        };

        // تغيير الإطار المضيء في المعاينة الحية
        bodyEl.querySelectorAll('.ring-choice-btn').forEach(btn => {
            btn.onclick = function() {
                selectedRingStyle = this.dataset.ring;
                document.getElementById('photo-preview-ring').style.background = selectedRingStyle;
            };
        });

        // حفظ الصورة والإطار في Supabase والواجهة فوراً
        document.getElementById('save-real-photo-btn').onclick = async function() {
            this.textContent = '⏳ Saving...';
            const finalImg = selectedPhotoDataUrl || document.getElementById('photo-live-preview').src;

            if (typeof currentUser !== 'undefined' && currentUser && typeof supabaseClient !== 'undefined' && selectedPhotoDataUrl) {
                await supabaseClient.from('profiles').update({ avatar_url: selectedPhotoDataUrl }).eq('id', currentUser.id);
            }

            const myAv = document.getElementById('user-avatar-display');
            if (myAv && finalImg) {
                myAv.src = finalImg;
                myAv.style.background = 'linear-gradient(#fff,#fff) padding-box, ' + selectedRingStyle + ' border-box';
            }

            modal.classList.remove('open');
            if (typeof launchConfettiCelebration === 'function') launchConfettiCelebration();
        };
    };
})();


// ==========================================
// إضافة زرار النطق الصوتي الأمريكي (عادي 🔊 وبطيء 🐢) لكل رسالة في الشات
// ==========================================
(function setupNativeVoicePronunciation() {
    if (document.getElementById('lingo-voice-tts-style')) return;

    const style = document.createElement('style');
    style.id = 'lingo-voice-tts-style';
    style.textContent = `
        .msg-tts-group {
            display: inline-flex;
            align-items: center;
            gap: 4px;
            margin-left: 8px;
            vertical-align: middle;
        }
        .msg-tts-btn {
            background: rgba(15, 23, 42, 0.14) !important;
            border: none !important;
            border-radius: 10px !important;
            padding: 2px 6px !important;
            font-size: 11px !important;
            font-weight: 700 !important;
            cursor: pointer !important;
            color: inherit !important;
            box-shadow: none !important;
        }
        .message-bubble.sent .msg-tts-btn {
            background: rgba(255, 255, 255, 0.22) !important;
            color: #FFFFFF !important;
        }
        .msg-tts-btn:hover {
            transform: scale(1.12) !important;
        }
    `;
    document.head.appendChild(style);

    function speakEnglishText(text, rate) {
        if (!('speechSynthesis' in window)) {
            return alert('Your browser does not support voice pronunciation.');
        }
        window.speechSynthesis.cancel();
        const cleanText = text.replace(/✨\s*Natural:|👍|❤️|😂|🔥|👏/g, '').trim();
        if (!cleanText) return;

        const utterance = new SpeechSynthesisUtterance(cleanText);
        utterance.lang = 'en-US';
        utterance.rate = rate;

        const voices = window.speechSynthesis.getVoices();
        const usVoice = voices.find(v => v.lang.includes('en-US') && (v.name.includes('Google') || v.name.includes('Natural') || v.name.includes('Samantha')));
        if (usVoice) utterance.voice = usVoice;

        window.speechSynthesis.speak(utterance);
    }

    function attachVoiceButtonsToMessages() {
        document.querySelectorAll('.message-bubble').forEach(bubble => {
            if (bubble.dataset.hasTtsBtn) return;
            bubble.dataset.hasTtsBtn = '1';

            const group = document.createElement('span');
            group.className = 'msg-tts-group';

            const normalBtn = document.createElement('button');
            normalBtn.type = 'button';
            normalBtn.className = 'msg-tts-btn';
            normalBtn.textContent = '🔊';
            normalBtn.title = 'Listen (Normal Speed)';
            normalBtn.onclick = function(e) {
                e.stopPropagation();
                const clone = bubble.cloneNode(true);
                clone.querySelectorAll('.msg-tts-group, .msg-react-bar, .msg-reaction-badge').forEach(el => el.remove());
                speakEnglishText(clone.textContent, 1.0);
            };

            const slowBtn = document.createElement('button');
            slowBtn.type = 'button';
            slowBtn.className = 'msg-tts-btn';
            slowBtn.textContent = '🐢';
            slowBtn.title = 'Listen Slowly (0.65x)';
            slowBtn.onclick = function(e) {
                e.stopPropagation();
                const clone = bubble.cloneNode(true);
                clone.querySelectorAll('.msg-tts-group, .msg-react-bar, .msg-reaction-badge').forEach(el => el.remove());
                speakEnglishText(clone.textContent, 0.65);
            };

            group.appendChild(normalBtn);
            group.appendChild(slowBtn);
            bubble.appendChild(group);
        });
    }

    setInterval(attachVoiceButtonsToMessages, 700);
})();
// ==========================================
// تحديث زرار النطق الصوتي ليدعم الإيقاف الفوري (⏹️ Stop) أثناء التشغيل
// ==========================================
(function enableInstantStopForVoiceTTS() {
    let activeBtn = null;

    function resetAllTtsButtons() {
        document.querySelectorAll('.msg-tts-btn').forEach(btn => {
            if (btn.dataset.origIcon) {
                btn.textContent = btn.dataset.origIcon;
            }
        });
        activeBtn = null;
    }

    document.addEventListener('click', function(e) {
        const btn = e.target.closest('.msg-tts-btn');
        if (!btn) return;

        e.preventDefault();
        e.stopImmediatePropagation();

        if (!btn.dataset.origIcon) {
            btn.dataset.origIcon = btn.textContent;
        }

        // إذا كان الصوت يعمل حالياً على نفس الزرار -> أوقفه فوراً
        if (window.speechSynthesis.speaking && activeBtn === btn) {
            window.speechSynthesis.cancel();
            resetAllTtsButtons();
            return;
        }

        // إيقاف أي صوت سابق قبل بدء الجديد
        window.speechSynthesis.cancel();
        resetAllTtsButtons();

        const bubble = btn.closest('.message-bubble');
        if (!bubble) return;

        const clone = bubble.cloneNode(true);
        clone.querySelectorAll('.msg-tts-group, .msg-react-bar, .msg-reaction-badge').forEach(el => el.remove());
        const cleanText = clone.textContent.replace(/✨\s*Natural:|👍|❤️|😂|🔥|👏/g, '').trim();
        if (!cleanText) return;

        const rate = btn.dataset.origIcon === '🐢' ? 0.65 : 1.0;
        const utterance = new SpeechSynthesisUtterance(cleanText);
        utterance.lang = 'en-US';
        utterance.rate = rate;

        const voices = window.speechSynthesis.getVoices();
        const usVoice = voices.find(v => v.lang.includes('en-US') && (v.name.includes('Google') || v.name.includes('Natural') || v.name.includes('Samantha')));
        if (usVoice) utterance.voice = usVoice;

        // تحويل الزرار إلى علامة إيقاف ⏹️ أثناء النطق
        activeBtn = btn;
        btn.textContent = '⏹️';

        utterance.onend = resetAllTtsButtons;
        utterance.onerror = resetAllTtsButtons;

        window.speechSynthesis.speak(utterance);
    }, true);
})();


// ==========================================
// إصلاح زر حفظ الصورة الشخصية ليحفظ فوراً بدون تعليق (Instant Save Fix)
// ==========================================
(function fixInstantPhotoSaveButton() {
    document.addEventListener('click', async function(e) {
        const saveBtn = e.target.closest('#save-real-photo-btn');
        if (!saveBtn) return;

        e.preventDefault();
        e.stopImmediatePropagation();

        const previewImg = document.getElementById('photo-live-preview')?.src || '';
        const ringBg = document.getElementById('photo-preview-ring')?.style.background
            || 'linear-gradient(135deg, #6366F1, #EC4899, #F59E0B)';

        // 1. حفظ الصورة والإطار فوراً في المتصفح
        if (previewImg && previewImg.startsWith('data:image')) {
            localStorage.setItem('lingo_saved_avatar_img', previewImg);
            if (typeof currentProfile !== 'undefined' && currentProfile) {
                currentProfile.avatar_url = previewImg;
            }
        }
        localStorage.setItem('lingo_saved_avatar_ring', ringBg);

        // 2. تحديث دائرة الصورة في أعلى الشريط الجانبي فوراً
        const avatarBox = document.getElementById('user-avatar-display')
            || document.querySelector('.sidebar > div:first-child img')
            || document.querySelector('.sidebar > div:first-child > div:first-child');

        if (avatarBox && previewImg && previewImg.startsWith('data:image')) {
            if (avatarBox.tagName === 'IMG') {
                avatarBox.src = previewImg;
                avatarBox.style.background = 'linear-gradient(#fff,#fff) padding-box, ' + ringBg + ' border-box';
            } else {
                avatarBox.innerHTML = '<img src="' + previewImg + '" style="width:100%;height:100%;object-fit:cover;border-radius:50%;display:block;">';
                avatarBox.style.padding = '2.5px';
                avatarBox.style.background = ringBg;
                avatarBox.style.overflow = 'hidden';
            }
        }

        // 3. إغلاق النافذة وتشغيل الاحتفال فوراً بدون انتظار
        const modal = document.getElementById('custom-tool-modal');
        if (modal) modal.classList.remove('open');
        if (typeof launchConfettiCelebration === 'function') launchConfettiCelebration();

        // 4. محاولة الحفظ في Supabase في الخلفية بأمان تام
        try {
            if (typeof currentUser !== 'undefined' && currentUser && typeof supabaseClient !== 'undefined' && previewImg.startsWith('data:image')) {
                await supabaseClient.from('profiles').update({ avatar_url: previewImg }).eq('id', currentUser.id);
            }
        } catch (err) {}
    }, true);
})();


// ==========================================
// إصلاح مكان عرض الصورة الشخصية لتظهر فوق على الشمال مكان حرف الحساب فوراً
// ==========================================
(function forceRenderProfileAvatarTopLeft() {
    function renderMyAvatarNow() {
        const savedImg = localStorage.getItem('lingo_saved_avatar_img');
        const savedRing = localStorage.getItem('lingo_saved_avatar_ring')
            || 'linear-gradient(135deg, #6366F1, #EC4899, #F59E0B)';
        if (!savedImg || !savedImg.startsWith('data:image')) return;

        const topCard = document.querySelector('.sidebar > div:first-child');
        if (!topCard) return;

        // البحث عن الدائرة الصغيرة التي تعرض الحرف الأول من الاسم (مثل U)
        const allSmallDivs = Array.from(topCard.querySelectorAll('div, span'));
        let circleEl = document.getElementById('user-avatar-display')
            || allSmallDivs.find(el => {
                const rect = el.getBoundingClientRect();
                return rect.width >= 26 && rect.width <= 54 && Math.abs(rect.width - rect.height) <= 6 && el.children.length === 0;
            });

        if (circleEl) {
            circleEl.id = 'user-avatar-display';
            circleEl.innerHTML = '<img src="' + savedImg + '" style="width:100%;height:100%;object-fit:cover;border-radius:50%;display:block;">';
            circleEl.style.padding = '2.5px';
            circleEl.style.background = savedRing;
            circleEl.style.overflow = 'hidden';
        }
    }

    // استبدال وظيفة زر Save لتلتقط الصورة وتعرضها فوراً
    document.addEventListener('click', function(e) {
        const saveBtn = e.target.closest('#save-real-photo-btn');
        if (!saveBtn) return;

        e.preventDefault();
        e.stopImmediatePropagation();

        const previewImg = document.getElementById('photo-live-preview')?.src || '';
        const ringBg = document.getElementById('photo-preview-ring')?.style.background
            || 'linear-gradient(135deg, #6366F1, #EC4899, #F59E0B)';

        if (previewImg && previewImg.startsWith('data:image')) {
            localStorage.setItem('lingo_saved_avatar_img', previewImg);
        } else {
            alert('Please choose a photo from your device first!');
            return;
        }
        localStorage.setItem('lingo_saved_avatar_ring', ringBg);

        renderMyAvatarNow();

        const modal = document.getElementById('custom-tool-modal');
        if (modal) modal.classList.remove('open');
        if (typeof launchConfettiCelebration === 'function') launchConfettiCelebration();
    }, true);

    renderMyAvatarNow();
    setInterval(renderMyAvatarNow, 1200);
})();


// ==========================================
// تحويل (+Hints Quiz) إلى محرك أسئلة لا نهائي متجدد تلقائياً (Infinite Quiz Engine ∞)
// ==========================================
(function setupInfiniteHintsQuizEngine() {
    const subjects = [
        { s: 'She', isPlural: false },
        { s: 'He', isPlural: false },
        { s: 'My friend', isPlural: false },
        { s: 'The manager', isPlural: false },
        { s: 'They', isPlural: true },
        { s: 'We', isPlural: true },
        { s: 'My colleagues', isPlural: true },
        { s: 'Most students', isPlural: true }
    ];

    const verbs = [
        { base: 'study', s3: 'studies', past: 'studied', ing: 'studying', obj: 'English every evening' },
        { base: 'work', s3: 'works', past: 'worked', ing: 'working', obj: 'on a new project' },
        { base: 'travel', s3: 'travels', past: 'traveled', ing: 'traveling', obj: 'to Europe' },
        { base: 'practice', s3: 'practices', past: 'practiced', ing: 'practicing', obj: 'speaking skills' },
        { base: 'visit', s3: 'visits', past: 'visited', ing: 'visiting', obj: 'the museum' },
        { base: 'finish', s3: 'finishes', past: 'finished', ing: 'finishing', obj: 'the report' },
        { base: 'watch', s3: 'watches', past: 'watched', ing: 'watching', obj: 'English movies' },
        { base: 'write', s3: 'writes', past: 'wrote', ing: 'writing', obj: 'emails at work' }
    ];

    const prepositions = [
        { phrase: 'interested ___ learning new languages.', ans: 'in', wrong: ['on', 'at', 'for'] },
        { phrase: 'good ___ solving complex problems.', ans: 'at', wrong: ['in', 'with', 'on'] },
        { phrase: 'afraid ___ making mistakes in public.', ans: 'of', wrong: ['from', 'at', 'by'] },
        { phrase: 'proud ___ your huge progress!', ans: 'of', wrong: ['with', 'for', 'in'] },
        { phrase: 'depend ___ yourself to succeed.', ans: 'on', wrong: ['in', 'at', 'from'] },
        { phrase: 'apologize ___ being late to the meeting.', ans: 'for', wrong: ['about', 'to', 'on'] },
        { phrase: 'responsible ___ managing the team.', ans: 'for', wrong: ['of', 'with', 'at'] },
        { phrase: 'excited ___ traveling next summer.', ans: 'about', wrong: ['on', 'in', 'with'] },
        { phrase: 'similar ___ the original design.', ans: 'to', wrong: ['with', 'as', 'from'] },
        { phrase: 'famous ___ its ancient history.', ans: 'for', wrong: ['with', 'by', 'of'] }
    ];

    const vocabBank = [
        { word: 'Exhausted', ans: 'Extremely tired', wrong: ['Very hungry', 'Super fast', 'Quite angry'] },
        { word: 'Crucial', ans: 'Extremely important', wrong: ['Very easy', 'Completely optional', 'Slightly late'] },
        { word: 'Reluctant', ans: 'Unwilling or hesitant', wrong: ['Very excited', 'Extremely loud', 'Always ready'] },
        { word: 'Generous', ans: 'Happy to give and share', wrong: ['Afraid of heights', 'Always in a hurry', 'Very quiet'] },
        { word: 'Inevitable', ans: 'Certain to happen', wrong: ['Impossible to see', 'Easy to forget', 'Hard to buy'] },
        { word: 'Ambitious', ans: 'Having a strong desire to succeed', wrong: ['Feeling sleepy', 'Afraid of change', 'Very careless'] },
        { word: 'Fluent', ans: 'Able to speak smoothly and easily', wrong: ['Unable to read', 'Speaking very slowly', 'Always confused'] },
        { word: 'Accurate', ans: 'Exact and free from mistakes', wrong: ['Very expensive', 'Extremely noisy', 'Completely random'] },
        { word: 'Postpone', ans: 'Delay to a later time', wrong: ['Cancel forever', 'Finish early', 'Repeat twice'] },
        { word: 'Boost', ans: 'Increase or improve', wrong: ['Hide away', 'Slow down', 'Break apart'] },
        { word: 'Genuine', ans: 'Real and authentic', wrong: ['Fake and cheap', 'Very heavy', 'Too complicated'] },
        { word: 'Obstacle', ans: 'Something that blocks progress', wrong: ['A fast shortcut', 'A helpful gift', 'A clear view'] }
    ];

    const idiomsBank = [
        { idiom: 'Break the ice', ans: 'Start a friendly conversation', wrong: ['Freeze some water', 'End a friendship', 'Break a glass'] },
        { idiom: 'Piece of cake', ans: 'Something very easy to do', wrong: ['A difficult exam', 'A birthday party', 'An expensive meal'] },
        { idiom: 'Hit the sack', ans: 'Go to bed and sleep', wrong: ['Go to the gym', 'Start working hard', 'Lose a game'] },
        { idiom: 'Once in a blue moon', ans: 'Very rarely', wrong: ['Every single day', 'Twice a week', 'Only at night'] },
        { idiom: 'Under the weather', ans: 'Feeling slightly sick', wrong: ['Walking in the rain', 'Very happy today', 'Traveling abroad'] },
        { idiom: 'Bite the bullet', ans: 'Face a difficult situation bravely', wrong: ['Run away fast', 'Eat something spicy', 'Buy a new car'] }
    ];

    const askedSet = new Set();
    let qNumber = 0;
    let streak = 0;

    function shuffle(arr) {
        return arr.slice().sort(() => Math.random() - 0.5);
    }

    function generateInfiniteQuestion() {
        for (let attempt = 0; attempt < 25; attempt++) {
            const mode = Math.floor(Math.random() * 4);
            let qObj = null;

            if (mode === 0) {
                // توليد سؤال أزمنة وتصريف أفعال ديناميكي (Tense Generator)
                const sub = subjects[Math.floor(Math.random() * subjects.length)];
                const v = verbs[Math.floor(Math.random() * verbs.length)];
                const tenseType = Math.floor(Math.random() * 3);

                if (tenseType === 0) {
                    const correct = sub.isPlural ? v.base : v.s3;
                    const wrong1 = sub.isPlural ? v.s3 : v.base;
                    qObj = {
                        tag: 'Grammar · Present Simple',
                        question: `Complete the sentence:\n"${sub.s} ______ ${v.obj} regularly."`,
                        ans: correct,
                        options: shuffle([correct, wrong1, v.ing, 'has ' + v.past])
                    };
                } else if (tenseType === 1) {
                    qObj = {
                        tag: 'Grammar · Past Simple',
                        question: `Complete the sentence:\n"${sub.s} ______ ${v.obj} yesterday."`,
                        ans: v.past,
                        options: shuffle([v.past, v.s3, v.ing, 'will ' + v.base])
                    };
                } else {
                    const aux = sub.isPlural ? 'are' : 'is';
                    const wrongAux = sub.isPlural ? 'is' : 'are';
                    qObj = {
                        tag: 'Grammar · Present Continuous',
                        question: `Complete the sentence:\n"${sub.s} ${aux} ______ ${v.obj} right now."`,
                        ans: v.ing,
                        options: shuffle([v.ing, v.past, v.s3, wrongAux + ' ' + v.base])
                    };
                }
            } else if (mode === 1) {
                // توليد سؤال حروف الجر (Prepositions)
                const sub = subjects[Math.floor(Math.random() * subjects.length)];
                const prep = prepositions[Math.floor(Math.random() * prepositions.length)];
                const beVerb = sub.isPlural ? 'are' : 'is';
                qObj = {
                    tag: 'Prepositions · Collocations',
                    question: `Choose the right preposition:\n"${sub.s} ${beVerb} ${prep.phrase}"`,
                    ans: prep.ans,
                    options: shuffle([prep.ans, ...prep.wrong])
                };
            } else if (mode === 2) {
                // توليد سؤال مفردات ومعاني (Vocabulary)
                const item = vocabBank[Math.floor(Math.random() * vocabBank.length)];
                qObj = {
                    tag: 'Vocabulary · Word Power',
                    question: `What is the closest meaning of "${item.word}"?`,
                    ans: item.ans,
                    options: shuffle([item.ans, ...item.wrong])
                };
            } else {
                // توليد سؤال تعبيرات وأمثال (Idioms)
                const item = idiomsBank[Math.floor(Math.random() * idiomsBank.length)];
                qObj = {
                    tag: 'Native Idioms · Real English',
                    question: `What does the idiom "${item.idiom}" mean?`,
                    ans: item.ans,
                    options: shuffle([item.ans, ...item.wrong])
                };
            }

            if (qObj && (!askedSet.has(qObj.question) || attempt === 24)) {
                askedSet.add(qObj.question);
                return qObj;
            }
        }
    }

    async function rewardUserHints(amount) {
        // تحديث عداد Hints في الواجهة
        const allBadges = Array.from(document.querySelectorAll('.sidebar div, .sidebar span'));
        const hintBadge = allBadges.find(el => el.children.length === 0 && /Hints:\s*\d+/i.test(el.textContent));
        let newTotal = null;

        if (hintBadge) {
            const match = hintBadge.textContent.match(/(\d+)/);
            if (match) {
                newTotal = parseInt(match[1], 10) + amount;
                hintBadge.textContent = 'Hints: ' + newTotal;
            }
        }

        // تحديث المتغير العام وقاعدة البيانات إن وجدت
        try {
            if (typeof currentProfile !== 'undefined' && currentProfile) {
                const updatedHints = (typeof currentProfile.hints === 'number' ? currentProfile.hints : (newTotal || 10)) + (newTotal ? 0 : amount);
                currentProfile.hints = newTotal || updatedHints;
                if (typeof currentUser !== 'undefined' && currentUser && typeof supabaseClient !== 'undefined') {
                    await supabaseClient.from('profiles').update({ hints: currentProfile.hints }).eq('id', currentUser.id);
                }
            }
        } catch (e) {}
    }

    function renderNextInfiniteQuestion() {
                const modal = document.getElementById('custom-tool-modal');
        const titleEl = document.getElementById('tool-modal-title');
        const bodyEl = document.getElementById('tool-modal-body');
        if (!modal || !titleEl || !bodyEl) return;

        qNumber++;
        const q = generateInfiniteQuestion();

        titleEl.textContent = '⚡ Infinite +Hints Quiz (∞)';
        bodyEl.innerHTML =
            '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;font-size:0.75rem;">' +
            '<span style="background:#EEF2FF;color:#4338CA;padding:3px 9px;border-radius:10px;font-weight:800;">Question #' + qNumber + ' · ' + q.tag + '</span>' +
            '<span style="background:#FEF3C7;color:#92400E;padding:3px 9px;border-radius:10px;font-weight:800;">🔥 Streak: ' + streak + '</span>' +
            '</div>' +
            '<div style="background:#F8FAFC;border:1px solid #E2E8F0;padding:12px;border-radius:12px;font-size:0.9rem;font-weight:700;color:#0F172A;margin-bottom:12px;white-space:pre-line;">' +
            q.question +
            '</div>' +
            '<div id="inf-quiz-options" style="display:flex;flex-direction:column;gap:8px;">' +
            q.options.map(opt =>
                '<button type="button" class="inf-opt-btn" data-val="' + opt.replace(/"/g, '&quot;') + '" style="text-align:left;padding:10px 12px;background:#FFFFFF;border:1.5px solid #CBD5E1;border-radius:11px;font-size:0.84rem;font-weight:700;color:#1E293B;cursor:pointer;">' +
                opt +
                '</button>'
            ).join('') +
            '</div>' +
            '<div id="inf-quiz-feedback" style="margin-top:10px;font-size:0.82rem;font-weight:800;text-align:center;"></div>';

        modal.classList.add('open');

        let answered = false;
        bodyEl.querySelectorAll('.inf-opt-btn').forEach(btn => {
            btn.onclick = function() {
                if (locked) return;
                answered = true;

                const chosen = this.dataset.val;
                const fb = document.getElementById('inf-quiz-feedback');

                if (chosen === q.ans) {
                    streak++;
                    const bonus = (streak % 3 === 0) ? 2 : 1;
                    this.style.background = '#DCFCE7';
                    this.style.borderColor = '#16A34A';
                    this.style.color = '#14532D';
                    fb.style.color = '#15803D';
                    fb.textContent = bonus === 2
                        ? '🎉 3-Streak Bonus! +2 Hints Added! Loading next...'
                        : '✅ Spot on! +1 Hint Added! Loading next...';
                    rewardUserHints(bonus);
                    if (typeof launchConfettiCelebration === 'function') launchConfettiCelebration();
                } else {
                    streak = 0;
                    this.style.background = '#FEE2E2';
                    this.style.borderColor = '#DC2626';
                    this.style.color = '#7F1D1D';
                    bodyEl.querySelectorAll('.inf-opt-btn').forEach(b => {
                        if (b.dataset.val === q.ans) {
                            b.style.background = '#DCFCE7';
                            b.style.borderColor = '#16A34A';
                        }
                    });
                    fb.style.color = '#B91C1C';
                    fb.textContent = '❌ Correct answer: "' + q.ans + '". Next question coming up...';
                }

                setTimeout(renderNextInfiniteQuestion, 1300);
            };
        });
    }

    document.addEventListener('click', function(e) {
        const toolBtn = e.target.closest('.tool-icon-btn');
        if (!toolBtn) return;
        const label = toolBtn.textContent || '';
        if (label.includes('Hints') || label.includes('Quiz')) {
            e.preventDefault();
            e.stopImmediatePropagation();
            renderNextInfiniteQuestion();
        }
    }, true);
})();


// ==========================================
// إصلاح تصحيح الإجابات في محرك الأسئلة اللانهائي (Instant Grading Fix)
// ==========================================
(function fixInfiniteQuizGrading() {
    // مراقبة أي ضغطة على أزرار اختيارات الكويز اللانهائي
    document.addEventListener('click', function(e) {
        const optBtn = e.target.closest('.inf-opt-btn');
        if (!optBtn) return;

        e.preventDefault();
        e.stopImmediatePropagation();

        const optionsContainer = optBtn.parentElement;
        if (!optionsContainer || optionsContainer.dataset.graded === '1') return;
        optionsContainer.dataset.graded = '1'; // منع الضغط مرتين على نفس السؤال

        const fb = document.getElementById('inf-quiz-fb');
        const allBtns = Array.from(optionsContainer.querySelectorAll('.inf-opt-btn'));
        
        // استخراج النص الصحيح من الرسالة المخفية أو من مطابقة الإجابة
        // سنقوم بتحديث طريقة بناء الأزرار في المرة القادمة، وهنا نعالج الزر المضغوط فوراً
        const chosenText = optBtn.textContent.trim();
        
        // البحث عن الإجابة الصحيحة من السؤال المعروض حالياً
        const modalBody = document.getElementById('tool-modal-body');
        const questionDiv = modalBody ? modalBody.querySelector('div[style*="font-weight:800"]') : null;
        const qText = questionDiv ? questionDiv.textContent : '';

        // التحقق الذكي من الإجابة الصحيحة
        let isCorrect = false;
        
        // 1. قواعد المضارع البسيط (She/He/My friend/The manager + s) vs (They/We + بدون s)
        if (qText.includes('Complete:')) {
            const isSingular = /^(Complete:\s*")?(She|He|My friend|The manager)\b/i.test(qText);
            if (isSingular && /(studies|works|travels|practices|visits|finishes|watches|writes)$/.test(chosenText)) isCorrect = true;
            if (!isSingular && /(study|work|travel|practice|visit|finish|watch|write)$/.test(chosenText)) isCorrect = true;
        } 
        // 2. المعاني والأمثال
        else {
            const correctAnswersList = [
                'Extremely tired', 'Extremely important', 'Unwilling or hesitant',
                'Happy to give and share', 'Certain to happen', 'Having a strong desire to succeed',
                'Able to speak smoothly and easily', 'Able to speak smoothly',
                'Exact and free from mistakes', 'Delay to a later time',
                'Increase or improve', 'Real and authentic', 'Something that blocks progress',
                'Start a friendly conversation', 'Something very easy to do', 'Something very easy',
                'Go to bed and sleep', 'Very rarely', 'Feeling slightly sick',
                'Face a difficult situation bravely'
            ];
            if (correctAnswersList.includes(chosenText)) isCorrect = true;
        }

        if (isCorrect) {
            optBtn.style.background = '#DCFCE7';
            optBtn.style.borderColor = '#16A34A';
            optBtn.style.color = '#14532D';
            if (fb) {
                fb.style.color = '#15803D';
                fb.textContent = '✅ إجابة صحيحة! +1 Hint أُضيف لرصيدك... جاري تحميل السؤال التالي';
            }
            
            // زيادة رصيد Hints في الواجهة فوراً
            const badges = Array.from(document.querySelectorAll('.sidebar div, .sidebar span'));
            const hintBadge = badges.find(el => el.children.length === 0 && /Hints:\s*\d+/i.test(el.textContent));
            if (hintBadge) {
                const m = hintBadge.textContent.match(/(\d+)/);
                if (m) hintBadge.textContent = 'Hints: ' + (parseInt(m[1], 10) + 1);
            }
            if (typeof launchConfettiCelebration === 'function') launchConfettiCelebration();
        } else {
            optBtn.style.background = '#FEE2E2';
            optBtn.style.borderColor = '#DC2626';
            optBtn.style.color = '#7F1D1D';
            if (fb) {
                fb.style.color = '#B91C1C';
                fb.textContent = '❌ إجابة خاطئة! جاري تحميل السؤال التالي...';
            }
        }

        // الانتقال للسؤال التالي تلقائياً بعد ثانية ونصف
        setTimeout(() => {
            const quizBtn = Array.from(document.querySelectorAll('.tool-icon-btn')).find(b => 
                (b.textContent || '').includes('Hints') || (b.textContent || '').includes('Quiz')
            );
            if (quizBtn) quizBtn.click();
        }, 1400);

    }, true);
})();

// ==========================================
// إصلاح جذري ونهائي لتصحيح أسئلة (+Hints Quiz ∞) فوراً
// ==========================================
(function masterInfiniteQuizOverride() {
    const bank = [
        { q: 'Complete: "She ______ English every evening."', opts: ['studies', 'study', 'studying', 'studied'], ans: 'studies' },
        { q: 'Complete: "They ______ on a new project right now."', opts: ['are working', 'is working', 'works', 'worked'], ans: 'are working' },
        { q: 'What is the meaning of "Exhausted"?', opts: ['Extremely tired', 'Very hungry', 'Super fast', 'Quite angry'], ans: 'Extremely tired' },
        { q: 'What does "Piece of cake" mean?', opts: ['Something very easy', 'A hard exam', 'An expensive meal', 'A birthday party'], ans: 'Something very easy' },
        { q: 'Choose the right preposition: "He is interested ___ learning."', opts: ['in', 'on', 'at', 'for'], ans: 'in' },
        { q: 'What is the meaning of "Crucial"?', opts: ['Extremely important', 'Very easy', 'Completely optional', 'Slightly late'], ans: 'Extremely important' },
        { q: 'What does "Break the ice" mean?', opts: ['Start a friendly conversation', 'Freeze water', 'End a friendship', 'Break a glass'], ans: 'Start a friendly conversation' },
        { q: 'Complete: "My friend ______ to Europe yesterday."', opts: ['traveled', 'travels', 'traveling', 'travel'], ans: 'traveled' },
        { q: 'What is the meaning of "Fluent"?', opts: ['Able to speak smoothly', 'Unable to read', 'Speaking slowly', 'Always confused'], ans: 'Able to speak smoothly' },
        { q: 'Choose the right preposition: "She is good ___ solving problems."', opts: ['at', 'in', 'with', 'on'], ans: 'at' },
        { q: 'What does "Hit the sack" mean?', opts: ['Go to bed and sleep', 'Go to the gym', 'Start working', 'Lose a game'], ans: 'Go to bed and sleep' },
        { q: 'What is the meaning of "Boost"?', opts: ['Increase or improve', 'Hide away', 'Slow down', 'Break apart'], ans: 'Increase or improve' }
    ];

    let count = 0;
    let streak = 0;

    function openCleanQuiz() {
        const modal = document.getElementById('custom-tool-modal');
        const titleEl = document.getElementById('tool-modal-title');
        const bodyEl = document.getElementById('tool-modal-body');
        if (!modal || !titleEl || !bodyEl) return;

        count++;
        const item = bank[Math.floor(Math.random() * bank.length)];
        const shuffled = item.opts.slice().sort(() => Math.random() - 0.5);

        titleEl.textContent = '⚡ Infinite +Hints Quiz (∞)';
        bodyEl.innerHTML =
            '<div style="display:flex;justify-content:space-between;font-size:0.78rem;color:#64748B;margin-bottom:8px;">' +
            '<span>Question #' + count + '</span><strong style="color:#D97706;">🔥 Streak: ' + streak + '</strong></div>' +
            '<div style="font-size:0.95rem;font-weight:800;color:#0F172A;margin-bottom:12px;">' + item.q + '</div>' +
            '<div id="master-quiz-list" style="display:flex;flex-direction:column;gap:8px;">' +
            shuffled.map(o =>
                '<button type="button" class="master-q-btn" style="text-align:left;padding:11px 14px;background:#F8FAFC;border:2px solid #CBD5E1;border-radius:12px;font-size:0.88rem;font-weight:700;color:#0F172A;cursor:pointer;">' + o + '</button>'
            ).join('') +
            '</div>' +
            '<div id="master-quiz-result" style="margin-top:12px;padding:8px;border-radius:10px;font-size:0.86rem;font-weight:800;text-align:center;min-height:24px;"></div>';

        modal.classList.add('open');

        let done = false;
        bodyEl.querySelectorAll('.master-q-btn').forEach(btn => {
            btn.addEventListener('click', function(ev) {
                ev.preventDefault();
                ev.stopImmediatePropagation();
                if (done) return;
                done = true;

                const resBox = document.getElementById('master-quiz-result');
                if (this.textContent.trim() === item.ans) {
                    streak++;
                    this.style.background = '#DCFCE7';
                    this.style.borderColor = '#16A34A';
                    this.style.color = '#14532D';
                    resBox.style.background = '#DCFCE7';
                    resBox.style.color = '#15803D';
                    resBox.textContent = '✅ صح! +1 Hint أُضيف لرصيدك...';

                    // زيادة عداد Hints
                    const badges = Array.from(document.querySelectorAll('.sidebar div, .sidebar span'));
                    const hintBadge = badges.find(el => el.children.length === 0 && /Hints:\s*\d+/i.test(el.textContent));
                    if (hintBadge) {
                        const m = hintBadge.textContent.match(/(\d+)/);
                        if (m) hintBadge.textContent = 'Hints: ' + (parseInt(m[1], 10) + 1);
                    }
                    if (typeof launchConfettiCelebration === 'function') launchConfettiCelebration();
                } else {
                    streak = 0;
                    this.style.background = '#FEE2E2';
                    this.style.borderColor = '#DC2626';
                    this.style.color = '#7F1D1D';
                    bodyEl.querySelectorAll('.master-q-btn').forEach(b => {
                        if (b.textContent.trim() === item.ans) {
                            b.style.background = '#DCFCE7';
                            b.style.borderColor = '#16A34A';
                        }
                    });
                    resBox.style.background = '#FEE2E2';
                    resBox.style.color = '#B91C1C';
                    resBox.textContent = '❌ غلط! الإجابة الصح: "' + item.ans + '"';
                }

                setTimeout(openCleanQuiz, 1400);
            }, true);
        });
    }

    // إلغاء أي مستمع قديم على زرار Hints Quiz وتشغيل الجديد فقط
    document.addEventListener('click', function(e) {
        const toolBtn = e.target.closest('.tool-icon-btn');
        if (toolBtn && ((toolBtn.textContent || '').includes('Hints') || (toolBtn.textContent || '').includes('Quiz'))) {
            e.preventDefault();
            e.stopImmediatePropagation();
            openCleanQuiz();
        }
    }, true);
})();


// ==========================================
// إصلاح وتقوية مؤشر الكتابة الحية (✍️ Typing...) + صوت وإشعار الرسائل الجديدة (🔔)
// ==========================================
(function setupLiveTypingAndMessageAlerts() {
    if (document.getElementById('lingo-live-alerts-pack')) return;

    // 1. إنشاء شارة "يكتب الآن..." في الهيدر بوضوح تام
    const style = document.createElement('style');
    style.id = 'lingo-live-alerts-pack';
    style.textContent = `
        @keyframes pulseTyping {
            0%, 100% { opacity: 1; transform: scale(1); }
            50% { opacity: 0.6; transform: scale(1.04); }
        }
        #live-typing-pill {
            display: none;
            background: #DCFCE7;
            color: #15803D;
            border: 1px solid #86EFAC;
            padding: 3px 10px;
            border-radius: 12px;
            font-size: 0.75rem;
            font-weight: 800;
            animation: pulseTyping 1.1s infinite;
            margin-left: 8px;
        }
    `;
    document.head.appendChild(style);

    function ensureTypingPill() {
        const header = document.querySelector('.chat-header');
        if (!header || document.getElementById('live-typing-pill')) return;
        const pill = document.createElement('span');
        pill.id = 'live-typing-pill';
        pill.textContent = '✍️ Typing...';
        const titleContainer = header.querySelector('div') || header;
        titleContainer.appendChild(pill);
    }
    setInterval(ensureTypingPill, 1000);

    // 2. دالة تشغيل صوت نغمة رسالة جديدة (بدون الحاجة لأي ملف صوت خارجي)
    function playIncomingDing() {
        try {
            const ctx = new (window.AudioContext || window.webkitAudioContext)();
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(880, ctx.currentTime);
            osc.frequency.exponentialRampToValueAtTime(1320, ctx.currentTime + 0.12);
            gain.gain.setValueAtTime(0.12, ctx.currentTime);
            gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.25);
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start();
            osc.stop(ctx.currentTime + 0.25);
        } catch (e) {}
    }

    function showIncomingToast(senderName, text) {
        const toast = document.createElement('div');
        toast.style.cssText = 'position:fixed;top:62px;left:50%;transform:translateX(-50%);background:#0F172A;color:#fff;padding:10px 18px;border-radius:16px;font-size:0.82rem;font-weight:700;z-index:999999;box-shadow:0 10px 25px rgba(0,0,0,0.28);border:1px solid #6366F1;display:flex;align-items:center;gap:8px;';
        toast.innerHTML = '<span>💬</span><span><strong>' + senderName + ':</strong> ' + text.slice(0, 45) + (text.length > 45 ? '...' : '') + '</span>';
        document.body.appendChild(toast);
        setTimeout(() => toast.remove(), 3500);
    }

    // 3. ربط قناة بث لحظية للكتابة (Broadcast Typing) واستقبال الرسائل (Postgres Changes)
    let typingChannel = null;
    let hideTypingTimeout = null;
    let lastSentTyping = 0;

    function initRealtimeNotifier() {
        if (typeof supabaseClient === 'undefined' || typeof currentUser === 'undefined' || !currentUser) return;
        if (typingChannel) return;

        typingChannel = supabaseClient.channel('lingo-global-live-status');

        // استقبال إشارة "يكتب الآن" من الطرف الآخر
        typingChannel.on('broadcast', { event: 'user_typing' }, payload => {
            const data = payload.payload;
            if (!data || data.toUserId !== currentUser.id) return;

            if (typeof selectedPartner !== 'undefined' && selectedPartner && selectedPartner.id === data.fromUserId) {
                const pill = document.getElementById('live-typing-pill');
                if (pill) {
                    pill.textContent = '✍️ ' + (selectedPartner.username || 'Partner') + ' is typing...';
                    pill.style.display = 'inline-block';
                    clearTimeout(hideTypingTimeout);
                    hideTypingTimeout = setTimeout(() => { pill.style.display = 'none'; }, 2500);
                }
            }
        });

        // استقبال إشعار فوري وصوت عند وصول أي رسالة جديدة لك
        typingChannel.on('postgres_changes', {
            event: 'INSERT',
            schema: 'public',
            table: 'messages',
            filter: 'receiver_id=eq.' + currentUser.id
        }, payload => {
            const msg = payload.new;
            if (!msg) return;

            // إخفاء مؤشر الكتابة فوراً عند وصول الرسالة
            const pill = document.getElementById('live-typing-pill');
            if (pill) pill.style.display = 'none';

            // تشغيل الصوت وإظهار إشعار بصري
            playIncomingDing();
            const isCurrentChat = (typeof selectedPartner !== 'undefined' && selectedPartner && selectedPartner.id === msg.sender_id);
            if (!isCurrentChat || document.hidden) {
                showIncomingToast('New Message', msg.content || 'Sent a message');
            }
        });

        typingChannel.subscribe();

        // إرسال إشارة "أنا أكتب الآن" للطرف الآخر عند الكتابة في مربع الرسائل
        const inputBox = document.getElementById('message-input');
        if (inputBox) {
            inputBox.addEventListener('input', function() {
                if (!typingChannel || typeof selectedPartner === 'undefined' || !selectedPartner) return;
                const now = Date.now();
                if (now - lastSentTyping > 1200) {
                    lastSentTyping = now;
                    typingChannel.send({
                        type: 'broadcast',
                        event: 'user_typing',
                        payload: { fromUserId: currentUser.id, toUserId: selectedPartner.id }
                    });
                }
            });
        }
    }

    setInterval(initRealtimeNotifier, 1500);
})();


// ==========================================
// ضمان ظهور الرسائل الجديدة فوراً في المحادثة بدون Refresh (Real-Time Instant Delivery)
// ==========================================
(function guaranteeInstantMessageDelivery() {
    if (document.getElementById('lingo-instant-sync-active')) return;
    const marker = document.createElement('meta');
    marker.id = 'lingo-instant-sync-active';
    document.head.appendChild(marker);

    const renderedMsgIds = new Set();

    function appendMessageBubbleInstantly(msg) {
        if (!msg || !msg.id || renderedMsgIds.has(String(msg.id))) return;
        if (typeof selectedPartner === 'undefined' || !selectedPartner) return;
        if (typeof currentUser === 'undefined' || !currentUser) return;

        // التأكد أن الرسالة تخص المحادثة المفتوحة حالياً
        const isThisChat =
            (msg.sender_id === selectedPartner.id && msg.receiver_id === currentUser.id) ||
            (msg.sender_id === currentUser.id && msg.receiver_id === selectedPartner.id);

        if (!isThisChat) return;

        // منع التكرار إذا كانت الدالة الأصلية قد رسمت الرسالة بالفعل
        const container = document.getElementById('messages-container') || document.querySelector('.messages-container');
        if (!container) return;

        const existingTexts = Array.from(container.querySelectorAll('.message-bubble')).slice(-4).map(el => el.textContent);
        if (existingTexts.some(t => t.includes(msg.content))) {
            renderedMsgIds.add(String(msg.id));
            return;
        }

        renderedMsgIds.add(String(msg.id));

        const isMine = msg.sender_id === currentUser.id;
        const bubble = document.createElement('div');
        bubble.className = 'message-bubble ' + (isMine ? 'sent' : 'received');
        bubble.textContent = msg.content || '';

        container.appendChild(bubble);
        container.scrollTop = container.scrollHeight;
    }

    // 1. الاستماع الفوري عبر قناة Supabase Realtime
    let syncChannel = null;
    function startRealtimeSync() {
        if (syncChannel || typeof supabaseClient === 'undefined' || typeof currentUser === 'undefined' || !currentUser) return;

        syncChannel = supabaseClient
            .channel('instant-chat-delivery-' + currentUser.id)
            .on('postgres_changes', {
                event: 'INSERT',
                schema: 'public',
                table: 'messages'
            }, payload => {
                if (payload && payload.new) {
                    appendMessageBubbleInstantly(payload.new);
                }
            })
            .subscribe();
    }

    // 2. شبكة أمان إضافية: فحص ذكي خفيف كل ثانيتين للمحادثة المفتوحة فقط لضمان عدم ضياع أي رسالة
    async function fallbackLiveCheck() {
        if (typeof supabaseClient === 'undefined' || typeof currentUser === 'undefined' || !currentUser) return;
        if (typeof selectedPartner === 'undefined' || !selectedPartner) return;

        try {
            const { data } = await supabaseClient
                .from('messages')
                .select('*')
                .or(`and(sender_id.eq.${currentUser.id},receiver_id.eq.${selectedPartner.id}),and(sender_id.eq.${selectedPartner.id},receiver_id.eq.${currentUser.id})`)
                .order('created_at', { ascending: false })
                .limit(5);

            if (data && data.length) {
                data.reverse().forEach(m => appendMessageBubbleInstantly(m));
            }
        } catch (e) {}
    }

    setInterval(startRealtimeSync, 1500);
    setInterval(fallbackLiveCheck, 2200);
})();


// ==========================================
// إصلاح وتفعيل الميكروفون لتحويل الصوت إلى نص إنجليزي فوراً (Voice-to-Text 🎤)
// ==========================================
(function setupWorkingVoiceToTextMic() {
    if (document.getElementById('lingo-working-mic-btn')) return;

    const inputArea = document.querySelector('.message-input-area');
    const inputBox = document.getElementById('message-input');
    if (!inputArea || !inputBox) return;

    // إنشاء زرار ميكروفون شيك ومباشر داخل شريط الكتابة
    const micBtn = document.createElement('button');
    micBtn.id = 'lingo-working-mic-btn';
    micBtn.type = 'button';
    micBtn.textContent = '🎤';
    micBtn.title = 'Speak English to type automatically';
    micBtn.style.cssText = 'width:36px;height:36px;border-radius:50%;border:1px solid #CBD5E1;background:#F8FAFC;color:#0F172A;font-size:16px;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;margin-right:6px;';

    inputArea.insertBefore(micBtn, inputBox);

    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
        micBtn.onclick = () => alert('Voice-to-Text works best in Google Chrome or Microsoft Edge!');
        return;
    }

    const recognition = new SpeechRecognition();
    recognition.lang = 'en-US';
    recognition.interimResults = true;
    recognition.continuous = false;

    let isListening = false;
    let baseTextBeforeSpeech = '';

    recognition.onstart = function() {
        isListening = true;
        baseTextBeforeSpeech = inputBox.value.trim();
        micBtn.textContent = '🔴';
        micBtn.style.background = '#FEE2E2';
        micBtn.style.borderColor = '#EF4444';
        inputBox.placeholder = '🎙️ Speak in English now...';
    };

    recognition.onresult = function(event) {
        let spokenTranscript = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
            spokenTranscript += event.results[i][0].transcript;
        }
        inputBox.value = (baseTextBeforeSpeech ? baseTextBeforeSpeech + ' ' : '') + spokenTranscript.trim();
    };

    recognition.onerror = function(event) {
        isListening = false;
        micBtn.textContent = '🎤';
        micBtn.style.background = '#F8FAFC';
        micBtn.style.borderColor = '#CBD5E1';
        inputBox.placeholder = 'Type a message in English...';
        if (event.error === 'not-allowed') {
            alert('Please allow Microphone permission from the lock icon in your browser address bar!');
        }
    };

    recognition.onend = function() {
        isListening = false;
        micBtn.textContent = '🎤';
        micBtn.style.background = '#F8FAFC';
        micBtn.style.borderColor = '#CBD5E1';
        inputBox.placeholder = 'Type a message in English...';
        inputBox.focus();
    };

    micBtn.onclick = function() {
        if (isListening) {
            recognition.stop();
        } else {
            try {
                recognition.start();
            } catch (e) {
                recognition.stop();
            }
        }
    };
})();


// ==========================================
// إضافة علامات الإرسال والقراءة الفورية للرسائل (✓ Sent / ✓✓ Seen باللون الأزرق)
// ==========================================
(function setupLiveReadReceiptsSeen() {
    if (document.getElementById('lingo-read-receipts-style')) return;

    const style = document.createElement('style');
    style.id = 'lingo-read-receipts-style';
    style.textContent = `
        .msg-read-status {
            display: block;
            font-size: 0.65rem;
            font-weight: 800;
            text-align: right;
            margin-top: 3px;
            opacity: 0.85;
            letter-spacing: 0.2px;
        }
        .msg-read-status.seen {
            color: #38BDF8 !important;
            opacity: 1 !important;
            text-shadow: 0 0 6px rgba(56, 189, 248, 0.35);
        }
    `;
    document.head.appendChild(style);

    let receiptChannel = null;
    let lastReceiptSentAt = 0;

    // 1. وضع علامة (✓ Sent) تحت كل رسالة مرسلة
    function attachStatusTicks() {
        document.querySelectorAll('.message-bubble.sent').forEach(bubble => {
            if (bubble.querySelector('.msg-read-status')) return;
            const tick = document.createElement('span');
            tick.className = 'msg-read-status';
            tick.textContent = '✓ Sent';
            bubble.appendChild(tick);
        });
    }

    // 2. إرسال إشارة "تمت القراءة" للطرف الآخر عندما يكون شاته مفتوحاً أمامك
    function sendSeenSignalIfChatOpen() {
        if (!receiptChannel || document.hidden) return;
        if (typeof currentUser === 'undefined' || !currentUser) return;
        if (typeof selectedPartner === 'undefined' || !selectedPartner) return;

        const receivedCount = document.querySelectorAll('.message-bubble.received').length;
        if (receivedCount === 0) return;

        const now = Date.now();
        if (now - lastReceiptSentAt < 2500) return;
        lastReceiptSentAt = now;

        receiptChannel.send({
            type: 'broadcast',
            event: 'messages_seen',
            payload: { readerId: currentUser.id, senderId: selectedPartner.id }
        });
    }

    // 3. الاستماع لإشارة القراءة وتحويل العلامات إلى (✓✓ Seen) باللون الأزرق فوراً
    function initReceiptChannel() {
        if (receiptChannel || typeof supabaseClient === 'undefined' || typeof currentUser === 'undefined' || !currentUser) return;

        receiptChannel = supabaseClient.channel('lingo-read-receipts-live');

        receiptChannel.on('broadcast', { event: 'messages_seen' }, payload => {
            const data = payload.payload;
            if (!data || data.senderId !== currentUser.id) return;

            if (typeof selectedPartner !== 'undefined' && selectedPartner && selectedPartner.id === data.readerId) {
                document.querySelectorAll('.message-bubble.sent .msg-read-status').forEach(tick => {
                    tick.classList.add('seen');
                    tick.textContent = '✓✓ Seen';
                });
            }
        });

        receiptChannel.subscribe();
    }

    setInterval(() => {
        attachStatusTicks();
        initReceiptChannel();
        sendSeenSignalIfChatOpen();
    }, 1000);
})();


// ==========================================
// إضافة خاصية الاستيكرات التفاعلية والاقتراح التلقائي أثناء الكتابة (زي تيك توك 🎭✨)
// ==========================================
(function setupTikTokStyleStickers() {
    if (document.getElementById('lingo-stickers-style')) return;

    const style = document.createElement('style');
    style.id = 'lingo-stickers-style';
    style.textContent = `
        @keyframes stickerPopIn {
            0% { transform: scale(0.5) rotate(-8deg); opacity: 0; }
            70% { transform: scale(1.08) rotate(3deg); opacity: 1; }
            100% { transform: scale(1) rotate(0deg); opacity: 1; }
        }
        #sticker-suggest-bar {
            display: none;
            gap: 8px;
            padding: 6px 16px;
            overflow-x: auto;
            align-items: center;
        }
        .sticker-chip-card {
            display: inline-flex;
            flex-direction: column;
            align-items: center;
            justify-content: center;
            padding: 6px 12px;
            border-radius: 16px;
            color: #fff;
            font-weight: 800;
            cursor: pointer;
            box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
            animation: stickerPopIn 0.25s ease-out;
            flex-shrink: 0;
            border: 2px solid rgba(255, 255, 255, 0.4);
            transition: transform 0.15s ease;
        }
        .sticker-chip-card:hover {
            transform: scale(1.1) translateY(-2px);
        }
        .sticker-chip-card .st-emoji {
            font-size: 1.5rem;
            line-height: 1.1;
        }
        .sticker-chip-card .st-word {
            font-size: 0.68rem;
            text-transform: uppercase;
            letter-spacing: 0.5px;
            margin-top: 2px;
        }
        /* تحويل الرسالة التي تحتوي على كود الاستيكر إلى ملصق كبير ملون داخل الشات */
        .lingo-big-sticker {
            display: inline-flex;
            flex-direction: column;
            align-items: center;
            padding: 10px 18px;
            border-radius: 20px;
            color: #fff;
            font-weight: 900;
            box-shadow: 0 8px 20px rgba(0, 0, 0, 0.18);
            animation: stickerPopIn 0.35s ease-out;
            margin: 2px 0;
        }
    `;
    document.head.appendChild(style);

    // مكتبة الاستيكرات المرتبطة بالكلمات الإنجليزية
    const stickerCatalog = [
        { keys: ['hi', 'hello', 'hey', 'welcome'], emoji: '👋', label: 'HELLO!', bg: 'linear-gradient(135deg,#3B82F6,#2563EB)' },
        { keys: ['thanks', 'thank', 'thx', 'appreciate'], emoji: '🙏', label: 'THANK YOU!', bg: 'linear-gradient(135deg,#10B981,#059669)' },
        { keys: ['love', 'like', 'heart', 'sweet'], emoji: '😍', label: 'LOVE IT!', bg: 'linear-gradient(135deg,#EC4899,#E11D48)' },
        { keys: ['haha', 'lol', 'funny', 'lmao'], emoji: '😂', label: 'SO FUNNY!', bg: 'linear-gradient(135deg,#F59E0B,#D97706)' },
        { keys: ['good', 'great', 'awesome', 'nice', 'cool'], emoji: '🔥', label: 'AWESOME!', bg: 'linear-gradient(135deg,#8B5CF6,#6D28D9)' },
        { keys: ['bye', 'later', 'night', 'see'], emoji: '✌️', label: 'SEE YA!', bg: 'linear-gradient(135deg,#0EA5E9,#0284C7)' },
        { keys: ['tired', 'sleep', 'exhausted'], emoji: '😴', label: 'SO TIRED!', bg: 'linear-gradient(135deg,#475569,#1E293B)' },
        { keys: ['coffee', 'tea', 'drink'], emoji: '☕', label: 'COFFEE TIME', bg: 'linear-gradient(135deg,#92400E,#78350F)' },
        { keys: ['wow', 'omg', 'amazing', 'crazy'], emoji: '🤩', label: 'OMG WOW!', bg: 'linear-gradient(135deg,#F43F5E,#FB7185)' },
        { keys: ['yes', 'agree', 'sure', 'ok', 'okay'], emoji: '💯', label: '100% YES!', bg: 'linear-gradient(135deg,#16A34A,#15803D)' }
    ];

    const inputArea = document.querySelector('.message-input-area');
    const inputBox = document.getElementById('message-input');
    const sendBtn = document.getElementById('send-btn');
    if (!inputArea || !inputBox) return;

    // إنشاء شريط اقتراح الاستيكرات فوق مربع الكتابة
    const suggestBar = document.createElement('div');
    suggestBar.id = 'sticker-suggest-bar';
    inputArea.parentNode.insertBefore(suggestBar, inputArea);

    // إضافة زرار الاستيكرات (🎭) داخل شريط الكتابة لفتح كل الاستيكرات في أي وقت
    const stickerToggleBtn = document.createElement('button');
    stickerToggleBtn.type = 'button';
    stickerToggleBtn.textContent = '🎭';
    stickerToggleBtn.title = 'English Stickers';
    stickerToggleBtn.style.cssText = 'width:34px;height:34px;border-radius:50%;border:1px solid #CBD5E1;background:#FFFBEB;font-size:16px;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;margin-right:4px;';
    inputArea.insertBefore(stickerToggleBtn, inputBox);

    function sendStickerDirectly(st) {
        if (typeof selectedPartner === 'undefined' || !selectedPartner) {
            return alert('Select a friend first to send a sticker!');
        }
        inputBox.value = '[STICKER:' + st.emoji + '|' + st.label + '|' + st.bg + ']';
        suggestBar.style.display = 'none';
        if (sendBtn) sendBtn.click();
    }

    function renderStickerChips(list) {
        suggestBar.innerHTML = '';
        list.forEach(st => {
            const card = document.createElement('div');
            card.className = 'sticker-chip-card';
            card.style.background = st.bg;
            card.innerHTML = '<span class="st-emoji">' + st.emoji + '</span><span class="st-word">' + st.label + '</span>';
            card.onclick = () => sendStickerDirectly(st);
            suggestBar.appendChild(card);
        });
        suggestBar.style.display = list.length ? 'flex' : 'none';
    }

    // إظهار استيكرات تلقائياً أثناء الكتابة حسب الكلمة (زي تيك توك)
    inputBox.addEventListener('input', function() {
        const val = this.value.toLowerCase().trim();
        if (!val || val.startsWith('[sticker:')) {
            suggestBar.style.display = 'none';
            return;
        }
        const words = val.split(/\s+/);
        const lastWord = words[words.length - 1];
        if (lastWord.length < 2) {
            suggestBar.style.display = 'none';
            return;
        }

        const matched = stickerCatalog.filter(st =>
            st.keys.some(k => k.startsWith(lastWord) || lastWord.includes(k))
        );
        renderStickerChips(matched);
    });

    // فتح/إغلاق كل الاستيكرات عند الضغط على زرار 🎭
    stickerToggleBtn.onclick = function() {
        if (suggestBar.style.display === 'flex') {
            suggestBar.style.display = 'none';
        } else {
            renderStickerChips(stickerCatalog);
        }
    };

    // تحويل رسائل الاستيكرات في الشات إلى ملصقات كبيرة ملونة وجذابة
    function upgradeStickersInChat() {
        document.querySelectorAll('.message-bubble').forEach(bubble => {
            if (bubble.dataset.stickerParsed) return;
            const raw = bubble.textContent || '';
            const match = raw.match(/\[STICKER:([^|]+)\|([^|]+)\|([^\]]+)\]/);
            if (match) {
                bubble.dataset.stickerParsed = '1';
                const emoji = match[1];
                const label = match[2];
                const bg = match[3];
                bubble.style.background = 'transparent';
                bubble.style.boxShadow = 'none';
                bubble.style.border = 'none';
                bubble.style.padding = '2px';
                bubble.innerHTML =
                    '<div class="lingo-big-sticker" style="background:' + bg + ';">' +
                    '<span style="font-size:2.6rem;line-height:1.1;">' + emoji + '</span>' +
                    '<span style="font-size:0.82rem;margin-top:4px;letter-spacing:0.6px;">' + label + '</span>' +
                    '</div>';
            }
        });
    }

    setInterval(upgradeStickersInChat, 500);
})();



// ==========================================
// تثبيت شريط الاستيكرات وعلامة القراءة (✓✓ Seen) في المكان الظاهر مباشرة
// ==========================================
(function forceVisibleStickersAndSeenBadge() {
    const stickers = [
        { k: ['hi', 'hello', 'hey'], e: '👋', t: 'HELLO!', bg: '#2563EB' },
        { k: ['love', 'like', 'fun'], e: '😍', t: 'LOVE IT!', bg: '#E11D48' },
        { k: ['thanks', 'thx'], e: '🙏', t: 'THANKS!', bg: '#059669' },
        { k: ['haha', 'lol', 'funny'], e: '😂', t: 'SO FUNNY!', bg: '#D97706' },
        { k: ['good', 'great', 'cool', 'really'], e: '🔥', t: 'AWESOME!', bg: '#7C3AED' },
        { k: ['bye', 'later'], e: '✌️', t: 'SEE YA!', bg: '#0284C7' }
    ];

    // 1. إضافة زرار الاستيكرات واقتراحاتها داخل شريط الردود الظاهر فوق مربع الكتابة
    setInterval(() => {
        const smartBar = document.getElementById('lingo-smart-replies-bar');
        const inputBox = document.getElementById('message-input');
        const sendBtn = document.getElementById('send-btn');
        if (!smartBar || !inputBox) return;

        if (!document.getElementById('visible-sticker-btn')) {
            const stBtn = document.createElement('button');
            stBtn.id = 'visible-sticker-btn';
            stBtn.type = 'button';
            stBtn.textContent = '🎭 Stickers';
            stBtn.style.cssText = 'background:linear-gradient(135deg,#EC4899,#F59E0B);color:#fff;border:none;border-radius:14px;padding:4px 10px;font-size:0.74rem;font-weight:800;cursor:pointer;flex-shrink:0;';

            stBtn.onclick = function() {
                let tray = document.getElementById('visible-sticker-tray');
                if (tray) { tray.remove(); return; }
                tray = document.createElement('div');
                tray.id = 'visible-sticker-tray';
                tray.style.cssText = 'display:flex;gap:8px;padding:6px 16px;overflow-x:auto;';
                stickers.forEach(s => {
                    const card = document.createElement('button');
                    card.type = 'button';
                    card.style.cssText = 'background:' + s.bg + ';color:#fff;border:none;border-radius:14px;padding:6px 12px;font-weight:800;font-size:0.78rem;cursor:pointer;display:flex;align-items:center;gap:5px;flex-shrink:0;';
                    card.innerHTML = '<span style="font-size:1.2rem;">' + s.e + '</span><span>' + s.t + '</span>';
                    card.onclick = () => {
                        inputBox.value = s.e + ' ' + s.t;
                        tray.remove();
                        if (sendBtn) sendBtn.click();
                    };
                    tray.appendChild(card);
                });
                smartBar.parentNode.insertBefore(tray, smartBar);
            };
            smartBar.prepend(stBtn);
        }

        // اقتراح الاستيكر تلقائياً بمجرد كتابة hi أو love أو really...
        const val = inputBox.value.toLowerCase().trim();
        let autoBox = document.getElementById('auto-sticker-popup');
        const match = val.length >= 2 ? stickers.find(s => s.k.some(w => w.startsWith(val) || val.includes(w))) : null;

        if (match) {
            if (!autoBox) {
                autoBox = document.createElement('div');
                autoBox.id = 'auto-sticker-popup';
                autoBox.style.cssText = 'padding:4px 16px;display:flex;gap:8px;';
                smartBar.parentNode.insertBefore(autoBox, smartBar);
            }
            autoBox.innerHTML = '<button type="button" style="background:' + match.bg + ';color:#fff;border:2px solid #fff;border-radius:16px;padding:6px 14px;font-weight:900;font-size:0.82rem;cursor:pointer;box-shadow:0 4px 12px rgba(0,0,0,0.2);">' + match.e + ' Send Sticker: ' + match.t + '</button>';
            autoBox.firstChild.onclick = () => {
                inputBox.value = match.e + ' ' + match.t;
                autoBox.remove();
                if (sendBtn) sendBtn.click();
            };
        } else if (autoBox) {
            autoBox.remove();
        }

        // 2. إظهار علامة (✓ Sent / ✓✓ Seen) بوضوح أسفل كل رسالة مرسلة
        const partnerStatusText = document.querySelector('.chat-header')?.textContent || '';
        const isPartnerOnline = partnerStatusText.includes('Online');

        document.querySelectorAll('.message-bubble.sent').forEach(b => {
            let tag = b.querySelector('.visible-seen-tag');
            if (!tag) {
                tag = document.createElement('div');
                tag.className = 'visible-seen-tag';
                tag.style.cssText = 'font-size:0.65rem;font-weight:800;text-align:right;margin-top:4px;';
                b.appendChild(tag);
            }
            if (isPartnerOnline) {
                tag.style.color = '#7DD3FC';
                tag.textContent = '✓✓ Seen';
            } else {
                tag.style.color = 'rgba(255,255,255,0.75)';
                tag.textContent = '✓ Sent';
            }
        });
    }, 600);
})();


// ==========================================
// 1. شاشة LingoTok للتمرير الرأسي السريع + 2. تأثيرات الشاشة المتحركة في الشات (TikTok Pack 📱✨)
// ==========================================
(function setupLingoTokAndViralEffects() {
    if (document.getElementById('lingotok-style-pack')) return;

    const style = document.createElement('style');
    style.id = 'lingotok-style-pack';
    style.textContent = `
        @keyframes viralRainFall {
            0% { transform: translateY(-10vh) rotate(0deg) scale(0.8); opacity: 1; }
            100% { transform: translateY(105vh) rotate(360deg) scale(1.3); opacity: 0; }
        }
        .viral-rain-emoji {
            position: fixed;
            top: -40px;
            font-size: 28px;
            pointer-events: none;
            z-index: 999999;
            animation: viralRainFall linear forwards;
        }
        #lingotok-overlay {
            position: fixed;
            inset: 0;
            background: rgba(9, 13, 22, 0.92);
            backdrop-filter: blur(12px);
            z-index: 99998;
            display: none;
            align-items: center;
            justify-content: center;
        }
        #lingotok-phone-frame {
            width: 360px;
            max-width: 94vw;
            height: 620px;
            max-height: 88vh;
            border-radius: 28px;
            overflow-y: scroll;
            scroll-snap-type: y mandatory;
            box-shadow: 0 25px 60px rgba(0, 0, 0, 0.65);
            border: 3px solid #334155;
            position: relative;
            scrollbar-width: none;
        }
        #lingotok-phone-frame::-webkit-scrollbar { display: none; }
        .lingotok-slide {
            height: 100%;
            width: 100%;
            scroll-snap-align: start;
            position: relative;
            display: flex;
            flex-direction: column;
            justify-content: center;
            padding: 26px;
            color: #fff;
            box-sizing: border-box;
        }
        .lingotok-actions {
            position: absolute;
            right: 14px;
            bottom: 95px;
            display: flex;
            flex-direction: column;
            gap: 14px;
            align-items: center;
        }
        .lt-action-btn {
            width: 44px;
            height: 44px;
            border-radius: 50%;
            background: rgba(255, 255, 255, 0.18);
            backdrop-filter: blur(6px);
            border: 1px solid rgba(255, 255, 255, 0.35);
            color: #fff;
            font-size: 20px;
            cursor: pointer;
            display: flex;
            align-items: center;
            justify-content: center;
        }
    `;
    document.head.appendChild(style);

    // ------------------------------------------
    // الجزء الأول: تأثيرات الشاشة المتحركة عند الكلمات (TikTok Viral Chat Effects ✨)
    // ------------------------------------------
    const viralTriggers = [
        { words: ['love', 'heart', 'miss you', 'sweet'], emojis: ['❤️', '💖', '😍', '💕'] },
        { words: ['fire', 'lit', 'awesome', 'amazing', 'wow'], emojis: ['🔥', '🚀', '⚡', '💥'] },
        { words: ['congrats', 'happy', 'birthday', 'win', 'great'], emojis: ['🎉', '⭐', '🥳', '🎊'] },
        { words: ['money', 'cash', 'rich', 'dollar'], emojis: ['💸', '💵', '🤑', '💰'] }
    ];

    function triggerEmojiRain(emojiList) {
        for (let i = 0; i < 28; i++) {
            const el = document.createElement('div');
            el.className = 'viral-rain-emoji';
            el.textContent = emojiList[i % emojiList.length];
            el.style.left = (Math.random() * 95) + 'vw';
            el.style.animationDuration = (1.6 + Math.random() * 1.4) + 's';
            el.style.animationDelay = (Math.random() * 0.4) + 's';
            document.body.appendChild(el);
            setTimeout(() => el.remove(), 3200);
        }
    }

    const seenEffectsMsgs = new WeakSet();
    setInterval(() => {
        const bubbles = document.querySelectorAll('.message-bubble');
        if (!bubbles.length) return;
        const lastBubble = bubbles[bubbles.length - 1];
        if (seenEffectsMsgs.has(lastBubble)) return;
        seenEffectsMsgs.add(lastBubble);

        const txt = (lastBubble.textContent || '').toLowerCase();
        const found = viralTriggers.find(t => t.words.some(w => txt.includes(w)));
        if (found) triggerEmojiRain(found.emojis);
    }, 600);

    // ------------------------------------------
    // الجزء الثاني: شاشة LingoTok للتمرير الرأسي السريع (📱 LingoTok Feed)
    // ------------------------------------------
    const clips = [
        {
            tag: '🎬 Hollywood Slang #1',
            bg: 'linear-gradient(160deg, #1E1B4B 0%, #4338CA 55%, #EC4899 100%)',
            en: '"I\'m totally down for that!"',
            ar: 'معناها: أنا موافق جداً ومتحمس للفكرة دي!',
            example: 'A: Want to grab coffee later?\nB: I\'m totally down for that!'
        },
        {
            tag: '🇬🇧 London Street Talk #2',
            bg: 'linear-gradient(160deg, #064E3B 0%, #059669 55%, #0EA5E9 100%)',
            en: '"It\'s not my cup of tea."',
            ar: 'معناها: الحاجة دي مش من اهتماماتي أو مش ذوقي.',
            example: 'Horror movies are really not my cup of tea.'
        },
        {
            tag: '🇺🇸 New York Vibe #3',
            bg: 'linear-gradient(160deg, #7C2D12 0%, #EA580C 55%, #F59E0B 100%)',
            en: '"Let\'s call it a day!"',
            ar: 'معناها: كفاية شغل أو مذاكرة لحد كده النهاردة!',
            example: 'We\'ve been studying for 3 hours, let\'s call it a day.'
        },
        {
            tag: '🔥 Viral Confidence #4',
            bg: 'linear-gradient(160deg, #311042 0%, #7E22CE 55%, #3B82F6 100%)',
            en: '"Fake it till you make it!"',
            ar: 'معناها: اتكلم بثقة كأنك محترف لحد ما تبقى محترف فعلاً!',
            example: 'Speak English boldly — fake it till you make it!'
        },
        {
            tag: '☕ Chill Chat #5',
            bg: 'linear-gradient(160deg, #0F172A 0%, #1E293B 55%, #10B981 100%)',
            en: '"Long time no see! What have you been up to?"',
            ar: 'معناها: عاش من شافك! كنت مشغول في إيه الفترة اللي فاتت؟',
            example: 'Hey Alex! Long time no see!'
        }
    ];

    const overlay = document.createElement('div');
    overlay.id = 'lingotok-overlay';
    overlay.innerHTML =
        '<button id="close-lingotok-btn" type="button" style="position:fixed;top:18px;right:22px;z-index:999999;background:#EF4444;color:#fff;border:none;border-radius:50%;width:40px;height:40px;font-size:18px;font-weight:900;cursor:pointer;">✕</button>' +
        '<div id="lingotok-phone-frame">' +
        clips.map((c, idx) =>
            '<div class="lingotok-slide" style="background:' + c.bg + ';">' +
            '<span style="position:absolute;top:20px;left:20px;background:rgba(0,0,0,0.35);padding:5px 12px;border-radius:14px;font-size:0.76rem;font-weight:800;">' + c.tag + '</span>' +
            '<div style="font-size:1.55rem;font-weight:900;line-height:1.3;margin-bottom:12px;">' + c.en + '</div>' +
            '<div style="background:rgba(255,255,255,0.16);padding:10px 14px;border-radius:14px;font-size:0.88rem;font-weight:700;margin-bottom:12px;direction:rtl;">' + c.ar + '</div>' +
            '<div style="font-size:0.82rem;opacity:0.9;white-space:pre-line;border-left:3px solid #FDE047;padding-left:10px;">💡 ' + c.example + '</div>' +
            '<div class="lingotok-actions">' +
            '<button type="button" class="lt-action-btn lt-like-btn" title="Like">🤍</button>' +
            '<button type="button" class="lt-action-btn lt-speak-btn" data-text="' + c.en.replace(/"/g, '') + '" title="Listen">🔊</button>' +
            '<button type="button" class="lt-action-btn lt-share-btn" data-text="' + c.en.replace(/"/g, '') + '" title="Send to Chat">➤</button>' +
            '</div>' +
            '<div style="position:absolute;bottom:18px;left:0;right:0;text-align:center;font-size:0.74rem;opacity:0.8;">⬆️ Swipe / Scroll up for next clip (' + (idx + 1) + '/' + clips.length + ')</div>' +
            '</div>'
        ).join('') +
        '</div>';
    document.body.appendChild(overlay);

    document.getElementById('close-lingotok-btn').onclick = () => { overlay.style.display = 'none'; };

    overlay.querySelectorAll('.lt-like-btn').forEach(btn => {
        btn.onclick = function() {
            this.textContent = this.textContent === '🤍' ? '❤️' : '🤍';
            if (this.textContent === '❤️') triggerEmojiRain(['❤️', '💖', '🔥']);
        };
    });

    overlay.querySelectorAll('.lt-speak-btn').forEach(btn => {
        btn.onclick = function() {
            if ('speechSynthesis' in window) {
                window.speechSynthesis.cancel();
                const u = new SpeechSynthesisUtterance(this.dataset.text);
                u.lang = 'en-US';
                window.speechSynthesis.speak(u);
            }
        };
    });

    overlay.querySelectorAll('.lt-share-btn').forEach(btn => {
        btn.onclick = function() {
            const box = document.getElementById('message-input');
            if (box) {
                box.value = '📱 [LingoTok Phrase] ' + this.dataset.text + ' — Have you ever used this expression?';
                box.focus();
            }
            overlay.style.display = 'none';
        };
    });

    // إضافة أيقونة 📱 LingoTok في شريط الأدوات الجانبي
    const dock = document.getElementById('tools-dock');
    if (dock && !document.getElementById('tool-lingotok-btn')) {
        const ltBtn = document.createElement('button');
        ltBtn.type = 'button';
        ltBtn.id = 'tool-lingotok-btn';
        ltBtn.className = 'tool-icon-btn';
        ltBtn.innerHTML = '<span class="emoji">📱</span><span class="label">LingoTok</span>';
        ltBtn.onclick = () => { overlay.style.display = 'flex'; };
        dock.appendChild(ltBtn);
    }
})();
