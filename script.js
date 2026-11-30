const ARABIC_DAYS = ["الأحد", "الإثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"];
const GREG_MONTHS = ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"];
const COPTIC_MONTHS = ["توت", "بابه", "هاتور", "كيهك", "طوبة", "أمشير", "برمهات", "برمودة", "بشنس", "بؤونة", "أبيب", "مسرى", "نسيء"];

// إحداثيات القاهرة وفرق التوقيت الأساسي (UTC+2)
const CAIRO_LAT = 30.0444;
const CAIRO_LON = 31.2357;
const CAIRO_UTC_OFFSET = 2;

function toArabicDigits(num) {
    return String(num).replace(/\d/g, d => "٠١٢٣٤٥٦٧٨٩"[d]);
}

function degToRad(deg) {
    return (deg * Math.PI) / 180;
}

function radToDeg(rad) {
    return (rad * 180) / Math.PI;
}

// تحديث الساعة الرقمية الحية كل ثانية بالعربي (صباحاً / مساءً)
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
    if (Number.isNaN(h) || Number.isNaN(m)) return "--:--";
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

// حساب فلكي حقيقي لمواقيت الصلاة للقاهرة (يُستخدم عند تعذر الاتصال بالخادم أو فشل جلب اليوم)
function calculateAstronomicalCairoTimings(date) {
    const startOfYear = new Date(date.getFullYear(), 0, 1);
    const dayOfYear = Math.floor((date - startOfYear) / (1000 * 60 * 60 * 24)) + 1;

    const gamma = ((2 * Math.PI) / 365) * (dayOfYear - 1);
    const eqTime = 229.18 * (
        0.000075 +
        0.001868 * Math.cos(gamma) -
        0.032077 * Math.sin(gamma) -
        0.014615 * Math.cos(2 * gamma) -
        0.040849 * Math.sin(2 * gamma)
    );

    const declRad =
        0.006918 -
        0.399912 * Math.cos(gamma) +
        0.070257 * Math.sin(gamma) -
        0.006758 * Math.cos(2 * gamma) +
        0.000907 * Math.sin(2 * gamma) -
        0.002697 * Math.cos(3 * gamma) +
        0.00148 * Math.sin(3 * gamma);

    const latRad = degToRad(CAIRO_LAT);
    const solarNoonMin = 720 - 4 * CAIRO_LON - eqTime + CAIRO_UTC_OFFSET * 60;

    const hourAngleForAngle = (angleDeg) => {
        const zenithRad = degToRad(90 - angleDeg);
        const cosH =
            (Math.cos(zenithRad) - Math.sin(latRad) * Math.sin(declRad)) /
            (Math.cos(latRad) * Math.cos(declRad));
        const clamped = Math.max(-1, Math.min(1, cosH));
        return radToDeg(Math.acos(clamped)) * 4;
    };

    const asrAngleRad = Math.atan(1 / (1 + Math.tan(Math.abs(latRad - declRad))));
    const cosAsrH =
        (Math.sin(asrAngleRad) - Math.sin(latRad) * Math.sin(declRad)) /
        (Math.cos(latRad) * Math.cos(declRad));
    const asrMinutesFromNoon = radToDeg(Math.acos(Math.max(-1, Math.min(1, cosAsrH)))) * 4;

    const fajrHA = hourAngleForAngle(-19.5);
    const sunriseHA = hourAngleForAngle(-0.833);
    const maghribHA = hourAngleForAngle(-0.833);
    const ishaHA = hourAngleForAngle(-17.5);

    const toHHMM = (minutesFromMidnight) => {
        const total = ((Math.round(minutesFromMidnight) % 1440) + 1440) % 1440;
        const h = String(Math.floor(total / 60)).padStart(2, "0");
        const m = String(total % 60).padStart(2, "0");
        return `${h}:${m}`;
    };

    return {
        Fajr: toHHMM(solarNoonMin - fajrHA),
        Sunrise: toHHMM(solarNoonMin - sunriseHA),
        Dhuhr: toHHMM(solarNoonMin + 2),
        Asr: toHHMM(solarNoonMin + asrMinutesFromNoon),
        Maghrib: toHHMM(solarNoonMin + maghribHA),
        Isha: toHHMM(solarNoonMin + ishaHA)
    };
}

