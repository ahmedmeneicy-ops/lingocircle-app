window.addEventListener('DOMContentLoaded', function() {
    setTimeout(function() {
        if (document.getElementById('lingotok-floating-btn')) return;

        // 1. زرار LingoTok الوردي المضيء فوق مربع الكتابة على اليمين
        const btn = document.createElement('button');
        btn.id = 'lingotok-floating-btn';
        btn.type = 'button';
        btn.textContent = '📱 LingoTok';
        btn.style.cssText = 'position:fixed;bottom:85px;right:20px;z-index:99999;background:linear-gradient(135deg,#0F172A,#EC4899);color:#fff;border:2px solid #fff;border-radius:22px;padding:9px 16px;font-size:0.85rem;font-weight:900;cursor:pointer;box-shadow:0 8px 20px rgba(236,72,153,0.45);';
        document.body.appendChild(btn);

        // 2. شاشة العرض الرأسية زي تيك توك
        const clips = [
            { tag: '🎬 Hollywood Slang #1', bg: 'linear-gradient(160deg, #1E1B4B, #4338CA, #EC4899)', en: '"I\'m totally down for that!"', ar: 'معناها: أنا موافق جداً ومتحمس للفكرة دي!' },
            { tag: '🇬🇧 London Street #2', bg: 'linear-gradient(160deg, #064E3B, #059669, #0EA5E9)', en: '"It\'s not my cup of tea."', ar: 'معناها: الحاجة دي مش من اهتماماتي أو ذوقي.' },
            { tag: '🇺🇸 New York Vibe #3', bg: 'linear-gradient(160deg, #7C2D12, #EA580C, #F59E0B)', en: '"Let\'s call it a day!"', ar: 'معناها: كفاية شغل أو مذاكرة لحد كده النهاردة!' }
        ];

        const overlay = document.createElement('div');
        overlay.style.cssText = 'position:fixed;inset:0;background:rgba(9,13,22,0.92);z-index:999999;display:none;align-items:center;justify-content:center;';
        overlay.innerHTML =
            '<button id="close-lt" type="button" style="position:fixed;top:18px;right:22px;background:#EF4444;color:#fff;border:none;border-radius:50%;width:40px;height:40px;font-size:18px;font-weight:900;cursor:pointer;">✕</button>' +
            '<div style="width:340px;max-width:92vw;height:560px;border-radius:26px;overflow-y:scroll;scroll-snap-type:y mandatory;border:3px solid #6366F1;">' +
            clips.map((c, i) =>
                '<div style="height:100%;scroll-snap-align:start;background:' + c.bg + ';padding:26px;color:#fff;display:flex;flex-direction:column;justify-content:center;box-sizing:border-box;">' +
                '<div style="font-size:0.78rem;opacity:0.85;margin-bottom:10px;">' + c.tag + '</div>' +
                '<div style="font-size:1.5rem;font-weight:900;margin-bottom:14px;">' + c.en + '</div>' +
                '<div style="background:rgba(255,255,255,0.18);padding:12px;border-radius:14px;font-size:0.9rem;direction:rtl;">' + c.ar + '</div>' +
                '<div style="margin-top:24px;text-align:center;font-size:0.75rem;opacity:0.8;">⬆️ اسحب لفوق للفيديو اللي بعده (' + (i + 1) + '/' + clips.length + ')</div>' +
                '</div>'
            ).join('') +
            '</div>';
        document.body.appendChild(overlay);

        btn.onclick = () => { overlay.style.display = 'flex'; };
        document.getElementById('close-lt').onclick = () => { overlay.style.display = 'none'; };
    }, 1000);
});


