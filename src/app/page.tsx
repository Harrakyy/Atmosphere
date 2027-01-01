"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Header } from "@/components/Header";
import { useBookingDraft } from "@/lib/booking-draft";
import { formatDateIndo } from "@/lib/format";
import { format, parse } from "date-fns";
import { id as localeId } from "date-fns/locale";
import { AlertTriangle, ArrowRight, CalendarDays, ChevronDown, Clock, Minus, Plus, Users } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";

const toMins = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));
const toTime = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
const OPEN = toMins("10:00");
const CLOSE = toMins("22:00");

// Tanggal kalender WIB (UTC+7), bukan zona waktu browser
function toDateInputString(date: Date): string {
  return new Date(date.getTime() + 7 * 3600_000).toISOString().slice(0, 10);
}

export default function HomePage() {
  const router = useRouter();
  const { draft, isLoaded, updateDraft } = useBookingDraft();

  const [minDateStr, setMinDateStr] = useState("");
  const [maxDateStr, setMaxDateStr] = useState("");
  const [date, setDate] = useState("");
  const [start, setStart] = useState("10:00");
  const [duration, setDuration] = useState(120);
  const [guests, setGuests] = useState(4);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  // Laptop (≥1024px): tiga bagian berdampingan dan selalu terbuka; ponsel tetap akordeon
  const [wide, setWide] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 1024px)");
    const sync = () => setWide(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    const now = new Date();
    const minDateObj = new Date(now.getTime() + 24 * 60 * 60 * 1000);
    const maxDateObj = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
    const minStr = toDateInputString(minDateObj);
    const maxStr = toDateInputString(maxDateObj);
    setMinDateStr(minStr);
    setMaxDateStr(maxStr);

    if (isLoaded) {
      if (draft.date && draft.date >= minStr && draft.date <= maxStr) {
        setDate(draft.date);
      } else {
        setDate(minStr);
      }
      if (draft.start) setStart(draft.start);
      if (draft.start && draft.end) setDuration(toMins(draft.end) - toMins(draft.start));
      if (draft.guests) setGuests(draft.guests);
    } else {
      setDate(minStr);
    }
  }, [isLoaded, draft.date, draft.start, draft.end, draft.guests]);

  // shortcut: jam & durasi mengikuti default Setting, server tetap memvalidasi nilai asli (R-T); ambil dari API kalau admin sering mengubahnya
  // Jam operasional 10:00–22:00, mulai tiap 30 menit, durasi 1–4 jam
  const startSlots: string[] = [];
  for (let m = OPEN; m <= CLOSE - 60; m += 30) startSlots.push(toTime(m));
  const end = toTime(toMins(start) + duration);

  const handleSearchRooms = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (duration < 60 || duration > 240) {
      setErrorMsg("Durasi reservasi 1 sampai 4 jam.");
      return;
    }
    if (toMins(start) + duration > CLOSE) {
      setErrorMsg("Jam selesai melewati jam tutup 22.00. Pilih jam mulai lebih awal atau durasi lebih pendek.");
      return;
    }
    // Batas atas mengikuti kapasitas ruangan (dicek di langkah 2, R-A2)
    if (guests < 1) {
      setErrorMsg("Jumlah tamu minimal 1 orang.");
      return;
    }

    updateDraft({ date, start, end, guests });
    router.push("/reservasi/ruangan");
  };

  // Kalender bekerja dengan Date lokal; string YYYY-MM-DD tetap jadi sumber kebenaran
  const toLocalDate = (s: string) => (s ? parse(s, "yyyy-MM-dd", new Date()) : undefined);

  const guestStepper = (btn: string) => (
    <span className="flex items-center gap-1">
      <button type="button" aria-label="Kurangi tamu" className={`grid size-11 place-items-center rounded-full ${btn}`} onClick={() => setGuests((g) => Math.max(1, g - 1))}>
        <Minus className="size-4" />
      </button>
      <span className="w-8 text-center text-lg font-bold">{guests}</span>
      <button type="button" aria-label="Tambah tamu" className={`grid size-11 place-items-center rounded-full ${btn}`} onClick={() => setGuests((g) => g + 1)}>
        <Plus className="size-4" />
      </button>
    </span>
  );

  const chip = (on: boolean) =>
    `h-11 lg:h-10 rounded-full text-sm font-semibold transition-colors disabled:opacity-35 ${on ? "bg-primary text-white" : "bg-mist hover:bg-tint"}`;

  return (
    <div className="scene min-h-screen flex flex-col">
      <Header step={1} />

      <form onSubmit={handleSearchRooms} className="flex-1 max-w-md lg:max-w-5xl w-full mx-auto px-2.5 lg:px-4 flex flex-col">
        <div className="px-2 pt-3 pb-4 lg:pb-3 text-white">
          <h1 className="text-[26px] font-extrabold tracking-tight">Pesan ruang privat</h1>
          <p className="text-sm text-white/85 mt-1">Gratis sewa · cukup pre-order min. 1 makanan + 1 minuman</p>
        </div>

        {errorMsg && (
          <Alert variant="destructive" className="mb-2 rounded-3xl">
            <AlertTriangle />
            <AlertDescription>{errorMsg}</AlertDescription>
          </Alert>
        )}

        {/* Akordeon: hanya satu bagian terbuka (details[name]); yang tertutup tetap menampilkan pilihannya */}
        <div className="flex flex-col gap-2 lg:grid lg:grid-cols-2 lg:items-start lg:gap-3">
          {[
            {
              key: "tanggal",
              icon: CalendarDays,
              label: "Pilih tanggal",
              value: date ? formatDateIndo(date) : "—",
              open: true,
              content: (
                <div className="mt-3 rounded-2xl border">
                  <Calendar
                    mode="single"
                    locale={localeId}
                    className="mx-auto bg-transparent [--cell-size:--spacing(10)] lg:[--cell-size:--spacing(12)]"
                    selected={toLocalDate(date)}
                    defaultMonth={toLocalDate(date)}
                    disabled={[
                      ...(minDateStr ? [{ before: toLocalDate(minDateStr)! }] : []),
                      ...(maxDateStr ? [{ after: toLocalDate(maxDateStr)! }] : []),
                    ]}
                    onSelect={(d) => d && setDate(format(d, "yyyy-MM-dd"))}
                  />
                  <p className="pb-3 text-center text-xs text-muted-foreground">Bisa dipesan H-1 sampai 30 hari ke depan</p>
                </div>
              ),
            },
            {
              key: "jam",
              icon: Clock,
              label: "Jam",
              value: `${start}–${end} · ${duration / 60} jam`,
              content: (
                <div className="mt-3 flex flex-col gap-3">
                  <span className="text-sm font-semibold">Jam mulai</span>
                  <div className="grid grid-cols-4 gap-2 lg:grid-cols-6">
                    {startSlots.map((t) => (
                      <button key={t} type="button" aria-pressed={t === start} className={chip(t === start)} onClick={() => setStart(t)}>
                        {t}
                      </button>
                    ))}
                  </div>
                  <span className="text-sm font-semibold">Durasi</span>
                  <div className="grid grid-cols-4 gap-2">
                    {[60, 120, 180, 240].map((d) => (
                      <button
                        key={d}
                        type="button"
                        aria-pressed={d === duration}
                        disabled={toMins(start) + d > CLOSE}
                        className={chip(d === duration)}
                        onClick={() => setDuration(d)}
                      >
                        {d / 60} jam
                      </button>
                    ))}
                  </div>
                </div>
              ),
            },
            {
              key: "tamu",
              icon: Users,
              label: "Tamu",
              value: `${guests} orang`,
              content: (
                <div className="mt-3 flex items-center justify-between rounded-2xl bg-mist p-1.5 pl-4">
                  <span className="text-sm text-muted-foreground">Ruangan menyesuaikan jumlah tamu</span>
                  {guestStepper("bg-white")}
                </div>
              ),
            },
          ].map((s) => (
            <details
              key={`${s.key}-${wide}`}
              name={wide ? undefined : "jadwal"}
              open={wide || s.open}
              className={`group rounded-[28px] bg-white px-3.5 py-3 ${s.key === "tanggal" ? "lg:col-start-1 lg:row-span-3 lg:px-5 lg:py-4" : "lg:col-start-2"}`}
            >
              <summary
                onClick={wide ? (e) => e.preventDefault() : undefined}
                className="flex min-h-12 cursor-pointer list-none items-center gap-3 lg:cursor-default [&::-webkit-details-marker]:hidden"
              >
                <span className="grid size-11 shrink-0 place-items-center rounded-full bg-mist">
                  <s.icon className="size-5" />
                </span>
                <span className="flex flex-1 flex-col leading-tight">
                  <b className="text-base">{s.label}</b>
                  <span className="text-sm text-slate-600">{s.value}</span>
                </span>
                {wide && s.key === "tamu" ? (
                  guestStepper("bg-mist hover:bg-tint")
                ) : (
                  <ChevronDown className="size-5 text-slate-400 transition-transform group-open:rotate-180 lg:hidden" />
                )}
              </summary>
              {/* Laptop: stepper tamu sudah di baris judul */}
              {!(wide && s.key === "tamu") && s.content}
            </details>
          ))}

          {/* Di dalam grid agar tetap sticky di ponsel; di laptop duduk di bawah Jam & Tamu */}
          <div className="dock mt-2 mb-3 rounded-full p-1.5 lg:static lg:col-start-2 lg:mt-0">
            <Button type="submit" variant="pastel" size="pill" className="w-full">
              Cari ruangan kosong <ArrowRight />
            </Button>
          </div>
        </div>
      </form>
    </div>
  );
}