// تحويل تاريخ هجري (يوم، شهر، سنة) إلى تاريخ ميلادي مقابل عبر التقويم الهجري للجهاز خلال نافذة بحث مرنة
function findGregorianForHijri(hYear, hMonth, hDay, referenceDate) {
    const startSearch = new Date(referenceDate.getFullYear(), referenceDate.getMonth(), referenceDate.getDate());
    for (let offset = 0; offset <= 400; offset++) {
        const candidate = new Date(startSearch);
        candidate.setDate(startSearch.getDate() + offset);
        const parts = new Intl.DateTimeFormat("en-u-ca-islamic-umalqura", {
            day: "numeric",
            month: "numeric",
            year: "numeric"
        }).formatToParts(candidate);

        const cDay = Number(parts.find(p => p.type === "day")?.value);
        const cMonth = Number(parts.find(p => p.type === "month")?.value);
        const rawYear = parts.find(p => p.type === "year")?.value || "";
        const cYear = Number(rawYear.replace(/[^\d]/g, ""));

        if (cDay === hDay && cMonth === hMonth && cYear === hYear) {
            return candidate;
        }
    }
    return null;
}

// حساب أقرب مناسبة قادمة في حدود 30 يوماً بناءً على السنة الهجرية الفعليّة للمصدر/البيانات المعروضة
function updateUpcomingOccasion(now, activeHijriYear = null) {
    const badge = document.getElementById("upcomingOccasionBadge");
    if (!badge) return;

    const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const candidates = [];

    [now.getFullYear(), now.getFullYear() + 1].forEach(yr => {
        candidates.push({ name: "رأس السنة الميلادية", date: new Date(yr, 0, 1) });
        candidates.push({ name: "عيد الميلاد المجيد", date: new Date(yr, 0, 7) });
        candidates.push({ name: "ذكرى ٦ أكتوبر", date: new Date(yr, 9, 6) });
    });

    let currentHYear = activeHijriYear;
    if (!currentHYear) {
        const hParts = new Intl.DateTimeFormat("en-u-ca-islamic-umalqura", {
            year: "numeric"
        }).formatToParts(startToday);
        const rawY = hParts.find(p => p.type === "year")?.value || "";
        currentHYear = Number(rawY.replace(/[^\d]/g, "")) || null;
    }

    const hijriTargets = [
        { month: 9, day: 1, name: "رمضان المبارك" },
        { month: 10, day: 1, name: "عيد الفطر المبارك" },
        { month: 12, day: 9, name: "وقفة عرفات" },
        { month: 12, day: 10, name: "عيد الأضحى المبارك" },
        { month: 1, day: 1, name: "رأس السنة الهجرية" },
        { month: 3, day: 12, name: "المولد النبوي الشريف" }
    ];

    if (currentHYear) {
        [currentHYear, currentHYear + 1].forEach(hYr => {
            hijriTargets.forEach(t => {
                const targetGreg = findGregorianForHijri(hYr, t.month, t.day, startToday);
                if (targetGreg) {
                    candidates.push({ name: t.name, date: targetGreg });
                }
            });
        });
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
        const dayWord = nearest.days === 1
            ? "يوم واحد"
            : nearest.days <= 10
                ? `${toArabicDigits(nearest.days)} أيام`
                : `${toArabicDigits(nearest.days)} يوماً`;
        badge.textContent = `⏳ باقي ${dayWord} على ${nearest.name}`;
        badge.classList.remove("hidden");
    } else {
        badge.textContent = "";
        badge.classList.add("hidden");
    }
}

// تطبيق التلوين واللافتة بناءً على التاريخ الهجري والميلادي الفعلي المعروض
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
        occasionTitle = "🎆 عام ميلادي جديد سعيد";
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

