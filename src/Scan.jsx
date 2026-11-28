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
import { parseTicket, recognizeTicket } from "./ocr.js";

import QuoteEditor from "./QuoteEditor.jsx";
import {
  sampleTrip,
  sampleDate,
  samples,
  sampleImage,
  isSampleFile,
} from "./sampleTrip.js";
import {
  ruleProblem,
  productTemplates,
  money,
  guestTypes,
  tripConfirmed,
} from "./data.js";
import { visitLabel } from "./ticketDates.js";
export default function Scan({
  addQuote,
  notify,
  setStep,
  plan,
  demo,
  setDemo,
  training,
  startTraining,
  confirmSamples,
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
  async function trySamples(selection) {
    if (running.current || sampleLoading) return;
    setSampleLoading(true);
    setMessage("");
    try {
      const files = await Promise.all(
        selection.map(async (s) => {
          const response = await fetch(
            new URL(sampleImage(s), document.baseURI),
          );
          if (!response.ok) throw Error("加载失败");
          return new File([await response.blob()], s.name + ".png", {
            type: "image/png",
          });
        }),
      );
      if (!live.current) return;
      startTraining(true);
      setItems((old) => {
        for (const item of old.filter((x) => x.example))
          URL.revokeObjectURL(item.preview);
        return old.filter((x) => !x.example);
      });
      await read(files, selection);
    } catch {
      if (live.current) setMessage("示例暂未加载成功，请重试。");
    } finally {
      if (live.current) setSampleLoading(false);
    }
  }
  async function read(files, selection = null) {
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
      valid.map(async (f, i) => {
        const preview = URL.createObjectURL(f);
        urls.current.push(preview);
        return {
          id: crypto.randomUUID(),
          file: f,
          example: Boolean(selection) || (await isSampleFile(f)),
          builtIn: selection?.[i]?.template,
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
        corePath: base,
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
          const raw = result.data.text || "";
          const example =
            x.example || /演示示例|虚构商品与价格/.test(raw.replace(/\s/g, ""));
          const recognition = recognizeTicket(
            raw,
            example ? sampleTrip() : tripConfirmed(plan) ? plan : undefined,
          );
          if (example)
            Object.assign(recognition.draft, {
              demo: true,
              origin: "example",
              channel: "演示示例",
            });
          patch(x.id, {
            ...recognition,
            status: raw.trim() ? "待核对" : "未识别到文字",
            progress: 100,
            example,
            text: raw,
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
  const shown = items.filter((x) => (training ? x.example : !x.builtIn));
  const sampleItems = shown.filter((x) => x.builtIn);
  const imported = shown.filter((x) => x.imported).length;
  const ready =
    sampleItems.length > 0 &&
    sampleItems.every(
      (x) =>
        x.draft &&
        x.draft.name &&
        x.draft.price !== "" &&
        x.draft.template === x.builtIn &&
        !ruleProblem(x.draft) &&
        !x.conflicts,
    );
  useEffect(() => {
    if (
      training &&
      !busy &&
      sampleItems.length &&
      sampleItems.every((x) => x.draft)
    )
      document
        .getElementById("ocr-results")
        ?.scrollIntoView({ block: "start" });
  }, [training, busy, sampleItems.length]);
  function finishSamples() {
    if (!ready) return;
    confirmSamples(
      sampleItems.map((x) => ({
        ...x.draft,
        confirmed: true,
        demo: true,
        origin: "example",
      })),
      true,
    );
  }
  return (
    <main className="container subpage">
      <Head
        name="截图识票"
        sub="把商品截图变成可核对的报价，直接带入套餐比价和购票计算。"
        icon={ScanLine}
      />
      <div className="scan-layout">
        <section className="panel upload-panel">
          {!training && (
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
          )}
          {training && (
            <div className="sample-intro">
              <ScanLine size={26} />
              <h2>体验本地智能识票</h2>
              <p>
                演示行程为 {sampleDate}，1 位成人，人均预算
                ¥900，心愿包括禁忌之旅和神龙大侠之旅。
              </p>
            </div>
          )}
          <div className="scan-alternatives">
            {!training && (
              <LinkBtn
                to="compare/add"
                className="plain"
                onClick={() => setDemo(false)}
              >
                手动录入报价 <ArrowRight size={14} />
              </LinkBtn>
            )}
            <button
              className="btn plain"
              aria-expanded={showSamples}
              onClick={() => setShowSamples(!showSamples)}
            >
              {training ? "选择演示截图" : "没有截图？一键体验智能识票。"}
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
                  onClick={() => trySamples([s])}
                >
                  <img src={sampleImage(s)} alt="" />
                  <span>{s.name}</span>
                  <ScanLine size={16} />
                </button>
              ))}
              <button
                className="btn primary"
                disabled={busy || sampleLoading}
                onClick={() => trySamples(samples)}
              >
                一键体验两种套餐对比 <ArrowRight size={16} />
              </button>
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
      {!!shown.length && (
        <section className="panel scan-list" id="ocr-results">
          <h2>识别结果</h2>
          <p className="muted">
            每张截图独立核对。模糊价格、多个候选金额和缺失条件需要手动补全。
          </p>
          {shown.map((x) => (
            <article key={x.id}>
              <img src={x.preview} alt="已选截图缩略图" />
              <div className="scan-state">
                <b>{x.file.name}</b>
                {x.example && <span className="tag warm">演示示例</span>}
                <small>
                  {x.imported ? "已导入" : x.status}{" "}
                  {x.status === "正在识别" && x.progress + "%"}
                </small>
                {x.builtIn && x.draft && (
                  <div className="sample-facts">
                    <strong>
                      {x.draft.price === ""
                        ? "实付待确认"
                        : money(x.draft.price)}
                    </strong>
                    <span>
                      {productTemplates[x.draft.template] || "模板待确认"} ·{" "}
                      {x.draft.entry === "yes"
                        ? "含入园"
                        : x.draft.entry === "no"
                          ? "不含入园"
                          : "入园待确认"}
                    </span>
                    <small>
                      {visitLabel(x.draft)} ·{" "}
                      {guestTypes[x.draft.audience] || "票种待确认"}{" "}
                      {x.draft.people || "?"} 人
                    </small>
                    {x.draft.groups.length > 0 && (
                      <small>
                        {x.draft.groups
                          .map((g) => g.ids.length + "选" + g.limit)
                          .join(" / ")}{" "}
                        · 请对照原图核实
                      </small>
                    )}
                  </div>
                )}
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
          {training && sampleItems.length > 0 && !busy && (
            <div className="sample-confirm">
              <p>
                {ready
                  ? "请核对上方从截图读出的价格、日期和权益。"
                  : "有字段需要核对，请打开对应截图补全资料。"}
              </p>
              <button
                className="btn primary"
                disabled={!ready}
                onClick={finishSamples}
              >
                确认示例并生成购票方案 <ArrowRight size={16} />
              </button>
            </div>
          )}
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
            patch(edit.id, { imported: true, draft: q, conflicts: false });
            notify(q.demo ? "示例已导入快速试算" : "个人报价已导入精准比价");
          }}
        />
      )}
    </main>
  );
}
