"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Header } from "@/components/Header";
import { useBookingDraft } from "@/lib/booking-draft";
import { formatRupiah, formatDateIndo } from "@/lib/format";
import { createReservationSchema } from "@/contracts";
import { AlertTriangle, ArrowLeft, ArrowRight, ChevronDown, Clock, Loader2, MapPin, NotebookPen, QrCode, UserRound } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

const SERVING_OPTIONS = [
  { value: "ON_ARRIVAL", label: "Saat tiba" },
  { value: "AFTER_30_MIN", label: "30 menit setelah tiba" },
  { value: "CUSTOM", label: "Atur jam" },
] as const;

export default function CheckoutPage() {
  const router = useRouter();
  const { draft, isLoaded, clearDraft } = useBookingDraft();

  // Customer form state
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  // Waktu saji & catatan dapur diisi di sini (dulu di layar menu), draft lama tetap terbaca
  const [servingTime, setServingTime] = useState<"ON_ARRIVAL" | "AFTER_30_MIN" | "CUSTOM">("ON_ARRIVAL");
  const [servingAt, setServingAt] = useState("");
  const [kitchenNote, setKitchenNote] = useState("");

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSlotTaken, setIsSlotTaken] = useState(false);
  // Setelah pesanan dibuat draft dikosongkan; jangan sampai efek di bawah melempar ke /reservasi/menu
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    if (!isLoaded || submitted) return;

    if (!draft.roomId || !draft.date || !draft.items || draft.items.length === 0) {
      router.replace("/reservasi/menu");
      return;
    }
    setServingTime(draft.servingTime ?? "ON_ARRIVAL");
    setServingAt(draft.servingAt ?? "");
    setKitchenNote(draft.kitchenNote ?? "");
  }, [isLoaded, submitted, draft.roomId, draft.date, draft.items, draft.servingTime, draft.servingAt, draft.kitchenNote, router]);

  const totalAmount = draft.items.reduce((sum, i) => sum + i.unitPrice * i.quantity, 0);

  const handlePay = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setIsSlotTaken(false);

    const customerCheck = createReservationSchema.shape.customer.safeParse({
      name: name.trim(),
      phone: phone.trim(),
      email: email.trim(),
    });
    if (!customerCheck.success) {
      setErrorMsg(customerCheck.error.issues[0]?.message ?? "Data pemesan tidak valid.");
      return;
    }
    if (servingTime === "CUSTOM" && !servingAt) {
      setErrorMsg("Harap tentukan jam khusus penyajian makanan.");
      return;
    }

    setLoading(true);

    try {
      const res = await fetch("/api/reservations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          roomId: draft.roomId,
          date: draft.date,
          start: draft.start,
          end: draft.end,
          guestCount: draft.guests,
          items: draft.items.map((i) => ({
            productId: i.productId,
            option: i.option,
            quantity: i.quantity,
          })),
          servingTime,
          servingAt: servingTime === "CUSTOM" ? servingAt : undefined,
          kitchenNote: kitchenNote.trim() || undefined,
          customer: {
            name: name.trim(),
            phone: phone.trim(),
            email: email.trim() || undefined,
          },
        }),
      });

      const json = await res.json();

      if (!res.ok || !json.success) {
        if (res.status === 409 || json.error?.code === "SLOT_TAKEN") {
          setIsSlotTaken(true);
          throw new Error("Slot ruangan pada jam tersebut baru saja dipesan orang lain.");
        }
        throw new Error(json.error?.message || "Gagal membuat reservasi");
      }

      // QRIS dinamis ditampilkan di e-tiket supaya customer bisa kembali ke halaman itu kapan saja
      setSubmitted(true);
      clearDraft();
      router.replace(`/tiket/${json.data.ticketToken}`);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Terjadi kesalahan saat memproses pesanan.");
    } finally {
      setLoading(false);
    }
  };

  const servingLabel = servingTime === "CUSTOM" ? (servingAt ? `Pukul ${servingAt}` : "Atur jam") : SERVING_OPTIONS.find((o) => o.value === servingTime)?.label;

  return (
    <div className="scene scene-soft min-h-screen flex flex-col">
      <Header step={4} back="/reservasi/menu" title="Bayar" />

      <form onSubmit={handlePay} className="flex-1 max-w-5xl w-full mx-auto px-2.5 pb-3 flex flex-col gap-2">
        <div className="glass mt-1.5 flex items-center gap-3 rounded-3xl p-2.5 pl-3 md:max-w-md">
          <span className="grid size-10 shrink-0 place-items-center rounded-full bg-white/20">
            <MapPin className="size-5" />
          </span>
          <span className="flex flex-col text-[13px] leading-snug text-white/80">
            <b className="text-[15px] text-white">
              {draft.roomName || "—"} · {draft.guests} orang
            </b>
            {draft.date ? formatDateIndo(draft.date) : "—"} · {draft.start}–{draft.end}
          </span>
        </div>

        {errorMsg && (
          <Alert variant="destructive" className="rounded-3xl bg-white">
            <AlertTriangle />
            <AlertTitle>{errorMsg}</AlertTitle>
            {isSlotTaken && (
              <AlertDescription>
                <Button asChild variant="outline" size="sm" className="mt-2">
                  <Link href="/reservasi/ruangan">
                    <ArrowLeft />
                    Kembali dan Pilih Ruangan Lain
                  </Link>
                </Button>
              </AlertDescription>
            )}
          </Alert>
        )}

        <div className="grid grid-cols-1 md:grid-cols-[minmax(0,1fr)_380px] gap-2 items-start">
          {/* Akordeon seperti layar Jadwal: data pemesan terbuka, sisanya tampil ringkas */}
          <div className="flex flex-col gap-2">
            {[
              {
                key: "pemesan",
                icon: UserRound,
                label: "Data pemesan",
                value: name.trim() || "Untuk e-tiket & pengingat WA",
                open: true,
                content: (
                  <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="flex flex-col gap-1.5">
                      <Label htmlFor="customer-name" className="pl-1 font-bold">Nama</Label>
                      <Input id="customer-name" required maxLength={80} autoComplete="name" placeholder="Contoh: Budi Santoso" value={name} onChange={(e) => setName(e.target.value)} className="h-12 rounded-2xl border-0 bg-mist text-base" />
                    </div>
                    <div className="flex flex-col gap-1.5">
                      <Label htmlFor="customer-phone" className="pl-1 font-bold">Nomor WhatsApp</Label>
                      <Input id="customer-phone" type="tel" inputMode="tel" autoComplete="tel" required placeholder="08xx xxxx xxxx" value={phone} onChange={(e) => setPhone(e.target.value)} className="h-12 rounded-2xl border-0 bg-mist text-base" />
                      <span className="pl-1 text-xs text-muted-foreground">E-tiket dikirim ke nomor ini</span>
                    </div>
                    <div className="flex flex-col gap-1.5 sm:col-span-2">
                      <Label htmlFor="customer-email" className="pl-1 font-bold">
                        Email <span className="font-normal text-muted-foreground">(opsional)</span>
                      </Label>
                      <Input id="customer-email" type="email" autoComplete="email" placeholder="Contoh: budi@gmail.com" value={email} onChange={(e) => setEmail(e.target.value)} className="h-12 rounded-2xl border-0 bg-mist text-base" />
                    </div>
                  </div>
                ),
              },
              {
                key: "saji",
                icon: Clock,
                label: "Waktu saji",
                value: servingLabel,
                content: (
                  <div className="mt-3 flex flex-col gap-2">
                    <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Waktu penyajian makanan">
                      {SERVING_OPTIONS.map((o) => (
                        <button
                          key={o.value}
                          type="button"
                          role="radio"
                          aria-checked={servingTime === o.value}
                          onClick={() => setServingTime(o.value)}
                          className={`h-11 rounded-full px-4 text-sm font-semibold ${servingTime === o.value ? "bg-pastel" : "bg-mist"}`}
                        >
                          {o.label}
                        </button>
                      ))}
                    </div>
                    {servingTime === "CUSTOM" && (
                      <div className="flex items-center gap-2">
                        <Input type="time" aria-label="Jam penyajian" value={servingAt} onChange={(e) => setServingAt(e.target.value)} className="h-11 w-36 rounded-2xl border-0 bg-mist text-base" />
                        <span className="text-xs text-muted-foreground">
                          Antara {draft.start} dan {draft.end} WIB
                        </span>
                      </div>
                    )}
                  </div>
                ),
              },
              {
                key: "catatan",
                icon: NotebookPen,
                label: "Catatan dapur",
                value: kitchenNote.trim() || "Opsional",
                content: (
                  <Textarea
                    aria-label="Catatan dapur"
                    rows={2}
                    maxLength={300}
                    value={kitchenNote}
                    onChange={(e) => setKitchenNote(e.target.value)}
                    placeholder="Contoh: sambal dipisah, kurangi gula…"
                    className="mt-3 rounded-2xl border-0 bg-mist text-base"
                  />
                ),
              },
            ].map((sec) => (
              <details key={sec.key} name="bayar" open={sec.open} className="group rounded-[28px] bg-white px-3.5 py-3">
                <summary className="flex min-h-12 cursor-pointer list-none items-center gap-3 [&::-webkit-details-marker]:hidden">
                  <span className="grid size-11 shrink-0 place-items-center rounded-full bg-mist">
                    <sec.icon className="size-5" />
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col leading-tight">
                    <b className="text-base">{sec.label}</b>
                    <span className="truncate text-sm text-slate-600">{sec.value}</span>
                  </span>
                  <ChevronDown className="size-5 text-slate-400 transition-transform group-open:rotate-180" />
                </summary>
                {sec.content}
              </details>
            ))}
          </div>

          <div className="md:sticky md:top-20 rounded-[28px] bg-white p-4 flex flex-col gap-1">
            <h2 className="pb-1 text-[17px] font-extrabold tracking-tight">Ringkasan</h2>
            {draft.items.map((item) => (
              <div key={`${item.productId}-${item.option}`} className="flex justify-between gap-3 py-1 text-sm">
                <span>
                  {item.quantity}× {item.productName}
                  {item.option && <span className="text-muted-foreground">, {item.option}</span>}
                </span>
                <span className="font-semibold">{formatRupiah(item.unitPrice * item.quantity)}</span>
              </div>
            ))}
            <div className="mt-2 flex items-baseline justify-between border-t pt-3">
              <span className="text-sm font-semibold text-muted-foreground">Total pre-order</span>
              <span className="text-xl font-extrabold">{formatRupiah(totalAmount)}</span>
            </div>
            <p className="mt-2 flex items-center gap-2.5 rounded-2xl bg-tint px-3 py-2.5 text-[13px] text-[#2E4A9E]">
              <QrCode className="size-5 shrink-0" />
              Bayar lewat QRIS di halaman berikutnya. Totalnya ditambah kode unik kecil supaya pembayaranmu mudah dicocokkan.
            </p>
          </div>
        </div>

        <div className="dock mt-auto flex items-center gap-2 rounded-full p-1.5 md:ml-auto md:w-[380px]">
          <span className="flex-1 pl-3 leading-tight">
            <b className="block text-[15px]">{formatRupiah(totalAmount)}</b>
            <span className="text-xs text-slate-600">via QRIS</span>
          </span>
          <Button type="submit" variant="pastel" size="pill" disabled={loading}>
            {loading ? (
              <>
                <Loader2 className="animate-spin" /> Memproses…
              </>
            ) : (
              <>
                Buat pesanan <ArrowRight />
              </>
            )}
          </Button>
        </div>
      </form>
    </div>
  );
}
