import { describe, expect, it } from "vitest";
import {
  formatDuration,
  formatIDR,
  formatMoney,
  getGreetingID,
  parseRupiahInput,
} from "../format";
import { calculateStudyStreak } from "../streak";
import {
  computeBudgetProgress,
  computeCycleFinanceReport,
  computeMonthlyFinanceSummary,
  computeStudentDailyInsights,
  computeWalletBalances,
  getBillingCycle,
} from "../finance";
import { buildTransactionsCSV, escapeCSVCell } from "../export";
import {
  SCHEDULE_END_HOUR,
  SCHEDULE_START_HOUR,
  TIME_BLOCK_HOURS,
  formatHourSlot,
  formatRemainingHM,
  getActiveDayStatus,
} from "../planner";
import {
  clampCustomPomodoro,
  computeElapsedStudyMinutes,
  computeRemainingSeconds,
  findNextUnfinishedMissionId,
  formatTimerMMSS,
  isMissionCompleted,
} from "../pomodoro";
import {
  clampTargetSessions,
  collectLocalExtras,
  getSubjectTargetSessions,
  getTopicTargetSessions,
  isValidBackupBundle,
  restoreLocalExtras,
  type StorageLike,
} from "../localExtras";
import { isValidAvatarSrc } from "../avatar";
import { isAllowedUserEmail } from "../supabase/config";
import {
  buildScheduleReminderMessage,
  escapeTelegramHtml,
  getLocalDateAndHour,
  isValidTelegramChatId,
} from "../telegram";
import {
  getEveningClosingMessage,
  isEveningWrapUpWindow,
} from "../eveningWrapUp";
import type { FinanceCategory, Transaction, Wallet } from "@/types/database";

describe("format utilities", () => {
  it("memformat Rupiah tanpa desimal secara akurat", () => {
    expect(formatIDR(25000)).toBe("Rp 25.000");
    expect(formatIDR(1500000, true)).toBe("+Rp 1.500.000");
    expect(formatIDR(-45000)).toBe("-Rp 45.000");
  });

  it("menyamarkan nominal saldo dengan benar saat Mode Privasi aktif", () => {
    expect(formatMoney(250000, false)).toBe("Rp 250.000");
    expect(formatMoney(250000, true)).toBe("Rp ••••••");
    expect(formatMoney(250000, true, true)).toBe("+Rp ••••••");
    expect(formatMoney(-50000, true)).toBe("-Rp ••••••");
  });

  it("mem-parse input Rupiah kotor menjadi integer", () => {
    expect(parseRupiahInput("Rp 125.000")).toBe(125000);
    expect(parseRupiahInput("abc")).toBe(0);
  });

  it("memformat durasi menit & jam dengan rapi", () => {
    expect(formatDuration(45)).toBe("45m");
    expect(formatDuration(120)).toBe("2j");
    expect(formatDuration(95)).toBe("1j 35m");
  });

  it("menampilkan sapaan pagi/siang/sore/malam sesuai jam lokal termasuk dini hari", () => {
    expect(getGreetingID(new Date(2026, 11, 17, 1, 30))).toBe("Selamat Malam");
    expect(getGreetingID(new Date(2026, 11, 17, 3, 59))).toBe("Selamat Malam");
    expect(getGreetingID(new Date(2026, 11, 17, 4, 0))).toBe("Selamat Pagi");
    expect(getGreetingID(new Date(2026, 11, 17, 10, 59))).toBe("Selamat Pagi");
    expect(getGreetingID(new Date(2026, 11, 17, 11, 0))).toBe("Selamat Siang");
    expect(getGreetingID(new Date(2026, 11, 17, 14, 59))).toBe("Selamat Siang");
    expect(getGreetingID(new Date(2026, 11, 17, 15, 0))).toBe("Selamat Sore");
    expect(getGreetingID(new Date(2026, 11, 17, 17, 59))).toBe("Selamat Sore");
    expect(getGreetingID(new Date(2026, 11, 17, 18, 0))).toBe("Selamat Malam");
    expect(getGreetingID(new Date(2026, 11, 17, 23, 45))).toBe("Selamat Malam");
  });
});

