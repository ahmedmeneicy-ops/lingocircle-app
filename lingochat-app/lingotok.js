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
