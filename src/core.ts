export const categories = [
  "Top up",
  "Voucher",
  "Akun game",
  "Item game",
  "Jasa joki",
];
export const payments = ["QRIS", "E-wallet", "Transfer bank", "Minimarket"];
export const baseSettings = {
  name: "Lootin",
  logo: "",
  banner: "",
  color: "#ff7417",
  headline: "Item game,",
  tagline: "satu tempat.",
  subtitle:
    "Cari top up, voucher, akun, item, dan jasa joki untuk game favoritmu.",
  announcement: "",
  maintenance: "off",
  maintenanceText:
    "Kami sedang melakukan perawatan. Silakan kembali sebentar lagi.",
  until: 0,
  flash: true,
  chat: true,
  sellers: true,
  games: true,
  testimonials: true,
};
export type Settings = typeof baseSettings;
export type Person = {
  id: string;
  name: string;
  handle: string;
  photo: string;
  banner: string;
  bio: string;
  role: "member" | "admin" | "developer";
  verified: boolean;
  seller: boolean;
  blocked: boolean;
  shop: string;
  badges: string[];
  joined: number;
  changed: number;
  active: number;
};
export type Game = { id: string; name: string; image: string; rank: number };
export type Product = {
  id: string;
  title: string;
  game: string;
  category: string;
  images: string[];
  description: string;
  instant: boolean;
  delivery: string;
  stock: number;
  variants: { name: string; price: number }[];
  status: "draft" | "pending" | "live" | "rejected" | "trash" | "archive";
  reason: string;
  seller: string;
  sale: number;
  until: number;
  updated: number;
  deleted: number;
};
export type Line = { pid: string; index: number; quantity: number };
export type Order = Line & {
  id: string;
  buyer: string;
  seller: string;
  title: string;
  variant: string;
  destination: string;
  amount: number;
  method: string;
  coupon: string;
  status: string;
  created: number;
  updated: number;
};
export type Review = {
  id: string;
  pid: string;
  seller: string;
  buyer: string;
  score: number;
  text: string;
  created: number;
};
export type Application = {
  id: string;
  name: string;
  description: string;
  logo: string;
  games: string;
  category: string;
  status: string;
  reason: string;
  created: number;
  updated?: number;
};
export type Room = {
  id: string;
  members: string[];
  read: Record<string, number>;
  typing: Record<string, number>;
  updated: number;
  last: string;
  from: string;
};
export type Message = {
  id: string;
  body: string;
  from: string;
  time: number;
  pid: string;
};
export type Voucher = { id: string; amount: number; until: number };
export type Report = {
  id: string;
  uid: string;
  target: string;
  body: string;
  resolved: boolean;
  created: number;
};
export type Log = { id: string; by: string; event: string; time: number };
export type Personal = {
  cart: Line[];
  favorites: string[];
  seen: number;
  blocked: string[];
  watch: Record<string, number>;
};
export const blank: Personal = {
  cart: [],
  favorites: [],
  seen: 0,
  blocked: [],
  watch: {},
};
export const money = (n: number) => "Rp " + n.toLocaleString("id-ID");
export const date = (n: number) =>
  new Date(n).toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
export function validHandle(h: string) {
  return (
    /^[a-z0-9_][a-z0-9._]{2,19}$/.test(h) &&
    ![
      "admin",
      "developer",
      "lootin",
      "official",
      "ranzzyidz",
      "owner",
      "support",
      "moderator",
    ].includes(h)
  );
}
export function discount(p: Product, time: number, flash = true) {
  return flash && p.until > time ? p.sale : 0;
}
export function price(p: Product, time: number, i = 0, flash = true) {
  return p.variants[i].price - discount(p, time, flash);
}
export function lineTotal(
  p: Product,
  l: Line,
  time: number,
  flash: boolean,
  voucher?: Voucher,
) {
  if (
    !Number.isInteger(l.quantity) ||
    l.quantity < 1 ||
    l.quantity > 99 ||
    l.quantity > p.stock ||
    !p.variants[l.index] ||
    p.status !== "live"
  )
    throw Error("Stok atau varian berubah. Periksa keranjang.");
  if (voucher && voucher.until <= time)
    throw Error("Voucher sudah kedaluwarsa.");
  return Math.max(
    0,
    price(p, time, l.index, flash) * l.quantity - (voucher?.amount || 0),
  );
}
export function rating(rs: Review[]) {
  return rs.length ? rs.reduce((s, r) => s + r.score, 0) / rs.length : 0;
}
export function approved(u: Person) {
  return u.role !== "member" || (u.seller && u.verified);
}
export function remaining(ms: number) {
  return [ms / 3600000, (ms / 60000) % 60, (ms / 1000) % 60]
    .map((v) => String(Math.max(0, Math.floor(v))).padStart(2, "0"))
    .join(":");
}
export const stamp = (s: string) => (s ? new Date(s).getTime() : 0);
export function localTime(n: number) {
  return n
    ? new Date(n - new Date(n).getTimezoneOffset() * 60000)
        .toISOString()
        .slice(0, 16)
    : "";
}
export const slug = (s: string) =>
  s
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
export function clean<T extends { id: string }>(obj: T) {
  const { id, ...fields } = obj;
  return fields;
}
export function message(e: unknown) {
  const code = (e as { code?: string })?.code;
  if (code === "permission-denied")
    return "Akses ditolak. Cek hak akun dan aturan Firestore.";
  if (code === "auth/popup-closed-by-user") return "Login dibatalkan.";
  if (code === "auth/unauthorized-domain")
    return "Domain ini belum diizinkan untuk login Google.";
  if (code === "auth/popup-blocked")
    return "Izinkan pop-up untuk melanjutkan login.";
  if (code === "unavailable")
    return "Layanan sedang tidak terjangkau. Periksa koneksi.";
  return e instanceof Error ? e.message : "Ada kendala. Silakan coba lagi.";
}
