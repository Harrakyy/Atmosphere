"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Header } from "@/components/Header";
import { AlertTriangle, ArrowRight, CalendarDays, MapPin, Users } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useBookingDraft } from "@/lib/booking-draft";
import { formatDateIndo } from "@/lib/format";
import { barPos, hhmm, wibMins } from "@/lib/timeline";

interface RoomAvailability {
  id: string;
  name: string;
  location: string | null;
  minGuests: number;
  maxGuests: number;
  facilities: string[];
  photoUrl: string | null;
  available: boolean;
  reason: "CAPACITY_TOO_SMALL" | "BELOW_MIN_GUESTS" | "BOOKED" | "BLOCKED" | null;
}

interface BusySlot {
  startAt: string;
  endAt: string;
}

const DAY_MS = 24 * 60 * 60 * 1000;

function getReasonBadge(reason: RoomAvailability["reason"], room: RoomAvailability) {
  switch (reason) {
    case "BOOKED":
      return { text: "Penuh", desc: "Sudah dipesan pada jam ini." };
    case "BLOCKED":
      return { text: "Perawatan", desc: "Ruangan sedang dalam perawatan." };
    case "CAPACITY_TOO_SMALL":
      return { text: "Terlalu kecil", desc: `Maksimal ${room.maxGuests} orang.` };
    case "BELOW_MIN_GUESTS":
      return { text: "Terlalu besar", desc: `Minimal ${room.minGuests} tamu.` };
    default:
      return { text: "Tidak tersedia", desc: "Tidak bisa dipesan pada jam ini." };
  }
}

