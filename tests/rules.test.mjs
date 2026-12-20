import {
  initializeTestEnvironment,
  assertFails,
  assertSucceeds,
} from "@firebase/rules-unit-testing";
import {
  Timestamp,
  doc,
  collection,
  setDoc,
  updateDoc,
  getDoc,
  getDocs,
  query,
  where,
  writeBatch,
  serverTimestamp,
  deleteDoc,
  increment,
} from "firebase/firestore";
import { readFileSync } from "node:fs";
import { test, before, after } from "node:test";
import { checkout } from "../src/checkout.ts";
import assert from "node:assert/strict";
const reset = (path) =>
  env.withSecurityRulesDisabled((ctx) => deleteDoc(doc(ctx.firestore(), path)));
let env, owner, a, b, guest;
const ref = doc,
  now = Date.now();
const auth = (uid, email = uid + "@example.com", verified = true) =>
  env
    .authenticatedContext(uid, {
      email,
      email_verified: verified,
      firebase: { sign_in_provider: "google.com", identities: {} },
    })
    .firestore();
before(async () => {
  const [host, port] = (
    process.env.FIRESTORE_EMULATOR_HOST || "127.0.0.1:8080"
  ).split(":");
  env = await initializeTestEnvironment({
    projectId: "demo-lootin",
    firestore: {
      host,
      port: +port,
      rules: readFileSync("firestore.rules", "utf8"),
    },
  });
  await env.clearFirestore();
  owner = auth("boss", "zevinchid@gmail.com");
  a = auth("seller");
  b = auth("buyer");
  guest = env.unauthenticatedContext().firestore();
});
after(async () => env?.cleanup());
function join(db, id, handle, dev = false) {
  const batch = writeBatch(db);
  batch.set(ref(db, "handles", handle), { uid: id });
  batch.set(ref(db, "users", id), {
    handle,
    name: handle,
    bio: "",
    banner: "",
    photo: "",
    joined: now,
    active: now,
    changed: now,
    role: dev ? "developer" : "member",
    seller: dev,
    blocked: false,
    shop: dev ? "Lootin" : "",
    badges: [],
    verified: dev,
  });
  return batch.commit();
}
test("Owner hanya lewat Google terverifikasi, username dicadangkan", async () => {
  await assertFails(join(a, "seller", "ranzzyidz", true));
  await assertFails(
    join(auth("fake", "zevinchid@gmail.com", false), "fake", "ranzzyidz", true),
  );
  await assertSucceeds(getDoc(ref(owner, "bootstrap/owner")));
  await assertFails(getDoc(ref(a, "bootstrap/owner")));
  await assertSucceeds(join(owner, "boss", "ranzzyidz", true));
  await assertSucceeds(join(a, "seller", "kedai"));
  await assertFails(join(b, "buyer", "kedai"));
  await assertSucceeds(join(b, "buyer", "pemain"));
  await assertFails(updateDoc(ref(a, "users/seller"), { role: "developer" }));
  await assertFails(updateDoc(ref(a, "users/seller"), { verified: true }));
  await assertFails(updateDoc(ref(a, "users/seller"), { handle: "baru" }));
  await assertFails(updateDoc(ref(owner, "users/boss"), { blocked: true }));
  await assertSucceeds(
    setDoc(ref(owner, "settings/site"), {
      maintenance: "off",
      until: 0,
      chat: true,
      flash: true,
      sellers: true,
    }),
  );
});
const product = {
  title: "Paket",
  category: "Top up",
  game: "tes",
  images: [],
  seller: "seller",
  variants: [{ price: 10000, name: "10 koin" }],
  stock: 10,
  sale: 0,
  until: 0,
  instant: true,
  delivery: "Instan",
  reason: "",
  status: "live",
  updated: now,
  deleted: 0,
  description: "Paket 10 koin",
};
test("Pembeli tidak bisa menerbitkan dan seller biasa perlu persetujuan", async () => {
  await assertSucceeds(setDoc(ref(owner, "games/tes"), { name: "Tes" }));
  await assertFails(setDoc(ref(a, "products/a"), product));
  await assertSucceeds(
    setDoc(ref(a, "applications/seller"), {
      status: "pending",
      name: "Kedai",
      category: "Top up",
      description: "Ini toko",
      reason: "",
      logo: "",
      games: "Tes",
      created: now,
    }),
  );
  await assertFails(
    updateDoc(ref(a, "applications/seller"), { status: "approved" }),
  );
  await assertSucceeds(
    updateDoc(ref(owner, "users/seller"), { seller: true, shop: "Kedai" }),
  );
  await assertFails(setDoc(ref(a, "products/a"), product));
  await assertSucceeds(
    setDoc(ref(a, "products/a"), { ...product, status: "pending" }),
  );
  await assertFails(getDoc(ref(guest, "products/a")));
  await assertSucceeds(updateDoc(ref(owner, "products/a"), { status: "live" }));
  await assertSucceeds(
    getDocs(
      query(collection(guest, "products"), where("status", "==", "live")),
    ),
  );
  await assertSucceeds(
    updateDoc(ref(owner, "users/seller"), { verified: true }),
  );
  await assertSucceeds(setDoc(ref(a, "products/b"), product));
  await assertFails(updateDoc(ref(b, "products/b"), { stock: 0 }));
  await assertFails(setDoc(ref(guest, "personal/buyer"), { cart: [] }));
});
function order(db, id, amount = 20000, guard = true) {
  const batch = writeBatch(db);
  if (guard)
    batch.set(ref(db, "checkoutLimits/buyer"), {
      at: serverTimestamp(),
      ids: [id],
    });
  batch.set(ref(db, "orders", id), {
    seller: "seller",
    buyer: "buyer",
    pid: "a",
    index: 0,
    quantity: 2,
    title: "Paket",
    variant: "10 koin",
    destination: "ID tes",
    method: "QRIS",
    amount,
    coupon: "",
    created: now,
    updated: now,
    status: "pending",
  });
  batch.update(ref(db, "products/a"), {
    stock: increment(-2),
    reservation: id,
  });
  return batch.commit();
}
test("Harga, stok, transisi dan ulasan dijaga oleh Rules", async () => {
  await assertFails(order(b, "tanpa-jeda", 20000, false));
  await assertFails(order(b, "murah", 1));
  await assertSucceeds(order(b, "benar"));
  await assertFails(order(b, "ganda"));
  await assertFails(getDoc(ref(guest, "orders/benar")));
  await assertFails(updateDoc(ref(b, "orders/benar"), { status: "sent" }));
  const review = {
    seller: "seller",
    buyer: "buyer",
    pid: "a",
    score: 5,
    text: "Mantap",
    created: now,
  };
  await assertFails(setDoc(ref(b, "reviews/benar"), review));
  for (const [db, status] of [
    [a, "processing"],
    [a, "sent"],
  ])
    await assertSucceeds(
      updateDoc(ref(db, "orders/benar"), { status, updated: Date.now() }),
    );
  const receipt = { pid: "a", seller: "seller", quantity: 2, time: Date.now() };
  await assertFails(setDoc(ref(b, "receipts/benar"), receipt));
  await assertFails(
    updateDoc(ref(b, "orders/benar"), {
      status: "complete",
      updated: Date.now(),
    }),
  );
  const batch = writeBatch(b);
  batch.update(ref(b, "orders/benar"), {
    status: "complete",
    updated: Date.now(),
  });
  batch.set(ref(b, "receipts/benar"), receipt);
  await assertSucceeds(batch.commit());
  await assertFails(updateDoc(ref(b, "receipts/benar"), { quantity: 300 }));
  await assertSucceeds(getDoc(ref(guest, "receipts/benar")));
  await assertSucceeds(setDoc(ref(b, "reviews/benar"), review));
  await assertFails(setDoc(ref(b, "reviews/benar"), review));
});
test("Checkout tiga produk sekaligus dan potongan harga", async () => {
  await reset("checkoutLimits/buyer");
  const multi = {
    ...product,
    sale: 500,
    until: now + 3600000,
    variants: Array(5).fill(product.variants[0]),
    images: Array(3).fill("data:image/webp;base64,AAAA"),
  };
  const batch = writeBatch(b);
  batch.set(ref(b, "checkoutLimits/buyer"), {
    at: serverTimestamp(),
    ids: ["x", "y", "z"],
  });
  for (const pid of ["x", "y", "z"]) {
    await assertSucceeds(setDoc(ref(a, "products/" + pid), multi));
    batch.set(ref(b, "orders/" + pid), {
      pid,
      seller: "seller",
      buyer: "buyer",
      index: 4,
      quantity: 2,
      title: "Paket",
      variant: "10 koin",
      destination: "ID tes",
      method: "QRIS",
      amount: 19000,
      coupon: "",
      created: now,
      updated: now,
      status: "pending",
    });
    batch.update(ref(b, "products/" + pid), { stock: 8, reservation: pid });
  }
  batch.set(ref(b, "personal/buyer"), { cart: [] });
  await assertSucceeds(batch.commit());
});
test("Pembatalan sengketa mengembalikan stok tepat satu kali", async () => {
  const orderRef = ref(owner, "orders/x");
  await assertSucceeds(
    updateDoc(ref(b, "orders/x"), { status: "dispute", updated: Date.now() }),
  );
  await assertFails(
    updateDoc(orderRef, { status: "cancelled", updated: Date.now() }),
  );
  const cancel = (amount) => {
    const batch = writeBatch(owner);
    batch.update(orderRef, { status: "cancelled", updated: Date.now() });
    batch.update(ref(owner, "products/x"), {
      stock: increment(amount),
      returned: "x",
    });
    batch.set(ref(owner, "logs/cancel"), {
      by: "boss",
      time: Date.now(),
      event: "Pembatalan",
    });
    return batch.commit();
  };
  await assertFails(cancel(3));
  await assertSucceeds(cancel(2));
  await assertFails(cancel(2));
  assert.equal((await getDoc(ref(owner, "products/x"))).data().stock, 10);
});
test("Batas transaksi berlaku lintas sesi dan data pribadi divalidasi", async () => {
  await reset("checkoutLimits/buyer");
  await assertSucceeds(order(b, "baru"));
  await assertFails(order(auth("buyer"), "lain"));
  await assertFails(deleteDoc(ref(b, "checkoutLimits/buyer")));
  await assertFails(getDoc(ref(a, "checkoutLimits/buyer")));
  await assertFails(setDoc(ref(b, "personal/buyer"), { blocked: "x" }));
  await assertFails(
    setDoc(ref(b, "personal/buyer"), { cart: Array(61).fill({}) }),
  );
  await assertFails(
    setDoc(ref(b, "reports/a"), {
      uid: "buyer",
      body: "  ",
      target: "tes",
      resolved: false,
      created: Date.now(),
    }),
  );
});
function buy(db, uid, pid, attempt, clear = false) {
  return checkout(
    db,
    uid,
    [{ pid, index: 0, quantity: 1 }],
    { [pid]: "ID uji" },
    "QRIS",
    [10000],
    "",
    clear,
    attempt,
  );
}
test("Transaksi aplikasi menolak keranjang lama dan pengulangan setelah jeda", async () => {
  await reset("checkoutLimits/buyer");
  await setDoc(ref(a, "products/cart"), product);
  await setDoc(ref(b, "personal/buyer"), {
    cart: [{ pid: "cart", index: 0, quantity: 2 }],
  });
  await assert.rejects(
    buy(b, "buyer", "cart", "sama", true),
    /keranjang berubah/,
  );
  await updateDoc(ref(b, "personal/buyer"), {
    cart: [
      { pid: "cart", index: 0, quantity: 1 },
      { pid: "b", index: 0, quantity: 2 },
    ],
  });
  await assertSucceeds(buy(b, "buyer", "cart", "sama", true));
  assert.deepEqual((await getDoc(ref(b, "personal/buyer"))).data().cart, [
    { pid: "b", index: 0, quantity: 2 },
  ]);
  await assert.rejects(buy(b, "buyer", "cart", "sama"), /sudah dibuat/);
  await reset("checkoutLimits/buyer");
  await assertFails(buy(b, "buyer", "cart", "sama"));
  assert.equal((await getDoc(ref(b, "products/cart"))).data().stock, 9);
});
test("Dua pembeli bersamaan hanya mendapatkan satu unit terakhir", async () => {
  const other = auth("lain");
  await join(other, "lain", "lainnya");
  await reset("checkoutLimits/buyer");
  await setDoc(ref(a, "products/akhir"), { ...product, stock: 1 });
  const results = await Promise.allSettled([
    buy(b, "buyer", "akhir", "satu"),
    buy(other, "lain", "akhir", "dua"),
  ]);
  assert.equal(results.filter((x) => x.status === "fulfilled").length, 1);
  assert.match(
    String(results.find((x) => x.status === "rejected").reason),
    /Stok atau varian berubah/,
  );
  assert.equal((await getDoc(ref(a, "products/akhir"))).data().stock, 0);
});
test("Checkout dan chat berikutnya diterima sesudah batas waktu server", async () => {
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore(),
      at = Timestamp.fromMillis(Date.now() - 10000);
    await setDoc(ref(db, "checkoutLimits/buyer"), { at, ids: ["lama"] });
    await setDoc(ref(db, "chatLimits/buyer"), {
      at,
      room: "lama",
      message: "lama",
    });
  });
  await assertSucceeds(buy(b, "buyer", "b", "sesudah"));
  await assertSucceeds(send(b, "awal", "Halo", true));
  await reset("chatLimits/buyer");
});
function send(db, id, body = "Halo", first = false) {
  const batch = writeBatch(db),
    t = Date.now();
  const patch = { updated: t, last: body, lastId: id, from: "buyer" };
  if (first)
    batch.set(ref(db, "rooms/r"), {
      ...patch,
      members: ["buyer", "seller"],
      read: { buyer: t },
      typing: {},
    });
  else
    batch.update(ref(db, "rooms/r"), {
      ...patch,
      "read.buyer": t,
      "typing.buyer": 0,
    });
  batch.set(ref(db, "chatLimits/buyer"), {
    at: serverTimestamp(),
    message: id,
    room: "r",
  });
  batch.set(ref(db, "rooms/r/messages/" + id), {
    pid: "",
    body,
    from: "buyer",
    time: t,
  });
  return batch.commit();
}
test("Ruang versi 2.0 bisa dilanjutkan tanpa memindah riwayat", async () => {
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await setDoc(ref(db, "rooms/r"), {
      members: ["buyer", "seller"],
      updated: now,
      read: { buyer: now, seller: now },
      typing: {},
      last: "Pesan lama",
      from: "seller",
    });
    await setDoc(ref(db, "rooms/r/messages/old"), {
      body: "Pesan lama",
      from: "seller",
      pid: "",
      time: now,
    });
  });
  await assertSucceeds(send(b, "lanjut", "Masih ada?"));
  assert.equal(
    (await getDoc(ref(b, "rooms/r/messages/old"))).data().body,
    "Pesan lama",
  );
  await reset("chatLimits/buyer");
});
test("Chat privat, jeda lintas sesi, blokir, akun ditangguhkan", async () => {
  await assertSucceeds(send(b, "m", "Halo"));
  await assertFails(send(auth("buyer"), "cepat"));
  await assertSucceeds(
    updateDoc(ref(a, "rooms/r"), { "read.seller": Date.now() }),
  );
  await assertFails(updateDoc(ref(b, "rooms/r"), { last: "Diganti" }));
  await reset("chatLimits/buyer");
  await assertFails(send(b, "blank", "   "));
  await assertSucceeds(send(b, "kedua", "Satu lagi"));
  await reset("chatLimits/buyer");
  await assertFails(getDoc(ref(owner, "rooms/r/messages/m")));
  await assertSucceeds(
    setDoc(ref(a, "personal/seller"), { blocked: ["buyer"] }),
  );
  await assertFails(getDoc(ref(b, "personal/seller")));
  await assertFails(send(b, "blocked"));
  await assertFails(
    setDoc(ref(b, "rooms/r/messages/m2"), {
      pid: "",
      body: "Halo",
      from: "buyer",
      time: now,
    }),
  );
  await assertSucceeds(
    updateDoc(ref(owner, "users/seller"), { blocked: true }),
  );
  await assertFails(setDoc(ref(a, "products/c"), product));
});