// عرض مبدئي واحتياطي فوراً حتى لا تتوقف الشاشة عند تعذر الاتصال أو تغيير ساعة الجهاز
function renderLocalFallback(now) {
    const dayName = ARABIC_DAYS[now.getDay()];
    const gDay = now.getDate();
    const gMonth = now.getMonth() + 1;
    const gYear = now.getFullYear();

    document.getElementById("dayName").textContent = dayName;
    document.getElementById("gregDay").textContent = toArabicDigits(gDay);
    document.getElementById("gregMonthYear").textContent = `${GREG_MONTHS[now.getMonth()]} ${toArabicDigits(gYear)}`;
    document.getElementById("copticDate").textContent = getCopticDate(now);

    let detectedHYear = null;

    try {
        const arParts = new Intl.DateTimeFormat("ar-SA-u-ca-islamic-umalqura", {
            day: "numeric", month: "long", year: "numeric"
        }).formatToParts(now);

        const enParts = new Intl.DateTimeFormat("en-u-ca-islamic-umalqura", {
            day: "numeric", month: "numeric", year: "numeric"
        }).formatToParts(now);

        const dAr = arParts.find(p => p.type === "day")?.value || "--";
        const mAr = arParts.find(p => p.type === "month")?.value || "";
        const yAr = arParts.find(p => p.type === "year")?.value || "";

        const hDayNum = Number(enParts.find(p => p.type === "day")?.value || 1);
        const hMonthNum = Number(enParts.find(p => p.type === "month")?.value || 1);
        const rawEnYear = enParts.find(p => p.type === "year")?.value || "";
        detectedHYear = Number(rawEnYear.replace(/[^\d]/g, "")) || null;

        document.getElementById("hijriDay").textContent = dAr;
        document.getElementById("hijriMonthYear").textContent = `${mAr} ${yAr} هـ`;

        applyOccasionTheme(hDayNum, hMonthNum, gDay, gMonth);
    } catch (e) {}

    updateUpcomingOccasion(now, detectedHYear);

    const astroTimings = calculateAstronomicalCairoTimings(now);
    document.getElementById("timeFajr").textContent = formatTime12(astroTimings.Fajr);
    document.getElementById("timeSunrise").textContent = formatTime12(astroTimings.Sunrise);
    document.getElementById("timeDhuhr").textContent = formatTime12(astroTimings.Dhuhr);
    document.getElementById("timeAsr").textContent = formatTime12(astroTimings.Asr);
    document.getElementById("timeMaghrib").textContent = formatTime12(astroTimings.Maghrib);
    document.getElementById("timeIsha").textContent = formatTime12(astroTimings.Isha);
    highlightNextPrayer(astroTimings);
}

// رسم البيانات الرسمية المعتمدة وتحديث المناسبات والسمات بناءً على نتيجتها
function renderCalendarData(now, hijriData, timings) {
    const dayName = ARABIC_DAYS[now.getDay()];
    const gDay = now.getDate();
    const gMonth = now.getMonth() + 1;
    const gYear = now.getFullYear();

    document.getElementById("dayName").textContent = dayName;
    document.getElementById("gregDay").textContent = toArabicDigits(gDay);
    document.getElementById("gregMonthYear").textContent = `${GREG_MONTHS[now.getMonth()]} ${toArabicDigits(gYear)}`;
    document.getElementById("copticDate").textContent = getCopticDate(now);

    let activeHYear = null;

    if (hijriData) {
        const hDay = Number(hijriData.day);
        const hMonthName = hijriData.month.ar;
        const hMonthNum = Number(hijriData.month.number);
        const hYearNum = Number(String(hijriData.year).replace(/[^\d]/g, "")) || null;
        activeHYear = hYearNum;

        document.getElementById("hijriDay").textContent = toArabicDigits(hDay);
        document.getElementById("hijriMonthYear").textContent = `${hMonthName} ${toArabicDigits(hYearNum || hijriData.year)} هـ`;

        applyOccasionTheme(hDay, hMonthNum, gDay, gMonth);
    }

    updateUpcomingOccasion(now, activeHYear);

    const effectiveTimings = timings || calculateAstronomicalCairoTimings(now);
    document.getElementById("timeFajr").textContent = formatTime12(effectiveTimings.Fajr);
    document.getElementById("timeSunrise").textContent = formatTime12(effectiveTimings.Sunrise);
    document.getElementById("timeDhuhr").textContent = formatTime12(effectiveTimings.Dhuhr);
    document.getElementById("timeAsr").textContent = formatTime12(effectiveTimings.Asr);
    document.getElementById("timeMaghrib").textContent = formatTime12(effectiveTimings.Maghrib);
    document.getElementById("timeIsha").textContent = formatTime12(effectiveTimings.Isha);
    highlightNextPrayer(effectiveTimings);
}

async function initCalendar() {
    const now = new Date();

    // 1. رسم فوري واحتياطي لضمان عمل الواجهة حتى في حال انقطاع الاتصال أو تغيير ساعة الاختبار
    renderLocalFallback(now);

    const dd = String(now.getDate()).padStart(2, "0");
    const mm = String(now.getMonth() + 1).padStart(2, "0");
    const yyyy = now.getFullYear();
    const todayKey = `${dd}-${mm}-${yyyy}`;

    // 2. قراءة البيانات المخبأة لنفس اليوم إن وُجدت
    const cached = localStorage.getItem("saidi_cal_cache");
    if (cached) {
        try {
            const parsed = JSON.parse(cached);
            if (parsed.dateKey === todayKey) {
                renderCalendarData(now, parsed.hijri, parsed.timings);
            }
        } catch (e) {}
    }

    // 3. المزامنة مع المصدر الرسمي وتحديث الواجهة والاحتفال والتنبيه بناءً على نتيجته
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
        // البديل الفلكي الحقيقي والبيانات المحلية معروضان بالفعل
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