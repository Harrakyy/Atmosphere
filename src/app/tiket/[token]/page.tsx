"use client";

import { useEffect, useState, useRef, use, useCallback } from "react";
import Link from "next/link";
import { Header } from "@/components/Header";
import { formatRupiah, formatDateIndo, formatTimeRange, getStatusInfo } from "@/lib/format";
import { downloadCodeCard } from "@/lib/code-card";
import { formatJadwal } from "@/server/time";
import { toast } from "sonner";
import { AlertTriangle, CalendarDays, Check, Clock, Copy, Download, MapPin, MessageCircle, NotebookPen, Phone, Search, UserRound } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { QrisPayment } from "@/components/QrisPayment";

interface TicketData {
  code: string;
  status: string;
  room: {
    id: string;
    name: string;
    location: string | null;
  };
  startAt: string;
  endAt: string;
  guestCount: number;
  customerName: string;
  items: {
    id: string;
    productId: string;
    productName: string;
    option: string | null;
    kind: string;
    unitPrice: number;
    quantity: number;
    lineTotal: number;
  }[];
  totalAmount: number;
  servingTime: string;
  servingAt: string | null;
  kitchenNote: string | null;
  holdExpiresAt: string;
  uniqueCode: number;
  payAmount: number;
  paymentClaimedAt: string | null;
  qris: string | null;
  wa: {
    saveLink: string;
    contactCafeLink: string;
  };
}

