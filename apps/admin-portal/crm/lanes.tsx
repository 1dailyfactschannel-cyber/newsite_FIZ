import { ChevronDown } from "lucide-react";
import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
export function Lanes({
  lanes,
  move,
  storage,
  empty = true,
  add,
  issue,
}: {
  lanes: {
    id: string;
    name: string;
    width: number;
    color: string;
    limit?: number;
    total?: string;
    items: { id: string; content: ReactNode; open: () => void }[];
  }[];
  move: (id: string, column: string) => void;
  storage: string;
  empty?: boolean;
  add?: (id: string) => void;
  issue?: (id: string, column: string) => string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [dragging, setDragging] = useState("");
  const [fold, setFold] = useState<string[]>([]);
  useLayoutEffect(() => {
    const el = ref.current!;
    el.scrollLeft = Number(sessionStorage.getItem(storage));
    el.querySelectorAll<HTMLElement>("[data-scroll]").forEach(
      (n) => (n.scrollTop = Number(sessionStorage.getItem(storage + n.dataset.scroll))),
    );
  }, [storage]);
  return (
    <div
      ref={ref}
      className="crm-lanes"
      onScroll={(e) => sessionStorage.setItem(storage, String(e.currentTarget.scrollLeft))}
    >
      {lanes.map((l) => {
        const hidden = fold.includes(l.id);
        const blocked = dragging && issue?.(dragging, l.id);
        if (!empty && !l.items.length) return null;
        return (
          <section
            key={l.id}
            className={
              "crm-lane " +
              (hidden ? "fold" : "") +
              (dragging && issue ? (blocked ? " drop-blocked" : " drop-ready") : "")
            }
            style={{ width: hidden ? 50 : l.width, borderTopColor: l.color }}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              const id = e.dataTransfer.getData("text/plain");
              setDragging("");
              if (lanes.some((x) => x.items.some((i) => i.id === id)) && !issue?.(id, l.id)) move(id, l.id);
            }}
          >
            <button
              className="lane-title"
              onClick={() => setFold(hidden ? fold.filter((x) => x !== l.id) : [...fold, l.id])}
            >
              <span>{l.name}</span>
              <b>
                {l.items.length}
                {l.limit ? "/" + l.limit : ""}
              </b>
              <ChevronDown size={16} />
            </button>
            {!!blocked && <div className="drop-note">{blocked}</div>}
            {!hidden && (
              <>
                {l.total && (
                  <div className="lane-total">
                    {l.total}
                    {add && (
                      <button className="op-add" title={"Создать · " + l.name} onClick={() => add(l.id)}>
                        ＋
                      </button>
                    )}
                  </div>
                )}
                <div
                  className="lane-body"
                  data-scroll={l.id}
                  onScroll={(e) => sessionStorage.setItem(storage + l.id, String(e.currentTarget.scrollTop))}
                >
                  {l.items.map((i) => (
                    <article
                      key={i.id}
                      role="button"
                      tabIndex={0}
                      draggable
                      onDragStart={(e) => {
                        setDragging(i.id);
                        e.dataTransfer.setData("text/plain", i.id);
                      }}
                      onDragEnd={() => setDragging("")}
                      onClick={i.open}
                      onContextMenu={(e) => {
                        const target = e.currentTarget.querySelector<HTMLButtonElement>(".quick");
                        if (target) {
                          e.preventDefault();
                          target.click();
                        }
                      }}
                      onKeyDown={(e) => {
                        if (e.target === e.currentTarget && e.key === "Enter") i.open();
                      }}
                      className="crm-tile"
                    >
                      {i.content}
                    </article>
                  ))}
                  {!l.items.length && <p className="lane-empty">Нет заявок</p>}
                </div>
              </>
            )}
          </section>
        );
      })}
    </div>
  );
}
