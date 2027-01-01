"use client";

import { useEffect, useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import { Header } from "@/components/Header";
import { useBookingDraft, BookingCartItem } from "@/lib/booking-draft";
import { formatRupiah } from "@/lib/format";
import { toast } from "sonner";
import { AlertTriangle, ArrowRight, Check, Coffee, Minus, Plus, Search, SearchX, ShoppingBag, Trash2, UtensilsCrossed } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

interface Product {
  id: string;
  name: string;
  description: string | null;
  price: number;
  options: string[];
  label: string | null;
  photoUrl: string | null;
}

interface Category {
  id: string;
  name: string;
  kind: "FOOD" | "DRINK";
  products: Product[];
}

export default function PilihMenuPage() {
  const router = useRouter();
  const { draft, isLoaded, updateDraft } = useBookingDraft();

  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Cart state
  const [cartItems, setCartItems] = useState<BookingCartItem[]>([]);
  const [selectedOptions, setSelectedOptions] = useState<Record<string, string>>({});
  const [activeCategory, setActiveCategory] = useState<string>("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [validationError, setValidationError] = useState<string | null>(null);

  useEffect(() => {
    if (!isLoaded) return;

    if (!draft.roomId || !draft.date) {
      router.replace("/reservasi/ruangan");
      return;
    }

    if (draft.items) setCartItems(draft.items);

    async function fetchMenu() {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch("/api/menu");
        const json = await res.json();
        if (!res.ok || !json.success) {
          throw new Error(json.error?.message || "Gagal memuat daftar menu");
        }
        setCategories(json.data.categories || []);

        // Inisialisasi default selected option untuk produk yang punya options
        const initialOpts: Record<string, string> = {};
        for (const cat of json.data.categories || []) {
          for (const prod of cat.products || []) {
            if (prod.options && prod.options.length > 0) {
              initialOpts[prod.id] = prod.options[0];
            }
          }
        }
        setSelectedOptions(initialOpts);
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : "Terjadi kesalahan koneksi");
      } finally {
        setLoading(false);
      }
    }

    fetchMenu();
  }, [isLoaded, draft.roomId, draft.date, draft.items, router]);

  // Handle Cart item addition & removal
  const handleAddItem = (product: Product, kind: "FOOD" | "DRINK") => {
    const option = product.options.length > 0 ? selectedOptions[product.id] || product.options[0] : null;

    setCartItems((prev) => {
      const existingIdx = prev.findIndex(
        (i) => i.productId === product.id && i.option === option
      );

      if (existingIdx >= 0) {
        return prev.map((i, idx) => (idx === existingIdx ? { ...i, quantity: i.quantity + 1 } : i));
      }

      return [
        ...prev,
        {
          productId: product.id,
          productName: product.name,
          option,
          kind,
          unitPrice: product.price,
          quantity: 1,
        },
      ];
    });
    toast.success(`${product.name}${option ? ` (${option})` : ""} masuk keranjang`, { duration: 1500 });
  };

  const handleUpdateQty = (productId: string, option: string | null, delta: number) => {
    setCartItems((prev) => {
      return prev
        .map((i) => {
          if (i.productId === productId && i.option === option) {
            return { ...i, quantity: i.quantity + delta };
          }
          return i;
        })
        .filter((i) => i.quantity > 0);
    });
  };

  // Kategori yang tampil, masing-masing dengan produk yang cocok dengan pencarian
  const sections = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return categories
      .filter((cat) => activeCategory === "ALL" || cat.id === activeCategory)
      .map((cat) => ({
        cat,
        products: cat.products.filter(
          (p) => !q || p.name.toLowerCase().includes(q) || p.description?.toLowerCase().includes(q)
        ),
      }))
      .filter((sec) => sec.products.length > 0);
  }, [categories, activeCategory, searchQuery]);

  const hasFood = cartItems.some((i) => i.kind === "FOOD");
  const hasDrink = cartItems.some((i) => i.kind === "DRINK");
  const isRuleSatisfied = hasFood && hasDrink;
  const totalAmount = cartItems.reduce((sum, i) => sum + i.unitPrice * i.quantity, 0);

  const handleProceedToCheckout = () => {
    setValidationError(null);

    if (!hasFood) {
      setValidationError("Wajib memesan minimal 1 menu makanan (Food/Snack).");
      return;
    }
    if (!hasDrink) {
      setValidationError("Wajib memesan minimal 1 menu minuman (Drink).");
      return;
    }
    updateDraft({ items: cartItems });

    router.push("/reservasi/checkout");
  };

  const itemCount = cartItems.reduce((sum, i) => sum + i.quantity, 0);
  const qtyOf = (productId: string, option: string | null) =>
    cartItems.find((i) => i.productId === productId && i.option === option)?.quantity ?? 0;

  return (
    <div className="scene scene-soft min-h-screen flex flex-col">
      <Header step={3} back="/reservasi/ruangan" title={`Menu · ${draft.roomName || "Ruangan"}`} />

      <main className="flex-1 max-w-6xl w-full mx-auto px-2.5 pb-3 grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_360px] gap-4 items-start">
        <div className="flex flex-col gap-2 min-w-0">
          <div className="flex flex-col lg:flex-row gap-2 pt-1.5">
            <label className="glass flex h-12 items-center gap-2.5 rounded-full px-4 lg:w-72">
              <Search className="size-4 shrink-0 opacity-80" />
              <input
                type="search"
                placeholder="Cari menu…"
                aria-label="Cari menu"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-transparent text-base outline-none placeholder:text-white/75"
              />
            </label>
            <div className="flex gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none]">
              {[{ id: "ALL", name: "Semua" }, ...categories].map((c) => (
                <button
                  key={c.id}
                  type="button"
                  aria-pressed={activeCategory === c.id}
                  onClick={() => setActiveCategory(c.id)}
                  className={`h-10 shrink-0 rounded-full px-4 text-sm font-semibold ${
                    activeCategory === c.id ? "bg-white text-primary" : "glass"
                  }`}
                >
                  {c.name}
                </button>
              ))}
            </div>
          </div>

          <div className="flex gap-2 px-1 text-[13px] font-bold text-white">
            {[
              { ok: hasFood, label: "1 makanan" },
              { ok: hasDrink, label: "1 minuman" },
            ].map((r) => (
              <span key={r.label} className={`flex items-center gap-1 rounded-full px-3 py-1.5 ${r.ok ? "bg-white text-primary" : "glass"}`}>
                {r.ok && <Check className="size-3.5" />} Wajib {r.label}
              </span>
            ))}
          </div>

          {loading && (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2" aria-label="Memuat katalog menu">
              {[0, 1, 2].map((i) => (
                <div key={i} className="rounded-[28px] bg-white p-2">
                  <Skeleton className="aspect-4/3 w-full rounded-[22px]" />
                  <Skeleton className="m-2 h-5 w-2/3" />
                </div>
              ))}
            </div>
          )}

          {!loading && error && (
            <Alert variant="destructive" className="rounded-3xl bg-white">
              <AlertTriangle />
              <AlertTitle>{error}</AlertTitle>
            </Alert>
          )}

          {!loading && !error && sections.length === 0 && (
            <div className="rounded-[28px] bg-white p-10 flex flex-col items-center gap-2 text-center text-sm text-muted-foreground">
              <SearchX className="size-8" />
              Tidak ada menu yang cocok dengan pencarianmu.
            </div>
          )}

          {!loading &&
            !error &&
            sections.map(({ cat, products }) => {
              const drink = cat.kind === "DRINK";
              return (
                <section key={cat.id} aria-label={cat.name}>
                  <h2 className="px-1.5 pt-3 pb-2 text-[19px] font-extrabold tracking-tight text-white">{cat.name}</h2>
                  {/* Makanan: kartu foto besar 4:3; minuman: grid 2 kolom berfoto persegi */}
                  <div className={`grid gap-2 ${drink ? "grid-cols-2 sm:grid-cols-3 xl:grid-cols-4" : "grid-cols-1 sm:grid-cols-2 xl:grid-cols-3"}`}>
                    {products.map((product) => {
                      const option = product.options.length > 0 ? selectedOptions[product.id] || product.options[0] : null;
                      const qty = qtyOf(product.id, option);
                      const Icon = drink ? Coffee : UtensilsCrossed;
                      return (
                        <article key={product.id} className={`bg-white ${drink ? "rounded-3xl p-1.5" : "rounded-[28px] p-2"}`}>
                          <div className={`relative overflow-hidden bg-tint ${drink ? "aspect-square rounded-[19px]" : "aspect-4/3 rounded-[22px]"}`}>
                            {product.photoUrl ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img src={product.photoUrl} alt={product.name} loading="lazy" className="size-full object-cover" />
                            ) : (
                              <Icon className="absolute inset-0 m-auto size-10 text-primary/30" aria-hidden="true" />
                            )}
                            {product.label && (
                              <span className="absolute left-2.5 top-2.5 rounded-full bg-white/85 px-2.5 py-1 text-[11px] font-extrabold">{product.label}</span>
                            )}
                            {/* Foto bukan dari dapur cafe, supaya customer tidak salah ekspektasi */}
                            {product.photoUrl && !drink && (
                              <span className="absolute left-2.5 bottom-2.5 rounded-full bg-slate-900/45 px-2.5 py-0.5 text-[11px] font-semibold text-white backdrop-blur">
                                Foto ilustrasi
                              </span>
                            )}
                            <div className="absolute right-2.5 bottom-2.5">
                              {qty > 0 ? (
                                <div className="flex h-11 items-center rounded-full bg-primary px-1 font-extrabold text-white shadow-lg">
                                  <button type="button" aria-label={`Kurangi ${product.name}`} className="grid h-10 w-8 place-items-center" onClick={() => handleUpdateQty(product.id, option, -1)}>
                                    {qty === 1 ? <Trash2 className="size-4" /> : <Minus className="size-4" />}
                                  </button>
                                  <span className="min-w-4 text-center" aria-live="polite">{qty}</span>
                                  <button type="button" aria-label={`Tambah ${product.name}`} className="grid h-10 w-8 place-items-center" onClick={() => handleUpdateQty(product.id, option, 1)}>
                                    <Plus className="size-4" />
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  aria-label={`Tambah ${product.name}`}
                                  className="grid size-11 place-items-center rounded-full bg-white shadow-lg"
                                  onClick={() => handleAddItem(product, cat.kind)}
                                >
                                  <Plus className="size-5" />
                                </button>
                              )}
                            </div>
                          </div>
                          <div className={drink ? "px-1.5 pt-2 pb-1" : "px-2.5 pt-2.5 pb-1.5"}>
                            <div className={`flex gap-x-2 ${drink ? "flex-col" : "items-baseline justify-between sm:flex-col sm:items-start"}`}>
                              <h3 className={`font-extrabold leading-snug ${drink ? "text-[14.5px]" : "text-[17px]"}`}>{product.name}</h3>
                              <span className={`whitespace-nowrap font-bold ${drink ? "text-sm text-slate-600" : "text-base"}`}>{formatRupiah(product.price)}</span>
                            </div>
                            {product.description && !drink && (
                              <p className="mt-0.5 line-clamp-2 text-[13px] text-muted-foreground">{product.description}</p>
                            )}
                            {product.options.length > 0 && (
                              <div className="mt-2 flex flex-wrap gap-1.5" role="radiogroup" aria-label={`Pilihan ${product.name}`}>
                                {product.options.map((opt) => (
                                  <button
                                    key={opt}
                                    type="button"
                                    role="radio"
                                    aria-checked={option === opt}
                                    onClick={() => setSelectedOptions((prev) => ({ ...prev, [product.id]: opt }))}
                                    className={`h-8 rounded-full px-3 text-[13px] font-semibold ${option === opt ? "bg-pastel" : "bg-mist text-slate-600"}`}
                                  >
                                    {opt}
                                  </button>
                                ))}
                              </div>
                            )}
                          </div>
                        </article>
                      );
                    })}
                  </div>
                </section>
              );
            })}
        </div>

        {/* Keranjang: di desktop menempel di kanan; di ponsel ada di bawah katalog dan dicapai dari dok */}
        <aside id="keranjang" className="lg:sticky lg:top-20 rounded-[28px] bg-white p-4 flex flex-col gap-3 scroll-mt-20">
          <h2 className="flex items-center justify-between text-[19px] font-extrabold tracking-tight">
            Keranjang <span className="text-sm font-semibold text-muted-foreground">{itemCount} item</span>
          </h2>

          {cartItems.length === 0 ? (
            <p className="py-6 flex flex-col items-center gap-2 text-center text-sm text-muted-foreground">
              <ShoppingBag className="size-8 opacity-40" />
              Pilih minimal 1 makanan dan 1 minuman.
            </p>
          ) : (
            <div className="flex flex-col">
              {cartItems.map((item) => (
                <div key={`${item.productId}-${item.option}`} className="flex items-center gap-3 border-b py-2.5 last:border-b-0">
                  <div className="flex-1 min-w-0">
                    <b className="block truncate text-[14.5px]">{item.productName}</b>
                    <span className="text-[13px] text-muted-foreground">
                      {item.option ? `${item.option} · ` : ""}
                      {formatRupiah(item.unitPrice * item.quantity)}
                    </span>
                  </div>
                  <div className="flex h-10 items-center rounded-full bg-mist px-1 font-extrabold">
                    <button type="button" aria-label={`Kurangi ${item.productName}`} className="grid h-9 w-8 place-items-center" onClick={() => handleUpdateQty(item.productId, item.option, -1)}>
                      {item.quantity === 1 ? <Trash2 className="size-4" /> : <Minus className="size-4" />}
                    </button>
                    <span className="min-w-4 text-center">{item.quantity}</span>
                    <button type="button" aria-label={`Tambah ${item.productName}`} className="grid h-9 w-8 place-items-center" onClick={() => handleUpdateQty(item.productId, item.option, 1)}>
                      <Plus className="size-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {validationError && (
            <Alert variant="destructive">
              <AlertTriangle />
              <AlertDescription>{validationError}</AlertDescription>
            </Alert>
          )}

          <div className="flex items-baseline justify-between border-t pt-3">
            <span className="text-sm font-semibold text-muted-foreground">Total</span>
            <span className="text-xl font-extrabold">{formatRupiah(totalAmount)}</span>
          </div>
          <Button type="button" variant="pastel" size="pill" disabled={!isRuleSatisfied} onClick={handleProceedToCheckout}>
            {isRuleSatisfied ? (
              <>
                Lanjut bayar <ArrowRight />
              </>
            ) : (
              "Lengkapi makanan & minuman"
            )}
          </Button>
        </aside>
      </main>

      {/* Dok di ponsel: keranjang ada di bawah katalog panjang, jadi total & aksi selalu terlihat */}
      {itemCount > 0 && (
        <div className="lg:hidden dock mx-2.5 mb-3 flex items-center gap-2 rounded-full p-1.5">
          <a href="#keranjang" aria-label="Lihat keranjang" className="relative grid size-12 shrink-0 place-items-center rounded-full bg-white">
            <ShoppingBag className="size-5" />
            <span className="absolute top-1 right-1 grid min-w-4.5 h-4.5 place-items-center rounded-full bg-primary px-1 text-[11px] font-extrabold text-white">{itemCount}</span>
          </a>
          <span className="flex-1 leading-tight">
            <b className="block text-[15px]">{formatRupiah(totalAmount)}</b>
            <span className="text-xs text-slate-600">{itemCount} item</span>
          </span>
          <Button type="button" variant="pastel" size="pill" disabled={!isRuleSatisfied} onClick={handleProceedToCheckout}>
            Lanjut <ArrowRight />
          </Button>
        </div>
      )}
    </div>
  );
}
