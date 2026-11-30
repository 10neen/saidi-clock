const ARABIC_DAYS = ["الأحد", "الإثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"];
const GREG_MONTHS = ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"];
const COPTIC_MONTHS = ["توت", "بابه", "هاتور", "كيهك", "طوبة", "أمشير", "برمهات", "برمودة", "بشنس", "بؤونة", "أبيب", "مسرى", "نسيء"];

function toArabicDigits(num) {
    return String(num).replace(/\d/g, d => "٠١٢٣٤٥٦٧٨٩"[d]);
}

// تحديث الساعة الرقمية الحية كل ثانية

function updateLiveClock() {
    const clockEl = document.getElementById("digitalClock");
    if (!clockEl) return;
    const now = new Date();
    let hours = now.getHours();
    const minutes = String(now.getMinutes()).padStart(2, "0");
    const seconds = String(now.getSeconds()).padStart(2, "0");
    const periodAr = hours >= 12 ? "مساءً" : "صباحاً";
    hours = hours % 12 || 12;
    const hStr = String(hours).padStart(2, "0");
    clockEl.textContent = `${toArabicDigits(`${hStr}:${minutes}:${seconds}`)} ${periodAr}`;
}


function formatTime12(timeStr) {
    if (!timeStr) return "--:--";
    const clean = timeStr.split(" ")[0];
    let [h, m] = clean.split(":").map(Number);
    const suffix = h >= 12 ? "م" : "ص";
    h = h % 12 || 12;
    return `${toArabicDigits(h)}:${toArabicDigits(String(m).padStart(2, "0"))} ${suffix}`;
}

function getCopticDate(date) {
    const year = date.getFullYear();
    const isNextGregLeap = ((year + 1) % 4 === 0 && (year + 1) % 100 !== 0) || ((year + 1) % 400 === 0);
    const nayrouzDay = isNextGregLeap ? 12 : 11;

    const current = new Date(year, date.getMonth(), date.getDate());
    let startOfCoptic = new Date(year, 8, nayrouzDay);
    let copticYear = year - 283;

    if (current < startOfCoptic) {
        const isCurrGregLeap = (year % 4 === 0 && year % 100 !== 0) || (year % 400 === 0);
        const prevNayrouz = isCurrGregLeap ? 12 : 11;
        startOfCoptic = new Date(year - 1, 8, prevNayrouz);
        copticYear = year - 284;
    }

    const diffDays = Math.floor((current - startOfCoptic) / (1000 * 60 * 60 * 24));
    const monthIndex = Math.floor(diffDays / 30);
    const day = (diffDays % 30) + 1;

    return `${toArabicDigits(day)} ${COPTIC_MONTHS[monthIndex]} ${toArabicDigits(copticYear)} ش`;
}

