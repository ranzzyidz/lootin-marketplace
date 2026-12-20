import { useState, useEffect } from "react";
import { Link, Navigate, useParams } from "react-router-dom";
import {
  getDoc,
  setDoc,
  updateDoc,
  runTransaction,
  addDoc,
  collection,
} from "firebase/firestore";
import { signOut } from "firebase/auth";
import { LogOut, MessageCircle, Store } from "lucide-react";
import { auth, db, login, ref, register } from "./cloud";
import { statusLabel, useApp } from "./store";
import {
  categories,
  date,
  validHandle,
  rating,
  type Application,
  type Person,
} from "./core";
import {
  Avatar,
  Identity,
  Empty,
  FilePick,
  Dialog,
  Stars,
  Page,
  data,
} from "./ui";
import { Card } from "./market";

export function Login() {
  const { user, me, loc, run, saving, firebase } = useApp();
  const to = loc.state?.from;
  if (me)
    return (
      <Navigate
        replace
        to={
          typeof to === "string" &&
          to.startsWith("/") &&
          !to.startsWith("//") &&
          to !== "/login"
            ? to
            : "/"
        }
      />
    );
  return (
    <section className="auth panel glass stack center">
      <img src="/logo.svg" alt="" width={72} />
      <h1>Masuk ke Lootin</h1>
      <p>
        Simpan item favorit, ngobrol dengan penjual, dan pantau pesanan dari
        satu akun.
      </p>
      <button
        className="outline wide row"
        disabled={saving || !firebase || !!user}
        onClick={() => run(login)}
      >
        <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
          <path
            d="M20 7A10 10 0 1 0 21 12H12"
            fill="none"
            stroke="#4285f4"
            strokeWidth="4"
          />
          <path
            d="M20 7A10 10 0 0 0 3 8"
            strokeWidth="4"
            stroke="#ea4335"
            fill="none"
          />
          <path
            d="M3 8Q1 12 3 16"
            strokeWidth="4"
            stroke="#fbbc04"
            fill="none"
          />
          <path
            d="M3 16Q9 26 19 19"
            stroke="#34a853"
            strokeWidth="4"
            fill="none"
          />
        </svg>
        Masuk dengan Google
      </button>
      {firebase === false && (
        <p className="note">
          Konfigurasi Firebase belum tersedia. Jalankan{" "}
          <code>npm run setup</code> pada proyek lokal.
        </p>
      )}
      <Link className="accent" to="/">
        Lanjut lihat katalog
      </Link>
    </section>
  );
}
function Handle({
  current = "",
  set,
  value,
}: {
  current?: string;
  value: string;
  set: (v: string) => void;
}) {
  const [status, check] = useState("");
  useEffect(() => {
    check("");
    if (!validHandle(value) || current === value) return;
    let alive = true;
    const timer = setTimeout(
      () =>
        getDoc(ref("handles/" + value))
          .then((s) => {
            if (alive) check(s.exists() ? "Sudah digunakan" : "Tersedia");
          })
          .catch(() => {
            if (alive) check("Gagal memeriksa");
          }),
      300,
    );
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [value]);
  return (
    <label>
      Username
      <input
        required
        minLength={3}
        maxLength={20}
        value={value}
        onChange={(e) => set(e.target.value.toLowerCase())}
        placeholder="contoh_player"
        autoCapitalize="off"
      />
      <small aria-live="polite">
        {!value
          ? "3–20 karakter. Huruf, angka, titik, atau garis bawah."
          : current === value
            ? "Username saat ini"
            : !validHandle(value)
              ? "Format salah atau nama dicadangkan."
              : status || "Memeriksa…"}
      </small>
    </label>
  );
}
export function Onboard() {
  const { user, run, saving } = useApp(),
    [handle, set] = useState("");
  return (
    <form
      className="auth panel stack"
      onSubmit={(e) => {
        const d = data(e);
        if (d("name"))
          run(
            () => register(user!, handle, d("name")),
            "Profil berhasil dibuat",
          );
      }}
    >
      <h1>Selamat datang!</h1>
      <p>Pilih nama yang akan dilihat pengguna lain.</p>
      <label>
        Nama tampilan
        <input
          required
          name="name"
          maxLength={40}
          defaultValue={user?.displayName?.slice(0, 40)}
        />
      </label>
      <Handle value={handle} set={set} />
      <p className="tiny">
        Nama, foto, dan profilmu tampil publik. Jangan cantumkan kontak pribadi.
        Gunakan layanan sesuai ketentuan penerbit game.
      </p>
      <label className="row">
        <input type="checkbox" required />
        Saya memahami dan menyetujui ketentuan ini.
      </label>
      <button className="primary" disabled={saving || !validHandle(handle)}>
        Buat profil
      </button>
      <button type="button" onClick={() => signOut(auth)}>
        Ganti akun
      </button>
    </form>
  );
}
export function ReportButton({ target }: { target: string }) {
  const { me, requireUser, run, saving } = useApp(),
    [open, set] = useState(false);
  return (
    <>
      <button className="tiny" onClick={() => requireUser() && set(true)}>
        Laporkan
      </button>
      {open && (
        <Dialog title="Laporkan masalah" close={() => set(false)}>
          <form
            className="stack"
            onSubmit={async (e) => {
              const d = data(e);
              if (
                await run(
                  () =>
                    addDoc(collection(db, "reports"), {
                      target,
                      uid: me!.id,
                      body: d("body"),
                      resolved: false,
                      created: Date.now(),
                    }),
                  "Laporan terkirim",
                )
              )
                set(false);
            }}
          >
            <label>
              Alasan
              <textarea name="body" required maxLength={800} />
            </label>
            <button className="primary" disabled={saving}>
              Kirim laporan
            </button>
          </form>
        </Dialog>
      )}
    </>
  );
}
function PublicProfile({ u, shop }: { u: Person; shop: boolean }) {
  const {
    me,
    now,
    reviews,
    catalog,
    sellerSold,
    personal,
    save,
    run,
    requireUser,
  } = useApp();
  const [application, set] = useState<Application>();
  useEffect(() => {
    if (shop)
      getDoc(ref("applications/" + u.id))
        .then((d) => {
          if (d.data()?.status === "approved") set(d.data() as Application);
        })
        .catch(() => {});
  }, [shop, u.id]);
  const blocked = personal.blocked.includes(u.id);
  const rs = reviews.filter((r) => r.seller === u.id);
  return (
    <Page title={shop ? "Etalase toko" : "Profil"}>
      <div className="panel stack">
        {u.banner && <img className="banner" src={u.banner} alt="" />}
        <div className="row wrap">
          {application?.logo ? (
            <img className="thumb" src={application.logo} alt="" />
          ) : (
            <Avatar u={u} size={72} />
          )}
          <div>
            <h2>
              <Identity u={u} shop={shop} />
            </h2>
            <small>
              @{u.handle} · {now - u.active < 330000 ? "Online" : "Offline"} ·
              Bergabung {date(u.joined)}
            </small>
          </div>
        </div>
        <p>{application?.description || u.bio}</p>
        <div className="row wrap">
          {u.badges.map((b) => (
            <span className="chip" key={b}>
              {b}
            </span>
          ))}
          {u.seller && (
            <>
              <Stars value={rating(rs)} />
              <span className="tiny">
                {rs.length} ulasan · {sellerSold(u.id)} terjual
              </span>
            </>
          )}
        </div>
        <div className="row wrap">
          {u.seller && !shop && (
            <Link className="outline" to={"/store/" + u.handle}>
              Kunjungi toko
            </Link>
          )}
          {me?.id === u.id ? (
            <Link to="/settings" className="primary">
              Edit profil
            </Link>
          ) : (
            <>
              <button
                className="primary"
                disabled={blocked}
                onClick={() => requireUser("/messages/new?to=" + u.id)}
              >
                <MessageCircle />
                Chat
              </button>
              <button
                onClick={() =>
                  requireUser() &&
                  run(() =>
                    save({
                      blocked: blocked
                        ? personal.blocked.filter((i) => i !== u.id)
                        : [...personal.blocked, u.id],
                    }),
                  )
                }
              >
                {blocked ? "Buka blokir" : "Blokir"}
              </button>
              <ReportButton target={"user/" + u.handle} />
            </>
          )}
        </div>
      </div>
      {u.seller && (
        <>
          <h2>Produk toko</h2>
          <div className="cards">
            {catalog
              .filter((p) => p.seller === u.id)
              .map((p) => (
                <Card key={p.id} p={p} />
              ))}
          </div>
          {!catalog.some((p) => p.seller === u.id) && (
            <Empty title="Etalase masih kosong" />
          )}
          {rs.map((r) => (
            <div key={r.id} className="panel">
              <Stars value={r.score} />
              <p>{r.text}</p>
            </div>
          ))}
        </>
      )}
    </Page>
  );
}
function Settings() {
  const { me, now, staff, dev, nav, run, saving } = useApp(),
    u = me!;
  const [photo, pic] = useState(u.photo),
    [banner, cover] = useState(u.banner),
    [handle, set] = useState(u.handle);
  return (
    <Page title="Akun saya">
      <div className="split">
        <form
          className="panel stack"
          onSubmit={(e) => {
            const d = data(e);
            run(
              () =>
                runTransaction(db, async (tx) => {
                  const patch: Partial<Person> = {
                    photo,
                    banner,
                    name: d("name"),
                    bio: d("bio"),
                  };
                  if (handle !== u.handle) {
                    if (
                      !validHandle(handle) ||
                      (await tx.get(ref("handles/" + handle))).exists()
                    )
                      throw Error("Username tidak tersedia.");
                    tx.delete(ref("handles/" + u.handle));
                    tx.set(ref("handles/" + handle), { uid: u.id });
                    Object.assign(patch, { handle, changed: Date.now() });
                  }
                  tx.update(ref("users/" + u.id), patch);
                }),
              "Profil diperbarui",
            );
          }}
        >
          <div className="row">
            <Avatar u={u} />
            <Identity u={u} />
          </div>
          <label>
            Nama tampilan
            <input name="name" required maxLength={40} defaultValue={u.name} />
          </label>
          {dev || now - u.changed < 1209600000 ? (
            <p>
              @{u.handle} ·{" "}
              {dev
                ? "Username owner"
                : "Bisa diubah pada " + date(u.changed + 1209600000)}
            </p>
          ) : (
            <Handle current={u.handle} value={handle} set={set} />
          )}
          <label>
            Bio
            <textarea name="bio" maxLength={240} defaultValue={u.bio} />
          </label>
          <FilePick label="Foto profil" value={photo} set={pic} />
          <FilePick label="Banner" value={banner} set={cover} />
          <button className="primary" disabled={saving}>
            Simpan profil
          </button>
        </form>
        <div className="panel stack">
          <Link to="/orders">Pesanan saya</Link>
          <Link to="/wishlist">Favorit</Link>
          <Link to="/notifications">Notifikasi</Link>
          <Link to="/seller/dashboard">Seller Center</Link>
          {staff && (
            <Link className="accent" to={dev ? "/developer" : "/admin"}>
              {dev ? "Developer" : "Admin"} Panel
            </Link>
          )}
          <button
            className="row"
            onClick={() => signOut(auth).then(() => nav("/"))}
          >
            <LogOut />
            Keluar
          </button>
        </div>
      </div>
    </Page>
  );
}
export function Apply() {
  const { application, me, run, cfg, paused, nav, saving } = useApp(),
    [logo, set] = useState(application?.logo || "");
  if (me?.seller) return <Navigate to="/seller/dashboard" replace />;
  if (!cfg.sellers || paused("seller"))
    return <Empty title="Pengajuan toko sedang ditutup" />;
  if (application?.status === "pending")
    return (
      <Empty
        title="Pengajuanmu sedang ditinjau"
        body="Status akan diperbarui saat tim Lootin selesai meninjau toko."
      />
    );
  return (
    <Page title="Buka toko">
      <form
        className="panel stack narrow"
        onSubmit={(e) => {
          const d = data(e);
          run(async () => {
            await setDoc(ref("applications/" + me!.id), {
              name: d("name"),
              logo,
              category: d("category"),
              description: d("description"),
              games: d("games"),
              status: "pending",
              reason: "",
              created: Date.now(),
            });
            nav("/seller/dashboard");
          }, "Pengajuan dikirim");
        }}
      >
        {application?.reason && (
          <p className="note">Perlu revisi · {application.reason}</p>
        )}
        <label>
          Nama toko
          <input
            name="name"
            required
            maxLength={40}
            defaultValue={application?.name}
          />
        </label>
        <small>Alamat tokomu mengikuti username · /store/{me?.handle}</small>
        <FilePick label="Logo toko" value={logo} set={set} />
        <label>
          Kategori utama
          <select name="category">
            {categories.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
        <label>
          Game yang dijual
          <input
            required
            name="games"
            maxLength={120}
            defaultValue={application?.games}
          />
        </label>
        <label>
          Deskripsi toko
          <textarea
            required
            name="description"
            maxLength={500}
            defaultValue={application?.description}
          />
        </label>
        <label className="row">
          <input required type="checkbox" />
          Saya hanya menjual produk yang diizinkan penerbit game dan tidak akan
          meminta kata sandi atau OTP.
        </label>
        <button disabled={saving} className="primary">
          <Store />
          Ajukan toko
        </button>
      </form>
    </Page>
  );
}
export default function Account() {
  const { person, people, loc, notices, save, run, cfg, personal } = useApp();
  const { handle } = useParams();
  if (handle) {
    const u = people.find((v) => v.handle === handle),
      shop = loc.pathname.startsWith("/store/");
    return !u || u.blocked || (shop && !u.seller) ? (
      <Empty title="Profil tidak ditemukan" />
    ) : (
      <PublicProfile u={person(u.id)!} shop={shop} />
    );
  }
  if (loc.pathname === "/seller/register") return <Apply />;
  if (loc.pathname === "/notifications")
    return (
      <Page
        title="Notifikasi"
        action={
          <button
            className="accent"
            onClick={() =>
              run(() => save({ seen: Date.now() }), "Semua sudah dibaca")
            }
          >
            Tandai sudah dibaca
          </button>
        }
      >
        {cfg.announcement && <p className="note">{cfg.announcement}</p>}
        {!notices.length ? (
          <Empty title="Belum ada kabar baru" />
        ) : (
          notices.map((n, i) => (
            <Link key={i} className="panel between" to={n.to}>
              <span className={n.at > personal.seen ? "accent" : ""}>
                {n.text}
              </span>
              <small>{date(n.at)}</small>
            </Link>
          ))
        )}
      </Page>
    );
  return <Settings />;
}