// ==========================================
// ترقية LingoTok لتشغيل فيديوهات حقيقية في الخلفية زي تيك توك 🎬📱
// ==========================================
(function upgradeLingoTokToRealVideos() {
    const videoClips = [
        {
            tag: '🎬 Hollywood Vibe #1',
            video: 'https://mixkit.co',
            en: '"I\'m totally down for that!"',
            ar: 'معناها: أنا موافق جداً ومتحمس للفكرة دي!',
            ex: 'Want to grab coffee later? — I\'m totally down for that!'
        },
        {
            tag: '🇬🇧 London Streets #2',
            video: 'https://mixkit.co',
            en: '"It\'s not my cup of tea."',
            ar: 'معناها: الحاجة دي مش من اهتماماتي أو مش ذوقي.',
            ex: 'Horror movies are really not my cup of tea.'
        },
        {
            tag: '🇺🇸 New York City #3',
            video: 'https://mixkit.co',
            en: '"Let\'s call it a day!"',
            ar: 'معناها: كفاية شغل أو مذاكرة لحد كده النهاردة!',
            ex: 'We studied for 3 hours, let\'s call it a day.'
        },
        {
            tag: '☕ Chill Coffee Chat #4',
            video: 'https://mixkit.co',
            en: '"Long time no see! What have you been up to?"',
            ar: 'معناها: عاش من شافك! كنت مشغول في إيه الفترة اللي فاتت؟',
            ex: 'Hey Alex! Long time no see!'
        }
    ];

    setInterval(() => {
        const frame = document.getElementById('lingotok-phone-frame');
        if (!frame || frame.dataset.videoUpgraded) return;
        frame.dataset.videoUpgraded = '1';

        frame.innerHTML = videoClips.map((c, idx) =>
            '<div class="lingotok-slide" style="position:relative;overflow:hidden;background:#0F172A;padding:24px 66px 24px 22px;">' +
            '<video src="' + c.video + '" autoplay loop muted playsinline style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:0.55;z-index:0;"></video>' +
            '<div style="position:absolute;inset:0;background:linear-gradient(180deg,rgba(0,0,0,0.4) 0%,rgba(0,0,0,0.75) 100%);z-index:1;"></div>' +
            '<div style="position:relative;z-index:2;">' +
            '<span style="display:inline-block;background:rgba(236,72,153,0.85);padding:4px 12px;border-radius:14px;font-size:0.74rem;font-weight:800;margin-bottom:14px;">' + c.tag + '</span>' +
            '<div style="font-size:1.45rem;font-weight:900;line-height:1.3;margin-bottom:12px;text-shadow:0 2px 8px rgba(0,0,0,0.6);">' + c.en + '</div>' +
            '<div style="background:rgba(15,23,42,0.75);border:1px solid rgba(255,255,255,0.2);padding:10px 12px;border-radius:14px;font-size:0.84rem;font-weight:700;margin-bottom:12px;direction:rtl;">' + c.ar + '</div>' +
            '<div style="font-size:0.8rem;opacity:0.95;border-left:3px solid #FDE047;padding-left:10px;">💡 ' + c.ex + '</div>' +
            '</div>' +
            '<div class="lingotok-actions" style="z-index:3;right:12px;bottom:85px;">' +
            '<button type="button" class="lt-action-btn lt-like-btn" title="Like">🤍</button>' +
            '<button type="button" class="lt-action-btn lt-speak-btn" data-text="' + c.en.replace(/"/g, '') + '" title="Listen">🔊</button>' +
            '<button type="button" class="lt-action-btn lt-share-btn" data-text="' + c.en.replace(/"/g, '') + '" title="Send to Chat">➤</button>' +
            '</div>' +
            '<div style="position:absolute;bottom:16px;left:0;right:0;text-align:center;font-size:0.74rem;opacity:0.85;z-index:2;">⬆️ Swipe up for next video (' + (idx + 1) + '/' + videoClips.length + ')</div>' +
            '</div>'
        ).join('');

        // تفعيل أزرار اللايك والنطق والإرسال للفيديوهات الجديدة
        frame.querySelectorAll('.lt-like-btn').forEach(btn => {
            btn.onclick = function() {
                this.textContent = this.textContent === '🤍' ? '❤️' : '🤍';
            };
        });
        frame.querySelectorAll('.lt-speak-btn').forEach(btn => {
            btn.onclick = function() {
                if ('speechSynthesis' in window) {
                    window.speechSynthesis.cancel();
                    const u = new SpeechSynthesisUtterance(this.dataset.text);
                    u.lang = 'en-US';
                    window.speechSynthesis.speak(u);
                }
            };
        });
        frame.querySelectorAll('.lt-share-btn').forEach(btn => {
            btn.onclick = function() {
                const box = document.getElementById('message-input');
                if (box) {
                    box.value = '🎬 [LingoTok Video] ' + this.dataset.text + ' — Have you ever heard this?';
                    box.focus();
                }
                const ov = document.getElementById('lingotok-overlay');
                if (ov) ov.style.display = 'none';
            };
        });
    }, 800);
})();


// ==========================================
// إضافة (2. تحدي النطق 🎙️ + 3. الرتبة وسلسلة الحماس 🔥 + 4. الرسائل المختفية 💣)
// ==========================================
window.addEventListener('DOMContentLoaded', function() {
    setTimeout(function() {
        if (document.getElementById('lingo-pro-pack-dock')) return;

        // 1. الرتبة وسلسلة الحماس اليومية في الهيدر
        const todayStr = new Date().toDateString();
        const lastVisit = localStorage.getItem('lingo_last_visit_day');
        let streakDays = parseInt(localStorage.getItem('lingo_daily_streak') || '1', 10);

        if (lastVisit !== todayStr) {
            const yesterday = new Date(Date.now() - 86400000).toDateString();
            streakDays = (lastVisit === yesterday) ? streakDays + 1 : 1;
            localStorage.setItem('lingo_daily_streak', streakDays);
            localStorage.setItem('lingo_last_visit_day', todayStr);
        }

        const totalXp = parseInt(localStorage.getItem('lingo_user_xp') || '10', 10);
        let rankTitle = '🌱 Rookie';
        if (totalXp >= 200) rankTitle = '👑 Language Legend';
        else if (totalXp >= 100) rankTitle = '🔥 Fluent Pro';
        else if (totalXp >= 40) rankTitle = '⚡ Rising Star';

        const topCard = document.querySelector('.sidebar > div:first-child');
        if (topCard && !document.getElementById('user-rank-streak-bar')) {
            const rankBar = document.createElement('div');
            rankBar.id = 'user-rank-streak-bar';
            rankBar.style.cssText = 'display:flex;gap:6px;margin-top:8px;flex-wrap:wrap;';
            rankBar.innerHTML =
                '<span style="background:rgba(255,255,255,0.18);padding:3px 9px;border-radius:10px;font-size:0.72rem;font-weight:800;">' + rankTitle + '</span>' +
                '<span style="background:rgba(245,158,11,0.28);border:1px solid rgba(253,224,71,0.5);padding:3px 9px;border-radius:10px;font-size:0.72rem;font-weight:800;">🔥 ' + streakDays + ' Day Streak</span>';
            topCard.appendChild(rankBar);
        }

        // 2. أزرار تحدي الصوت (🎙️ Voice Duet) ووضع الاختفاء (💣 Vanish Mode)
        const dock = document.createElement('div');
        dock.id = 'lingo-pro-pack-dock';
        dock.style.cssText = 'position:fixed;bottom:135px;right:20px;z-index:99997;display:flex;flex-direction:column;gap:8px;align-items:flex-end;';

        const vanishBtn = document.createElement('button');
        vanishBtn.type = 'button';
        vanishBtn.textContent = '💣 Vanish: OFF';
        vanishBtn.style.cssText = 'background:#1E293B;color:#F8FAFC;border:2px solid #64748B;border-radius:20px;padding:7px 14px;font-size:0.78rem;font-weight:800;cursor:pointer;box-shadow:0 6px 16px rgba(0,0,0,0.3);';

        const duetBtn = document.createElement('button');
        duetBtn.type = 'button';
        duetBtn.textContent = '🎙️ Voice Duet';
        duetBtn.style.cssText = 'background:linear-gradient(135deg,#4F46E5,#7C3AED);color:#fff;border:2px solid #fff;border-radius:20px;padding:8px 14px;font-size:0.8rem;font-weight:900;cursor:pointer;box-shadow:0 6px 18px rgba(99,102,241,0.4);';

        dock.appendChild(vanishBtn);
        dock.appendChild(duetBtn);
        document.body.appendChild(dock);

        // 3. وضع الرسائل المختفية بعد 10 ثواني
        let isVanishActive = false;
        vanishBtn.onclick = function() {
            isVanishActive = !isVanishActive;
            this.textContent = isVanishActive ? '💣 Vanish: ON (10s)' : '💣 Vanish: OFF';
            this.style.background = isVanishActive ? 'linear-gradient(135deg,#DC2626,#991B1B)' : '#1E293B';
            this.style.borderColor = isVanishActive ? '#FCA5A5' : '#64748B';
        };

        const trackedVanish = new WeakSet();
        setInterval(() => {
            if (!isVanishActive) return;
            const sentBubbles = document.querySelectorAll('.message-bubble.sent');
            if (!sentBubbles.length) return;
            const lastSent = sentBubbles[sentBubbles.length - 1];
            if (trackedVanish.has(lastSent)) return;
            trackedVanish.add(lastSent);

            const timerBadge = document.createElement('div');
            timerBadge.style.cssText = 'font-size:0.65rem;color:#FCA5A5;font-weight:800;margin-top:3px;';
            timerBadge.textContent = '💣 Vanishing in 10s...';
            lastSent.appendChild(timerBadge);

            setTimeout(() => {
                lastSent.style.transition = 'opacity 0.6s ease, transform 0.6s ease';
                lastSent.style.opacity = '0';
                lastSent.style.transform = 'scale(0.85)';
                setTimeout(() => lastSent.remove(), 650);
            }, 10000);
        }, 700);

        // 4. تحدي تقليد النطق الصوتي (🎙️ Voice Duet)
        const phrases = [
            "I'm totally down for that!",
            "Could you say that again, please?",
            "It's not really my cup of tea.",
            "Nice to finally meet you in person!",
            "Let's grab a coffee and practice English!"
        ];

        duetBtn.onclick = function() {
            const modal = document.getElementById('custom-tool-modal');
            const titleEl = document.getElementById('tool-modal-title');
            const bodyEl = document.getElementById('tool-modal-body');
            if (!modal || !titleEl || !bodyEl) return;

            const target = phrases[Math.floor(Math.random() * phrases.length)];
            titleEl.textContent = '🎙️ TikTok Voice Duet Challenge';
            bodyEl.innerHTML =
                '<p style="font-size:0.8rem;color:#475569;margin-top:0;">1. Listen to the native speaker. 2. Tap Record and repeat it out loud to score your accent!</p>' +
                '<div style="background:#EEF2FF;border:1.5px solid #C7D2FE;padding:14px;border-radius:14px;text-align:center;margin-bottom:12px;">' +
                '<div style="font-size:1.05rem;font-weight:900;color:#1E1B4B;margin-bottom:10px;">"' + target + '"</div>' +
                '<button type="button" id="duet-play-btn" style="padding:7px 16px;background:#4F46E5;color:#fff;border:none;border-radius:12px;font-weight:800;font-size:0.8rem;cursor:pointer;">🔊 Listen First</button>' +
                '</div>' +
                '<button type="button" id="duet-rec-btn" style="width:100%;padding:12px;background:linear-gradient(135deg,#EF4444,#EC4899);color:#fff;border:none;border-radius:14px;font-weight:900;font-size:0.9rem;cursor:pointer;">🎤 Tap to Record Your Voice</button>' +
                '<div id="duet-res-box" style="margin-top:12px;text-align:center;font-size:0.86rem;font-weight:800;"></div>';

            modal.classList.add('open');

            document.getElementById('duet-play-btn').onclick = () => {
                if ('speechSynthesis' in window) {
                    window.speechSynthesis.cancel();
                    const u = new SpeechSynthesisUtterance(target);
                    u.lang = 'en-US';
                    window.speechSynthesis.speak(u);
                }
            };

            document.getElementById('duet-rec-btn').onclick = function() {
                const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
                const resBox = document.getElementById('duet-res-box');
                if (!SR) {
                    resBox.innerHTML = '<span style="color:#DC2626;">Use Google Chrome or Edge for Voice Duet!</span>';
                    return;
                }

                const rec = new SR();
                rec.lang = 'en-US';
                this.textContent = '🔴 Listening... Speak now!';

                rec.onresult = (ev) => {
                    const spoken = ev.results[0][0].transcript.toLowerCase();
                    const words = target.toLowerCase().replace(/[^a-z\s]/g, '').split(/\s+/);
                    const hits = words.filter(w => spoken.includes(w)).length;
                    const pct = Math.min(100, Math.max(45, Math.round((hits / words.length) * 100)));

                    const newXp = parseInt(localStorage.getItem('lingo_user_xp') || '10', 10) + 15;
                    localStorage.setItem('lingo_user_xp', newXp);

                    resBox.innerHTML =
                        '<div style="color:#15803D;font-size:1rem;">🔥 Accent Match: ' + pct + '% (+15 XP)</div>' +
                        '<div style="color:#475569;font-size:0.78rem;margin-top:4px;">You said: "' + spoken + '"</div>';
                    if (pct >= 80 && typeof launchConfettiCelebration === 'function') launchConfettiCelebration();
                };

                rec.onend = () => { this.textContent = '🎤 Try Again'; };
                rec.start();
            };
        };
    }, 1200);
});


// إظهار شريط الرتبة وسلسلة الحماس تحت كلمة LingoCircle بوضوح وعدم اختبائه
setTimeout(function() {
    const topCard = document.querySelector('.sidebar > div:first-child');
    const rankBar = document.getElementById('user-rank-streak-bar');
    if (topCard && rankBar) {
        topCard.style.flexWrap = 'wrap';
        rankBar.style.width = '100%';
        rankBar.style.marginTop = '8px';
    }
}, 1500);


// ==========================================
// ترقية LingoTok لتكون 100% بالإنجليزي العالمي المبسط (Global Edition)
// ==========================================
setTimeout(function() {
    const frame = document.getElementById('lingotok-phone-frame');
    if (!frame) return;

    const globalSlides = [
        {
            tag: '🎬 Hollywood Slang #1',
            video: 'https://mixkit.co',
            en: '"I\'m totally down for that!"',
            def: 'Meaning: I completely agree and I am excited to join!',
            ex: 'Want to grab coffee later? — I\'m totally down for that!'
        },
        {
            tag: '🇬🇧 London Street Talk #2',
            video: 'https://mixkit.co',
            en: '"It\'s not my cup of tea."',
            def: 'Meaning: It is not something I enjoy or feel interested in.',
            ex: 'Horror movies are really not my cup of tea.'
        },
        {
            tag: '🇺🇸 New York Vibe #3',
            video: 'https://mixkit.co',
            en: '"Let\'s call it a day!"',
            def: 'Meaning: Let\'s stop working or studying for today!',
            ex: 'We have studied for 3 hours, let\'s call it a day.'
        },
        {
            tag: '🔥 Daily Confidence #4',
            video: 'https://mixkit.co',
            en: '"Long time no see! What have you been up to?"',
            def: 'Meaning: Friendly greeting when you haven\'t met someone in a while.',
            ex: 'Hey Alex! Long time no see!'
        }
    ];

    frame.innerHTML = globalSlides.map((c, idx) =>
        '<div class="lingotok-slide" style="position:relative;overflow:hidden;background:#0F172A;padding:24px 66px 24px 22px;">' +
        '<video src="' + c.video + '" autoplay loop muted playsinline style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:0.55;z-index:0;"></video>' +
        '<div style="position:absolute;inset:0;background:linear-gradient(180deg,rgba(0,0,0,0.4) 0%,rgba(0,0,0,0.78) 100%);z-index:1;"></div>' +
        '<div style="position:relative;z-index:2;">' +
        '<span style="display:inline-block;background:rgba(236,72,153,0.85);padding:4px 12px;border-radius:14px;font-size:0.74rem;font-weight:800;margin-bottom:14px;">' + c.tag + '</span>' +
        '<div style="font-size:1.45rem;font-weight:900;line-height:1.3;margin-bottom:12px;text-shadow:0 2px 8px rgba(0,0,0,0.6);">' + c.en + '</div>' +
        '<div style="background:rgba(15,23,42,0.75);border:1px solid rgba(255,255,255,0.2);padding:10px 12px;border-radius:14px;font-size:0.84rem;font-weight:700;margin-bottom:12px;color:#E2E8F0;">' + c.def + '</div>' +
        '<div style="font-size:0.8rem;opacity:0.95;border-left:3px solid #FDE047;padding-left:10px;">💡 ' + c.ex + '</div>' +
        '</div>' +
        '<div class="lingotok-actions" style="z-index:3;right:12px;bottom:85px;">' +
        '<button type="button" class="lt-action-btn lt-like-btn" title="Like">🤍</button>' +
        '<button type="button" class="lt-action-btn lt-speak-btn" data-text="' + c.en.replace(/"/g, '') + '" title="Listen">🔊</button>' +
        '<button type="button" class="lt-action-btn lt-share-btn" data-text="' + c.en.replace(/"/g, '') + '" title="Send to Chat">➤</button>' +
        '</div>' +
        '<div style="position:absolute;bottom:16px;left:0;right:0;text-align:center;font-size:0.74rem;opacity:0.85;z-index:2;">⬆️ Swipe up for next clip (' + (idx + 1) + '/' + globalSlides.length + ')</div>' +
        '</div>'
    ).join('');

    frame.querySelectorAll('.lt-like-btn').forEach(btn => {
        btn.onclick = function() { this.textContent = this.textContent === '🤍' ? '❤️' : '🤍'; };
    });
    frame.querySelectorAll('.lt-speak-btn').forEach(btn => {
        btn.onclick = function() {
            if ('speechSynthesis' in window) {
                window.speechSynthesis.cancel();
                const u = new SpeechSynthesisUtterance(this.dataset.text);
                u.lang = 'en-US';
                window.speechSynthesis.speak(u);
            }
        };
    });
    frame.querySelectorAll('.lt-share-btn').forEach(btn => {
        btn.onclick = function() {
            const box = document.getElementById('message-input');
            if (box) { box.value = '🎬 [LingoTok] ' + this.dataset.text; box.focus(); }
            const ov = document.getElementById('lingotok-overlay');
            if (ov) ov.style.display = 'none';
        };
    });
}, 1400);
