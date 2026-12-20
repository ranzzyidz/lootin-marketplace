import { useState, type ReactNode } from "react";
import { Link, NavLink, Navigate, useParams } from "react-router-dom";
import {
  Activity,
  Archive,
  BarChart3,
  Bell,
  BookOpen,
  Check,
  ChevronRight,
  Cog,
  Flag,
  Gamepad2,
  Package,
  Palette,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Store,
  Ticket,
  Trash2,
  Users,
  Zap,
} from "lucide-react";
import {
  increment,
  runTransaction,
  deleteDoc,
  type WriteBatch,
} from "firebase/firestore";
import { useApp, statusLabel } from "./store";
import { db, commit, audit, fresh, ref } from "./cloud";
import {
  approved,
  categories,
  clean,
  date,
  localTime,
  money,
  slug,
  stamp,
  type Product,
  type Person,
  type Game,
} from "./core";
import { FilePick, Dialog, Empty, Identity, Avatar, Page, data } from "./ui";
import { Apply } from "./account";

function useChange() {
  const { run, staff } = useApp();
  return (event: string, fn: (b: WriteBatch) => void) =>
    run(
      () =>
        commit((b) => {
          fn(b);
          if (staff) audit(b, event);
        }),
      event,
    );
}
function Row({ children }: { children: ReactNode }) {
  return <div className="panel between wrap">{children}</div>;
}
function Overview({ seller, base }: { seller: boolean; base: string }) {
  const { people, products, catalog, uid, orders, requests, dev, now } =
    useApp();
  const list = seller ? orders.filter((o) => o.seller === uid) : orders;
  const done = list.filter((o) => o.status === "complete");
  const bars = Array.from({ length: 7 }, (_, i) => {
    const day = new Date(now - (6 - i) * 86400000);
    return {
      day: day.toLocaleDateString("id-ID", { weekday: "short" }),
      value: list.filter(
        (o) => new Date(o.created).toDateString() === day.toDateString(),
      ).length,
    };
  });
  const max = Math.max(1, ...bars.map((b) => b.value));
  const inventory = seller
    ? products.filter((p) => p.seller === uid)
    : products;
  const visible = seller ? catalog.filter((p) => p.seller === uid) : catalog;
  const ordersPath = seller ? "/orders?tab=sales" : base + "/orders";
  const queue = [
    {
      label: "Stok habis",
      to: base + "/products",
      count: visible.filter((p) => !p.stock).length,
    },
    {
      label: "Menunggu tinjauan",
      to: base + "/products",
      count: inventory.filter((p) => p.status === "pending").length,
    },
    ...(seller
      ? [
          {
            label: "Pesanan baru",
            to: ordersPath,
            count: list.filter((o) => o.status === "pending").length,
          },
        ]
      : [
          {
            label: "Pengajuan toko",
            to: base + "/requests",
            count: requests.filter((a) => a.status === "pending").length,
          },
          {
            label: "Sengketa terbuka",
            to: ordersPath,
            count: list.filter((o) => o.status === "dispute").length,
          },
        ]),
  ];
  return (
    <>
      <div className="pulse-grid">
        <section className="panel stack pulse-summary">
          <div className="between wrap">
            <span>Nilai pesanan selesai</span>
            <b className="sim-label">Simulasi</b>
          </div>
          <h2>{money(done.reduce((n, o) => n + o.amount, 0))}</h2>
          <div className="pulse-metrics">
            <Link to={ordersPath}>
              <strong>
                {done.length} <small>/ {list.length}</small>
              </strong>
              <small>Pesanan selesai</small>
            </Link>
            <Link to={base + "/products"}>
              <strong>
                {visible.length} <small>/ {inventory.length}</small>
              </strong>
              <small>Produk tayang</small>
            </Link>
          </div>
          <small>
            Total produk mencakup{" "}
            {inventory.filter((p) => p.status === "trash").length} di sampah.
          </small>
        </section>
        <section className="panel stack">
          <h3>Perlu diperiksa</h3>
          <div>
            {queue.map((q) => (
              <Link key={q.label} to={q.to} className="row pulse-link">
                <span className="grow">{q.label}</span>
                <b className={q.count ? "accent" : ""}>{q.count}</b>
                <ChevronRight size={16} />
              </Link>
            ))}
          </div>
        </section>
        <section className="panel stack">
          <h3>Pesanan 7 hari terakhir</h3>
          <div className="chart">
            {bars.map((b, i) => (
              <div key={b.day} aria-label={b.day + " " + b.value + " pesanan"}>
                <b>{b.value}</b>
                <span
                  style={{
                    height: 4 + (b.value / max) * 100,
                    background: !b.value
                      ? "var(--line)"
                      : i === 6
                        ? "var(--orange)"
                        : "color-mix(in srgb,var(--orange) 58%,var(--paper))",
                  }}
                />
                <small>{b.day}</small>
              </div>
            ))}
          </div>
        </section>
        <section className="panel stack">
          <div className="between wrap">
            <h3>Aktivitas pesanan</h3>
            <Link className="accent" to={ordersPath}>
              Lihat semua
            </Link>
          </div>
          {!list.length ? (
            <p>Pesanan pertama akan muncul di sini saat pembeli checkout.</p>
          ) : (
            <div>
              {list.slice(0, 3).map((o) => (
                <Link className="row pulse-link" key={o.id} to={ordersPath}>
                  <div className="grow">
                    <b className="block truncate">{o.title}</b>
                    <small>{statusLabel[o.status]}</small>
                  </div>
                  <strong>{money(o.amount)}</strong>
                </Link>
              ))}
            </div>
          )}
        </section>
      </div>
      {dev && !seller && (
        <div className="between wrap">
          <small>
            Lootin 2.1 · {people.length} pengguna · {inventory.length} produk
            tersimpan
          </small>
          <Link className="accent" to="/status">
            Status layanan
          </Link>
        </div>
      )}
    </>
  );
}
function ProductForm({ item, close }: { item?: Product; close: () => void }) {
  const { me, games, staff, saving, notify, run } = useApp();
  const [variants, set] = useState(item?.variants || [{ name: "", price: 0 }]),
    [images, photos] = useState(item?.images || []);
  const direct = approved(me!);
  return (
    <Dialog title={item ? "Edit produk" : "Tambah produk"} close={close}>
      {!games.length ? (
        <Empty
          title="Belum ada game"
          body="Pengelola perlu menambahkan game sebelum produk diterbitkan."
        >
          {staff && (
            <Link className="primary" to="/admin/games">
              Kelola game
            </Link>
          )}
        </Empty>
      ) : (
        <form
          className="stack"
          onSubmit={async (e) => {
            const d = data(e),
              draft =
                (e.nativeEvent as SubmitEvent).submitter?.getAttribute(
                  "value",
                ) === "draft";
            const sale = +d("sale"),
              until = stamp(d("until"));
            if (
              variants.some((v) => v.price <= sale || !v.name.trim()) ||
              (sale && until <= Date.now())
            ) {
              notify("Cek nama varian, harga, dan akhir promo.");
              return;
            }
            const target = item
              ? ref("products/" + item.id)
              : fresh("products");
            const p: Omit<Product, "id"> = {
              title: d("title"),
              description: d("description"),
              category: d("category"),
              game: d("game"),
              stock: +d("stock"),
              variants,
              images: images.filter(Boolean),
              seller: item?.seller || me!.id,
              status: draft ? "draft" : direct ? "live" : "pending",
              instant: !!d("instant"),
              delivery: d("delivery"),
              sale,
              until,
              deleted: 0,
              reason: "",
              updated: Date.now(),
            };
            const event = draft
              ? "Draf disimpan"
              : direct
                ? "Produk diterbitkan"
                : "Produk dikirim untuk ditinjau";
            const ok = await run(
              () =>
                runTransaction(db, async (tx) => {
                  if (item) {
                    const current = (await tx.get(target)).data();
                    if (
                      !current ||
                      current.stock !== item.stock ||
                      current.updated !== item.updated ||
                      current.status !== item.status
                    )
                      throw Error(
                        "Produk atau stok berubah. Tutup formulir dan buka kembali untuk melihat data terbaru.",
                      );
                    tx.update(target, p);
                  } else tx.set(target, p);
                  if (staff) audit(tx, event);
                }),
              event,
            );
            if (ok) close();
          }}
        >
          <label>
            Nama produk
            <input
              required
              maxLength={72}
              name="title"
              defaultValue={item?.title}
            />
          </label>
          <div className="row wrap">
            <label className="grow">
              Game
              <select name="game" defaultValue={item?.game}>
                {games.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="grow">
              Kategori
              <select name="category" defaultValue={item?.category}>
                {categories.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </label>
          </div>
          <label>
            Deskripsi
            <textarea
              required
              maxLength={1600}
              name="description"
              defaultValue={item?.description}
            />
          </label>
          <small>
            Galeri · maksimal 3 gambar. Jika kosong, ikon game akan digunakan.
          </small>
          {[0, 1, 2].map((i) => (
            <FilePick
              key={i}
              label={"Gambar " + (i + 1)}
              value={images[i] || ""}
              set={(s) =>
                photos((a) => {
                  const b = [...a];
                  b[i] = s;
                  return b;
                })
              }
            />
          ))}
          <b>Nominal dan harga rupiah</b>
          {variants.map((v, i) => (
            <div className="row" key={i}>
              <input
                className="grow"
                aria-label={"Paket " + (i + 1)}
                required
                maxLength={48}
                placeholder="Nama paket"
                value={v.name}
                onChange={(e) =>
                  set((a) =>
                    a.map((r, k) =>
                      k === i ? { ...r, name: e.target.value } : r,
                    ),
                  )
                }
              />
              <input
                className="grow"
                aria-label={"Harga " + (i + 1)}
                type="number"
                min={100}
                max={99999999}
                placeholder="Harga"
                required
                value={v.price || ""}
                onChange={(e) =>
                  set((a) =>
                    a.map((r, k) =>
                      k === i ? { ...r, price: +e.target.value } : r,
                    ),
                  )
                }
              />
              {variants.length > 1 && (
                <button
                  type="button"
                  aria-label="Hapus varian"
                  onClick={() => set((a) => a.filter((_, k) => k !== i))}
                >
                  <Trash2 size={18} />
                </button>
              )}
            </div>
          ))}
          {variants.length < 5 && (
            <button
              className="accent"
              type="button"
              onClick={() => set([...variants, { name: "", price: 0 }])}
            >
              + Tambah varian
            </button>
          )}
          <label>
            Stok bersama untuk semua varian
            <input
              type="number"
              min={0}
              max={999999}
              name="stock"
              defaultValue={item?.stock ?? 1}
              required
            />
          </label>
          <label>
            Estimasi pengiriman
            <input
              name="delivery"
              required
              maxLength={64}
              defaultValue={item?.delivery || "1–2 jam"}
            />
          </label>
          <label className="row">
            <input
              type="checkbox"
              name="instant"
              defaultChecked={item?.instant}
            />
            Pengiriman Instan
          </label>
          <label>
            Potongan Flash Sale per item (Rp)
            <input
              type="number"
              min={0}
              name="sale"
              defaultValue={item?.sale || 0}
            />
          </label>
          <label>
            Akhir promo
            <input
              type="datetime-local"
              name="until"
              defaultValue={localTime(item?.until || 0)}
            />
          </label>
          <div className="row wrap">
            <button className="outline" disabled={saving} value="draft">
              Simpan draf
            </button>
            <button className="primary" value="publish" disabled={saving}>
              {direct ? "Terbitkan" : "Ajukan produk"}
            </button>
          </div>
        </form>
      )}
    </Dialog>
  );
}
function Products({ tab, seller }: { tab: string; seller: boolean }) {
  const { uid, products, person, staff, game, now, run, orders } = useApp(),
    change = useChange();
  const [edit, set] = useState<Product | null | undefined>(),
    [status, show] = useState("");
  const list = products.filter(
    (p) =>
      (!seller || p.seller === uid) &&
      (tab === "trash" ? p.status === "trash" : p.status !== "trash") &&
      (tab !== "flash" || p.sale > 0) &&
      (!status || p.status === status),
  );
  function move(p: Product, to: Product["status"]) {
    if (
      to === "trash" &&
      !confirm("Pindahkan produk ini ke sampah selama 30 hari?")
    )
      return;
    const reason =
      to === "rejected"
        ? prompt("Jelaskan perbaikan yang dibutuhkan")?.trim()
        : "";
    if (to === "rejected" && !reason) return;
    change(p.title + " · " + statusLabel[to], (b) =>
      b.update(ref("products/" + p.id), {
        status: to,
        updated: Date.now(),
        deleted: to === "trash" ? Date.now() : 0,
        reason: reason || "",
      }),
    );
  }
  return (
    <>
      {tab === "trash" ? (
        <p>
          Produk dapat dipulihkan selama 30 hari. Setelah itu, admin bisa
          menghapusnya secara permanen.
        </p>
      ) : (
        <div className="between wrap">
          <select
            value={status}
            aria-label="Status"
            onChange={(e) => show(e.target.value)}
          >
            <option value="">Semua status</option>
            {["pending", "live", "draft", "archive", "rejected"].map((s) => (
              <option key={s} value={s}>
                {statusLabel[s]}
              </option>
            ))}
          </select>
          <button className="primary" onClick={() => set(null)}>
            <Plus />
            Tambah produk
          </button>
        </div>
      )}
      {tab === "flash" && (
        <p>Edit produk untuk mengatur nominal potongan dan tanggal berakhir.</p>
      )}
      {edit !== undefined && (
        <ProductForm item={edit || undefined} close={() => set(undefined)} />
      )}
      {!list.length && <Empty title="Belum ada produk di sini" />}
      {list.map((p) => (
        <Row key={p.id}>
          <div className="stack slim">
            <h3>{p.title}</h3>
            <Identity u={person(p.seller)} shop />
            <p>
              {game(p.game)?.name} · {p.category} · {money(p.variants[0].price)}{" "}
              · Stok {p.stock}
            </p>
            <span className="chip">{statusLabel[p.status]}</span>
            {!!p.sale && <small>Promo hingga {date(p.until)}</small>}
            {p.reason && <p>{p.reason}</p>}
            {staff && p.status === "pending" && (
              <>
                <p>{p.description}</p>
                {p.variants.map((v) => (
                  <small key={v.name}>
                    {v.name} · {money(v.price)}
                  </small>
                ))}
                <div className="row">
                  {p.images.map((s, i) => (
                    <img
                      className="thumb"
                      src={s}
                      key={i}
                      alt={"Gambar " + (i + 1)}
                    />
                  ))}
                </div>
              </>
            )}
          </div>
          <div className="row wrap">
            {tab === "trash" ? (
              p.deleted + 2592000000 > now ? (
                <button onClick={() => move(p, "draft")}>
                  Pulihkan ke draf
                </button>
              ) : staff &&
                orders.some(
                  (o) =>
                    o.pid === p.id &&
                    !["complete", "cancelled"].includes(o.status),
                ) ? (
                <small>Masih ada pesanan yang perlu diselesaikan.</small>
              ) : staff ? (
                <button
                  onClick={() =>
                    confirm("Hapus permanen?") &&
                    change("Produk dihapus " + p.id, (b) =>
                      b.delete(ref("products/" + p.id)),
                    )
                  }
                >
                  Hapus permanen
                </button>
              ) : (
                <small>Masa pemulihan berakhir</small>
              )
            ) : (
              <>
                {staff && p.status === "pending" && (
                  <>
                    <button className="primary" onClick={() => move(p, "live")}>
                      Setujui
                    </button>
                    <button onClick={() => move(p, "rejected")}>Tolak</button>
                  </>
                )}
                <button className="outline" onClick={() => set(p)}>
                  Edit
                </button>
                {p.status !== "archive" && (
                  <button
                    className="icon"
                    aria-label="Arsipkan"
                    onClick={() => move(p, "archive")}
                  >
                    <Archive />
                  </button>
                )}
                <button
                  className="icon"
                  aria-label="Buang"
                  onClick={() => move(p, "trash")}
                >
                  <Trash2 />
                </button>
              </>
            )}
          </div>
        </Row>
      ))}
    </>
  );
}
function Games() {
  const { games, products } = useApp(),
    change = useChange();
  const [image, set] = useState(""),
    [edit, pick] = useState<Game>();
  return (
    <>
      <form
        key={edit?.id || "new"}
        className="panel stack"
        onSubmit={async (e) => {
          const d = data(e),
            id = edit?.id || slug(d("name"));
          if (
            !id ||
            id.length > 90 ||
            (!edit && games.some((g) => g.id === id))
          ) {
            alert("Nama tidak valid atau sudah dipakai.");
            return;
          }
          const f = e.currentTarget;
          if (
            await change("Game disimpan · " + id, (b) =>
              b.set(ref("games/" + id), {
                name: d("name"),
                rank: +d("rank"),
                image,
              }),
            )
          ) {
            pick(undefined);
            set("");
            f.reset();
          }
        }}
      >
        <label>
          Nama game
          <input
            name="name"
            maxLength={60}
            required
            defaultValue={edit?.name}
          />
        </label>
        <label>
          Urutan tampilan
          <input
            name="rank"
            type="number"
            min={0}
            defaultValue={edit?.rank ?? games.length}
          />
        </label>
        <FilePick label="Ikon game" value={image} set={set} />
        <button className="primary">
          {edit ? "Simpan perubahan" : "Tambah game"}
        </button>
      </form>
      {games.map((g) => (
        <Row key={g.id}>
          <b>
            {g.rank} · {g.name}
          </b>
          <button
            onClick={() => {
              pick(g);
              set(g.image);
            }}
          >
            Edit
          </button>
          <button
            disabled={products.some((p) => p.game === g.id)}
            onClick={() =>
              confirm("Hapus game ini?") &&
              change("Game dihapus · " + g.name, (b) =>
                b.delete(ref("games/" + g.id)),
              )
            }
          >
            Hapus
          </button>
        </Row>
      ))}
    </>
  );
}
function People({ tab }: { tab: string }) {
  const { people, dev, requests, person, uid } = useApp(),
    change = useChange();
  const [term, set] = useState("");
  if (tab === "requests")
    return (
      <>
        {!requests.length && <Empty title="Belum ada pengajuan" />}
        {requests.map((a) => {
          function decide(approve: boolean) {
            const reason = approve ? "" : prompt("Alasan penolakan")?.trim();
            if (!approve && !reason) return;
            change(
              approve
                ? "Toko disetujui · " + a.name
                : "Toko ditolak · " + a.name,
              (b) => {
                b.update(ref("applications/" + a.id), {
                  status: approve ? "approved" : "rejected",
                  reason: reason || "",
                  updated: Date.now(),
                });
                if (approve)
                  b.update(ref("users/" + a.id), {
                    shop: a.name,
                    seller: true,
                  });
              },
            );
          }
          return (
            <div className="panel stack" key={a.id}>
              <Identity u={person(a.id)} />
              {a.logo && <img className="thumb" alt="Logo" src={a.logo} />}
              <h3>{a.name}</h3>
              <p>{a.description}</p>
              <small>
                {a.games} · {a.category}
              </small>
              {a.status === "pending" ? (
                <div className="row">
                  <button className="primary" onClick={() => decide(true)}>
                    Setujui
                  </button>
                  <button onClick={() => decide(false)}>Tolak</button>
                </div>
              ) : (
                <p>
                  {statusLabel[a.status]} {a.reason}
                </p>
              )}
            </div>
          );
        })}
      </>
    );
  return (
    <>
      <input
        aria-label="Cari pengguna"
        placeholder="Cari username atau nama"
        value={term}
        onChange={(e) => set(e.target.value)}
      />
      {people
        .filter((u) =>
          (u.handle + " " + u.name).toLowerCase().includes(term.toLowerCase()),
        )
        .map((u) => {
          function patch(changeSet: Partial<Person>, label: string) {
            if (confirm(label + " @" + u.handle + "?"))
              change(label + " @" + u.handle, (b) =>
                b.update(ref("users/" + u.id), changeSet),
              );
          }
          return (
            <Row key={u.id}>
              <div className="row">
                <Avatar u={u} />
                <div>
                  <Identity u={u} />
                  <small>
                    @{u.handle} ·{" "}
                    {u.blocked
                      ? "Ditangguhkan"
                      : u.seller
                        ? "Seller"
                        : "Anggota"}
                  </small>
                </div>
              </div>
              {u.id !== uid &&
                u.role !== "developer" &&
                (dev || u.role === "member") && (
                  <div className="row wrap">
                    {dev && (
                      <>
                        <button
                          className="outline"
                          onClick={() =>
                            patch(
                              { verified: !u.verified },
                              u.verified ? "Cabut verifikasi" : "Verifikasi",
                            )
                          }
                        >
                          {u.verified ? "Cabut centang" : "Beri centang"}
                        </button>
                        <button
                          onClick={() =>
                            patch(
                              { role: u.role === "admin" ? "member" : "admin" },
                              "Ubah role",
                            )
                          }
                        >
                          {u.role === "admin" ? "Cabut admin" : "Angkat admin"}
                        </button>
                        <button
                          onClick={() => {
                            const tags = prompt(
                              "Badge, pisahkan dengan koma. Maksimal 8.",
                              u.badges.join(", "),
                            );
                            if (tags !== null)
                              patch(
                                {
                                  badges: tags
                                    .split(",")
                                    .map((s) => s.trim().slice(0, 30))
                                    .filter(Boolean)
                                    .slice(0, 8),
                                },
                                "Atur badge",
                              );
                          }}
                        >
                          Badge
                        </button>
                      </>
                    )}
                    <button
                      onClick={() =>
                        patch(
                          { blocked: !u.blocked },
                          u.blocked ? "Aktifkan" : "Tangguhkan",
                        )
                      }
                    >
                      {u.blocked ? "Aktifkan" : "Tangguhkan"}
                    </button>
                  </div>
                )}
            </Row>
          );
        })}
    </>
  );
}
function Appearance() {
  const { cfg } = useApp(),
    change = useChange();
  const [s, set] = useState(cfg);
  const fields = [
    "name",
    "headline",
    "tagline",
    "subtitle",
    "announcement",
    "maintenanceText",
  ] as const;
  const labels = [
    "Nama platform",
    "Baris pertama",
    "Baris kedua",
    "Deskripsi hero",
    "Pengumuman",
    "Pesan maintenance",
  ];
  return (
    <form
      className="stack panel"
      onSubmit={(e) => {
        e.preventDefault();
        change("Pengaturan disimpan", (b) => b.set(ref("settings/site"), s));
      }}
    >
      <div className="note stack">
        {s.logo && <img className="thumb" src={s.logo} alt="" />}
        <b>{s.name}</b>
        <h2>
          {s.headline}
          <br />
          <span style={{ color: s.color }}>{s.tagline}</span>
        </h2>
        <p>{s.subtitle}</p>
        {s.banner && <img className="banner" src={s.banner} alt="Pratinjau" />}
      </div>
      {fields.map((k, i) => (
        <label key={k}>
          {labels[i]}
          <input
            required={i < 4}
            value={s[k]}
            maxLength={i === 0 ? 14 : i < 3 ? 26 : 165}
            onChange={(e) => set({ ...s, [k]: e.target.value })}
          />
        </label>
      ))}
      <label>
        Warna utama
        <input
          type="color"
          value={s.color}
          onChange={(e) => set({ ...s, color: e.target.value })}
        />
      </label>
      <FilePick
        label="Logo"
        value={s.logo}
        set={(logo) => set({ ...s, logo })}
      />
      <FilePick
        label="Banner"
        value={s.banner}
        set={(banner) => set({ ...s, banner })}
      />
      <label>
        Maintenance
        <select
          value={s.maintenance}
          onChange={(e) => set({ ...s, maintenance: e.target.value })}
        >
          <option value="off">Nonaktif</option>
          <option value="all">Seluruh website</option>
          <option value="seller">Seller Center</option>
          <option value="checkout">Checkout</option>
        </select>
      </label>
      <label>
        Selesai otomatis (kosongkan untuk manual)
        <input
          type="datetime-local"
          value={localTime(s.until)}
          onChange={(e) => set({ ...s, until: stamp(e.target.value) })}
        />
      </label>
      {(["games", "testimonials", "chat", "sellers", "flash"] as const).map(
        (k, i) => (
          <label className="row" key={k}>
            <input
              type="checkbox"
              checked={s[k]}
              onChange={(e) => set({ ...s, [k]: e.target.checked })}
            />
            {
              [
                "Game pilihan",
                "Testimoni",
                "Chat",
                "Pendaftaran seller",
                "Flash Sale",
              ][i]
            }
          </label>
        ),
      )}
      <button className="primary">Simpan pengaturan</button>
    </form>
  );
}
function More({ tab }: { tab: string }) {
  const { orders, logs, person, reports, vouchers, notify, now } = useApp(),
    change = useChange();
  if (tab === "logs")
    return (
      <>
        <small>Menampilkan hingga 100 aktivitas terbaru.</small>
        {!logs.length && <Empty title="Belum ada aktivitas" />}
        {[...logs]
          .sort((a, b) => b.time - a.time)
          .map((l) => (
            <Row key={l.id}>
              <Identity u={person(l.by)} />
              <p>{l.event}</p>
              <small>{new Date(l.time).toLocaleString("id-ID")}</small>
            </Row>
          ))}
      </>
    );
  if (tab === "reports")
    return (
      <>
        {!reports.length && <Empty title="Tidak ada laporan" />}
        {reports.map((r) => (
          <div className="panel stack" key={r.id}>
            <Identity u={person(r.uid)} />
            <b>{r.target}</b>
            <p>{r.body}</p>
            {r.resolved ? (
              "Selesai"
            ) : (
              <button
                className="outline"
                onClick={() =>
                  change("Laporan ditangani · " + r.id, (b) =>
                    b.update(ref("reports/" + r.id), { resolved: true }),
                  )
                }
              >
                Tandai selesai
              </button>
            )}
          </div>
        ))}
      </>
    );
  if (tab === "orders")
    return (
      <>
        {!orders.length && <Empty title="Belum ada pesanan" />}
        {orders.map((o) => (
          <div className="panel stack" key={o.id}>
            <small>
              {o.id} · {date(o.created)}
            </small>
            <h3>
              {o.title} · {money(o.amount)}
            </h3>
            <div className="row">
              <Identity u={person(o.buyer)} />
              <ChevronRight />
              <Identity u={person(o.seller)} />
            </div>
            <p>{statusLabel[o.status]}</p>
            {o.status === "dispute" && (
              <div className="row wrap">
                {["sent", "cancelled"].map((status) => (
                  <button
                    className="outline"
                    key={status}
                    onClick={() => {
                      if (
                        status === "cancelled" &&
                        !confirm(
                          "Batalkan simulasi dan kembalikan " +
                            o.quantity +
                            " unit ke stok?",
                        )
                      )
                        return;
                      change("Sengketa " + o.id + " · " + status, (b) => {
                        b.update(ref("orders/" + o.id), {
                          status,
                          updated: Date.now(),
                        });
                        if (status === "cancelled")
                          b.update(ref("products/" + o.pid), {
                            stock: increment(o.quantity),
                            returned: o.id,
                          });
                      });
                    }}
                  >
                    {status === "sent"
                      ? "Kembali ke pembeli"
                      : "Batalkan & kembalikan stok"}
                  </button>
                ))}
              </div>
            )}
          </div>
        ))}
      </>
    );
  return (
    <>
      <form
        className="panel stack"
        onSubmit={(e) => {
          const d = data(e),
            code = d("code").toUpperCase(),
            until = stamp(d("until"));
          if (!/^[A-Z0-9_-]{3,20}$/.test(code) || until <= now)
            return notify("Periksa kode dan masa berlaku.");
          change("Voucher disimpan · " + code, (b) =>
            b.set(ref("vouchers/" + code), { amount: +d("amount"), until }),
          );
        }}
      >
        <label>
          Kode voucher
          <input required name="code" maxLength={20} />
        </label>
        <label>
          Potongan per pesanan
          <input type="number" name="amount" min="1" max="99999999" required />
        </label>
        <label>
          Berlaku sampai
          <input type="datetime-local" name="until" required />
        </label>
        <button className="primary">Simpan voucher</button>
      </form>
      {vouchers.map((v) => (
        <Row key={v.id}>
          <b>{v.id}</b>
          <span>
            {money(v.amount)} · {date(v.until)}
          </span>
          <button
            onClick={() =>
              confirm("Hapus voucher?") &&
              change("Hapus voucher " + v.id, (b) =>
                b.delete(ref("vouchers/" + v.id)),
              )
            }
          >
            Hapus
          </button>
        </Row>
      ))}
    </>
  );
}
export default function Operations() {
  const { staff, dev, me, loc, paused } = useApp();
  const seller = loc.pathname.startsWith("/seller"),
    base = seller
      ? "/seller/dashboard"
      : loc.pathname.startsWith("/developer")
        ? "/developer"
        : "/admin";
  const tab = useParams()["*"] || "home";
  if (!seller && (!staff || (base === "/developer" && !dev)))
    return <Empty title="Akses terbatas" />;
  if (seller && paused("seller"))
    return <Empty title="Seller Center sedang dirawat" />;
  if (seller && !me?.seller && !staff) return <Apply />;
  const links = [
    ["home", "Ringkasan", BarChart3],
    ["products", "Produk", Package],
    ["flash", "Flash Sale", Zap],
    ["trash", "Sampah", Trash2],
    ...(seller
      ? []
      : [
          ["games", "Game", Gamepad2],
          ["requests", "Pengajuan toko", Store],
          ["users", "Pengguna", Users],
          ["orders", "Pesanan", ShoppingBag],
          ["vouchers", "Voucher", Ticket],
          ["reports", "Laporan", Flag],
          ["logs", "Aktivitas", BookOpen],
          ...(dev
            ? [
                ["verification", "Verifikasi", ShieldCheck],
                ["appearance", "Tampilan & sistem", Palette],
              ]
            : []),
        ]),
  ] as [string, string, typeof Store][];
  if (!links.some(([k]) => k === tab)) return <Navigate to={base} replace />;
  return (
    <Page
      title={
        seller
          ? "Seller Center"
          : base === "/developer"
            ? "Developer Panel"
            : "Admin Panel"
      }
      action={<Identity u={me} />}
    >
      <div className="workspace">
        <aside className="panel side">
          {links.map(([key, label, Icon]) => (
            <NavLink
              end
              key={key}
              to={base + (key === "home" ? "" : "/" + key)}
            >
              <Icon size={18} />
              {label}
            </NavLink>
          ))}
          {seller && (
            <Link to="/orders?tab=sales">
              <ShoppingBag />
              Pesanan
            </Link>
          )}
        </aside>
        <div key={tab} className="stack">
          <h2>{links.find(([k]) => k === tab)?.[1]}</h2>
          {tab === "home" ? (
            <Overview seller={seller} base={base} />
          ) : ["products", "flash", "trash"].includes(tab) ? (
            <Products tab={tab} seller={seller} />
          ) : tab === "games" ? (
            <Games />
          ) : ["users", "verification", "requests"].includes(tab) ? (
            <People tab={tab} />
          ) : tab === "appearance" ? (
            <Appearance />
          ) : (
            <More tab={tab} />
          )}
        </div>
      </div>
    </Page>
  );
}
