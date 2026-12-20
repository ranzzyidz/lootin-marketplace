import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useMemo,
  useRef,
  type ReactNode,
} from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  collection,
  onSnapshot,
  orderBy,
  limit,
  query,
  where,
  setDoc,
  updateDoc,
  getDoc,
} from "firebase/firestore";
import { onAuthStateChanged, type User } from "firebase/auth";
import { auth, connect, db, ref, ownerCheck, register } from "./cloud";
import {
  baseSettings,
  blank,
  message,
  price,
  type Application,
  type Game,
  type Order,
  type Person,
  type Personal,
  type Product,
  type Review,
  type Room,
  type Settings,
  type Voucher,
  type Report,
  type Log,
} from "./core";

type Filter = [string, "==" | "array-contains", string];
const ready = connect();
export function useRows<T>(
  path: string,
  enabled: boolean,
  filter?: Filter,
  recent?: [string, number],
) {
  const [data, set] = useState<{ key: string; items: T[] }>();
  const [error, fail] = useState("");
  const key = JSON.stringify([path, filter, enabled, recent]);
  useEffect(() => {
    fail("");
    if (!enabled) {
      set(undefined);
      return;
    }
    const c = collection(db, path);
    const source = filter ? query(c, where(...filter)) : c;
    return onSnapshot(
      recent
        ? query(source, orderBy(recent[0], "desc"), limit(recent[1]))
        : source,
      (s) =>
        set({
          key,
          items: s.docs.map((d) => ({ ...d.data(), id: d.id }) as T),
        }),
      (e) => {
        set(undefined);
        fail(message(e));
      },
    );
  }, [key]);
  return {
    items: data?.key === key ? data.items : [],
    error,
    loading: enabled && !error && data?.key !== key,
  };
}
function useOne<T>(path: string, enabled: boolean) {
  const [data, set] = useState<{ path: string; item?: T }>();
  const [error, fail] = useState("");
  useEffect(() => {
    fail("");
    if (!enabled) {
      set(undefined);
      return;
    }
    return onSnapshot(
      ref(path),
      (s) =>
        set({
          path,
          item: s.exists() ? ({ ...s.data(), id: s.id } as T) : undefined,
        }),
      (e) => fail(message(e)),
    );
  }, [path, enabled]);
  return {
    item: enabled && data?.path === path ? data.item : undefined,
    loading: enabled && !error && data?.path !== path,
    error,
  };
}
function useMarket() {
  const nav = useNavigate(),
    loc = useLocation();
  const [firebase, setFirebase] = useState<boolean | null>(null);
  const [user, setUser] = useState<User | null | undefined>();
  const [now, tick] = useState(Date.now);
  const [owner, setOwner] = useState<string | null>(null);
  const [ownerError, setOwnerError] = useState("");
  const [toast, notify] = useState("");
  const [saving, setSaving] = useState(false);
  const lock = useRef(false);
  const run = useCallback(async (fn: () => Promise<unknown>, done?: string) => {
    if (lock.current) return false;
    lock.current = true;
    setSaving(true);
    try {
      await fn();
      if (done) notify(done);
      return true;
    } catch (e) {
      notify(message(e));
      return false;
    } finally {
      setSaving(false);
      lock.current = false;
    }
  }, []);
  useEffect(() => {
    const t = setInterval(() => tick(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => notify(""), 4000);
    return () => clearTimeout(t);
  }, [toast]);
  useEffect(() => {
    let stop: (() => void) | undefined,
      alive = true;
    ready
      .then((ok) => {
        if (!alive) return;
        setFirebase(ok);
        if (ok)
          stop = onAuthStateChanged(auth, (u) => {
            setOwner(null);
            setOwnerError("");
            setUser(u);
          });
        else setUser(null);
      })
      .catch((e) => {
        notify(message(e));
        setFirebase(false);
        setUser(null);
      });
    return () => {
      alive = false;
      stop?.();
    };
  }, []);
  const uid = user?.uid || "";
  const profile = useOne<Person>("users/" + uid, !!uid);
  const me = profile.item;
  useEffect(() => {
    if (!user || me || profile.loading || profile.error) return;
    let current = true;
    ownerCheck()
      .then(async (owner) => {
        if (!current) return;
        if (owner) await register(user, "ranzzyidz", "Bryan", true);
        else setOwner(user.uid);
      })
      .catch((e) => {
        if (current) setOwnerError(message(e));
      });
    return () => {
      current = false;
    };
  }, [uid, me?.id, profile.loading, profile.error]);
  useEffect(() => {
    if (!me || me.blocked) return;
    const ping = () => {
      if (!document.hidden)
        updateDoc(ref("users/" + uid), { active: Date.now() }).catch(() => {});
    };
    if (Date.now() - me.active > 60000) ping();
    const t = setInterval(ping, 240000);
    return () => clearInterval(t);
  }, [me?.id, me?.blocked]);
  const active = !!me && !me.blocked,
    staff = active && me.role !== "member",
    dev = active && me.role === "developer";
  const settings = useOne<Settings>("settings/site", !!firebase);
  const cfg = { ...baseSettings, ...settings.item };
  const paused = (part: string) =>
    !dev &&
    (cfg.maintenance === "all" || cfg.maintenance === part) &&
    (!cfg.until || cfg.until > now);
  const people = useRows<Person>("users", !!firebase);
  const peopleById = useMemo(
    () => new Map(people.items.map((u) => [u.id, u])),
    [people.items],
  );
  const person = (id: string) => peopleById.get(id);
  const games = useRows<Game>("games", !!firebase);
  const game = (id: string) => games.items.find((g) => g.id === id);
  const products = useRows<Product>(
    "products",
    !!firebase,
    staff ? undefined : ["status", "==", "live"],
  );
  const own = useRows<Product>("products", active && !staff && !!me?.seller, [
    "seller",
    "==",
    uid,
  ]);
  const catalog = products.items.filter(
    (p) =>
      p.status === "live" &&
      person(p.seller) &&
      !person(p.seller)?.blocked &&
      (person(p.seller)?.seller || person(p.seller)?.role !== "member"),
  );
  const listing = (id: string) => catalog.find((p) => p.id === id);
  const reviews = useRows<Review>("reviews", !!firebase);
  const receipts = useRows<{ pid: string; seller: string; quantity: number }>(
    "receipts",
    !!firebase,
  );
  const counts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const r of receipts.items) {
      for (const k of ["p/" + r.pid, "s/" + r.seller])
        counts.set(k, (counts.get(k) || 0) + r.quantity);
    }
    return counts;
  }, [receipts.items]);
  const sold = (pid: string) => counts.get("p/" + pid) || 0;
  const sellerSold = (id: string) => counts.get("s/" + id) || 0;
  const purchases = useRows<Order>(
    "orders",
    active,
    staff ? undefined : ["buyer", "==", uid],
  );
  const sales = useRows<Order>("orders", active && !staff, [
    "seller",
    "==",
    uid,
  ]);
  const orders = useMemo(
    () =>
      [...purchases.items, ...sales.items].sort(
        (a, b) => b.updated - a.updated,
      ),
    [purchases.items, sales.items],
  );
  const requests = useRows<Application>("applications", staff);
  const application = useOne<Application>("applications/" + uid, active);
  const viewing = (tab: string) =>
    staff &&
    ["/admin/", "/developer/"].some(
      (base) => loc.pathname.replace(/\/+$/, "") === base + tab,
    );
  const vouchers = useRows<Voucher>("vouchers", viewing("vouchers"));
  const reports = useRows<Report>("reports", viewing("reports"));
  const logs = useRows<Log>("logs", viewing("logs"), undefined, ["time", 100]);
  const rooms = useRows<Room>("rooms", active, [
    "members",
    "array-contains",
    uid,
  ]);
  const prefs = useOne<Personal>("personal/" + uid, active);
  const personal = { ...blank, ...prefs.item };
  const save = (patch: Partial<Personal>) =>
    setDoc(ref("personal/" + uid), patch, { merge: true });
  const cart = personal.cart;
  const requireUser = (path?: string) => {
    if (!active) {
      nav("/login", { state: { from: path || loc.pathname + loc.search } });
      return false;
    }
    if (path) nav(path);
    return true;
  };
  function favorite(p: Product) {
    if (!requireUser()) return;
    const liked = personal.favorites.includes(p.id),
      watch = { ...personal.watch };
    if (liked) delete watch[p.id];
    else watch[p.id] = price(p, now, 0, cfg.flash);
    run(
      () =>
        save({
          watch,
          favorites: liked
            ? personal.favorites.filter((i) => i !== p.id)
            : [...personal.favorites, p.id],
        }),
      liked ? "Dihapus dari favorit" : "Disimpan ke favorit",
    );
  }
  function add(p: Product, index: number, quantity: number) {
    if (!requireUser()) return;
    const found = cart.find((l) => l.pid === p.id);
    if (found?.index === index) quantity += found.quantity;
    if (quantity > Math.min(99, p.stock)) {
      notify("Jumlah melebihi stok atau batas 99 item.");
      return;
    }
    run(
      () =>
        save({
          cart: [
            ...cart.filter((l) => l.pid !== p.id),
            { pid: p.id, index, quantity },
          ],
        }),
      found ? "Keranjang diperbarui" : "Item masuk keranjang",
    );
  }
  const notices = [
    ...own.items
      .filter((p) => ["live", "rejected"].includes(p.status))
      .map((p) => ({
        text: p.title + " · " + statusLabel[p.status],
        at: p.updated,
        to: "/seller/dashboard/products",
      })),
    ...orders.map((o) => ({
      text: o.title + " · " + statusLabel[o.status],
      at: o.updated,
      to: "/orders",
    })),
    ...rooms.items
      .filter((r) => r.from !== uid && r.updated > (r.read[uid] || 0))
      .map((r) => ({
        text: "Pesan baru dari " + person(r.from)?.name,
        at: r.updated,
        to: "/messages/" + r.id,
      })),
    ...catalog
      .filter((p) => personal.watch[p.id] > price(p, now, 0, cfg.flash))
      .map((p) => ({
        text: "Harga turun · " + p.title,
        at: p.updated,
        to: "/product/" + p.id,
      })),
    ...(application.item
      ? [
          {
            text: "Pengajuan toko · " + statusLabel[application.item.status],
            at: application.item.updated || application.item.created,
            to: "/seller/dashboard",
          },
        ]
      : []),
    ...(staff
      ? requests.items
          .filter((a) => a.status === "pending")
          .map((a) => ({
            text: "Pengajuan toko " + a.name,
            at: a.created,
            to: "/admin/requests",
          }))
      : []),
    ...(staff
      ? products.items
          .filter((p) => p.status === "pending")
          .map((p) => ({
            text: "Tinjau " + p.title,
            at: p.updated,
            to: "/admin/products",
          }))
      : []),
  ].sort((a, b) => b.at - a.at);
  const error = [
    settings,
    people,
    games,
    products,
    own,
    reviews,
    receipts,
    purchases,
    sales,
    requests,
    application,
    vouchers,
    reports,
    logs,
    rooms,
    prefs,
  ].find((v) => v.error)?.error;
  return {
    user,
    uid,
    me,
    staff,
    dev,
    active,
    cfg,
    paused,
    now,
    authError: profile.error || ownerError,
    onboard: !!user && !profile.loading && !me && owner === uid,
    firebase,
    loading:
      firebase === null ||
      user === undefined ||
      profile.loading ||
      products.loading ||
      people.loading ||
      games.loading ||
      settings.loading ||
      prefs.loading,
    error,
    people: people.items,
    person,
    games: [...games.items].sort((a, b) => a.rank - b.rank),
    game,
    products: staff ? products.items : own.items,
    catalog,
    listing,
    sold,
    sellerSold,
    reviews: reviews.items,
    orders,
    requests: requests.items,
    application: application.item,
    vouchers: vouchers.items,
    reports: reports.items,
    logs: logs.items,
    rooms: rooms.items,
    notices,
    personal,
    save,
    cart,
    requireUser,
    favorite,
    add,
    toast,
    notify,
    saving,
    run,
    nav,
    loc,
  };
}
export const statusLabel: Record<string, string> = {
  draft: "Draf",
  pending: "Menunggu",
  live: "Terbit",
  approved: "Disetujui",
  rejected: "Ditolak",
  archive: "Diarsipkan",
  trash: "Sampah",
  processing: "Diproses",
  sent: "Dikirim",
  complete: "Selesai",
  dispute: "Komplain",
  cancelled: "Dibatalkan",
};
const Market = createContext<ReturnType<typeof useMarket> | null>(null);
export const useApp = () => useContext(Market)!;
export function Provider({ children }: { children: ReactNode }) {
  return <Market.Provider value={useMarket()}>{children}</Market.Provider>;
}
