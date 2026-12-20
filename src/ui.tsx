import {
  useId,
  useState,
  useEffect,
  useRef,
  type ReactNode,
  type FormEvent,
} from "react";
import { Link } from "react-router-dom";
import {
  BadgeCheck,
  Box,
  ChevronLeft,
  ChevronRight,
  ImagePlus,
  Minus,
  Plus,
  Star,
  X,
} from "lucide-react";
import { useApp } from "./store";
import { message, type Person } from "./core";
export function Avatar({ u, size = 40 }: { u?: Person; size?: number }) {
  return (
    <span
      className="avatar"
      style={{ width: size, height: size, fontSize: size * 0.38 }}
    >
      {u?.photo ? (
        <img src={u.photo} alt="" referrerPolicy="no-referrer" />
      ) : (
        u?.name?.[0]?.toUpperCase() || "L"
      )}
    </span>
  );
}
export function Identity({ u, shop = false }: { u?: Person; shop?: boolean }) {
  if (!u) return <span>Pengguna</span>;
  return (
    <Link className="identity" to={(shop ? "/store/" : "/u/") + u.handle}>
      {shop ? u.shop || u.name : u.name}
      {u.verified && (
        <span
          className={u.role === "developer" ? "blue" : "green"}
          title={
            u.role === "developer"
              ? "Akun resmi terverifikasi Lootin"
              : "Terverifikasi"
          }
        >
          <BadgeCheck
            size={19}
            fill="currentColor"
            stroke="white"
            aria-label="Terverifikasi"
          />
        </span>
      )}
      {u.role !== "member" && (
        <span className="chip">
          {u.role === "developer" ? "Developer" : "Admin"}
        </span>
      )}
    </Link>
  );
}
export function Page({
  title,
  children,
  action,
}: {
  title: string;
  children: ReactNode;
  action?: ReactNode;
}) {
  return (
    <section className="page shell">
      <div className="between wrap">
        <h1>{title}</h1>
        {action}
      </div>
      {children}
    </section>
  );
}
export function Empty({
  title,
  body,
  children,
  art = false,
}: {
  title: string;
  body?: string;
  children?: ReactNode;
  art?: boolean;
}) {
  return (
    <div className="empty">
      {art ? <Illustration i={3} /> : <Box size={36} />}
      <h3>{title}</h3>
      {body && <p>{body}</p>}
      {children}
    </div>
  );
}
export function Dialog({
  title,
  children,
  close,
}: {
  title: string;
  children: ReactNode;
  close: () => void;
}) {
  const { toast } = useApp();
  const r = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = r.current!;
    d.showModal();
    return () => d.close();
  }, []);
  return (
    <dialog
      ref={r}
      onCancel={close}
      aria-label={title}
      onClick={(e) => {
        if (e.target === r.current) close();
      }}
    >
      <div className="panel glass stack">
        <div className="between">
          <h2>{title}</h2>
          <button
            type="button"
            className="icon"
            onClick={close}
            aria-label="Tutup"
          >
            <X />
          </button>
        </div>
        {children}
        {toast && (
          <p className="note" role="status">
            {toast}
          </p>
        )}
      </div>
    </dialog>
  );
}
export function NumberPicker({
  value,
  onChange,
  max,
}: {
  value: number;
  onChange: (n: number) => void;
  max: number;
}) {
  return (
    <div className="qty row">
      <button
        type="button"
        className="icon"
        disabled={value <= 1}
        aria-label="Kurangi jumlah"
        onClick={() => onChange(value - 1)}
      >
        <Minus />
      </button>
      {value}
      <button
        className="icon"
        aria-label="Tambah jumlah"
        disabled={value >= max || value >= 99}
        onClick={() => onChange(value + 1)}
      >
        <Plus />
      </button>
    </div>
  );
}
export function FilePick({
  label,
  value,
  set,
}: {
  label: string;
  value: string;
  set: (s: string) => void;
}) {
  const { notify } = useApp();
  return (
    <div className="row">
      <label className="file grow">
        {value ? <img className="thumb" src={value} alt="" /> : <ImagePlus />}
        {label}
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={async (e) => {
            const file = e.currentTarget.files?.[0];
            e.currentTarget.value = "";
            if (!file) return;
            try {
              if (
                !["image/jpeg", "image/png", "image/webp"].includes(
                  file.type,
                ) ||
                file.size > 8000000
              )
                throw Error("Pilih JPG, PNG, atau WebP maksimal 8 MB.");
              const pic = await createImageBitmap(file);
              const c = document.createElement("canvas"),
                scale = Math.min(1, 900 / Math.max(pic.width, pic.height));
              c.width = pic.width * scale;
              c.height = pic.height * scale;
              c.getContext("2d")!.drawImage(pic, 0, 0, c.width, c.height);
              pic.close();
              for (const q of [0.84, 0.7, 0.54, 0.4, 0.28]) {
                const result = c.toDataURL("image/webp", q);
                if (
                  result.startsWith("data:image/webp;") &&
                  result.length < 140000
                ) {
                  set(result);
                  return;
                }
              }
              throw Error("Coba gambar yang lebih kecil.");
            } catch (e) {
              notify(message(e));
            }
          }}
        />
      </label>
      {value && (
        <button
          className="icon"
          aria-label="Hapus gambar"
          type="button"
          onClick={() => set("")}
        >
          <X />
        </button>
      )}
    </div>
  );
}
export function Stars({ value }: { value: number }) {
  return (
    <span className="row tiny">
      <Star size={15} fill="#ffaf20" stroke="#ae6700" />
      {value ? value.toFixed(1).replace(".", ",") : "Belum diulas"}
    </span>
  );
}
export function data(e: FormEvent<HTMLFormElement>) {
  e.preventDefault();
  const d = new FormData(e.currentTarget);
  return (k: string) => String(d.get(k) || "").trim();
}
export function Pager({
  next,
  previous,
}: {
  next: () => void;
  previous: () => void;
}) {
  return (
    <div className="row">
      <button className="icon" onClick={previous} aria-label="Sebelumnya">
        <ChevronLeft />
      </button>
      <button className="icon" onClick={next} aria-label="Selanjutnya">
        <ChevronRight />
      </button>
    </div>
  );
}
export function Illustration({ i }: { i: number }) {
  const id = "paint" + useId();
  return (
    <svg viewBox="0 0 80 80" className="articon" aria-hidden="true">
      <defs>
        <linearGradient id={id} x2=".3" y2="1">
          <stop stopColor="#fff5aa" />
          <stop offset=".4" stopColor="#ffbf36" />
          <stop offset="1" stopColor="#e95300" />
        </linearGradient>
      </defs>
      <ellipse cx="40" cy="70" rx="25" ry="4" fill="#a5470016" />
      {
        [
          <g transform="rotate(-10 40 40)">
            <ellipse cx="36" cy="46" rx="26" ry="25" fill="#d76a03" />
            <circle
              cx="36"
              cy="41"
              r="25"
              fill={`url(#${id})`}
              stroke="#ffda65"
              strokeWidth="3"
            />
            <circle
              cx="36"
              cy="41"
              r="18"
              stroke="#fff4a1"
              strokeWidth="2"
              fill="#ffad0a"
            />
            <path d="M39 24 23 45H34L32 57 49 36H38Z" fill="#fff7cf" />
            <circle cx="59" cy="24" r="13" fill="#ff6821" />
            <path
              d="M59 18v12M53 24h12"
              stroke="#fff"
              strokeWidth="4"
              strokeLinecap="round"
            />
          </g>,
          <g transform="rotate(-17 40 40)">
            <rect
              x="17"
              y="16"
              rx="7"
              width="55"
              height="41"
              fill="#fd854d"
              transform="rotate(27 40 40)"
            />
            <path
              d="M9 27Q9 22 15 22H65Q71 22 71 28V37A6 6 0 0 0 71 49V57Q71 63 65 63H15Q9 63 9 57V49A6 6 0 0 0 9 37Z"
              fill="#fe5634"
              stroke="#ffdbab"
              strokeWidth="2"
            />
            <path
              d="M52 24V62"
              stroke="#ffc198"
              strokeWidth="2"
              strokeDasharray="4 3"
            />
            <path
              d="m32 29 4 9 10 1-8 6 2 10-8-5-9 5 2-10-7-6 10-1Z"
              fill="#fff6d3"
            />
          </g>,
          <g>
            <path
              d="M39 7 69 18V36Q66 59 39 72 9 56 10 36V18Z"
              fill="#177bb3"
            />
            <path
              d="M39 9 66 19V36Q63 56 39 66 14 52 13 36V19Z"
              stroke="#97e8ff"
              strokeWidth="3"
              fill="#38b4dd"
            />
            <circle cx="39" cy="29" r="9" fill="#f9ffff" />
            <path d="M23 47Q39 29 55 47Q40 66 23 47" fill="#e9faff" />
          </g>,
          <g>
            <path d="m9 27 31-14 31 14v29L40 71 9 56Z" fill="#d4540a" />
            <path d="M9 27 40 41V71L9 56Z" fill="#ff922d" />
            <path d="M9 27 40 12 71 27 40 42Z" fill="#ffca65" />
            <path
              d="M9 27 3 17 32 4 40 12 47 4 77 17 71 27 40 14Z"
              fill="#ffaf4a"
            />
            <path
              d="M9 27 40 42 71 27 78 36 49 53 40 42 31 53 2 38Z"
              fill="#ffda93"
            />
            <path d="m21 26 8-10h21l9 10-19 15Z" fill="#12bce3" />
            <path
              d="M21 26H59M29 16 40 41 50 16M29 26 39 16 50 26"
              fill="none"
              stroke="#aeffff"
              strokeWidth="2"
            />
          </g>,
          <g>
            <path
              d="M26 22H8Q9 44 30 42M56 22H72Q71 44 53 42"
              stroke="#ee9314"
              fill="none"
              strokeWidth="6"
            />
            <path d="M36 47H44V62H36Z" fill="#e77c09" />
            <path d="M19 14H61Q61 50 40 51 19 50 19 14" fill={`url(#${id})`} />
            <rect x="16" y="11" width="48" height="7" rx="3" fill="#ffd65a" />
            <path
              d="m40 20 3 8 9 1-7 6 2 8-7-5-7 5 2-8-7-6 9-1Z"
              fill="#fff9d7"
            />
            <rect x="25" y="58" rx="5" width="30" height="11" fill="#563922" />
            <rect x="34" y="60" rx="2" width="12" height="6" fill="#ffd153" />
          </g>,
        ][i]
      }
    </svg>
  );
}
