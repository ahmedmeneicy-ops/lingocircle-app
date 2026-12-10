window.addEventListener('DOMContentLoaded', function() {
    setTimeout(function() {
        if (document.getElementById('lingotok-floating-btn')) return;

        // 1. التنسيقات الأساسية لشاشة LingoTok
        const style = document.createElement('style');
        style.textContent = `
            #lingotok-overlay {
                position: fixed;
                inset: 0;
                background: rgba(9, 13, 22, 0.94);
                backdrop-filter: blur(12px);
                z-index: 999998;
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
                box-shadow: 0 25px 60px rgba(0, 0, 0, 0.7);
                border: 3px solid #6366F1;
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
                padding: 24px 66px 24px 22px;
                color: #fff;
                box-sizing: border-box;
                overflow: hidden;
            }
            .lt-action-btn {
                width: 44px;
                height: 44px;
                border-radius: 50%;
                background: rgba(255, 255, 255, 0.2);
                backdrop-filter: blur(6px);
                border: 1px solid rgba(255, 255, 255, 0.4);
                color: #fff;
                font-size: 20px;
                cursor: pointer;
                display: flex;
                align-items: center;
                justify-content: center;
            }
        `;
        document.head.appendChild(style);

        // 2. مكتبة مشاهد LingoTok العالمية (100% بالإنجليزي + فيديوهات حية سريعة)
        const globalClips = [
            {
                tag: '🎬 Hollywood Slang #1',
                bg: 'linear-gradient(160deg, #1E1B4B, #4338CA, #EC4899)',
                video: 'https://googleapis.com',
                en: '"I\'m totally down for that!"',
                def: 'Meaning: I completely agree and I am excited to join!',
                ex: 'Want to grab coffee later? — I\'m totally down for that!'
            },
            {
                tag: '🇬🇧 London Street Talk #2',
                bg: 'linear-gradient(160deg, #064E3B, #059669, #0EA5E9)',
                video: 'https://googleapis.com',
                en: '"It\'s not my cup of tea."',
                def: 'Meaning: It is not something I enjoy or feel interested in.',
                ex: 'Horror movies are really not my cup of tea.'
            },
            {
                tag: '🇺🇸 New York Vibe #3',
                bg: 'linear-gradient(160deg, #7C2D12, #EA580C, #F59E0B)',
                video: 'https://googleapis.com',
                en: '"Let\'s call it a day!"',
                def: 'Meaning: Let\'s stop working or studying for today!',
                ex: 'We have studied for 3 hours, let\'s call it a day.'
            },
            {
                tag: '🔥 Daily Confidence #4',
                bg: 'linear-gradient(160deg, #311042, #7E22CE, #3B82F6)',
                video: 'https://googleapis.com',
                en: '"Long time no see! What have you been up to?"',
                def: 'Meaning: Friendly greeting when you haven\'t met someone in a while.',
                ex: 'Hey Alex! Long time no see!'
            }
        ];

        const overlay = document.createElement('div');
        overlay.id = 'lingotok-overlay';
        overlay.innerHTML =
            '<button id="close-lt-btn" type="button" style="position:fixed;top:18px;right:22px;z-index:999999;background:#EF4444;color:#fff;border:none;border-radius:50%;width:42px;height:42px;font-size:18px;font-weight:900;cursor:pointer;">✕</button>' +
            '<div id="lingotok-phone-frame">' +
            globalClips.map((c, idx) =>
                '<div class="lingotok-slide" style="background:' + c.bg + ';">' +
                '<video src="' + c.video + '" autoplay loop muted playsinline style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:0.45;z-index:0;"></video>' +
                '<div style="position:absolute;inset:0;background:linear-gradient(180deg,rgba(0,0,0,0.35) 0%,rgba(0,0,0,0.75) 100%);z-index:1;"></div>' +
                '<div style="position:relative;z-index:2;">' +
                '<span style="display:inline-block;background:rgba(236,72,153,0.9);padding:4px 12px;border-radius:14px;font-size:0.74rem;font-weight:800;margin-bottom:14px;">' + c.tag + '</span>' +
                '<div style="font-size:1.45rem;font-weight:900;line-height:1.3;margin-bottom:12px;text-shadow:0 2px 8px rgba(0,0,0,0.6);">' + c.en + '</div>' +
                '<div style="background:rgba(15,23,42,0.78);border:1px solid rgba(255,255,255,0.25);padding:10px 12px;border-radius:14px;font-size:0.84rem;font-weight:700;margin-bottom:12px;color:#F8FAFC;">' + c.def + '</div>' +
                '<div style="font-size:0.8rem;opacity:0.95;border-left:3px solid #FDE047;padding-left:10px;">💡 ' + c.ex + '</div>' +
                '</div>' +
                '<div style="position:absolute;right:12px;bottom:85px;display:flex;flex-direction:column;gap:12px;z-index:3;">' +
                '<button type="button" class="lt-action-btn lt-like-btn" title="Like">🤍</button>' +
                '<button type="button" class="lt-action-btn lt-speak-btn" data-text="' + c.en.replace(/"/g, '') + '" title="Listen">🔊</button>' +
                '<button type="button" class="lt-action-btn lt-share-btn" data-text="' + c.en.replace(/"/g, '') + '" title="Send to Chat">➤</button>' +
                '</div>' +
                '<div style="position:absolute;bottom:16px;left:0;right:0;text-align:center;font-size:0.74rem;opacity:0.85;z-index:2;">⬆️ Swipe up for next clip (' + (idx + 1) + '/' + globalClips.length + ')</div>' +
                '</div>'
            ).join('') +
            '</div>';
        document.body.appendChild(overlay);

        document.getElementById('close-lt-btn').onclick = () => { overlay.style.display = 'none'; };
        overlay.querySelectorAll('.lt-like-btn').forEach(btn => {
            btn.onclick = function() { this.textContent = this.textContent === '🤍' ? '❤️' : '🤍'; };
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
                if (box) { box.value = '🎬 [LingoTok] ' + this.dataset.text; box.focus(); }
                overlay.style.display = 'none';
            };
        });

        // 3. زر LingoTok العائم
        const ltLaunchBtn = document.createElement('button');
        ltLaunchBtn.id = 'lingotok-floating-btn';
        ltLaunchBtn.type = 'button';
        ltLaunchBtn.textContent = '📱 LingoTok';
        ltLaunchBtn.style.cssText = 'position:fixed;bottom:82px;right:20px;z-index:99997;background:linear-gradient(135deg,#0F172A,#EC4899);color:#fff;border:2px solid #fff;border-radius:22px;padding:9px 16px;font-size:0.82rem;font-weight:900;cursor:pointer;box-shadow:0 8px 22px rgba(236,72,153,0.45);';
        ltLaunchBtn.onclick = () => { overlay.style.display = 'flex'; };
        document.body.appendChild(ltLaunchBtn);
    }, 900);
});