describe("calculateStudyStreak", () => {
  it("menghitung streak beruntun dengan benar termasuk sesi ganda di hari yang sama", () => {
    const result = calculateStudyStreak(
      [
        { session_date: "2026-05-01", duration_minutes: 30 },
        { session_date: "2026-05-02", duration_minutes: 45 },
        { session_date: "2026-05-02", duration_minutes: 25 },
        { session_date: "2026-05-03", duration_minutes: 60 },
      ],
      "2026-05-03"
    );
    expect(result).toEqual({
      currentStreak: 3,
      longestStreak: 3,
      studiedToday: true,
    });
  });

  it("mempertahankan streak jika terakhir belajar kemarin", () => {
    const result = calculateStudyStreak(
      [
        { session_date: "2026-05-01", duration_minutes: 30 },
        { session_date: "2026-05-02", duration_minutes: 40 },
      ],
      "2026-05-03"
    );
    expect(result.currentStreak).toBe(2);
    expect(result.studiedToday).toBe(false);
  });

  it("mereset currentStreak ke 0 jika terlewat lebih dari 1 hari", () => {
    const result = calculateStudyStreak(
      [
        { session_date: "2026-04-28", duration_minutes: 30 },
        { session_date: "2026-04-29", duration_minutes: 30 },
        { session_date: "2026-04-30", duration_minutes: 30 },
      ],
      "2026-05-03"
    );
    expect(result.currentStreak).toBe(0);
    expect(result.longestStreak).toBe(3);
  });
});