export default function PilihRuanganPage() {
  const router = useRouter();
  const { draft, isLoaded, updateDraft } = useBookingDraft();

  const [rooms, setRooms] = useState<RoomAvailability[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyByRoom, setBusyByRoom] = useState<Record<string, readonly BusySlot[]>>({});

  useEffect(() => {
    if (!isLoaded) return;

    if (!draft.date || !draft.start || !draft.end) {
      router.replace("/");
      return;
    }

    async function fetchRooms() {
      setLoading(true);
      setError(null);
      try {
        const query = new URLSearchParams({
          date: draft.date,
          start: draft.start,
          end: draft.end,
          guests: String(draft.guests),
        });

        const res = await fetch(`/api/availability?${query.toString()}`);
        const json = await res.json();

        if (!res.ok || !json.success) {
          throw new Error(json.error?.message || "Gagal memuat ketersediaan ruangan");
        }

        const fetchedRooms: RoomAvailability[] = json.data.rooms || [];
        setRooms(fetchedRooms);

        // Jam terisi per ruangan hanya info tambahan: kalau gagal, kartu tetap tampil tanpa daftar ini
        const busyEntries = await Promise.all(
          fetchedRooms.map(async (room) => {
            try {
              const busyRes = await fetch(
                `/api/availability/day?${new URLSearchParams({ roomId: room.id, date: draft.date })}`
              );
              const busyJson = await busyRes.json();
              const busy: BusySlot[] = busyJson.success ? busyJson.data.busy : [];
              return [room.id, [...busy].sort((a, b) => a.startAt.localeCompare(b.startAt))] as const;
            } catch {
              return [room.id, []] as const;
            }
          })
        );
        setBusyByRoom(Object.fromEntries(busyEntries));
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : "Terjadi kesalahan koneksi");
      } finally {
        setLoading(false);
      }
    }

    fetchRooms();
  }, [isLoaded, draft.date, draft.start, draft.end, draft.guests, router]);

  const handleSelectRoom = (room: RoomAvailability) => {
    if (!room.available) return;

    updateDraft({
      roomId: room.id,
      roomName: room.name,
    });

    router.push("/reservasi/menu");
  };

  const available = rooms.filter((r) => r.available);
  const unavailable = rooms.filter((r) => !r.available);

  return (
    <div className="scene scene-soft min-h-screen flex flex-col">
      <Header step={2} back="/" title="Pilih ruangan" />

      <main className="flex-1 max-w-5xl w-full mx-auto px-2.5 pb-6 flex flex-col gap-2">
        <div className="glass mt-1.5 flex items-center gap-3 rounded-3xl p-2.5 pl-3 md:max-w-md">
          <span className="grid size-10 shrink-0 place-items-center rounded-full bg-white/20">
            <CalendarDays className="size-5" />
          </span>
          <span className="flex flex-1 flex-col text-[13px] leading-snug text-white/80">
            <b className="text-[15px] text-white">
              {draft.date ? formatDateIndo(draft.date) : "—"} · {draft.start}–{draft.end}
            </b>
            {draft.guests} orang
          </span>
          <Link href="/" className="px-2 py-2 text-sm font-bold underline underline-offset-4">
            Ubah
          </Link>
        </div>

        {loading && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2" aria-label="Memeriksa ketersediaan ruangan">
            {[0, 1].map((i) => (
              <div key={i} className="rounded-[28px] bg-white p-2.5">
                <Skeleton className="h-32 w-full rounded-[20px]" />
                <div className="p-2 flex flex-col gap-3">
                  <Skeleton className="h-5 w-1/2" />
                  <Skeleton className="h-6 w-full" />
                  <Skeleton className="h-11 w-full rounded-full" />
                </div>
              </div>
            ))}
          </div>
        )}

        {!loading && error && (
          <Alert variant="destructive" className="rounded-3xl bg-white">
            <AlertTriangle />
            <AlertTitle>{error}</AlertTitle>
            <AlertDescription>
              <Button asChild size="sm" className="mt-2">
                <Link href="/">Kembali ke Pilih Jadwal</Link>
              </Button>
            </AlertDescription>
          </Alert>
        )}

        {!loading && !error && (
          <>
            <h1 className="px-2 pt-3 text-xl font-extrabold tracking-tight text-white">
              {available.length > 0 ? `${available.length} ruangan cocok` : "Belum ada ruangan yang cocok"}
            </h1>
            {available.length === 0 && (
              <p className="px-2 -mt-1 text-sm text-white/85">Coba ganti jam, tanggal, atau jumlah tamu.</p>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
              {available.map((room) => (
                <div key={room.id} className="rounded-[28px] bg-white p-2.5">
                  {room.photoUrl && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={room.photoUrl} alt={`Foto ${room.name}`} loading="lazy" className="w-full h-36 md:h-44 rounded-[20px] object-cover bg-muted" />
                  )}
                  <div className="px-1.5 pt-3 pb-1 flex flex-col gap-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h2 className="text-lg font-extrabold tracking-tight">{room.name}</h2>
                        <span className="flex items-center gap-1 text-[13px] text-muted-foreground">
                          <Users className="size-3.5" /> {room.minGuests}–{room.maxGuests} orang · gratis sewa
                          {room.location && (
                            <>
                              {" "}· <MapPin className="size-3.5" /> {room.location}
                            </>
                          )}
                        </span>
                      </div>
                      <span className="shrink-0 rounded-full bg-tint px-2.5 py-1 text-[11px] font-bold text-[#2E4A9E]">Kosong</span>
                    </div>

                    {room.facilities?.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {room.facilities.map((fac) => (
                          <span key={fac} className="rounded-full bg-mist px-2.5 py-1 text-xs font-semibold text-slate-600">
                            {fac}
                          </span>
                        ))}
                      </div>
                    )}

                    {/* Garis waktu 10–22: jam pilihanmu (pastel) dan jam terisi (arsir, sudah termasuk jeda 30 menit dan blokir) */}
                    <div>
                      <div className="relative h-6 overflow-hidden rounded-full bg-mist">
                        {(busyByRoom[room.id] ?? []).map((b) => (
                          <span
                            key={b.startAt}
                            className="absolute inset-y-0 bg-[repeating-linear-gradient(135deg,#D5DCE8_0_4px,#E6EAF1_4px_8px)]"
                            style={barPos(wibMins(b.startAt), wibMins(b.endAt), Date.parse(b.endAt) - Date.parse(b.startAt) >= DAY_MS)}
                          />
                        ))}
                        <span
                          className="absolute inset-y-[3px] grid place-items-center rounded-full bg-pastel text-[11px] font-extrabold"
                          style={barPos(hhmm(draft.start), hhmm(draft.end))}
                        >
                          Kamu
                        </span>
                      </div>
                      <div className="mt-1 flex justify-between text-[11px] text-muted-foreground" aria-hidden="true">
                        <span>10</span><span>13</span><span>16</span><span>19</span><span>22</span>
                      </div>
                    </div>

                    <Button type="button" variant="pastel" size="pill" onClick={() => handleSelectRoom(room)}>
                      Pilih {room.name} <ArrowRight />
                    </Button>
                  </div>
                </div>
              ))}
            </div>

            {unavailable.length > 0 && (
              <div className="rounded-[28px] bg-white px-4 py-3">
                <h2 className="pb-1 text-[17px] font-extrabold tracking-tight">Tidak cocok untuk jadwal ini</h2>
                {unavailable.map((room) => (
                  <div key={room.id} className="flex items-center gap-3 border-t py-2.5 first-of-type:border-t-0">
                    {room.photoUrl && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={room.photoUrl} alt="" loading="lazy" className="size-11 rounded-full object-cover grayscale opacity-80" />
                    )}
                    <div className="flex-1">
                      <b className="block text-[15px]">
                        {room.name} · {room.minGuests}–{room.maxGuests} orang
                      </b>
                      <span className="text-[13px] text-muted-foreground">{getReasonBadge(room.reason, room).desc}</span>
                    </div>
                    <span className="shrink-0 rounded-full bg-mist px-2 py-0.5 text-[11px] font-bold text-muted-foreground">
                      {getReasonBadge(room.reason, room).text}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
}