export default function TiketPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = use(params);

  const [ticket, setTicket] = useState<TicketData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const pollCountRef = useRef(0);

  const fetchTicket = useCallback(async () => {
    try {
      const res = await fetch(`/api/tickets/${token}`);
      const json = await res.json();

      if (!res.ok || !json.success) {
        throw new Error(json.error?.message || "Tiket tidak ditemukan.");
      }

      setTicket(json.data);

    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Gagal memuat tiket.");
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    fetchTicket();
  }, [fetchTicket]);

  // Polling selama menunggu bayar; konfirmasi admin bisa makan waktu (cek tiap 10 detik, maks 1 jam = 360x)
  useEffect(() => {
    if (!ticket || ticket.status !== "PENDING_PAYMENT") return;

    const interval = setInterval(async () => {
      pollCountRef.current += 1;
      if (pollCountRef.current > 360) {
        clearInterval(interval);
        return;
      }

      try {
        const res = await fetch(`/api/tickets/${token}`);
        const json = await res.json();
        if (json.success && (json.data.status !== "PENDING_PAYMENT" || json.data.paymentClaimedAt !== ticket.paymentClaimedAt)) {
          setTicket(json.data);
          clearInterval(interval);
        }
      } catch {
        // ignore polling errors
      }
    }, 10000);

    return () => clearInterval(interval);
  }, [ticket, token]);

  // Kode hanya berguna ke kasir kalau reservasi sudah lunas dan belum selesai
  const canCheckIn = ticket?.status === "CONFIRMED" || ticket?.status === "CHECKED_IN";

  const handleCopyCode = () => {
    if (!ticket) return;
    navigator.clipboard.writeText(ticket.code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownloadCode = async () => {
    if (!ticket) return;
    try {
      await downloadCodeCard({
        code: ticket.code,
        roomName: ticket.room.name,
        jadwal: formatJadwal(new Date(ticket.startAt), new Date(ticket.endAt)),
        customerName: ticket.customerName,
      });
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Gagal mengunduh kode.");
    }
  };

  const servingLabel =
    ticket?.servingTime === "ON_ARRIVAL"
      ? "Saat tiba"
      : ticket?.servingTime === "AFTER_30_MIN"
        ? "30 menit setelah tiba"
        : `Pukul ${ticket?.servingAt ? formatTimeRange(ticket.servingAt, ticket.servingAt).split("–")[0] : ""} WIB`;
  const status = ticket ? getStatusInfo(ticket.status) : null;

  return (
    <div className="scene min-h-screen flex flex-col">
      <Header />

      <main className="flex-1 max-w-md w-full mx-auto px-2.5 pb-3 flex flex-col">
        {loading && (
          <div className="mt-3 rounded-[28px] bg-white p-8 flex flex-col items-center gap-4" aria-label="Memuat e-tiket reservasi">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-14 w-48" />
            <Skeleton className="h-4 w-2/3" />
          </div>
        )}

        {!loading && error && (
          <Alert variant="destructive" className="mt-3 rounded-3xl bg-white p-6">
            <AlertTriangle />
            <AlertTitle>{error}</AlertTitle>
            <AlertDescription>
              Pastikan link e-tiket yang Anda buka sudah benar atau cek kembali di halaman pencarian tiket.
              <Button asChild size="sm" className="mt-3">
                <Link href="/cek-reservasi">
                  <Search /> Cari Reservasi
                </Link>
              </Button>
            </AlertDescription>
          </Alert>
        )}

        {!loading && ticket && status && (
          <>
            <div className="px-2 pt-3 pb-4 text-white">
              <h1 className="text-[26px] font-extrabold tracking-tight">
                {canCheckIn
                  ? `Sampai jumpa ${formatDateIndo(ticket.startAt).split(",")[0]}!`
                  : ticket.status === "PENDING_PAYMENT"
                    ? "Satu langkah lagi"
                    : status.label}
              </h1>
              {ticket.status === "PENDING_PAYMENT" && (
                <p className="mt-1 text-sm text-white/85">Bayar lewat QRIS di bawah untuk mengunci ruanganmu.</p>
              )}
            </div>

            {/* Tiket: kode booking, sobekan berlubang, lalu detail */}
            <div className="rounded-t-[28px] bg-white px-4 pt-6 pb-5 flex flex-col items-center text-center">
              {/* Label status hanya saat perlu perhatian; tiket yang sudah lunas cukup kodenya */}
              {!canCheckIn && (
                <span className={`mb-3 rounded-full px-3 py-1 text-xs font-bold ${status.bg} ${status.text}`}>{status.label}</span>
              )}
              <span className="text-[13px] text-muted-foreground">Kode booking</span>
              <span
                className="mt-1 pl-[0.14em] text-[58px] leading-none font-extrabold tracking-[0.14em]"
                aria-label={`Kode reservasi ${ticket.code.split("").join(" ")}`}
              >
                {ticket.code}
              </span>
              <Button type="button" variant="ghost" size="sm" className="mt-2 rounded-full" onClick={handleCopyCode}>
                {copied ? <Check /> : <Copy />}
                {copied ? "Tersalin" : "Salin kode"}
              </Button>

              {/* Pembayaran QRIS (R-Q2, R-Q4) */}
              {ticket.status === "PENDING_PAYMENT" && ticket.qris && (
                <QrisPayment
                  token={token}
                  code={ticket.code}
                  qris={ticket.qris}
                  totalAmount={ticket.totalAmount}
                  uniqueCode={ticket.uniqueCode}
                  payAmount={ticket.payAmount}
                  holdExpiresAt={ticket.holdExpiresAt}
                  paymentClaimedAt={ticket.paymentClaimedAt}
                  onChanged={fetchTicket}
                />
              )}
            </div>
            <div
              aria-hidden="true"
              className="relative h-5 bg-[radial-gradient(circle_at_0_50%,transparent_10px,#fff_11px)_left/51%_100%_no-repeat,radial-gradient(circle_at_100%_50%,transparent_10px,#fff_11px)_right/51%_100%_no-repeat] after:absolute after:inset-x-5 after:top-1/2 after:border-t-2 after:border-dashed after:border-border"
            />
            <div className="rounded-b-[28px] bg-white px-4 pt-1 pb-4">
              <dl className="flex flex-col">
                {[
                  { icon: MapPin, k: "Ruangan", v: `${ticket.room.name} · ${ticket.guestCount} orang` },
                  { icon: CalendarDays, k: "Jadwal", v: `${formatDateIndo(ticket.startAt)} · ${formatTimeRange(ticket.startAt, ticket.endAt)}` },
                  { icon: Clock, k: "Makanan disajikan", v: servingLabel },
                  { icon: UserRound, k: "Atas nama", v: ticket.customerName },
                  ...(ticket.kitchenNote ? [{ icon: NotebookPen, k: "Catatan dapur", v: `“${ticket.kitchenNote}”` }] : []),
                ].map((row) => (
                  <div key={row.k} className="flex items-center gap-3 py-2">
                    <span className="grid size-10 shrink-0 place-items-center rounded-full bg-mist">
                      <row.icon className="size-4" />
                    </span>
                    <div className="leading-snug">
                      <dt className="text-[13px] text-muted-foreground">{row.k}</dt>
                      <dd className="text-[15px] font-bold">{row.v}</dd>
                    </div>
                  </div>
                ))}
              </dl>

              <div className="mt-2 border-t pt-3 flex flex-col gap-1 text-sm">
                {ticket.items.map((item) => (
                  <div key={item.id} className="flex justify-between gap-3">
                    <span>
                      {item.quantity}× {item.productName}
                      {item.option && <span className="text-muted-foreground">, {item.option}</span>}
                    </span>
                    <span className="font-semibold">{formatRupiah(item.lineTotal)}</span>
                  </div>
                ))}
                <div className="mt-2 flex items-baseline justify-between border-t pt-3">
                  <span className="font-semibold text-muted-foreground">
                    {ticket.uniqueCode > 0 ? `Dibayar (kode unik +${formatRupiah(ticket.uniqueCode)})` : "Total pre-order"}
                  </span>
                  <span className="text-lg font-extrabold">{formatRupiah(ticket.payAmount)}</span>
                </div>
              </div>

              <a
                href={ticket.wa.contactCafeLink}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-3 flex items-center justify-center gap-1.5 py-2 text-sm font-semibold text-muted-foreground underline underline-offset-4"
              >
                <Phone className="size-4" /> Hubungi cafe
              </a>
            </div>

            <div className="dock mt-4 flex gap-2 rounded-full p-1.5">
              {canCheckIn && (
                <Button type="button" variant="pastel" size="pill" className="flex-1 bg-white hover:bg-white/80" onClick={handleDownloadCode}>
                  <Download /> Simpan
                </Button>
              )}
              <Button asChild variant="pastel" size="pill" className="flex-1">
                <a href={ticket.wa.saveLink} target="_blank" rel="noopener noreferrer">
                  <MessageCircle /> Kirim ke WA
                </a>
              </Button>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
