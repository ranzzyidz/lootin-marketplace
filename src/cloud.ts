import { initializeApp } from "firebase/app";
import {
  connectAuthEmulator,
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  type Auth,
  type User,
} from "firebase/auth";
import {
  collection,
  connectFirestoreEmulator,
  doc,
  getDoc,
  getFirestore,
  runTransaction,
  writeBatch,
  type Firestore,
  type WriteBatch,
} from "firebase/firestore";
import {
  lineTotal,
  validHandle,
  type Person,
  type Line,
  type Order,
  type Voucher,
  type Product,
} from "./core";

export let db: Firestore;
export let auth: Auth;
export const project = "lootin-marketplace";
const emu = import.meta.env.DEV && import.meta.env.VITE_EMULATORS === "1";
export async function connect() {
  let config;
  if (emu)
    config = {
      projectId: "demo-lootin",
      apiKey: "demo-key",
      authDomain: "demo-lootin.firebaseapp.com",
    };
  else
    for (const url of ["/firebase-config.json", "/__/firebase/init.json"]) {
      try {
        const c = await (await fetch(url, { cache: "no-store" })).json();
        if (c.projectId === project && c.apiKey && c.appId) {
          config = c;
          break;
        }
      } catch {
        /* Hosting or a local SDK config may be absent. */
      }
    }
  if (!config) return false;
  const app = initializeApp(config);
  db = getFirestore(app);
  auth = getAuth(app);
  if (emu) {
    connectAuthEmulator(auth, "http://127.0.0.1:9099");
    connectFirestoreEmulator(db, "127.0.0.1", 8080);
  }
  return true;
}
export function login() {
  if (!auth)
    throw Error(
      "Firebase belum tersambung. Jalankan npm run setup di folder proyek.",
    );
  const p = new GoogleAuthProvider();
  p.setCustomParameters({ prompt: "select_account" });
  return signInWithPopup(auth, p);
}
export const ref = (path: string) => doc(db, path);
export const fresh = (path: string) => doc(collection(db, path));
export const commit = (build: (b: WriteBatch) => void) => {
  const b = writeBatch(db);
  build(b);
  return b.commit();
};
export function audit(b: WriteBatch, event: string) {
  b.set(fresh("logs"), {
    event: event.slice(0, 240),
    by: auth.currentUser!.uid,
    time: Date.now(),
  });
}
export async function ownerCheck() {
  try {
    await getDoc(ref("bootstrap/owner"));
    return true;
  } catch (e) {
    if ((e as { code: string }).code === "permission-denied") return false;
    throw e;
  }
}
export async function register(
  u: User,
  handle: string,
  name: string,
  developer = false,
) {
  if (!developer && !validHandle(handle))
    throw Error("Username tidak tersedia.");
  const t = Date.now();
  const profile: Omit<Person, "id"> = {
    handle,
    name,
    photo: u.photoURL || "",
    banner: "",
    bio: "",
    role: developer ? "developer" : "member",
    verified: developer,
    seller: developer,
    blocked: false,
    shop: developer ? "Lootin" : "",
    badges: [],
    joined: t,
    active: t,
    changed: t,
  };
  await runTransaction(db, async (tx) => {
    const h = ref("handles/" + handle);
    if ((await tx.get(h)).exists()) throw Error("Username sudah digunakan.");
    tx.set(h, { uid: u.uid });
    tx.set(ref("users/" + u.uid), profile);
  });
}
export async function checkout(
  lines: Line[],
  destination: Record<string, string>,
  method: string,
  amounts: number[],
  code: string,
  clear: boolean,
) {
  const buyer = auth.currentUser!.uid;
  if (
    lines.length < 1 ||
    lines.length > 3 ||
    new Set(lines.map((l) => l.pid)).size !== lines.length
  )
    throw Error("Pilih satu sampai tiga produk berbeda per checkout.");
  const orderRefs = lines.map(() => fresh("orders"));
  await runTransaction(db, async (tx) => {
    const latest = await Promise.all(
      lines.map((l) => tx.get(ref("products/" + l.pid))),
    );
    const flash = (await tx.get(ref("settings/site"))).data()?.flash ?? true;
    const voucher = code
      ? ((await tx.get(ref("vouchers/" + code))).data() as Voucher | undefined)
      : undefined;
    if (code && (!voucher || lines.length !== 1))
      throw Error("Voucher hanya berlaku untuk satu baris produk.");
    const personal = clear ? await tx.get(ref("personal/" + buyer)) : null;
    const t = Date.now();
    latest.forEach((snap, i) => {
      const l = lines[i],
        p = snap.data() as Product | undefined;
      if (!p || p.seller === buyer)
        throw Error("Produk tidak tersedia atau milikmu sendiri.");
      const amount = lineTotal(p, l, t, flash, voucher);
      if (amount !== amounts[i])
        throw Error("Harga berubah. Periksa ringkasan kembali.");
      const order: Omit<Order, "id"> = {
        ...l,
        destination: destination[l.pid].trim(),
        buyer,
        seller: p.seller,
        title: p.title,
        variant: p.variants[l.index].name,
        method,
        coupon: code,
        amount,
        created: t,
        updated: t,
        status: "pending",
      };
      tx.set(orderRefs[i], order);
      tx.update(snap.ref, {
        stock: p.stock - l.quantity,
        reservation: orderRefs[i].id,
      });
    });
    if (personal?.exists())
      tx.update(personal.ref, {
        cart: (personal.data().cart || []).filter(
          (r: Line) => !lines.some((l) => r.pid === l.pid),
        ),
      });
  });
}
