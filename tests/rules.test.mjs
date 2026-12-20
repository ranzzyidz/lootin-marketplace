import {
  initializeTestEnvironment,
  assertFails,
  assertSucceeds,
} from "@firebase/rules-unit-testing";
import {
  doc,
  collection,
  setDoc,
  updateDoc,
  getDoc,
  getDocs,
  query,
  where,
  writeBatch,
} from "firebase/firestore";
import { readFileSync } from "node:fs";
import { test, before, after } from "node:test";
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
function order(db, id, amount = 20000) {
  const batch = writeBatch(db);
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
  batch.update(ref(db, "products/a"), { stock: 8, reservation: id });
  return batch.commit();
}
test("Harga, stok, transisi dan ulasan dijaga oleh Rules", async () => {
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
  const multi = {
    ...product,
    sale: 500,
    until: now + 3600000,
    variants: Array(5).fill(product.variants[0]),
    images: Array(3).fill("data:image/webp;base64,AAAA"),
  };
  const batch = writeBatch(b);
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
test("Chat privat, blokir, akun ditangguhkan", async () => {
  const batch = writeBatch(b);
  batch.set(ref(b, "rooms/r"), {
    members: ["buyer", "seller"],
    updated: now,
    read: {},
    typing: {},
    last: "Halo",
    from: "buyer",
  });
  batch.set(ref(b, "rooms/r/messages/m"), {
    pid: "",
    body: "Halo",
    from: "buyer",
    time: now,
  });
  await assertSucceeds(batch.commit());
  await assertFails(getDoc(ref(owner, "rooms/r/messages/m")));
  await assertSucceeds(
    setDoc(ref(a, "personal/seller"), { blocked: ["buyer"] }),
  );
  await assertFails(getDoc(ref(b, "personal/seller")));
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
