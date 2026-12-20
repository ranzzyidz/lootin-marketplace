import { useEffect, useRef, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { Send } from "lucide-react";
import { updateDoc, serverTimestamp } from "firebase/firestore";
import { useApp, useRows } from "./store";
import { Empty, Page, Avatar, Identity } from "./ui";
import { commit, fresh, ref } from "./cloud";
import type { Message } from "./core";
import { ReportButton } from "./account";

export default function Chat() {
  const {
    uid,
    person,
    rooms,
    now,
    run,
    saving,
    nav,
    cfg,
    personal,
    save,
    listing,
  } = useApp();
  const { roomId } = useParams(),
    [q] = useSearchParams();
  const existing = rooms.find((r) =>
    roomId === "new" ? r.members.includes(q.get("to") || "") : r.id === roomId,
  );
  const other = person(
    existing?.members.find((s) => s !== uid) || q.get("to") || "",
  );
  const [size, expand] = useState(50);
  const [sentAt, sent] = useState(0);
  const wait = Math.max(0, Math.ceil((sentAt + 2000 - now) / 1000));
  const anchor = useRef(0);
  const messages = useRows<Message>(
    "rooms/" + existing?.id + "/messages",
    !!existing,
    undefined,
    ["time", size],
  );
  const [body, set] = useState(""),
    last = useRef(0),
    feed = useRef<HTMLDivElement>(null);
  const blocked = other && personal.blocked.includes(other.id);
  const pid = q.get("pid") || "";
  useEffect(() => {
    set("");
    expand(50);
    anchor.current = 0;
  }, [roomId]);
  useEffect(() => {
    if (
      existing &&
      !blocked &&
      existing.from !== uid &&
      (existing.read[uid] || 0) < existing.updated
    )
      updateDoc(ref("rooms/" + existing.id), {
        ["read." + uid]: Date.now(),
      }).catch(() => {});
  }, [existing?.id, existing?.updated, blocked]);
  useEffect(() => {
    const box = feed.current;
    if (!box || messages.loading) return;
    box.scrollTop = box.scrollHeight - anchor.current;
    anchor.current = 0;
  }, [messages.items[0]?.id, messages.loading]);
  if (!cfg.chat) return <Empty title="Chat sedang dinonaktifkan" />;
  return (
    <Page title="Pesan">
      <section className="workspace">
        <aside className="panel stack">
          {!rooms.length ? (
            <p>Mulai dari halaman toko atau produk.</p>
          ) : (
            [...rooms]
              .sort((a, b) => b.updated - a.updated)
              .map((r) => {
                const u = person(r.members.find((i) => i !== uid)!);
                return (
                  <Link key={r.id} to={"/messages/" + r.id} className="row">
                    <Avatar u={u} />
                    <div className="grow">
                      <b>{u?.name}</b>
                      <p className="truncate">{r.last}</p>
                    </div>
                    {r.from !== uid && r.updated > (r.read[uid] || 0) && (
                      <b className="accent">•</b>
                    )}
                  </Link>
                );
              })
          )}
        </aside>
        {!other || other.id === uid ? (
          <Empty title="Pilih percakapan" />
        ) : (
          <div className="panel stack">
            <div className="between wrap">
              <Identity u={other} />
              <button
                onClick={() =>
                  run(() =>
                    save({
                      blocked: blocked
                        ? personal.blocked.filter((i) => i !== other.id)
                        : [...personal.blocked, other.id],
                    }),
                  )
                }
              >
                {blocked ? "Buka blokir" : "Blokir"}
              </button>
              <ReportButton target={"user/" + other.handle} />
            </div>
            <div ref={feed} className="messages">
              {messages.error && <p role="alert">{messages.error}</p>}
              {messages.loading && (
                <small role="status">Mengambil pesan…</small>
              )}
              {messages.items.length === size && (
                <button
                  className="outline"
                  onClick={() => {
                    const box = feed.current!;
                    anchor.current = box.scrollHeight - box.scrollTop;
                    expand((n) => n + 50);
                  }}
                >
                  Pesan sebelumnya
                </button>
              )}
              {[...messages.items].reverse().map((m) => (
                <div
                  key={m.id}
                  className={"bubble " + (m.from === uid ? "mine" : "")}
                >
                  {m.pid && (
                    <Link className="accent block" to={"/product/" + m.pid}>
                      {listing(m.pid)?.title || "Lihat produk"}
                    </Link>
                  )}
                  {m.body}
                  <small>
                    {new Date(m.time).toLocaleTimeString("id-ID", {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                    {m.from === uid &&
                    existing &&
                    (existing.read[other.id] || 0) >= m.time
                      ? " · Dibaca"
                      : ""}
                  </small>
                </div>
              ))}
            </div>
            {existing && now - existing.typing[other.id] < 4000 && (
              <small>Mengetik…</small>
            )}
            {pid && <p>Tersemat · {listing(pid)?.title || "Produk"}</p>}
            {blocked ? (
              <p>Akun ini kamu blokir.</p>
            ) : (
              <form
                className="row"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!body.trim() || wait || saving) return;
                  run(async () => {
                    const room = existing
                      ? ref("rooms/" + existing.id)
                      : fresh("rooms");
                    const t = Date.now(),
                      msg = fresh(room.path + "/messages"),
                      patch = {
                        last: body.trim(),
                        lastId: msg.id,
                        updated: t,
                        from: uid,
                      };
                    await commit((b) => {
                      if (existing)
                        b.update(room, {
                          ...patch,
                          ["typing." + uid]: 0,
                          ["read." + uid]: t,
                        });
                      else
                        b.set(room, {
                          ...patch,
                          members: [uid, other.id],
                          read: { [uid]: t },
                          typing: {},
                        });
                      b.set(ref("chatLimits/" + uid), {
                        at: serverTimestamp(),
                        room: room.id,
                        message: msg.id,
                      });
                      b.set(msg, {
                        body: body.trim(),
                        from: uid,
                        time: t,
                        pid,
                      });
                    });
                    sent(Date.now());
                    set("");
                    if (roomId !== room.id || pid)
                      nav("/messages/" + room.id, { replace: true });
                  });
                }}
              >
                <input
                  className="grow"
                  aria-label="Isi pesan"
                  maxLength={500}
                  placeholder="Tulis pesan…"
                  readOnly={saving}
                  value={body}
                  onChange={(e) => {
                    set(e.target.value);
                    if (existing && Date.now() - last.current > 3000) {
                      last.current = Date.now();
                      updateDoc(ref("rooms/" + existing.id), {
                        ["typing." + uid]: last.current,
                      }).catch(() => {});
                    }
                  }}
                />
                <button
                  className="primary"
                  aria-label="Kirim pesan"
                  disabled={!body.trim() || saving || wait > 0}
                >
                  {wait ? <span>{wait} dtk</span> : <Send />}
                </button>
              </form>
            )}
            <small>
              Jaga privasi. Jangan kirim OTP, kata sandi, atau detail
              pembayaran.
            </small>
          </div>
        )}
      </section>
    </Page>
  );
}
