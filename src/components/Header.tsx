import Link from "next/link";
import { ArrowLeft } from "lucide-react";

const STEPS = ["Jadwal", "Ruangan", "Menu", "Bayar"];

interface HeaderProps {
  /** Langkah pemesanan 1–4; kosong = halaman di luar alur (tiket, cek reservasi) */
  step?: 1 | 2 | 3 | 4;
  back?: string;
  title?: string;
}

export function Header({ step, back, title }: HeaderProps) {
  return (
    <header className="sticky top-0 z-40 px-2.5 pt-3 pb-1.5">
      <div className="glass mx-auto flex min-h-13 max-w-5xl items-center gap-2 rounded-full p-1.5">
        {back && (
          <Link href={back} aria-label="Kembali" className="grid size-10 shrink-0 place-items-center rounded-full bg-white/20">
            <ArrowLeft className="size-5" />
          </Link>
        )}
        <Link href="/" className={`flex-1 truncate text-[17px] font-extrabold tracking-tight ${back ? "" : "pl-3"}`}>
          {title ?? (
            <>
              atmosphere<span className="opacity-60 font-semibold">.cafe</span>
            </>
          )}
        </Link>

        {step && (
          <>
            {/* Di ponsel cukup titik (beranda memberi ruang ke "Cek reservasi"); di desktop ada ruang untuk nama langkah */}
            <ol className={`items-center gap-1 px-3 md:hidden ${back ? "flex" : "hidden"}`} aria-label={`Langkah ${step} dari 4: ${STEPS[step - 1]}`}>
              {STEPS.map((s, i) => (
                <li key={s} className={`h-1.5 rounded-full ${i + 1 === step ? "w-4.5 bg-white" : "w-1.5 bg-white/40"}`} />
              ))}
            </ol>
            <ol className="hidden md:flex items-center gap-1 pr-1">
              {STEPS.map((s, i) => (
                <li
                  key={s}
                  aria-current={i + 1 === step ? "step" : undefined}
                  className={`rounded-full px-3.5 py-2 text-sm font-semibold ${
                    i + 1 === step ? "bg-white text-primary" : i + 1 < step ? "text-white" : "text-white/65"
                  }`}
                >
                  {i + 1 < step ? "✓" : i + 1} {s}
                </li>
              ))}
            </ol>
          </>
        )}
        {!back && (
          <nav className="flex items-center gap-1">
            <Link href="/admin" className="hidden sm:inline-flex px-3 py-2 text-sm font-semibold text-white/70 hover:text-white">
              Admin
            </Link>
            <Link href="/cek-reservasi" className="rounded-full bg-white/20 px-4 py-2.5 text-sm font-bold">
              Cek reservasi
            </Link>
          </nav>
        )}
      </div>
    </header>
  );
}