describe("finance calculations", () => {
  const wallets: Wallet[] = [
    {
      id: "w1",
      user_id: "u1",
      name: "BCA",
      type: "bank",
      initial_balance: 1000000,
      icon: "landmark",
      color: "#2563EB",
      is_default: true,
      created_at: "2026-05-01T00:00:00Z",
    },
    {
      id: "w2",
      user_id: "u1",
      name: "GoPay",
      type: "ewallet",
      initial_balance: 200000,
      icon: "smartphone",
      color: "#10B981",
      is_default: false,
      created_at: "2026-05-01T00:00:00Z",
    },
  ];

  const categories: FinanceCategory[] = [
    {
      id: "c1",
      user_id: "u1",
      name: "Makan",
      type: "expense",
      icon: "utensils",
      color: "#F59E0B",
      monthly_budget: 500000,
      created_at: "2026-05-01T00:00:00Z",
    },
    {
      id: "c2",
      user_id: "u1",
      name: "Kopi",
      type: "expense",
      icon: "coffee",
      color: "#F43F5E",
      monthly_budget: 100000,
      created_at: "2026-05-01T00:00:00Z",
    },
  ];

  const transactions: Transaction[] = [
    {
      id: "t1",
      user_id: "u1",
      wallet_id: "w1",
      category_id: null,
      type: "income",
      transfer_to_wallet_id: null,
      amount: 500000,
      note: "Freelance",
      transaction_date: "2026-05-02T10:00:00Z",
      created_at: "2026-05-02T10:00:00Z",
    },
    {
      id: "t2",
      user_id: "u1",
      wallet_id: "w2",
      category_id: "c1",
      type: "expense",
      transfer_to_wallet_id: null,
      amount: 425000,
      note: "Makan siang, malam",
      transaction_date: "2026-05-03T12:00:00Z",
      created_at: "2026-05-03T12:00:00Z",
    },
    {
      id: "t3",
      user_id: "u1",
      wallet_id: "w1",
      category_id: "c2",
      type: "expense",
      transfer_to_wallet_id: null,
      amount: 120000,
      note: 'Kopi "Spesial"',
      transaction_date: "2026-05-04T09:00:00Z",
      created_at: "2026-05-04T09:00:00Z",
    },
  ];

  it("menghitung saldo tiap dompet secara akurat", () => {
    const balances = computeWalletBalances(wallets, transactions);
    expect(balances.find((w) => w.id === "w1")?.current_balance).toBe(1380000);
    expect(balances.find((w) => w.id === "w2")?.current_balance).toBe(-225000);
  });

  it("menghitung status warning (>=80%) dan over (>=100%) pada budget", () => {
    const progress = computeBudgetProgress(categories, transactions, "2026-05");
    expect(progress[0].category.name).toBe("Kopi");
    expect(progress[0].status).toBe("over");
    expect(progress[0].percent).toBe(120);

    expect(progress[1].category.name).toBe("Makan");
    expect(progress[1].status).toBe("warning");
    expect(progress[1].percent).toBe(85);
  });

  it("menghitung ringkasan arus kas bulanan", () => {
    const summary = computeMonthlyFinanceSummary(transactions, categories, "2026-05");
    expect(summary.totalIncome).toBe(500000);
    expect(summary.totalExpense).toBe(545000);
    expect(summary.netCashFlow).toBe(-45000);
  });

  it("menghasilkan CSV ber-UTF-8 BOM dengan escaping koma & tanda kutip", () => {
    expect(escapeCSVCell('Kopi "Spesial", Es')).toBe('"Kopi ""Spesial"", Es"');
    const csv = buildTransactionsCSV(transactions, wallets, categories);
    expect(csv.startsWith("\uFEFF")).toBe(true);
    expect(csv).toContain('"Makan siang, malam"');
    expect(csv).toContain('"Kopi ""Spesial"""');
  });

  it("menghitung siklus tanggal custom (mis. tanggal 25) dengan benar", () => {
    // 3 Des 2026 dengan siklus mulai tgl 25 -> 25 Nov 2026 s.d. 24 Des 2026
    const cycleBefore = getBillingCycle(25, 0, new Date(2026, 11, 3));
    expect(cycleBefore.startISO).toBe("2026-11-25");
    expect(cycleBefore.endISO).toBe("2026-12-24");

    // 26 Des 2026 dengan siklus mulai tgl 25 -> 25 Des 2026 s.d. 24 Jan 2027
    const cycleAfter = getBillingCycle(25, 0, new Date(2026, 11, 26));
    expect(cycleAfter.startISO).toBe("2026-12-25");
    expect(cycleAfter.endISO).toBe("2027-01-24");
  });

  it("membagi uang masuk otomatis ke 4 pos (50% / 15% / 20% / 15%) beserta rinciannya", () => {
    const cycle = getBillingCycle(25, 0, new Date(2026, 11, 3)); // 25 Nov - 24 Des
    const envelopeCats: FinanceCategory[] = [
      { id: "e-wajib", user_id: "u1", name: "Kebutuhan Wajib", type: "expense", icon: "home", color: "#2563EB", monthly_budget: 50, created_at: "" },
      { id: "e-kuliah", user_id: "u1", name: "Kebutuhan Kuliah", type: "expense", icon: "graduation-cap", color: "#7C3AED", monthly_budget: 15, created_at: "" },
      { id: "e-nongkrong", user_id: "u1", name: "Nongkrong & Jajan", type: "expense", icon: "coffee", color: "#D97706", monthly_budget: 20, created_at: "" },
      { id: "e-darurat", user_id: "u1", name: "Dana Darurat", type: "expense", icon: "shield-check", color: "#059669", monthly_budget: 15, created_at: "" },
      { id: "e-tabungan", user_id: "u1", name: "Tabungan Bulan Ini", type: "expense", icon: "piggy-bank", color: "#0D9488", monthly_budget: 0, created_at: "" },
    ];
    const txs: Transaction[] = [
      { id: "i1", user_id: "u1", wallet_id: "w1", category_id: null, type: "income", transfer_to_wallet_id: null, amount: 2000000, note: "Kiriman", transaction_date: "2026-11-26T12:00:00Z", created_at: "" },
      { id: "x1", user_id: "u1", wallet_id: "w1", category_id: "e-wajib", type: "expense", transfer_to_wallet_id: null, amount: 300000, note: "Bayar kos/makan", transaction_date: "2026-12-01T12:00:00Z", created_at: "" },
      { id: "x2", user_id: "u1", wallet_id: "w1", category_id: "e-kuliah", type: "expense", transfer_to_wallet_id: null, amount: 50000, note: "Print tugas", transaction_date: "2026-12-02T12:00:00Z", created_at: "" },
      { id: "x3", user_id: "u1", wallet_id: "w1", category_id: "e-nongkrong", type: "expense", transfer_to_wallet_id: null, amount: 450000, note: "Nongkrong", transaction_date: "2026-12-03T12:00:00Z", created_at: "" },
      { id: "sav1", user_id: "u1", wallet_id: "w1", category_id: "e-tabungan", type: "expense", transfer_to_wallet_id: null, amount: 150000, note: "Nabung ekstra", transaction_date: "2026-12-03T13:00:00Z", created_at: "" },
      // Transaksi di luar siklus (harus terfilter)
      { id: "old", user_id: "u1", wallet_id: "w1", category_id: "e-wajib", type: "expense", transfer_to_wallet_id: null, amount: 999000, note: "Bulan lalu", transaction_date: "2026-11-20T12:00:00Z", created_at: "" },
    ];

    const report = computeCycleFinanceReport(txs, envelopeCats, cycle);
    expect(report.totalIncome).toBe(2000000);
    expect(report.grossBase).toBe(2000000);
    expect(report.totalMonthlySavings).toBe(150000);
    // Tabungan Bulan Ini (150k) mengurangi saldo Dasar: 2.000.000 - 150.000 = 1.850.000
    expect(report.budgetBase).toBe(1850000);
    expect(report.totalExpense).toBe(800000);
    expect(report.remainingBalance).toBe(1050000);

    const wajib = report.envelopes.find((e) => e.spec.key === "wajib")!;
    const kuliah = report.envelopes.find((e) => e.spec.key === "kuliah")!;
    const nongkrong = report.envelopes.find((e) => e.spec.key === "nongkrong")!;
    const darurat = report.envelopes.find((e) => e.spec.key === "darurat")!;

    // 50% / 15% / 20% / 15% dihitung dari saldo Dasar bersih (1.850.000)
    expect(wajib.allocated).toBe(925000);
    expect(wajib.remaining).toBe(625000);
    expect(wajib.transactions).toHaveLength(1);

    expect(kuliah.allocated).toBe(277500);
    expect(kuliah.remaining).toBe(227500);

    expect(nongkrong.allocated).toBe(370000);
    expect(nongkrong.remaining).toBe(-80000);
    expect(nongkrong.status).toBe("over");

    expect(darurat.allocated).toBe(277500);
    expect(darurat.spent).toBe(0);

    // Uji insight harian mahasiswa (Batas Aman Harian & Pengingat Dana Darurat 15%)
    const insights = computeStudentDailyInsights(report, txs, envelopeCats, "2026-12-03");
    // 3 Des s.d. 24 Des = 22 hari tersisa (inklusif)
    expect(insights.daysRemainingInCycle).toBe(22);
    expect(insights.spentToday).toBe(450000);
    expect(insights.emergencyGap).toBe(277500);
    expect(insights.last7Days).toHaveLength(7);
    expect(insights.last7Days[6].amount).toBe(450000);
  });

  it("memindahkan saldo antar dompet via transfer tanpa mengubah total keseluruhan", () => {
    const txsWithTransfer: Transaction[] = [
      {
        id: "trf-1",
        user_id: "u1",
        wallet_id: "w1",
        transfer_to_wallet_id: "w2",
        category_id: null,
        type: "transfer",
        amount: 250000,
        note: "Top-up GoPay",
        transaction_date: "2026-05-05T10:00:00Z",
        created_at: "2026-05-05T10:00:00Z",
      },
    ];
    const balances = computeWalletBalances(wallets, txsWithTransfer);
    expect(balances.find((w) => w.id === "w1")?.current_balance).toBe(750000);
    expect(balances.find((w) => w.id === "w2")?.current_balance).toBe(450000);
  });

  it("menjaga budgetBase tidak negatif jika tabungan melebihi pemasukan", () => {
    const cycle = getBillingCycle(1, 0, new Date(2026, 5, 10));
    const cats: FinanceCategory[] = [
      { id: "sav", user_id: "u1", name: "Tabungan Bulan Ini", type: "expense", icon: "piggy-bank", color: "#0D9488", monthly_budget: 0, created_at: "" },
    ];
    const txs: Transaction[] = [
      { id: "i1", user_id: "u1", wallet_id: "w1", category_id: null, type: "income", transfer_to_wallet_id: null, amount: 300000, note: "Uang masuk", transaction_date: "2026-06-02T10:00:00Z", created_at: "" },
      { id: "s1", user_id: "u1", wallet_id: "w1", category_id: "sav", type: "expense", transfer_to_wallet_id: null, amount: 500000, note: "Tabung besar", transaction_date: "2026-06-03T10:00:00Z", created_at: "" },
    ];
    const report = computeCycleFinanceReport(txs, cats, cycle);
    expect(report.budgetBase).toBe(0);
    expect(report.totalMonthlySavings).toBe(500000);
  });
});