// حساب أقرب مناسبة قادمة في حدود 30 يوماً
function updateUpcomingOccasion(now) {
    const badge = document.getElementById("upcomingOccasionBadge");
    if (!badge) return;

    const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const candidates = [];

    // مناسبات ميلادية ثابتة خلال العام الحالي والقادم
    [now.getFullYear(), now.getFullYear() + 1].forEach(yr => {
        candidates.push({ name: "رأس السنة ٢٠٢٧", date: new Date(yr, 0, 1) });
        candidates.push({ name: "عيد الميلاد المجيد", date: new Date(yr, 0, 7) });
        candidates.push({ name: "ذكرى ٦ أكتوبر", date: new Date(yr, 9, 6) });
    });

    // تحويل تواريخ هجرية مهمة إلى ميلادي عبر Intl (أم القرى) للبحث عن أقرب مناسبة
    const hijriTargets = [
        { month: 9, day: 1, name: "رمضان المبارك" },
        { month: 10, day: 1, name: "عيد الفطر المبارك" },
        { month: 12, day: 9, name: "وقفة عرفات" },
        { month: 12, day: 10, name: "عيد الأضحى المبارك" },
        { month: 1, day: 1, name: "رأس السنة الهجرية" },
        { month: 3, day: 12, name: "المولد النبوي الشريف" }
    ];

    for (let offset = 1; offset <= 30; offset++) {
        const checkDate = new Date(startToday);
        checkDate.setDate(startToday.getDate() + offset);
        const parts = new Intl.DateTimeFormat("en-u-ca-islamic-umalqura", {
            day: "numeric",
            month: "numeric"
        }).formatToParts(checkDate);
        const hDay = Number(parts.find(p => p.type === "day")?.value);
        const hMonth = Number(parts.find(p => p.type === "month")?.value);

        const match = hijriTargets.find(t => t.month === hMonth && t.day === hDay);
        if (match) {
            candidates.push({ name: match.name, date: checkDate });
        }
    }

    let nearest = null;
    for (const item of candidates) {
        const diff = Math.round((item.date - startToday) / (1000 * 60 * 60 * 24));
        if (diff > 0 && diff <= 30) {
            if (!nearest || diff < nearest.days) {
                nearest = { name: item.name, days: diff };
            }
        }
    }

    if (nearest) {
        const dayWord = nearest.days === 1 ? "يوم واحد" : nearest.days <= 10 ? `${toArabicDigits(nearest.days)} أيام` : `${toArabicDigits(nearest.days)} يوماً`;
        badge.textContent = `⏳ باقي ${dayWord} على ${nearest.name}`;
        badge.classList.remove("hidden");
    } else {
        badge.textContent = "";
        badge.classList.add("hidden");
    }
}

function applyOccasionTheme(hijriDay, hijriMonthNum, gregDay, gregMonthNum) {
    const body = document.body;
    const banner = document.getElementById("occasionBanner");
    body.className = "theme-default";
    banner.classList.add("hidden");

    let occasionTitle = "";

    if (hijriMonthNum === 9) {
        body.className = "theme-ramadan";
        occasionTitle = `🌙 رمضان مبارك — اليوم ${toArabicDigits(hijriDay)} من الشهر الكريم`;
    } else if (hijriMonthNum === 10 && hijriDay <= 3) {
        body.className = "theme-eid";
        occasionTitle = "🎉 عيد فطر مبارك — كل عام وأنتم بخير";
    } else if (hijriMonthNum === 12 && hijriDay === 9) {
        body.className = "theme-eid";
        occasionTitle = "🤲 وقفة عرفات المباركة";
    } else if (hijriMonthNum === 12 && hijriDay >= 10 && hijriDay <= 13) {
        body.className = "theme-eid";
        occasionTitle = "🐑 عيد أضحى مبارك — أعاده الله عليكم بالخير";
    } else if (hijriMonthNum === 1 && hijriDay === 1) {
        body.className = "theme-eid";
        occasionTitle = "✨ رأس السنة الهجرية المباركة";
    } else if (hijriMonthNum === 3 && hijriDay === 12) {
        body.className = "theme-eid";
        occasionTitle = "🕌 ذكرى المولد النبوي الشريف";
    } else if (gregMonthNum === 1 && gregDay === 1) {
        body.className = "theme-eid";
        occasionTitle = "🎆 عام ميلادي جديد سعيد ٢٠٢٧";
    } else if (gregMonthNum === 1 && gregDay === 7) {
        body.className = "theme-eid";
        occasionTitle = "✨ عيد الميلاد المجيد — كل عام وإخوتنا بخير";
    } else if (gregMonthNum === 10 && gregDay === 6) {
        body.className = "theme-eid";
        occasionTitle = "🇪🇬 ذكرى انتصارات السادس من أكتوبر";
    }

    if (occasionTitle) {
        banner.textContent = occasionTitle;
        banner.classList.remove("hidden");
    }
}

function highlightNextPrayer(timings) {
    const order = ["Fajr", "Sunrise", "Dhuhr", "Asr", "Maghrib", "Isha"];
    const now = new Date();
    const nowMinutes = now.getHours() * 60 + now.getMinutes();
    let nextKey = null;

    document.querySelectorAll(".prayer-cell").forEach(el => el.classList.remove("active"));

    for (const key of order) {
        const raw = timings[key]?.split(" ")[0];
        if (!raw) continue;
        const [h, m] = raw.split(":").map(Number);
        if (h * 60 + m > nowMinutes) {
            nextKey = key;
            break;
        }
    }

    if (!nextKey) nextKey = order[0];

    const activeCell = document.querySelector(`.prayer-cell[data-prayer="${nextKey}"]`);
    if (activeCell) activeCell.classList.add("active");
}

