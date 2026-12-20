import { test } from "node:test";
import assert from "node:assert/strict";
import {
  money,
  price,
  remaining,
  validHandle,
  lineTotal,
  rating,
  approved,
} from "../src/core.ts";
const product = {
  variants: [{ price: 13000 }, { price: 24000 }],
  sale: 1000,
  until: 200,
  stock: 3,
  status: "live",
};
const line = { index: 1, quantity: 2 };
test("Username unik dan nama khusus", () => {
  for (const h of [
    "ranzzyidz",
    "admin",
    "developer",
    "ab",
    "a b",
    "a/b",
    "AAB",
    "a".repeat(21),
  ])
    assert.equal(validHandle(h), false);
  assert.equal(validHandle("player_01"), true);
});
test("Waktu promo berhenti persis saat batas", () => {
  assert.equal(remaining(3601000), "01:00:01");
  assert.equal(remaining(-1), "00:00:00");
  assert.equal(money(price(product, 100)), "Rp 12.000");
  assert.equal(price(product, 200), 13000);
  assert.equal(price(product, 120, 0, false), 13000);
});
test("Voucher mengurangi total hanya sekali dan tidak membuat harga negatif", () => {
  assert.equal(
    lineTotal(product, line, 150, true, { amount: 3000, until: 210 }),
    43000,
  );
  assert.equal(
    lineTotal(product, line, 150, true, { amount: 50000, until: 210 }),
    0,
  );
  assert.throws(() =>
    lineTotal(product, line, 150, true, { amount: 1, until: 150 }),
  );
});
test("Stok, nominal, kuantitas, dan produk yang tidak aktif", () => {
  for (const quantity of [0, -1, 4, 1.5])
    assert.throws(() => lineTotal(product, { ...line, quantity }, 160, true));
  assert.throws(() => lineTotal(product, { ...line, index: 2 }, 160, true));
  assert.throws(() =>
    lineTotal({ ...product, status: "draft" }, line, 160, true),
  );
});
test("Rating dan syarat publikasi langsung", () => {
  assert.equal(rating([]), 0);
  assert.equal(rating([{ score: 5 }, { score: 4 }]), 4.5);
  assert.equal(
    approved({ role: "member", verified: true, seller: false }),
    false,
  );
  assert.equal(
    approved({ role: "member", verified: true, seller: true }),
    true,
  );
});
