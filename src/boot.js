// Script en línea de <head>: corre antes del primer pintado. Su hash entra en la CSP.
try {
  if (localStorage.getItem("theme") === "dark") document.documentElement.dataset.theme = "dark";
} catch {}

// La página entra desde el lado donde está su botón en la barra de navegación.
addEventListener("pagereveal", (event) => {
  const from = window.navigation?.activation?.from;
  if (!event.viewTransition?.types || !from) return;
  const order = ["/calculadora", "/pasajes", "/", "/tasas", "/ajustes"];
  const index = (url) => order.indexOf(new URL(url).pathname.replace(/(.)\/$/, "$1"));
  event.viewTransition.types.add(index(location.href) > index(from.url) ? "adelante" : "atras");
});

// Desliza el indicador desde donde estaba (dx, dy), estirándose a mitad de camino.
// Sin View Transitions, para que también se vea en iOS 16.
window.deslizar = (pill, dx, dy, ms, easing = "cubic-bezier(0.45, 0.05, 0.3, 1.2)") => {
  if (!pill?.animate || (!dx && !dy) || matchMedia("(prefers-reduced-motion: reduce)").matches) return 0;
  const sideways = Math.abs(dx) > Math.abs(dy);
  const duration = ms ?? 420 + Math.min(Math.hypot(dx, dy), 400) * 0.6;
  pill.animate(
    [
      { transform: `translate(${dx}px, ${dy}px)` },
      { transform: `translate(${dx / 2}px, ${dy / 2}px) scale(${sideways ? "1.35, 0.82" : "0.92, 1.35"})`, offset: 0.45 },
      { transform: "none" },
    ],
    { duration, easing },
  );
  return duration;
};
