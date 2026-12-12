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