describe("planner time-blocking & active day status (04:00 - 23:00)", () => {
  it("mencakup 20 slot jam penuh dari 04:00 sampai 23:00", () => {
    expect(SCHEDULE_START_HOUR).toBe(4);
    expect(SCHEDULE_END_HOUR).toBe(23);
    expect(TIME_BLOCK_HOURS).toHaveLength(20);
    expect(TIME_BLOCK_HOURS[0]).toBe(4);
    expect(TIME_BLOCK_HOURS[TIME_BLOCK_HOURS.length - 1]).toBe(23);
    expect(formatHourSlot(4)).toBe("04:00");
    expect(formatHourSlot(23)).toBe("23:00");
  });

  it("menghitung sisa waktu jadwal sampai 23:00 dan progres harian dengan akurat", () => {
    // 13:30 = tepat di tengah 04:00..23:00 (9.5 jam dari 19 jam = 50%)
    const midDay = getActiveDayStatus(new Date(2026, 5, 10, 13, 30));
    expect(midDay.clockLabel).toBe("13:30");
    expect(midDay.scheduleProgressPct).toBe(50);
    expect(midDay.remainingScheduleMinutes).toBe(570);
    expect(formatRemainingHM(midDay.remainingScheduleMinutes)).toBe("9j 30m");
    expect(midDay.isWithinSchedule).toBe(true);

    // 23:15 -> lewat 23:00
    const lateNight = getActiveDayStatus(new Date(2026, 5, 10, 23, 15));
    expect(lateNight.remainingScheduleMinutes).toBe(0);
    expect(lateNight.scheduleProgressPct).toBe(100);
  });
});

