// Va justo después de <nav>: coloca el indicador en la sección anterior antes de pintar y lo desliza.
(() => {
  const links = [...document.currentScript.previousElementSibling.querySelectorAll("a")];
  const move = () => {
    const to = links.find((a) => a.hasAttribute("aria-current"));
    let from;
    try {
      from = links[sessionStorage.getItem("nav")];
      sessionStorage.setItem("nav", links.indexOf(to));
    } catch {}
    if (!from || !to) return;
    const a = from.getBoundingClientRect();
    const b = to.getBoundingClientRect();
    const duration = window.deslizar(to.querySelector(".nav-pill"), a.x - b.x, a.y - b.y);
    if (!duration) return;
    to.querySelector("svg").animate(
      [{ transform: "none" }, { transform: "translateY(-5px) scale(1.25)" }, { transform: "none" }],
      { delay: duration * 0.65, duration: 360, easing: "cubic-bezier(0.34, 1.56, 0.64, 1)" },
    );
  };
  // Medir durante la carga, con una transición de página en curso, cierra WebKit: se espera al primer fotograma.
  requestAnimationFrame(move);
  // Al volver con "atrás" la página se restaura sin ejecutar scripts.
  addEventListener("pageshow", (event) => event.persisted && move());
})();
