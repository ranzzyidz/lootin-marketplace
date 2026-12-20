import { useState } from "react";
import { Link } from "react-router-dom";
import { getDoc, updateDoc, setDoc } from "firebase/firestore";
import { Trash2 } from "lucide-react";
import { checkout } from "./checkout";
import { db, ref, commit } from "./cloud";
import { statusLabel, useApp } from "./store";
import {
  lineTotal,
  money,
  payments,
  date,
  type Line,
  type Order,
  type Voucher,
} from "./core";
import { Empty, NumberPicker, Page, Identity, data } from "./ui";
import { ReportButton } from "./account";
import { Picture } from "./market";
function OrderRow({ o }: { o: Order }) {
  const { person, uid, reviews, run, saving, nav } = useApp();
  const buyer = o.buyer === uid,
    other = buyer ? o.seller : o.buyer;
  const step = (status: string) =>
    run(
      () =>
        commit((b) => {
          b.update(ref("orders/" + o.id), { status, updated: Date.now() });
          if (status === "complete")
            b.set(ref("receipts/" + o.id), {
              pid: o.pid,
              seller: o.seller,
              quantity: o.quantity,
              time: Date.now(),
            });
        }),
      "Status diperbarui",
    );
  return (
    <article className="panel stack">
      <div className="between wrap">
        <small>
          {o.id} · {date(o.created)}
        </small>
        <b className="chip">{statusLabel[o.status]}</b>
      </div>
      <div className="between wrap">
        <h3>
          {o.title} · {o.variant} × {o.quantity}
        </h3>
        <b>{money(o.amount)}</b>
      </div>
      <p>
        Tujuan {o.destination} · {o.method} (simulasi)
      </p>
      <div className="row wrap">
        <Identity u={person(other)} shop={buyer} />
        <button
          className="outline"
          onClick={() => nav("/messages/new?to=" + other + "&pid=" + o.pid)}
        >
          Chat
        </button>
        {!buyer && o.status === "pending" && (
          <button className="primary" onClick={() => step("processing")}>
            Proses
          </button>
        )}
        {!buyer && o.status === "processing" && (
          <button className="primary" onClick={() => step("sent")}>
            Tandai dikirim
          </button>
        )}
        {buyer && o.status === "sent" && (
          <button className="primary" onClick={() => step("complete")}>
            Pesanan selesai
          </button>
        )}
        {buyer && ["pending", "processing", "sent"].includes(o.status) && (
          <button onClick={() => step("dispute")}>Ajukan komplain</button>
        )}
        <ReportButton target={"order/" + o.id} />
      </div>
      {buyer &&
        o.status === "complete" &&
        !reviews.some((r) => r.id === o.id) && (
          <form
            className="stack"
            onSubmit={(e) => {
              const read = data(e);
              run(
                () =>
                  setDoc(ref("reviews/" + o.id), {
                    score: +read("score"),
                    text: read("body"),
                    buyer: uid,
                    seller: o.seller,
                    pid: o.pid,
                    created: Date.now(),
                  }),
                "Ulasan diterbitkan",
              );
            }}
          >
            <label>
              Pengalaman belanja
              <select name="score">
                {[5, 4, 3, 2, 1].map((i) => (
                  <option value={i} key={i}>
                    {i} bintang
                  </option>
                ))}
              </select>
            </label>
            <textarea
              name="body"
              placeholder="Ceritakan pengalamanmu"
              aria-label="Ulasan"
              required
              maxLength={500}
            />
            <button className="primary" disabled={saving}>
              Kirim ulasan
            </button>
          </form>
        )}
    </article>
  );
}
export default function Commerce() {
  const {
    loc,
    nav,
    listing,
    cart,
    paused,
    cfg,
    save,
    orders,
    uid,
    run,
    now,
    saving,
  } = useApp();
  const [method, choose] = useState(payments[0]),
    [voucher, apply] = useState<Voucher>(),
    [code, write] = useState(""),
    [selected, pick] = useState(cart.slice(0, 3).map((l) => l.pid));
  const [fallbackKey] = useState(() => crypto.randomUUID());
  const sales = new URLSearchParams(loc.search).get("tab") === "sales";
  if (loc.pathname === "/orders") {
    const mine = orders.filter((o) => o[sales ? "seller" : "buyer"] === uid);
    return (
      <Page title="Pesanan saya">
        <div className="segmented self">
          {["Pembelian", "Penjualan"].map((t, i) => (
            <button
              key={t}
              aria-pressed={sales === !!i}
              onClick={() =>
                nav(i ? "/orders?tab=sales" : "/orders", { replace: true })
              }
            >
              {t}
            </button>
          ))}
        </div>
        {mine.length ? (
          mine.map((o) => <OrderRow key={o.id} o={o} />)
        ) : (
          <Empty title="Belum ada pesanan">
            <Link className="accent" to="/search">
              Lihat katalog
            </Link>
          </Empty>
        )}
      </Page>
    );
  }
  const pay = loc.pathname === "/checkout",
    direct = loc.state?.direct as Line[] | undefined;
  const ids = pay
    ? loc.state?.ids || cart.slice(0, 3).map((l) => l.pid)
    : selected;
  const rows = direct || cart.filter((l) => ids.includes(l.pid));
  const title = pay ? "Checkout" : "Keranjang";
  if (pay && paused("checkout"))
    return (
      <Empty
        title="Checkout sedang dalam perawatan"
        body={cfg.maintenanceText}
      />
    );
  if (pay ? !rows.length : !cart.length)
    return (
      <Page title={title}>
        <Empty art title="Keranjang masih kosong">
          <Link className="outline" to="/search">
            Jelajahi produk
          </Link>
        </Empty>
      </Page>
    );
  const amounts = rows.map((l) => {
    try {
      return lineTotal(listing(l.pid)!, l, now, cfg.flash, voucher);
    } catch {
      return -1;
    }
  });
  const total = amounts.reduce((a, b) => a + b, 0),
    bad = amounts.includes(-1) || !rows.length || rows.length > 3;
  const update = (l: Line, n: number) =>
    run(() =>
      save({
        cart: n
          ? cart.map((r) => (r.pid === l.pid ? { ...r, quantity: n } : r))
          : cart.filter((r) => r.pid !== l.pid),
      }),
    );
  return (
    <Page title={title}>
      <form
        className="split"
        onSubmit={(e) => {
          const read = data(e);
          if (bad) return;
          if (!pay) {
            nav("/checkout", { state: { ids, attempt: crypto.randomUUID() } });
            return;
          }
          run(async () => {
            await checkout(
              db,
              uid,
              rows,
              Object.fromEntries(rows.map((l) => [l.pid, read(l.pid)])),
              method,
              amounts,
              voucher?.id || "",
              !direct,
              loc.state?.attempt ?? fallbackKey,
            );
            nav("/orders", { replace: true });
          }, "Pesanan simulasi dibuat");
        }}
      >
        <div className="stack">
          {!pay && (
            <small>
              Pilih maksimal 3 produk per checkout. Satu varian per produk di
              keranjang.
            </small>
          )}
          {(pay ? rows : cart).map((l) => {
            const p = listing(l.pid);
            return (
              <div key={l.pid} className="panel stack">
                <div className="row">
                  {!pay && (
                    <input
                      type="checkbox"
                      aria-label="Pilih produk"
                      checked={ids.includes(l.pid)}
                      disabled={!ids.includes(l.pid) && ids.length === 3}
                      onChange={(e) =>
                        pick(
                          e.target.checked
                            ? [...ids, l.pid]
                            : ids.filter((i: string) => i !== l.pid),
                        )
                      }
                    />
                  )}
                  {p ? (
                    <>
                      <Link to={"/product/" + p.id} className="thumb">
                        <Picture p={p} />
                      </Link>
                      <div className="grow">
                        <b>{p.title}</b>
                        <p>
                          {p.variants[l.index]?.name} × {l.quantity}
                        </p>
                      </div>
                    </>
                  ) : (
                    <p className="grow">Produk tidak tersedia</p>
                  )}
                  {!pay && (
                    <button
                      type="button"
                      className="icon"
                      aria-label="Hapus produk"
                      onClick={() => {
                        pick(selected.filter((i) => i !== l.pid));
                        update(l, 0);
                      }}
                    >
                      <Trash2 />
                    </button>
                  )}
                </div>
                {p && (
                  <div className="between">
                    {!pay && (
                      <NumberPicker
                        value={l.quantity}
                        max={p.stock}
                        onChange={(n) => update(l, n)}
                      />
                    )}
                    <b>
                      {money(
                        Math.max(
                          0,
                          ((p.variants[l.index]?.price || 0) -
                            (cfg.flash && p.until > now ? p.sale : 0)) *
                            l.quantity,
                        ),
                      )}
                    </b>
                  </div>
                )}
                {pay && (
                  <label>
                    ID atau nama penerima contoh
                    <input
                      required
                      maxLength={80}
                      name={l.pid}
                      placeholder="Gunakan data contoh"
                    />
                  </label>
                )}
              </div>
            );
          })}
        </div>
        <div className="panel stack">
          {pay && (
            <>
              <p className="note">
                Simulasi checkout mengurangi stok di katalog. Tidak ada
                pembayaran atau pengiriman sungguhan.
              </p>
              <h3>Metode pembayaran</h3>
              {payments.map((m) => (
                <label className="row" key={m}>
                  <input
                    type="radio"
                    name="method"
                    value={m}
                    checked={method === m}
                    onChange={() => choose(m)}
                  />
                  {m}
                </label>
              ))}
              {rows.length === 1 ? (
                <div className="row">
                  <input
                    className="grow"
                    value={code}
                    maxLength={20}
                    aria-label="Kode voucher"
                    placeholder="Kode voucher"
                    onChange={(e) => {
                      apply(undefined);
                      write(e.target.value.toUpperCase());
                    }}
                  />
                  <button
                    type="button"
                    className="outline"
                    onClick={() =>
                      run(async () => {
                        if (!/^[A-Z0-9_-]{3,20}$/.test(code))
                          throw Error("Kode voucher tidak valid.");
                        const d = await getDoc(ref("vouchers/" + code));
                        if (!d.exists() || d.data().until < Date.now())
                          throw Error("Voucher tidak berlaku.");
                        apply({ ...d.data(), id: code } as Voucher);
                      }, "Voucher diterapkan")
                    }
                  >
                    Pakai
                  </button>
                </div>
              ) : (
                <small>
                  Voucher berlaku untuk satu jenis produk per transaksi.
                </small>
              )}
              {voucher && <p>Potongan hingga {money(voucher.amount)}</p>}
            </>
          )}
          {bad ? (
            <p role="alert">
              Periksa pilihan produk, stok, varian, atau masa berlaku voucher.
            </p>
          ) : (
            <div className="between">
              <b>Total</b>
              <h3>{money(total)}</h3>
            </div>
          )}
          <button type="submit" className="primary" disabled={saving || bad}>
            {pay ? "Pesan dalam simulasi" : "Lanjut ke checkout"}
          </button>
          {pay && <Link to={direct ? loc.state.from : "/cart"}>Kembali</Link>}
        </div>
      </form>
    </Page>
  );
}
