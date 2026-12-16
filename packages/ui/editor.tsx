"use client";
import { useRef, useState, useEffect } from "react";
import Image from "next/image";
import {
  Bold,
  Italic,
  Underline,
  List,
  ListOrdered,
  ImagePlus,
  Link,
  Heading2,
  Heading3,
  Quote,
  Undo,
  Redo,
  CodeXml,
} from "lucide-react";
import { upload } from "../api-client";
import { Button } from "./index";
export function RichEditor({
  value,
  onChange,
}: {
  value: string;
  onChange: (v: string) => void;
}) {
  const ref = useRef<HTMLDivElement>(null),
    file = useRef<HTMLInputElement>(null),
    selection = useRef<Range | null>(null),
    [error, setError] = useState(""),
    [isUploading, setUploading] = useState(false);
  useEffect(() => {
    if (
      ref.current &&
      ref.current.innerHTML !== value &&
      document.activeElement !== ref.current
    )
      ref.current.innerHTML = value;
  }, [value]);
  function remember() {
    const s = window.getSelection();
    if (s?.rangeCount && ref.current?.contains(s.anchorNode))
      selection.current = s.getRangeAt(0).cloneRange();
  }
  function restore() {
    ref.current?.focus();
    if (selection.current) {
      const s = window.getSelection();
      s?.removeAllRanges();
      s?.addRange(selection.current);
    }
  }
  function exec(cmd: string, v?: string) {
    restore();
    document.execCommand(cmd, false, v);
    remember();
    onChange(ref.current?.innerHTML || "");
  }
  async function insertImage(f: File) {
    setUploading(true);
    setError("");
    try {
      const { url } = await upload(f);
      exec("insertImage", url);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setUploading(false);
    }
  }
  const buttons = [
    { i: Heading2, t: "Заголовок 2", c: "formatBlock", v: "h2" },
    { i: Heading3, t: "Заголовок 3", c: "formatBlock", v: "h3" },
    { i: Bold, t: "Жирный", c: "bold" },
    { i: Italic, t: "Курсив", c: "italic" },
    { i: Underline, t: "Подчёркнутый", c: "underline" },
    { i: List, t: "Список", c: "insertUnorderedList" },
    { i: ListOrdered, t: "Нумерованный список", c: "insertOrderedList" },
    { i: Quote, t: "Цитата", c: "formatBlock", v: "blockquote" },
    { i: CodeXml, t: "Блок кода", c: "formatBlock", v: "pre" },
    { i: Undo, t: "Отменить", c: "undo" },
    { i: Redo, t: "Повторить", c: "redo" },
  ];
  return (
    <div className="rich-editor">
      <div className="editor-toolbar">
        {buttons.map((b) => (
          <button
            type="button"
            key={b.t}
            title={b.t}
            aria-label={b.t}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => exec(b.c, b.v)}
          >
            <b.i size={17} />
          </button>
        ))}
        <button
          type="button"
          title="Ссылка"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => {
            const url = window.prompt("HTTPS-ссылка");
            if (url && url.startsWith("https://")) exec("createLink", url);
          }}
        >
          <Link size={17} />
        </button>
        <button
          type="button"
          title="Вставить изображение"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => file.current?.click()}
        >
          <ImagePlus size={18} />
        </button>
        <input
          ref={file}
          hidden
          type="file"
          accept="image/png,image/jpeg,image/webp,image/gif"
          onChange={(e) => {
            if (e.target.files?.[0]) void insertImage(e.target.files[0]);
            e.target.value = "";
          }}
        />
        <span>{isUploading ? "Загрузка…" : ""}</span>
      </div>
      <div
        ref={ref}
        className="rich-content"
        contentEditable
        suppressContentEditableWarning
        role="textbox"
        aria-label="Содержание статьи"
        onInput={() => {
          remember();
          onChange(ref.current?.innerHTML || "");
        }}
        onMouseUp={remember}
        onKeyUp={remember}
        onPaste={(e) => {
          e.preventDefault();
          exec("insertText", e.clipboardData.getData("text/plain"));
        }}
      />
      {error && <div className="notice error">{error}</div>}
    </div>
  );
}
export function CoverPicker({
  value,
  onChange,
}: {
  value: string;
  onChange: (v: string) => void;
}) {
  const [state, setState] = useState("");
  return (
    <div className="cover-picker">
      {value && (
        <Image unoptimized width={100} height={65} src={value} alt="Обложка" />
      )}
      <label className="file-btn">
        <ImagePlus size={17} /> {state || "Загрузить обложку"}
        <input
          type="file"
          accept="image/png,image/jpeg,image/webp,image/gif"
          onChange={async (e) => {
            const f = e.target.files?.[0];
            if (!f) return;
            setState("Загрузка…");
            try {
              onChange((await upload(f)).url);
              setState("");
            } catch (e) {
              setState((e as Error).message);
            }
          }}
        />
      </label>
      {value && (
        <Button variant="ghost" onClick={() => onChange("")}>
          Убрать
        </Button>
      )}
    </div>
  );
}