describe("pomodoro anti-drift & formatting", () => {
  it("menghitung sisa detik secara akurat berdasarkan wall-clock timestamp", () => {
    const startMs = 1_700_000_000_000;
    const targetEndAt = startMs + 25 * 60 * 1000; // 25 menit
    // Setelah 10 menit 0.2 detik berlalu (mis. tab di-background)
    const afterMs = startMs + 600_200;
    expect(computeRemainingSeconds(targetEndAt, afterMs)).toBe(900); // 15:00 tersisa
    expect(computeRemainingSeconds(targetEndAt, targetEndAt + 5000)).toBe(0);
  });

  it("mem-clamp durasi kustom Pomodoro dalam rentang aman dan memformat MM:SS", () => {
    expect(clampCustomPomodoro({ studyMins: 0, breakMins: 999 })).toEqual({
      studyMins: 30,
      breakMins: 60,
    });
    expect(clampCustomPomodoro({ studyMins: 45, breakMins: 10 })).toEqual({
      studyMins: 45,
      breakMins: 10,
    });
    expect(formatTimerMMSS(125)).toEqual({ mm: "02", ss: "05", formatted: "02:05" });
  });

  it("menghitung menit belajar nyata secara jujur saat fase fokus diselesaikan lebih awal (task-based)", () => {
    // 25 menit, tersisa 7 menit (420 detik) -> 18 menit nyata
    expect(computeElapsedStudyMinutes(25, 420)).toBe(18);
    // Baru berjalan 30 detik (< 1 menit) -> 0 (tidak mencatat menit fiktif)
    expect(computeElapsedStudyMinutes(25, 25 * 60 - 30)).toBe(0);
    // Baru berjalan 60 detik tepat -> 1 menit
    expect(computeElapsedStudyMinutes(25, 25 * 60 - 60)).toBe(1);
    // Selesai penuh (0 detik tersisa) -> 25 menit
    expect(computeElapsedStudyMinutes(25, 0)).toBe(25);
  });
});