function renderCalendarData(now, hijriData, timings) {
    const dayName = ARABIC_DAYS[now.getDay()];
    const gDay = now.getDate();
    const gMonth = now.getMonth() + 1;
    const gYear = now.getFullYear();

    document.getElementById("dayName").textContent = dayName;
    document.getElementById("gregDay").textContent = toArabicDigits(gDay);
    document.getElementById("gregMonthYear").textContent = `${GREG_MONTHS[now.getMonth()]} ${toArabicDigits(gYear)}`;

    document.getElementById("copticDate").textContent = getCopticDate(now);
    updateUpcomingOccasion(now);

    if (hijriData) {
        const hDay = Number(hijriData.day);
        const hMonthName = hijriData.month.ar;
        const hMonthNum = Number(hijriData.month.number);
        const hYear = hijriData.year;

        document.getElementById("hijriDay").textContent = toArabicDigits(hDay);
        document.getElementById("hijriMonthYear").textContent = `${hMonthName} ${toArabicDigits(hYear)} هـ`;

        applyOccasionTheme(hDay, hMonthNum, gDay, gMonth);
    }

    if (timings) {
        document.getElementById("timeFajr").textContent = formatTime12(timings.Fajr);
        document.getElementById("timeSunrise").textContent = formatTime12(timings.Sunrise);
        document.getElementById("timeDhuhr").textContent = formatTime12(timings.Dhuhr);
        document.getElementById("timeAsr").textContent = formatTime12(timings.Asr);
        document.getElementById("timeMaghrib").textContent = formatTime12(timings.Maghrib);
        document.getElementById("timeIsha").textContent = formatTime12(timings.Isha);
        highlightNextPrayer(timings);
    }
}

async function initCalendar() {
    const now = new Date();
    updateUpcomingOccasion(now);

    const dd = String(now.getDate()).padStart(2, "0");
    const mm = String(now.getMonth() + 1).padStart(2, "0");
    const yyyy = now.getFullYear();
    const todayKey = `${dd}-${mm}-${yyyy}`;

    const cached = localStorage.getItem("saidi_cal_cache");
    if (cached) {
        try {
            const parsed = JSON.parse(cached);
            if (parsed.dateKey === todayKey) {
                renderCalendarData(now, parsed.hijri, parsed.timings);
            }
        } catch (e) {}
    }

    try {
        const url = `https://api.aladhan.com/v1/timingsByCity/${todayKey}?city=Cairo&country=Egypt&method=5`;
        const res = await fetch(url);
        const json = await res.json();
        if (json.code === 200 && json.data) {
            const hijri = json.data.date.hijri;
            const timings = json.data.timings;
            localStorage.setItem("saidi_cal_cache", JSON.stringify({
                dateKey: todayKey,
                hijri,
                timings
            }));
            renderCalendarData(now, hijri, timings);
        }
    } catch (err) {
        const fallbackHijri = new Intl.DateTimeFormat("ar-SA-u-ca-islamic-umalqura", {
            day: "numeric", month: "long", year: "numeric"
        }).formatToParts(now);
        const dPart = fallbackHijri.find(p => p.type === "day")?.value || "--";
        const mPart = fallbackHijri.find(p => p.type === "month")?.value || "";
        const yPart = fallbackHijri.find(p => p.type === "year")?.value || "";
        document.getElementById("hijriDay").textContent = dPart;
        document.getElementById("hijriMonthYear").textContent = `${mPart} ${yPart} هـ`;
    }
}

document.addEventListener("DOMContentLoaded", () => {
    updateLiveClock();
    setInterval(updateLiveClock, 1000);
    initCalendar();
    if ("serviceWorker" in navigator) {
        navigator.serviceWorker.register("./sw.js").catch(() => {});
    }
});
