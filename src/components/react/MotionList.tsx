import { Children, Component, createRef, isValidElement, type ReactNode, type RefObject } from "react";
import { EASE_OUT, still } from "../../lib/motion";

interface Props {
  as?: "ul" | "div";
  /** Cómo salen los elementos: hacia un lado, o encogiéndose en su sitio (fotos). */
  exit?: "slide" | "shrink";
  className?: string;
  children?: ReactNode;
}
interface Box {
  top: number;
  left: number;
  width: number;
  height: number;
}
interface Snapshot {
  boxes: Map<HTMLElement, Box>;
  scroll: number;
  view: number;
  height: number;
}

const EXIT = { slide: "translateX(28px) scale(0.97)", shrink: "scale(0.8)" };
const keysOf = (children: ReactNode) => Children.toArray(children).map((child) => (isValidElement(child) ? child.key : "")).join("|");

/**
 * Lista que anima lo que cambia: lo nuevo entra, lo quitado sale y el resto se acomoda.
 * El dato ya no existe cuando su elemento sale: aquí solo se despide el nodo que React quitó.
 * Es una clase porque solo getSnapshotBeforeUpdate deja medir justo antes de cada cambio.
 */
export default class MotionList extends Component<Props> {
  box = createRef<HTMLElement>();
  born = 0;
  resize?: Animation;

  // Los que están saliendo siguen en el DOM, pero ya no son de la lista.
  items = () => [...(this.box.current?.children ?? [])].filter((el) => !el.classList.contains("leaving")) as HTMLElement[];

  componentDidMount() {
    this.born = performance.now();
  }

  getSnapshotBeforeUpdate(prev: Props): Snapshot | null {
    const box = this.box.current;
    // Recién abierta la pantalla llegan los datos guardados: eso no es un cambio que haya que acomodar.
    if (!box || performance.now() - this.born < 600 || keysOf(prev.children) === keysOf(this.props.children) || still()) return null;
    const boxes = new Map(
      this.items().map((el) => [el, { top: el.offsetTop, left: el.offsetLeft, width: el.offsetWidth, height: el.offsetHeight }]),
    );
    return { boxes, scroll: box.scrollTop, view: box.clientHeight, height: box.offsetHeight };
  }

  componentDidUpdate(prev: Props, _: unknown, before: Snapshot | null) {
    const box = this.box.current;
    if (!box || still()) return;
    if (!before) {
      if (!keysOf(prev.children)) this.items().forEach(enter);
      return;
    }

    // Primero todas las medidas y después los cambios, para calcular la página una sola vez.
    this.resize?.cancel();
    const items = this.items();
    const height = box.offsetHeight;
    const scroll = box.scrollTop;
    const fits = box.scrollHeight <= box.clientHeight;
    const moves = items.flatMap((el) => {
      const old = before.boxes.get(el);
      if (!old) return [];
      const dx = old.left - el.offsetLeft;
      const dy = old.top - before.scroll - (el.offsetTop - scroll);
      return dx || dy ? [{ el, dx, dy }] : [];
    });
    const kept = new Set(items);
    const gone = [...before.boxes].filter(
      ([el, b]) => !kept.has(el) && b.top + b.height > before.scroll && b.top < before.scroll + before.view,
    );

    items.filter((el) => !before.boxes.has(el)).forEach(enter);
    for (const { el, dx, dy } of moves) {
      // Aditiva: si se borran varios seguidos, los movimientos se suman sin saltos.
      el.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: "translate(0, 0)" }], {
        duration: 280,
        easing: EASE_OUT,
        composite: "add",
      });
    }

    const step = 28;
    gone.forEach(([el, b], i) => {
      el.classList.add("leaving");
      el.inert = true;
      Object.assign(el.style, {
        top: `${b.top - before.scroll + scroll}px`,
        left: `${b.left}px`,
        width: `${b.width}px`,
        height: `${b.height}px`,
      });
      box.append(el);
      const exit = el.animate([{ opacity: 1, transform: "none" }, { opacity: 0, transform: EXIT[this.props.exit ?? "slide"] }], {
        duration: 190,
        delay: i * step,
        easing: EASE_OUT,
        fill: "both",
      });
      exit.onfinish = exit.oncancel = () => el.remove();
    });

    if (height !== before.height || gone.length) {
      if (fits) box.classList.add("resizing");
      const last = Math.max(0, gone.length - 1) * step;
      const resize = box.animate([{ height: `${before.height}px` }, { height: `${height}px` }], {
        delay: Math.min(last, 80),
        duration: 260 + Math.max(0, last - 80),
        easing: EASE_OUT,
        fill: "backwards",
      });
      this.resize = resize;
      resize.onfinish = resize.oncancel = () => {
        if (this.resize !== resize) return;
        this.resize = undefined;
        box.classList.remove("resizing");
      };
    }
  }

  render() {
    const { as: Tag = "ul", className = "", children } = this.props;
    return (
      <Tag ref={this.box as RefObject<never>} className={`relative ${className}`} data-empty={keysOf(children) ? undefined : ""}>
        {children}
      </Tag>
    );
  }
}

function enter(el: HTMLElement, i: number) {
  el.animate([{ opacity: 0, transform: "translateY(-8px) scale(0.97)" }, { opacity: 1, transform: "none" }], {
    duration: 260,
    delay: Math.min(i, 6) * 35,
    easing: EASE_OUT,
    fill: "backwards",
  });
}