describe("full JSON backup & restore extras (v1 & v1.1 compatibility)", () => {
  function createMemoryStorage(): StorageLike {
    const map = new Map<string, string>();
    return {
      get length() {
        return map.size;
      },
      key(index: number) {
        return Array.from(map.keys())[index] ?? null;
      },
      getItem(k: string) {
        return map.get(k) ?? null;
      },
      setItem(k: string, v: string) {
        map.set(k, v);
      },
    };
  }

  it("mengumpulkan dan memulihkan seluruh data lokal (Profil, Motivasi, Catatan Cepat, Time-Block, Missions, Custom Pomo, Meta)", () => {
    const src = createMemoryStorage();
    src.setItem("snaapy-profile-name-v1", "Pampam");
    src.setItem(
      "snaapy-profile-avatar-v1",
      "data:image/webp;base64,UklGRh4AAABXRUJQVlA4TBEAAAAvAAAAAAfQ//73v/+BiOh/AAA="
    );
    src.setItem(
      "snaapy-motivation-quote-v1",
      JSON.stringify({
        quote: "Langkah kecil tiap hari tetap maju",
        subtitle: "Target • Krakow, Polandia",
      })
    );
    src.setItem(
      "snaapy-quick-notes-v1",
      JSON.stringify([
        {
          id: "n1",
          content: "Cek referensi https://nextjs.org/docs",
          pinned: true,
          createdAt: "2026-12-06T10:00:00Z",
        },
      ])
    );
    src.setItem(
      "snaapy-study-missions-v1",
      JSON.stringify([{ id: "m1", title: "Bab 4", targetSessions: 2, completedSessions: 1 }])
    );
    src.setItem(
      "snaapy-study-subject-meta-v1",
      JSON.stringify({ kalkulus: { priority: "high", deadline: "2026-12-20" } })
    );
    src.setItem("snaapy-study-daily-goal-hours", "3");
    src.setItem(
      "snaapy-study-custom-pomodoro-v1",
      JSON.stringify({ studyMins: 40, breakMins: 8 })
    );
    src.setItem("snaapy-study-chime-muted-v1", "true");
    src.setItem(
      "snaapy_time_blocks_2026-12-06",
      JSON.stringify([
        { id: "tb1", hour: 9, title: "Belajar Next.js", category: "study", completed: false },
      ])
    );

    const extras = collectLocalExtras(
      { cycleStartDay: 25, monthlySavingsTarget: 400000 },
      src
    );
    expect(extras.cycleStartDay).toBe(25);
    expect(extras.monthlySavingsTarget).toBe(400000);
    expect(extras.displayName).toBe("Pampam");
    expect(extras.avatarDataUrl).toBe(
      "data:image/webp;base64,UklGRh4AAABXRUJQVlA4TBEAAAAvAAAAAAfQ//73v/+BiOh/AAA="
    );
    expect(extras.motivationQuote).toEqual({
      quote: "Langkah kecil tiap hari tetap maju",
      subtitle: "Target • Krakow, Polandia",
    });
    expect(extras.quickNotes).toHaveLength(1);
    expect(extras.quickNotes?.[0].pinned).toBe(true);
    expect(extras.dailyGoalHours).toBe(3);
    expect(extras.chimeMuted).toBe(true);
    expect(extras.customPomodoro).toEqual({ studyMins: 40, breakMins: 8 });
    expect(extras.missions).toHaveLength(1);
    expect(extras.timeBlocksByDate?.["2026-12-06"]).toHaveLength(1);

    // Restore ke storage baru yang kosong
    const dest = createMemoryStorage();
    restoreLocalExtras(extras, dest);

    const roundTrip = collectLocalExtras(
      { cycleStartDay: extras.cycleStartDay, monthlySavingsTarget: extras.monthlySavingsTarget },
      dest
    );
    expect(roundTrip).toEqual(extras);
  });

  it("memvalidasi sumber gambar avatar dengan aman (menerima data:image & https, menolak javascript:)", () => {
    expect(
      isValidAvatarSrc("data:image/webp;base64,UklGRh4AAABXRUJQVlA4TBEAAAAvAAAAAAfQ//73v/+BiOh/AAA=")
    ).toBe(true);
    expect(isValidAvatarSrc("https://example.com/avatar.png")).toBe(true);
    expect(isValidAvatarSrc("javascript:alert(1)")).toBe(false);
    expect(isValidAvatarSrc("data:text/html;base64,PHNjcmlwdD4=")).toBe(false);
    expect(isValidAvatarSrc("")).toBe(false);
  });

  it("tetap menerima backup v1 lama tanpa extras dan menolak JSON tidak valid", () => {
    expect(isValidBackupBundle({ transactions: [] })).toBe(true);
    expect(isValidBackupBundle({ extras: { cycleStartDay: 10 } })).toBe(true);
    expect(isValidBackupBundle(null)).toBe(false);
    expect(isValidBackupBundle([])).toBe(false);
    expect(isValidBackupBundle({ random: true })).toBe(false);
  });
});

