import { createRoot } from "react-dom/client";
import {
  lazy,
  Suspense,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  BrowserRouter,
  Link,
  NavLink,
  Navigate,
  Route,
  Routes,
  useSearchParams,
} from "react-router-dom";
import { AnimatePresence, MotionConfig, motion } from "motion/react";
import {
  ArrowUpRight,
  Bell,
  CheckCircle2,
  ChevronDown,
  Compass,
  Heart,
  House,
  LayoutGrid,
  LogOut,
  MessagesSquare,
  Moon,
  Package,
  Search,
  Settings,
  ShoppingCart,
  Store,
  Sun,
  UserRound,
  X,
} from "lucide-react";
import { signOut } from "firebase/auth";
import { auth } from "./cloud";
import { categories, remaining } from "./core";
import { Provider, useApp } from "./store";
import { Avatar, Empty, Page } from "./ui";
import { Catalog, Detail, Home } from "./market";
import Account, { Login, Onboard } from "./account";
import "./style.css";
const Operations = lazy(() => import("./operations"));
const Commerce = lazy(() => import("./commerce"));
const Chat = lazy(() => import("./chat"));
function Brand() {
  const { cfg } = useApp();
  return (
    <Link className="brand" to="/">
      <img src={cfg.logo || "/logo.svg"} alt="" />
      {cfg.name}
    </Link>
  );
}
export function Finder({ hero = false }: { hero?: boolean }) {
  const { catalog, games, nav, loc } = useApp();
  const [params] = useSearchParams();
  const [term, change] = useState(""),
    [open, toggle] = useState(false),
    [focus, setFocus] = useState(-1);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    change(loc.pathname === "/search" ? params.get("q") || "" : "");
    toggle(false);
  }, [loc.key]);
  useEffect(() => {
    if (hero) return;
    function key(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        input.current?.focus();
        toggle(true);
      }
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
  const q = term.trim().toLowerCase();
  const options = [
    ...games
      .filter((g) => g.name.toLowerCase().includes(q))
      .map((g) => ({ label: g.name, path: "/game/" + g.id })),
    ...catalog
      .filter((p) => p.title.toLowerCase().includes(q))
      .map((p) => ({ label: p.title, path: "/product/" + p.id })),
  ].slice(0, 5);
  const go = (to: string) => {
    toggle(false);
    input.current?.blur();
    nav(to);
  };
  return (
    <form
      className={hero ? "finder glass big" : "finder small"}
      role="search"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) toggle(false);
      }}
      onSubmit={(e) => {
        e.preventDefault();
        go(
          options[focus]?.path ||
            "/search?q=" + encodeURIComponent(term.trim()),
        );
      }}
    >
      <Search />
      <input
        ref={input}
        value={term}
        placeholder={hero ? "Cari game atau item" : "Cari di Lootin"}
        type="search"
        maxLength={75}
        aria-label="Cari game dan produk"
        onFocus={() => toggle(true)}
        onChange={(e) => {
          change(e.target.value);
          toggle(true);
          setFocus(-1);
        }}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            toggle(false);
            setFocus(-1);
            input.current?.blur();
          }
          if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            setFocus((f) =>
              Math.max(
                -1,
                Math.min(
                  options.length - 1,
                  f + (e.key === "ArrowDown" ? 1 : -1),
                ),
              ),
            );
          }
        }}
      />
      {hero ? <button className="primary">Cari</button> : <kbd>Ctrl K</kbd>}
      {open && q && (
        <div className="popover panel">
          {options.map((o, i) => (
            <button
              type="button"
              key={o.path}
              className={focus === i ? "selected" : ""}
              onClick={() => go(o.path)}
            >
              {o.label}
            </button>
          ))}
          <button type="submit">Cari “{term}” di katalog</button>
        </div>
      )}
    </form>
  );
}
function Header() {
  const {
    active,
    staff,
    dev,
    me,
    cfg,
    notices,
    personal,
    cart,
    loc,
    requireUser,
    nav,
  } = useApp();
  const [menu, set] = useState(""),
    [compact, shrink] = useState(false);
  const [dark, theme] = useState(() =>
    localStorage.theme
      ? localStorage.theme === "dark"
      : matchMedia("(prefers-color-scheme:dark)").matches,
  );
  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
  }, [dark]);
  useEffect(() => {
    const q = matchMedia("(prefers-color-scheme:dark)");
    const auto = () => {
      if (!localStorage.theme) theme(q.matches);
    };
    const scroll = () => shrink(window.scrollY > 40);
    const close = (e: Event) => {
      if (!(e.target as Element).closest("header")) set("");
    };
    addEventListener("scroll", scroll);
    document.addEventListener("pointerdown", close);
    q.addEventListener("change", auto);
    return () => {
      removeEventListener("scroll", scroll);
      document.removeEventListener("pointerdown", close);
      q.removeEventListener("change", auto);
    };
  }, []);
  useEffect(() => set(""), [loc.key]);
  const switcher = (
    <button
      className="icon"
      aria-label={dark ? "Mode terang" : "Mode gelap"}
      onClick={() => {
        const apply = () => {
          localStorage.theme = dark ? "light" : "dark";
          theme(!dark);
        };
        if (
          document.startViewTransition &&
          !matchMedia("(prefers-reduced-motion: reduce)").matches
        )
          document.startViewTransition(apply);
        else apply();
      }}
    >
      {dark ? <Sun /> : <Moon />}
    </button>
  );
  const qty = cart.reduce((s, l) => s + l.quantity, 0);
  return (
    <>
      <header
        className={"shell top " + (compact ? "compact" : "")}
        onKeyDown={(e) => {
          if (e.key === "Escape") set("");
        }}
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget)) set("");
        }}
      >
        <nav className="bar row glass" aria-label="Navigasi utama">
          <Brand />
          <Finder />
          <button
            className="row category"
            aria-expanded={menu === "cat"}
            onClick={() => set(menu === "cat" ? "" : "cat")}
            aria-label="Kategori"
          >
            <LayoutGrid size={20} />
            <span>Kategori</span>
            <ChevronDown size={15} />
          </button>
          <div className="row actions">
            {switcher}
            {active && (
              <Link
                className="icon"
                aria-label="Notifikasi"
                to="/notifications"
              >
                <Bell />
                {notices.some((n) => n.at > personal.seen) && (
                  <i className="dot" />
                )}
              </Link>
            )}
            <button
              className="icon bag"
              aria-label="Keranjang"
              onClick={() => requireUser("/cart")}
            >
              <ShoppingCart />
              {!!qty && <b>{qty}</b>}
            </button>
          </div>
          {active ? (
            <button
              aria-label="Menu profil"
              aria-expanded={menu === "me"}
              onClick={() => set(menu === "me" ? "" : "me")}
            >
              <Avatar u={me} />
            </button>
          ) : (
            <Link
              className="primary"
              to="/login"
              state={{ from: loc.pathname + loc.search }}
            >
              Masuk
            </Link>
          )}
        </nav>
        {menu && (
          <div className="popover glass panel" onClick={() => set("")}>
            {menu === "cat" ? (
              <>
                <Link to="/search">
                  <Compass />
                  Semua produk
                </Link>
                {categories.map((c) => (
                  <Link
                    key={c}
                    to={"/search?category=" + encodeURIComponent(c)}
                  >
                    {c}
                  </Link>
                ))}
                <Link to="/seller/dashboard">
                  <Store />
                  Mulai jualan
                </Link>
              </>
            ) : (
              <>
                <Link to={"/u/" + me?.handle}>
                  <UserRound />@{me?.handle}
                </Link>
                <Link to="/orders">
                  <Package />
                  Pesanan saya
                </Link>
                <Link to="/wishlist">
                  <Heart />
                  Favorit
                </Link>
                <Link to="/messages">
                  <MessagesSquare />
                  Pesan
                </Link>
                <Link to="/seller/dashboard">
                  <Store />
                  Seller Center
                </Link>
                {staff && (
                  <Link to={dev ? "/developer" : "/admin"}>
                    <LayoutGrid />
                    {dev ? "Developer" : "Admin"} Panel
                  </Link>
                )}
                <Link to="/settings">
                  <Settings />
                  Pengaturan
                </Link>
                <button onClick={() => signOut(auth).then(() => nav("/"))}>
                  <LogOut />
                  Keluar
                </button>
              </>
            )}
          </div>
        )}
      </header>
      <nav className="dock glass" aria-label="Menu cepat">
        {[
          ["/", "Beranda", House],
          ["/search", "Jelajahi", Compass],
          ["/cart", "Keranjang", ShoppingCart],
          ["/messages", "Pesan", MessagesSquare],
          ["/settings", "Profil", UserRound],
        ].map(([to, label, Icon]) => (
          <NavLink key={String(to)} to={String(to)}>
            <Icon size={21} />
            {String(label)}
          </NavLink>
        ))}
      </nav>
    </>
  );
}
function Gate({ children }: { children: ReactNode }) {
  const { active, loc } = useApp();
  return active ? (
    <>{children}</>
  ) : (
    <Navigate replace to="/login" state={{ from: loc.pathname + loc.search }} />
  );
}
function Wait() {
  return (
    <div className="skeleton shell" aria-label="Memuat Lootin" role="status" />
  );
}
function Info() {
  const { loc, cfg, firebase, now, error } = useApp(),
    status = loc.pathname === "/status";
  return (
    <Page title={status ? "Status layanan" : "Pembaruan Lootin"}>
      <div className="panel stack">
        {status ? (
          <>
            <h3>
              {firebase
                ? error
                  ? "Sinkronisasi terganggu"
                  : "Firebase tersambung"
                : "Firebase belum dikonfigurasi"}
            </h3>
            <p>Koneksi perangkat · {navigator.onLine ? "Online" : "Offline"}</p>
            <p>
              Mode perawatan ·{" "}
              {cfg.maintenance === "off" || (cfg.until && cfg.until < now)
                ? "Tidak aktif"
                : cfg.maintenance}
            </p>
            <p>Transaksi · Simulasi</p>
          </>
        ) : (
          <>
            <h3>Lootin 2.1</h3>
            <p>
              Checkout dilindungi dari pengiriman ganda. Stok kembali otomatis
              saat pengelola membatalkan pesanan dalam sengketa. Chat memuat 50
              pesan terbaru lebih dulu.
            </p>
            <h3>Lootin 2.0</h3>
            <p>
              Akun Google, katalog dari penjual, pengajuan toko, pesan langsung,
              dan manajemen pesanan.
            </p>
          </>
        )}
      </div>
    </Page>
  );
}
function Body() {
  const { me, onboard, user, authError, loading, cfg, now, paused, dev, loc } =
    useApp();
  if (authError || me?.blocked)
    return (
      <Empty title={authError || "Akun ditangguhkan"}>
        <button onClick={() => signOut(auth)}>Keluar</button>
      </Empty>
    );
  if (onboard) return <Onboard />;
  if (user && !me) return <Wait />;
  if (
    paused("all") &&
    !dev &&
    loc.pathname !== "/login" &&
    loc.pathname !== "/status"
  )
    return (
      <Empty title="Lootin sedang dirawat" body={cfg.maintenanceText}>
        {!!cfg.until && <b>{remaining(cfg.until - now)}</b>}
        {!user ? (
          <Link to="/login">Masuk</Link>
        ) : (
          <button onClick={() => signOut(auth)}>Keluar</button>
        )}
      </Empty>
    );
  if (loading && loc.pathname !== "/") return <Wait />;
  return (
    <Suspense fallback={<Wait />}>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/login" element={<Login />} />
        <Route
          path="/search"
          element={
            <Page title="Jelajahi produk">
              <Finder hero />
              <Catalog />
            </Page>
          }
        />
        <Route
          path="/game/:gameId"
          element={
            <Page title="Katalog game">
              <Catalog />
            </Page>
          }
        />
        <Route path="/product/:id" element={<Detail />} />
        <Route
          path="/wishlist"
          element={
            <Gate>
              <Page title="Favorit saya">
                <Catalog liked />
              </Page>
            </Gate>
          }
        />
        {["/u/:handle", "/store/:handle"].map((p) => (
          <Route key={p} path={p} element={<Account />} />
        ))}
        {["/settings", "/notifications", "/seller/register", "/onboarding"].map(
          (p) => (
            <Route
              key={p}
              path={p}
              element={
                <Gate>
                  <Account />
                </Gate>
              }
            />
          ),
        )}
        {["/admin/*", "/developer/*", "/seller/dashboard/*"].map((p) => (
          <Route
            key={p}
            path={p}
            element={
              <Gate>
                <Operations />
              </Gate>
            }
          />
        ))}
        {["/cart", "/checkout", "/orders"].map((p) => (
          <Route
            key={p}
            path={p}
            element={
              <Gate>
                <Commerce />
              </Gate>
            }
          />
        ))}
        <Route
          path="/messages/:roomId?"
          element={
            <Gate>
              <Chat />
            </Gate>
          }
        />
        <Route path="/status" element={<Info />} />
        <Route path="/changelog" element={<Info />} />
        <Route
          path="*"
          element={
            <Empty title="Halaman tidak ditemukan">
              <Link to="/">Beranda</Link>
            </Empty>
          }
        />
      </Routes>
    </Suspense>
  );
}
function App() {
  const { loc, toast, notify, error, cfg, saving } = useApp();
  useEffect(() => {
    window.scrollTo(0, 0);
    document.title = cfg.name + " — Marketplace Game Indonesia";
  }, [loc.pathname, cfg.name]);
  useEffect(() => {
    document.documentElement.style.setProperty("--orange", cfg.color);
  }, [cfg.color]);
  useEffect(() => {
    const move = (e: PointerEvent) => {
      const node = (e.target as Element).closest<HTMLElement>(
        ".glass,.primary",
      );
      if (!node) return;
      const rect = node.getBoundingClientRect();
      node.style.setProperty("--x", e.clientX - rect.left + "px");
      node.style.setProperty("--y", e.clientY - rect.top + "px");
    };
    document.addEventListener("pointermove", move);
    return () => document.removeEventListener("pointermove", move);
  }, []);
  return (
    <>
      <svg
        width="0"
        height="0"
        style={{ position: "absolute" }}
        aria-hidden="true"
      >
        <filter id="lens">
          <feTurbulence baseFrequency=".013 .026" numOctaves="2" result="n" />
          <feDisplacementMap
            in="SourceGraphic"
            in2="n"
            scale="9"
            xChannelSelector="R"
            yChannelSelector="G"
          />
        </filter>
      </svg>
      <a className="skip" href="#main">
        Lewati navigasi
      </a>
      <Header />
      {cfg.announcement && <div className="shell note">{cfg.announcement}</div>}
      {error && (
        <div className="shell note" role="alert">
          {error}
        </div>
      )}
      <main id="main" aria-busy={saving}>
        <motion.div
          key={loc.pathname}
          initial={{ opacity: 0.5, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
        >
          <Body />
        </motion.div>
      </main>
      <footer className="shell">
        <div className="between wrap">
          <Brand />
          <Link to="/search">Katalog</Link>
          <Link to="/seller/dashboard" className="row">
            Seller Center <ArrowUpRight size={16} />
          </Link>
          <Link to="/orders">Pesanan</Link>
          <Link to="/status">Status</Link>
          <Link to="/changelog">Pembaruan</Link>
        </div>
        <div className="between wrap tiny">
          <span>
            © {new Date().getFullYear()} {cfg.name} · Indonesia
          </span>
          <span>Checkout simulasi · Tanpa pembayaran asli</span>
        </div>
      </footer>
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: -30 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -30 }}
            className="island row glass"
            role="status"
          >
            <CheckCircle2 />
            {toast}
            <button onClick={() => notify("")} aria-label="Tutup notifikasi">
              <X size={17} />
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
createRoot(document.getElementById("root")!).render(
  <MotionConfig reducedMotion="user">
    <BrowserRouter>
      <Provider>
        <App />
      </Provider>
    </BrowserRouter>
  </MotionConfig>,
);
if (import.meta.env.PROD && "serviceWorker" in navigator)
  navigator.serviceWorker.register("/sw.js").catch(() => {});
