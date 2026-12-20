import { useState, useEffect } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import {
  ChevronRight,
  Heart,
  Headphones,
  LayoutGrid,
  List,
  MessagesSquare,
  PackageCheck,
  Plus,
  ShieldCheck,
  ShoppingCart,
  SlidersHorizontal,
  Star,
  Zap,
} from "lucide-react";
import { motion } from "motion/react";
import { useApp } from "./store";
import {
  Avatar,
  Empty,
  Identity,
  Illustration,
  NumberPicker,
  Pager,
  Stars,
} from "./ui";
import {
  categories,
  money,
  price,
  rating,
  remaining,
  discount,
  type Product,
} from "./core";
import { Finder } from "./main";
import { ReportButton } from "./account";

export function Picture({ p, index = 0 }: { p: Product; index?: number }) {
  const { game } = useApp(),
    image = p.images[index] || game(p.game)?.image;
  return (
    <div className="picture">
      {image ? (
        <img alt={p.title} src={image} />
      ) : (
        <Illustration i={categories.indexOf(p.category)} />
      )}
    </div>
  );
}
function Like({ p }: { p: Product }) {
  const { favorite, personal } = useApp();
  return (
    <button
      className="like icon glass"
      aria-label={"Favoritkan " + p.title}
      aria-pressed={personal.favorites.includes(p.id)}
      onClick={() => favorite(p)}
    >
      <Heart size={19} />
    </button>
  );
}
export function Card({ p }: { p: Product }) {
  const { person, now, reviews, game, cfg, sold } = useApp();
  const off = discount(p, now, cfg.flash),
    rs = reviews.filter((r) => r.pid === p.id);
  return (
    <article className="card">
      <Link to={"/product/" + p.id}>
        <Picture p={p} />
        {off > 0 && <span className="deal chip">Hemat {money(off)}</span>}
        <div className="cardinfo">
          <small>
            {game(p.game)?.name} · {p.category}
          </small>
          <h3>{p.title}</h3>
          <strong>{money(price(p, now, 0, cfg.flash))}</strong>
          <div className="row wrap tiny">
            <Stars value={rating(rs)} />
            {rs.length} ulasan · {sold(p.id)} terjual
          </div>
          {p.instant && (
            <span className="instant">
              <Zap size={15} />
              Pengiriman Instan
            </span>
          )}
          {!p.stock && <b>Stok habis</b>}
        </div>
      </Link>
      <div className="sellerline">
        <Identity u={person(p.seller)} shop />
      </div>
      <Like p={p} />
    </article>
  );
}
export function Catalog({
  liked = false,
  home = false,
}: {
  liked?: boolean;
  home?: boolean;
}) {
  const {
    games,
    catalog,
    personal,
    game,
    person,
    now,
    me,
    cfg,
    loading,
    error,
    reviews,
    sold,
  } = useApp();
  const [params] = useSearchParams(),
    { gameId } = useParams();
  const [category, setCat] = useState(""),
    [g, setGame] = useState(""),
    [sort, order] = useState(""),
    [max, budget] = useState(""),
    [min, rate] = useState(""),
    [instant, fast] = useState(false);
  const [show, toggle] = useState(false),
    [list, grid] = useState(false),
    [limit, more] = useState(12);
  const q = params.get("q") || "";
  useEffect(() => {
    setCat(params.get("category") || "");
    setGame(gameId || "");
    more(12);
  }, [params, gameId]);
  const score = (p: Product) => rating(reviews.filter((r) => r.pid === p.id));
  const amount = (p: Product) => price(p, now, 0, cfg.flash);
  const filtered = catalog.filter(
    (p) =>
      (!liked || personal.favorites.includes(p.id)) &&
      (!category || category === p.category) &&
      (!g || g === p.game) &&
      (!max || amount(p) <= +max) &&
      (!min || score(p) >= +min) &&
      (!instant || p.instant) &&
      q
        .trim()
        .toLowerCase()
        .split(/\s+/)
        .every((t) =>
          [
            p.title,
            p.category,
            game(p.game)?.name,
            person(p.seller)?.shop,
            ...p.variants.map((v) => v.name),
          ]
            .join(" ")
            .toLowerCase()
            .includes(t),
        ),
  );
  filtered.sort((a, b) =>
    sort === "low"
      ? amount(a) - amount(b)
      : sort === "high"
        ? amount(b) - amount(a)
        : sort === "rating"
          ? score(b) - score(a)
          : sort === "sold"
            ? sold(b.id) - sold(a.id)
            : b.updated - a.updated,
  );
  return (
    <>
      {home && (
        <div className="catstrip glass">
          {categories.map((c, i) => (
            <button
              className="row"
              key={c}
              aria-pressed={category === c}
              onClick={() => {
                setCat(category === c ? "" : c);
                document
                  .getElementById("katalog")
                  ?.scrollIntoView({ block: "nearest" });
              }}
            >
              <Illustration i={i} />
              <span>{c}</span>
              <ChevronRight size={16} />
            </button>
          ))}
        </div>
      )}
      <section id="katalog" className="stack">
        <div className="between wrap">
          <h2>
            {liked
              ? "Tersimpan"
              : category || game(g)?.name || "Katalog produk"}
          </h2>
          <div className="row">
            <button
              className="outline filter"
              onClick={() => toggle(!show)}
              aria-expanded={show}
            >
              <SlidersHorizontal size={17} />
              Filter
            </button>
            <select
              aria-label="Urutkan"
              value={sort}
              onChange={(e) => order(e.target.value)}
            >
              <option value="">Terbaru</option>
              <option value="low">Termurah</option>
              <option value="high">Termahal</option>
              <option value="rating">Rating tertinggi</option>
              <option value="sold">Terlaris</option>
            </select>
            <div className="segmented">
              <button
                aria-label="Grid"
                aria-pressed={!list}
                onClick={() => grid(false)}
              >
                <LayoutGrid size={17} />
              </button>
              <button
                aria-label="Daftar"
                aria-pressed={list}
                onClick={() => grid(true)}
              >
                <List size={19} />
              </button>
            </div>
          </div>
        </div>
        {show && (
          <div className="filters panel row wrap">
            <select
              aria-label="Game"
              value={g}
              onChange={(e) => setGame(e.target.value)}
            >
              <option value="">Semua game</option>
              {games.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.name}
                </option>
              ))}
            </select>
            <select
              aria-label="Kategori produk"
              value={category}
              onChange={(e) => setCat(e.target.value)}
            >
              <option value="">Semua kategori</option>
              {categories.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
            <input
              aria-label="Harga maksimal"
              placeholder="Harga maks. (Rp)"
              type="number"
              min={0}
              value={max}
              onChange={(e) => budget(e.target.value)}
            />
            <select
              aria-label="Rating"
              value={min}
              onChange={(e) => rate(e.target.value)}
            >
              <option value="">Semua rating</option>
              {[4, 4.5, 4.8, 5].map((n) => (
                <option key={n} value={n}>
                  {n}+ bintang
                </option>
              ))}
            </select>
            <label className="row">
              <input
                type="checkbox"
                checked={instant}
                onChange={(e) => fast(e.target.checked)}
              />
              Instan
            </label>
            <button
              className="accent"
              onClick={() => {
                setGame("");
                setCat("");
                budget("");
                fast(false);
                rate("");
                order("");
              }}
            >
              Reset
            </button>
          </div>
        )}
        {q && (
          <p aria-live="polite">
            {filtered.length} hasil untuk “{q}”
          </p>
        )}
        {loading ? (
          <div className="skeleton" />
        ) : error && !catalog.length ? (
          <Empty title="Katalog belum bisa dimuat" body={error} />
        ) : filtered.length ? (
          <>
            <div className={"cards " + (list ? "linear" : "")}>
              {filtered.slice(0, limit).map((p) => (
                <Card p={p} key={p.id} />
              ))}
            </div>
            {limit < filtered.length && (
              <button className="outline self" onClick={() => more(limit + 12)}>
                Muat lagi
              </button>
            )}
          </>
        ) : (
          <Empty
            art
            title={
              liked
                ? "Belum ada favorit"
                : catalog.length
                  ? "Produk tidak ditemukan"
                  : "Belum ada produk"
            }
            body={
              liked
                ? "Ketuk ikon hati pada produk untuk menyimpannya."
                : catalog.length
                  ? "Coba kata kunci lain atau ubah filter pencarian."
                  : "Katalog Lootin masih kosong. Produk akan muncul di sini saat penjual menerbitkannya."
            }
          >
            {me && (me.seller || me.role !== "member") && (
              <Link className="primary" to="/seller/dashboard/products">
                <Plus />
                Tambah produk
              </Link>
            )}
            {!catalog.length && !me?.seller && cfg.sellers && (
              <Link className="accent row" to="/seller/register">
                Buka toko pertama kamu <ChevronRight size={16} />
              </Link>
            )}
          </Empty>
        )}
      </section>
    </>
  );
}
function Promos() {
  const { now, catalog, cfg } = useApp();
  const deals = catalog.filter(
    (p) => discount(p, now, cfg.flash) > 0 && p.stock,
  );
  if (!deals.length) return null;
  return (
    <section className="stack">
      <h2 className="row">
        <Zap fill="var(--orange)" stroke="var(--orange)" />
        Flash Sale{" "}
        <small className="timer">
          {remaining(Math.min(...deals.map((p) => p.until)) - now)}
        </small>
      </h2>
      <div className="cards">
        {deals.map((p) => (
          <Card key={p.id} p={p} />
        ))}
      </div>
    </section>
  );
}
export function Home() {
  const { games, cfg, reviews, person } = useApp();
  const [n, idx] = useState(0);
  const r = reviews[n % reviews.length];
  return (
    <div className="shell home">
      <section className="hero">
        <div className="intro">
          <h1>
            {cfg.headline}
            <br />
            <span>{cfg.tagline}</span>
          </h1>
          <p>{cfg.subtitle}</p>
          <Finder hero />
        </div>
        <img
          className={"heroimage " + (cfg.banner ? "custom" : "")}
          src={cfg.banner || "/hero.svg?v=2.1"}
          alt={
            cfg.banner
              ? "Banner Lootin"
              : "Kontroler putih dan oranye, koin emas, serta berlian"
          }
        />
      </section>
      {cfg.games && games.length > 0 && (
        <section className="stack">
          <h2>Game pilihan</h2>
          <div className="games">
            {games.map((g) => (
              <Link key={g.id} to={"/game/" + g.id}>
                {g.image ? (
                  <img src={g.image} alt="" />
                ) : (
                  <img src="/logo.svg" alt="" />
                )}
                {g.name}
              </Link>
            ))}
          </div>
        </section>
      )}
      <Promos />
      <Catalog home />
      <motion.section
        initial={{ opacity: 0, y: 10 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true }}
        className="trust split panel"
      >
        <div className="stack">
          <h2>
            Belanja dengan
            <br />
            lebih tenang.
          </h2>
          <p>
            Pembayaran di versi ini masih simulasi. Tidak ada uang atau item
            yang dikirim.
          </p>
          <Link className="outline self" to="/orders">
            Lihat pesanan
          </Link>
        </div>
        <div className="stack">
          {[
            [
              ShieldCheck,
              "Kontrol di tangan pembeli",
              "Konfirmasi selesai setelah memeriksa pesanan. Kode OTP dan kata sandi tidak pernah diperlukan.",
            ],
            [
              PackageCheck,
              "Item tidak sesuai?",
              "Ajukan komplain sebelum konfirmasi. Pesanan ditandai untuk ditinjau oleh tim Lootin.",
            ],
            [
              Headphones,
              "Laporan tersedia 24 jam",
              "Kirim laporan kapan saja dari halaman pesanan, produk, atau profil toko.",
            ],
          ].map(([Icon, a, b]) => (
            <div key={String(a)} className="row">
              <Icon />
              <div>
                <b>{String(a)}</b>
                <p>{String(b)}</p>
              </div>
            </div>
          ))}
        </div>
      </motion.section>
      {cfg.testimonials && r && (
        <section className="split">
          <h2>Cerita pembeli</h2>
          <div className="stack">
            <blockquote>“{r.text}”</blockquote>
            <div className="between">
              <div className="row">
                <Avatar u={person(r.buyer)} />
                <Identity u={person(r.buyer)} />
              </div>
              <Pager
                previous={() => idx((n + reviews.length - 1) % reviews.length)}
                next={() => idx(n + 1)}
              />
            </div>
          </div>
        </section>
      )}
      <section className="split">
        <h2>Sering ditanyakan</h2>
        <div>
          {[
            [
              "Perlu akun untuk melihat produk?",
              "Kamu bisa menjelajah tanpa login. Gunakan akun Google untuk menyimpan favorit, mengirim pesan, atau memesan.",
            ],
            [
              "Bagaimana cara membuka toko?",
              "Buka Seller Center dan isi formulir pengajuan. Setelah disetujui, kamu bisa mengirim produk untuk ditinjau. Seller terverifikasi bisa menerbitkan langsung.",
            ],
            [
              "Di mana status pesanan saya?",
              "Buka menu profil lalu pilih Pesanan saya. Kamu dapat memantau proses, membuka komplain, dan memberi ulasan setelah selesai.",
            ],
            [
              "Apakah ada tagihan nyata?",
              "Belum. Pilihan QRIS, e-wallet, transfer bank, dan minimarket hanya untuk menguji alur checkout. Gunakan ID game contoh.",
            ],
          ].map(([q, a]) => (
            <details key={q}>
              <summary className="between">
                {q}
                <Plus size={20} />
              </summary>
              <p>{a}</p>
            </details>
          ))}
        </div>
      </section>
    </div>
  );
}
export function Detail() {
  const { id } = useParams(),
    {
      listing,
      game,
      now,
      cfg,
      sold,
      reviews,
      person,
      me,
      requireUser,
      add,
      nav,
      loc,
      saving,
    } = useApp(),
    p = listing(id!);
  const [v, select] = useState(0),
    [num, set] = useState(1),
    [pic, view] = useState(0);
  if (!p)
    return (
      <Empty title="Produk tidak tersedia">
        <Link to="/search">Lihat katalog</Link>
      </Empty>
    );
  const i = p.variants[v] ? v : 0,
    u = person(p.seller),
    rs = reviews.filter((r) => r.pid === p.id),
    off = discount(p, now, cfg.flash);
  const buy = () => {
    if (requireUser())
      nav("/checkout", {
        state: {
          attempt: crypto.randomUUID(),
          direct: [{ pid: p.id, index: i, quantity: num }],
          from: loc.pathname,
        },
      });
  };
  return (
    <section className="shell page">
      <div className="split">
        <div className="stack">
          <div className="relative">
            <Picture p={p} index={pic} />
            <Like p={p} />
          </div>
          <div className="row">
            {p.images.map((src, i) => (
              <button key={i} onClick={() => view(i)} aria-pressed={pic === i}>
                <img src={src} className="thumb" alt={"Foto " + (i + 1)} />
              </button>
            ))}
          </div>
        </div>
        <div className="stack">
          <p>
            {game(p.game)?.name} · {p.category}
          </p>
          <h1>{p.title}</h1>
          <div className="row">
            <Stars value={rating(rs)} />
            <small>
              {rs.length} ulasan · {sold(p.id)} terjual
            </small>
          </div>
          <div className="row">
            <h2>{money(price(p, now, i, cfg.flash))}</h2>
            {!!off && <del>{money(p.variants[i].price)}</del>}
          </div>
          <p className="pre">{p.description}</p>
          <div className="row">
            <Avatar u={u} />
            <Identity u={u} shop />
            <button
              disabled={!cfg.chat || u?.id === me?.id}
              className="outline"
              onClick={() =>
                requireUser("/messages/new?to=" + p.seller + "&pid=" + p.id)
              }
            >
              <MessagesSquare />
              Chat
            </button>
          </div>
          <b>Pilih paket</b>
          <div className="row wrap">
            {p.variants.map((o, k) => (
              <button
                className="outline"
                aria-pressed={k === i}
                key={k}
                onClick={() => select(k)}
              >
                {o.name}
              </button>
            ))}
          </div>
          <div className="between">
            <NumberPicker max={p.stock} value={num} onChange={set} />
            <small>
              Stok {p.stock} · {p.instant ? "Pengiriman Instan" : p.delivery}
            </small>
          </div>
          {me?.id !== p.seller ? (
            <div className="row wrap">
              <button
                className="outline grow"
                disabled={!p.stock || saving}
                onClick={() => add(p, i, num)}
              >
                <ShoppingCart />
                Keranjang
              </button>
              <button
                className="primary grow"
                disabled={!p.stock || saving}
                onClick={buy}
              >
                Beli · {money(num * price(p, now, i, cfg.flash))}
              </button>
            </div>
          ) : (
            <Link to="/seller/dashboard/products" className="primary">
              Kelola produk
            </Link>
          )}
          <ReportButton target={"product/" + p.id} />
        </div>
      </div>
      <h2>Ulasan pembeli</h2>
      {!rs.length && <p>Belum ada ulasan untuk produk ini.</p>}
      {rs.map((r) => (
        <div key={r.id} className="panel stack">
          <Identity u={person(r.buyer)} />
          <Stars value={r.score} />
          <p>{r.text}</p>
        </div>
      ))}
    </section>
  );
}