describe("multi-user access control (ALLOWED_USER_EMAIL)", () => {
  it("mengizinkan semua pengguna jika ALLOWED_USER_EMAIL kosong (mode bagikan ke teman)", () => {
    expect(isAllowedUserEmail("teman1@gmail.com", "")).toBe(true);
    expect(isAllowedUserEmail("teman2@gmail.com", undefined)).toBe(true);
  });

  it("mendukung daftar email dipisah koma (mode circle / invite-only) secara case-insensitive", () => {
    const whitelist = "aku@gmail.com, Teman1@Gmail.com , teman2@yahoo.com";
    expect(isAllowedUserEmail("aku@gmail.com", whitelist)).toBe(true);
    expect(isAllowedUserEmail("teman1@gmail.com", whitelist)).toBe(true);
    expect(isAllowedUserEmail("TEMAN2@YAHOO.COM", whitelist)).toBe(true);
    expect(isAllowedUserEmail("orangasing@gmail.com", whitelist)).toBe(false);
    expect(isAllowedUserEmail(null, whitelist)).toBe(false);
  });
});

describe("telegram mobile schedule notifications", () => {
  it("memvalidasi format Telegram Chat ID dan meng-escape HTML dengan aman", () => {
    expect(isValidTelegramChatId("123456789")).toBe(true);
    expect(isValidTelegramChatId("-1001234567890")).toBe(true);
    expect(isValidTelegramChatId("@username")).toBe(false);
    expect(isValidTelegramChatId("123")).toBe(false);
    expect(isValidTelegramChatId("")).toBe(false);

    expect(escapeTelegramHtml("Belajar <Next.js> & SQL > Basic")).toBe(
      "Belajar &lt;Next.js&gt; &amp; SQL &gt; Basic"
    );
  });

  it("menghitung tanggal & jam lokal sesuai zona waktu WIB/WITA/WIT", () => {
    // 2026-12-10T00:15:00Z -> WIB (UTC+7) = 07:15, WITA (UTC+8) = 08:15, WIT (UTC+9) = 09:15
    const utcMoment = new Date("2026-12-10T00:15:00.000Z");
    expect(getLocalDateAndHour("Asia/Jakarta", utcMoment)).toEqual({
      dateISO: "2026-12-10",
      hour: 7,
      minute: 15,
    });
    expect(getLocalDateAndHour("Asia/Makassar", utcMoment)).toEqual({
      dateISO: "2026-12-10",
      hour: 8,
      minute: 15,
    });
    expect(getLocalDateAndHour("Asia/Jayapura", utcMoment)).toEqual({
      dateISO: "2026-12-10",
      hour: 9,
      minute: 15,
    });
  });

  it("membuat pesan pengingat Time-Blocking, mengabaikan yang selesai, dan mendukung ringkasan pagi 07:00", () => {
    // Tidak ada jadwal aktif & bukan jam 07:00 -> null
    expect(
      buildScheduleReminderMessage({
        hour: 10,
        timeZone: "Asia/Jakarta",
        blocks: [
          {
            id: "b1",
            hour: 10,
            title: "Sudah beres",
            category: "study",
            completed: true,
          },
        ],
      })
    ).toBeNull();

    // Jadwal aktif pada jam 14:00 WIB
    const msg = buildScheduleReminderMessage({
      hour: 14,
      timeZone: "Asia/Jakarta",
      blocks: [
        {
          id: "b2",
          hour: 14,
          title: "Latihan Kalkulus & Integral",
          category: "study",
          completed: false,
        },
      ],
      appUrl: "https://snaapy-life-os.vercel.app/",
    });
    expect(msg).toContain("14:00 WIB");
    expect(msg).toContain("Latihan Kalkulus &amp; Integral");
    expect(msg).toContain("https://snaapy-life-os.vercel.app/planner");

    // Ringkasan pagi 07:00 dengan Top 3 walau Time-Block kosong
    const morningMsg = buildScheduleReminderMessage({
      hour: 7,
      timeZone: "Asia/Makassar",
      blocks: [],
      top3Titles: ["Review Bab 4", "Bayar kos"],
    });
    expect(morningMsg).toContain("Ringkasan Pagi Snaapy (07:00 WITA)");
    expect(morningMsg).toContain("1. Review Bab 4");
    expect(morningMsg).toContain("2. Bayar kos");
  });
});

