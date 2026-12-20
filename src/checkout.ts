import {
  doc,
  getDocFromServer,
  runTransaction,
  serverTimestamp,
  type Firestore,
} from "firebase/firestore";
import {
  lineTotal,
  type Line,
  type Order,
  type Voucher,
  type Product,
} from "./core.ts";

export async function checkout(
  db: Firestore,
  buyer: string,
  lines: Line[],
  destination: Record<string, string>,
  method: string,
  amounts: number[],
  code: string,
  clear: boolean,
  attempt: string,
) {
  const ref = (path: string) => doc(db, path);
  if (
    lines.length < 1 ||
    lines.length > 3 ||
    new Set(lines.map((l) => l.pid)).size !== lines.length
  )
    throw Error("Pilih satu sampai tiga produk berbeda per checkout.");
  // Navigation state keeps this key stable across a retry or a page reload.
  const orderRefs = lines.map((_, i) => ref("orders/" + attempt + "_" + i));
  const guard = ref("checkoutLimits/" + buyer);
  await runTransaction(db, async (tx) => {
    const prior = (await tx.get(guard)).data();
    if (prior?.ids?.includes(orderRefs[0].id))
      throw Error("Pesanan ini sudah dibuat. Cek halaman Pesanan.");
    if (prior && Date.now() < prior.at.toMillis() + 5000)
      throw Error(
        "Beri jeda 5 detik antar checkout. Periksa pesanan terakhirmu.",
      );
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
    const saved: Line[] = personal?.data()?.cart ?? [];
    if (
      clear &&
      !lines.every((l) =>
        saved.some(
          (r) =>
            r.pid === l.pid && r.quantity === l.quantity && r.index === l.index,
        ),
      )
    )
      throw Error(
        "Isi keranjang berubah. Buka kembali keranjang sebelum memesan.",
      );
    tx.set(guard, { at: serverTimestamp(), ids: orderRefs.map((o) => o.id) });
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
        cart: saved.filter((r: Line) => !lines.some((l) => r.pid === l.pid)),
      });
  }).catch(async (error) => {
    // The server may reject the stale write before the SDK retries the transaction.
    if (error?.code === "permission-denied") {
      const stocks = await Promise.all(
        lines.map((l) =>
          getDocFromServer(ref("products/" + l.pid)).catch(() => null),
        ),
      );
      if (
        stocks.some(
          (snap, i) =>
            snap && (!snap.exists() || snap.data()!.stock < lines[i].quantity),
        )
      )
        throw Error("Stok atau varian berubah. Periksa keranjang.");
    }
    throw error;
  });
}
