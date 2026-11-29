import React, { useEffect, useId, useRef, useState } from "react";
import {
  X,
  Minus,
  Plus,
  ArrowLeft,
  Ticket,
  ChevronRight,
  MapPin,
} from "lucide-react";
import { localDay } from "./data.js";
export function useLocal(key, initial, storage = "localStorage") {
  const [value, setValue] = useState(() => {
    try {
      const saved = window[storage].getItem("pw.v1." + key);
      if (saved) return JSON.parse(saved);
    } catch {}
    return typeof initial === "function" ? initial() : initial;
  });
  useEffect(() => {
    try {
      window[storage].setItem("pw.v1." + key, JSON.stringify(value));
    } catch {}
  }, [value, key, storage]);
  useEffect(() => {
    if (key !== "plan" || storage !== "localStorage") return;
    const sync = (event) => {
      if (event.key !== "pw.v1.plan") return;
      try {
        const current = localStorage.getItem("pw.v1.plan");
        if (current) setValue(JSON.parse(current));
      } catch {}
    };
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, [key, storage]);
  return [value, setValue];
}
export function go(page) {
  location.hash = page === "home" ? "home" : page;
}
export function LinkBtn({ to, children, className = "", ...props }) {
  return (
    <a href={"#" + to} className={"btn " + className} {...props}>
      {children}
    </a>
  );
}
export function Brand() {
  return (
    <a className="brand" href="#home" aria-label="ParkWise 首页">
      <span className="brandmark">
        <Ticket size={28} strokeWidth={1.65} />
      </span>
      <strong>ParkWise</strong>
    </a>
  );
}
export function Head({ name, sub, icon: Icon = MapPin }) {
  return (
    <div className="page-head">
      <a href="#home" className="back">
        <ArrowLeft size={15} /> 工具首页
      </a>
      <div className="titleline">
        <span className="page-icon">
          <Icon size={25} />
        </span>
        <h1>{name}</h1>
      </div>
      <p>{sub}</p>
    </div>
  );
}
export function Modal({ title, children, onClose, wide = false }) {
  const ref = useRef(null),
    id = useId();
  useEffect(() => {
    const old = document.activeElement;
    const dialog = ref.current;
    dialog.showModal();
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = overflow;
      dialog.close();
      old?.focus?.();
    };
  }, []);
  return (
    <dialog
      ref={ref}
      aria-labelledby={id}
      className={"modal " + (wide ? "wide" : "")}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <section>
        <div className="modal-title">
          <h2 id={id}>{title}</h2>
          <button className="iconbtn" onClick={onClose} aria-label="关闭">
            <X size={20} />
          </button>
        </div>
        {children}
      </section>
    </dialog>
  );
}
export function Field({ label, children, hint, status }) {
  const id = useId();
  return (
    <label className="field">
      <span className="field-caption">
        <span id={id + "-label"}>{label}</span>
        {status && (
          <small
            className={
              "ocr-flag state-" +
              (status === "已识别"
                ? "read"
                : status === "需要确认"
                  ? "check"
                  : "missing")
            }
          >
            {status}
          </small>
        )}
      </span>
      {React.cloneElement(children, {
        "aria-labelledby": id + "-label",
        "aria-describedby": hint ? id + "-hint" : undefined,
      })}
      {hint && <small id={id + "-hint"}>{hint}</small>}
    </label>
  );
}
export function Stepper({ label, value, onChange, min = 0, max = 12 }) {
  return (
    <div className="stepper">
      <button
        type="button"
        aria-label={"减少" + label}
        disabled={value <= min}
        onClick={() => onChange(value - 1)}
      >
        <Minus size={15} />
      </button>
      <span aria-live="polite">{value}</span>
      <button
        type="button"
        aria-label={"增加" + label}
        disabled={value >= max}
        onClick={() => onChange(value + 1)}
      >
        <Plus size={15} />
      </button>
    </div>
  );
}
export function Next({ children, onClick, disabled, type = "button" }) {
  return (
    <button
      type={type}
      className="btn primary"
      onClick={onClick}
      disabled={disabled}
    >
      {children}
      <ChevronRight size={17} />
    </button>
  );
}
export function SourceLink({ href, children }) {
  return (
    <a className="textlink" href={href} target="_blank" rel="noreferrer">
      {children} ↗
    </a>
  );
}
export function tripValid(p) {
  return (
    (p.examplePlan || p.date >= localDay()) &&
    p.date.length === 10 &&
    Object.values(p.guests).some((n) => n > 0) &&
    typeof p.budget === "number" &&
    Number.isSafeInteger(Math.round(p.budget * 100) * 12) &&
    p.budget >= 0 &&
    Number.isInteger(p.visits) &&
    p.visits >= 1 &&
    p.visits <= 30
  );
}