describe("study subject & topic target sessions metadata", () => {
  it("mem-clamp jumlah sesi dalam rentang 1..20 dan mendukung fallback cerdas dari bab ke materi", () => {
    expect(clampTargetSessions(0, 3)).toBe(3);
    expect(clampTargetSessions("99", 2)).toBe(20);
    expect(clampTargetSessions("4", 2)).toBe(4);
    expect(clampTargetSessions(undefined, 2)).toBe(2);

    const metaMap = {
      "akuntansi keuangan": {
        priority: "high" as const,
        deadline: "2026-12-20",
        targetSessions: 4,
        topicSessions: {
          "bab 1 neraca": 3,
          "top-2": 5,
        },
      },
    };
    const sub = { id: "sub-1", name: "Akuntansi Keuangan" };

    expect(getSubjectTargetSessions(metaMap, sub)).toBe(4);
    expect(
      getTopicTargetSessions(metaMap, sub, { id: "top-1", title: "Bab 1 Neraca" })
    ).toBe(3);
    expect(
      getTopicTargetSessions(metaMap, sub, { id: "top-2", title: "Bab 2 Jurnal" })
    ).toBe(5);
    // Bab tanpa sesi khusus mewarisi targetSessions milik materi
    expect(
      getTopicTargetSessions(metaMap, sub, { id: "top-3", title: "Bab 3 Laba Rugi" })
    ).toBe(4);
  });

  it("mengunci misi yang sudah tuntas dan memilih misi belum selesai berikutnya secara otomatis", () => {
    const list = [
      { id: "m1", title: "Bab 1", targetSessions: 2, completedSessions: 2 },
      { id: "m2", title: "Bab 2", targetSessions: 3, completedSessions: 1 },
      { id: "m3", title: "Bab 3", targetSessions: 1, completedSessions: 0 },
    ];
    expect(isMissionCompleted(list[0])).toBe(true);
    expect(isMissionCompleted(list[1])).toBe(false);
    expect(findNextUnfinishedMissionId(list)).toBe("m2");
    expect(findNextUnfinishedMissionId(list, "m2")).toBe("m3");
    expect(
      findNextUnfinishedMissionId([
        { id: "m1", title: "Bab 1", targetSessions: 1, completedSessions: 1 },
      ])
    ).toBe("");
  });
});

describe("evening wrap-up (Tutup Hari)", () => {
  it("membuka jendela Tutup Hari otomatis pada pukul 20:00 sampai 03:59", () => {
    expect(isEveningWrapUpWindow(20)).toBe(true);
    expect(isEveningWrapUpWindow(23)).toBe(true);
    expect(isEveningWrapUpWindow(0)).toBe(true);
    expect(isEveningWrapUpWindow(3)).toBe(true);
    expect(isEveningWrapUpWindow(4)).toBe(false);
    expect(isEveningWrapUpWindow(12)).toBe(false);
    expect(isEveningWrapUpWindow(19)).toBe(false);
  });

  it("menyesuaikan pesan penutup malam sesuai misi & batas aman pengeluaran", () => {
    const perfect = getEveningClosingMessage({
      completedMissions: 3,
      totalMissions: 3,
      todayStudyMinutes: 75,
      spentToday: 30000,
      dailySafeLimit: 50000,
      dailyFocusScore: 95,
    });
    expect(perfect.headline).toContain("tuntas");

    const overBudget = getEveningClosingMessage({
      completedMissions: 2,
      totalMissions: 2,
      todayStudyMinutes: 50,
      spentToday: 80000,
      dailySafeLimit: 50000,
      dailyFocusScore: 80,
    });
    expect(overBudget.headline).toContain("beres");
  });
});
