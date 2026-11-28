import React, { useEffect, useRef, useState } from "react";
import {
  ScanLine,
  UploadCloud,
  ImagePlus,
  ShieldCheck,
  Check,
  ArrowRight,
} from "lucide-react";
import { Head, LinkBtn } from "./ui.jsx";
import { parseTicket, priceCandidates } from "./ocr.js";

import QuoteEditor from "./QuoteEditor.jsx";
const samples = [
  {
    file: "day-ticket.png",
    name: "普通一日门票示例",
    size: 72629,
    hash: "e5550d14623eabb00d45f02ff61622836ea50b80ee76cf5b8e797a07718a8a48",
  },
  {
    file: "express-bundle.png",
    name: "门票＋3项优速通示例",
    size: 168227,
    hash: "99669f961bc81a820d9d5bbb58594d0d28fe865e49a42dba7923adfadab16346",
  },
];
async function isSampleFile(file) {
  const possible = samples.filter((s) => s.size === file.size);
  if (!possible.length || !crypto.subtle) return false;
  const bytes = new Uint8Array(
    await crypto.subtle.digest("SHA-256", await file.arrayBuffer()),
  );
  return possible.some(
    (s) =>
      s.hash ===
      Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join(""),
  );
}
export default function Scan({
  addQuote,
  notify,
  setStep,
  plan,
  demo,
  setDemo,
}) {
  const [items, setItems] = useState([]),
    [edit, setEdit] = useState(null),
    [showSamples, setShowSamples] = useState(false),
    [sampleLoading, setSampleLoading] = useState(false),
    [busy, setBusy] = useState(false),
    [drag, setDrag] = useState(false),
    [message, setMessage] = useState("");
  const input = useRef(null),
    workerRef = useRef(null),
    urls = useRef([]),
    live = useRef(true),
    running = useRef(false);
  useEffect(() => {
    live.current = true;
    return () => {
      live.current = false;
      const w = workerRef.current;
      workerRef.current = null;
      w?.terminate();
      for (const u of urls.current) URL.revokeObjectURL(u);
    };
  }, []);
  const patch = (id, data) => {
    if (live.current)
      setItems((old) => old.map((x) => (x.id === id ? { ...x, ...data } : x)));
  };
  async function trySample(s) {
    if (running.current || sampleLoading) return;
    setSampleLoading(true);
    try {
      const response = await fetch(
        new URL("./examples/" + s.file, document.baseURI),
      );
      if (!response.ok) throw Error();
      const blob = await response.blob();
      if (live.current)
        await read(
          [new File([blob], s.name + ".png", { type: "image/png" })],
          true,
        );
    } catch {
      if (live.current) setMessage("示例暂未加载成功，请重试。");
    } finally {
      if (live.current) setSampleLoading(false);
    }
  }
  async function read(files, example = false) {
    if (running.current || !files.length) return;
    const list = Array.from(files),
      valid = list.filter(
        (f) =>
          ["image/png", "image/jpeg", "image/webp", "image/bmp"].includes(
            f.type,
          ) && f.size <= 20 * 1024 * 1024,
      );
    setMessage(
      valid.length === list.length
        ? ""
        : "部分文件无法处理，请使用 20 MB 以内的 PNG、JPG、WebP 或 BMP 图片。",
    );
    if (!valid.length) return;
    running.current = true;
    setBusy(true);
    const batch = await Promise.all(
      valid.map(async (f) => {
        const preview = URL.createObjectURL(f);
        urls.current.push(preview);
        return {
          id: crypto.randomUUID(),
          file: f,
          example: example || (await isSampleFile(f)),
          preview,
          status: "等待识别",
          progress: 0,
        };
      }),
    );
    if (!live.current) return;
    setItems((old) => [...old, ...batch]);
    let activeId = batch[0].id,
      worker,
      timeout;
    try {
      const { createWorker, OEM } = await import("tesseract.js");
      const base = new URL("./ocr/", document.baseURI).href;
      let rejectWorker;
      const failure = new Promise((_, reject) => (rejectWorker = reject));
      const creation = createWorker("chi_sim+eng", OEM.LSTM_ONLY, {
        workerPath: base + "worker.min.js",
        corePath: base + "tesseract-core-lstm.wasm.js",
        langPath: base,
        workerBlobURL: false,
        logger: (m) => {
          if (m.status === "recognizing text")
            patch(activeId, {
              progress: Math.round(m.progress * 100),
              status: "正在识别",
            });
        },
        errorHandler: (e) => rejectWorker(Error(String(e))),
      });
      creation.then(
        (w) => {
          if (!live.current || !running.current) w.terminate();
        },
        () => {},
      );
      worker = await Promise.race([
        creation,
        failure,
        new Promise((_, reject) => {
          timeout = setTimeout(() => reject(Error("OCR 初始化超时")), 90000);
        }),
      ]);
      clearTimeout(timeout);
      if (!live.current) {
        await worker.terminate();
        return;
      }
      workerRef.current = worker;
      for (const x of batch) {
        activeId = x.id;
        patch(x.id, { status: "正在识别" });
        try {
          const result = await Promise.race([
            worker.recognize(x.file),
            failure,
            new Promise((_, reject) => {
              timeout = setTimeout(() => reject(Error("识别超时")), 120000);
            }),
          ]);
          clearTimeout(timeout);
          if (!live.current) break;
          const raw = result.data.text || "",
            draft = parseTicket(raw);
          patch(x.id, {
            status: raw.trim() ? "待核对" : "未识别到文字",
            progress: 100,
            example:
              x.example ||
              /演示示例|虚构商品与价格/.test(raw.replace(/\s/g, "")),
            candidates: priceCandidates(raw),
            text: raw,
            draft,
          });
        } catch {
          clearTimeout(timeout);
          patch(x.id, {
            status: "识别失败，可手动填写",
            draft: parseTicket(""),
            text: "",
          });
        }
      }
    } catch {
      for (const x of batch)
        patch(x.id, {
          status: "识别失败，可手动填写",
          draft: parseTicket(""),
          text: "",
        });
    } finally {
      clearTimeout(timeout);
      if (worker && workerRef.current === worker) {
        workerRef.current = null;
        await worker.terminate().catch(() => {});
      }
      running.current = false;
      if (live.current) setBusy(false);
    }
  }
  const imported = items.filter((x) => x.imported).length;
  return (
    <main className="container subpage">
      <Head
        name="截图识票"
        sub="把商品截图变成可核对的报价，直接带入套餐比价和购票计算。"
        icon={ScanLine}
      />
      <div className="scan-layout">
        <section className="panel upload-panel">
          <div
            className={"dropzone " + (drag ? "drag" : "")}
            onDragOver={(e) => {
              e.preventDefault();
              setDrag(true);
            }}
            onDragLeave={() => setDrag(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDrag(false);
              read(e.dataTransfer.files);
            }}
          >
            <span className="upload-icon">
              <ImagePlus size={32} />
            </span>
            <h2>上传购票截图</h2>
            <p>拖动截图到这里，或从相册中选择多张图片。</p>
            <button
              className="btn primary"
              disabled={busy || sampleLoading}
              onClick={() => input.current.click()}
            >
              <UploadCloud size={17} />
              {busy ? "正在本地识别" : "选择图片"}
            </button>
            <small>PNG、JPG、WebP、BMP · 每张最多 20 MB</small>
            <input
              ref={input}
              type="file"
              hidden
              multiple
              accept="image/png,image/jpeg,image/webp,image/bmp"
              onChange={(e) => {
                read(e.target.files);
                e.target.value = "";
              }}
            />
          </div>
          <div className="scan-alternatives">
            <LinkBtn
              to="compare/add"
              className="plain"
              onClick={() => setDemo(false)}
            >
              手动录入报价 <ArrowRight size={14} />
            </LinkBtn>
            <button
              className="btn plain"
              aria-expanded={showSamples}
              onClick={() => setShowSamples(!showSamples)}
            >
              没有购票截图？试试示例。
            </button>
          </div>
          {showSamples && (
            <div className="sample-picker">
              <p>演示示例 · 两张虚构商品截图会经过同一套本地 OCR 流程。</p>
              {samples.map((s) => (
                <button
                  key={s.file}
                  type="button"
                  disabled={busy || sampleLoading}
                  onClick={() => trySample(s)}
                >
                  <img src={"./examples/" + s.file} alt="" />
                  <span>{s.name}</span>
                  <ScanLine size={16} />
                </button>
              ))}
            </div>
          )}
          {message && (
            <p className="error" role="alert">
              {message}
            </p>
          )}
          <p className="privacy">
            <ShieldCheck size={16} />
            截图在本机识别，离开此页即释放图片。
          </p>
        </section>
        <aside className="panel scan-help">
          <img src="./art/scan.webp" alt="" />
          <h3>怎样截得更清楚？</h3>
          <p>尽量让商品名称、实付价和套餐权益出现在同一张截图中。</p>
          <p>
            日期、预约或退改规则在另一屏时，可以继续添加截图，核对时一起参考。
          </p>
        </aside>
      </div>
      {!!items.length && (
        <section className="panel scan-list">
          <h2>识别结果</h2>
          <p className="muted">
            每张截图独立核对。模糊价格、多个候选金额和缺失条件需要手动补全。
          </p>
          {items.map((x) => (
            <article key={x.id}>
              <img src={x.preview} alt="已选截图缩略图" />
              <div className="scan-state">
                <b>{x.file.name}</b>
                {x.example && <span className="tag warm">演示示例</span>}
                <small>
                  {x.imported ? "已导入" : x.status}{" "}
                  {x.status === "正在识别" && x.progress + "%"}
                </small>
                {!x.draft && <progress value={x.progress} max="100" />}
              </div>
              {x.draft && !x.imported && (
                <button
                  className="btn secondary small"
                  onClick={() => setEdit(x)}
                >
                  核对并导入
                </button>
              )}
              {x.imported && <Check size={19} />}
            </article>
          ))}
        </section>
      )}
      {!!imported && (
        <div className="bottom-action">
          <b>已导入 {imported} 份报价</b>
          <div className="row">
            <LinkBtn to="compare" className="secondary">
              查看套餐比价
            </LinkBtn>
            <LinkBtn to="smart" onClick={() => setStep(4)} className="primary">
              {demo ? "查看演示试算" : "计算购票方案"}
              <ArrowRight size={16} />
            </LinkBtn>
          </div>
        </div>
      )}
      {edit && (
        <QuoteEditor
          initial={edit.draft}
          plan={plan}
          ocr={edit}
          onClose={() => setEdit(null)}
          onSave={(q) => {
            addQuote(q);
            patch(edit.id, { imported: true });
            notify(q.demo ? "示例已导入快速试算" : "个人报价已导入精准比价");
          }}
        />
      )}
    </main>
  );
}
