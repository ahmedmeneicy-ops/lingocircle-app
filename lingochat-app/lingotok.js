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
