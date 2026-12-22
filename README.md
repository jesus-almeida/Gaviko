# Gaviko - Siempre Juntos 💗

> Una PWA hecha solo para Verónica y Gabriel.

**Gaviko** nace de juntar **Ga**briel + **V**erón**i**ca + **ko** (una sílaba que inventamos porque nos gustó cómo sonaba 😂). Es nuestro rinconcito digital: herramientas para el día a día y recuerdos para los dos.

## Qué hace

- **Inicio:** contador juntos, fechas especiales, notas y pendientes compartidos, álbum privado.
- **Calculadora:** jerarquía de operaciones, decimales exactos, modo científico e historial.
- **Pasajes:** cálculo semanal, gastos extra, equivalente en USD e historial de semanas.
- **Tasas:** tasa BCV vigente y próxima, conversor con botones de copiar y calendario de días anteriores.
- **Ajustes:** cuenta, modo oscuro, respaldo y restauración.

Funciona sin conexión y, al iniciar sesión, se sincroniza entre los dos teléfonos.

## Tecnología

Astro · React · TypeScript · Tailwind CSS · Supabase (cuentas, datos, fotos) · Cloudflare Pages.
Tasas: [dolarvzla](https://rates.dolarvzla.com).

## Desarrollo

Requiere Node 22.12 o superior.

```bash
npm install
npm run dev      # http://localhost:4321
npm test
npm run build    # revisa tipos y genera dist/
```

## Cuentas

No hay registro público. Las cuentas se crean en el panel de Supabase
(Authentication → Users → Add user, con *Auto Confirm User*) y se vinculan a la pareja:

```sql
insert into public.members (user_id, couple_id, display_name)
select u.id, c.id, split_part(u.email, '@', 1)
from auth.users u, public.couples c
where c.name = 'Gaviko' and u.email in ('gabriel@gaviko.love', 'veronica@gaviko.love')
on conflict (user_id) do nothing;
```

Las tablas y permisos están en `supabase/migrations/`. La seguridad por fila solo deja
leer y escribir a los miembros de la pareja.

## Publicación

Cloudflare Pages (`gaviko`) compila cada `push`: `main` va a
[gaviko.pages.dev](https://gaviko.pages.dev) y las demás ramas a una vista previa.

## Instalar en el teléfono

- **Android (Chrome):** menú ⋮ → *Instalar app*.
- **iPhone (Safari, iOS 16.4 o superior):** Compartir → *Agregar a pantalla de inicio*.

## Nota personal 💕

Este proyecto es un diario de aprendizaje y un regalo digital. Todo lo que está aquí lo hemos ido construyendo paso a paso, y aunque falte mucho, cada línea tiene cariño.

Gracias por existir, Mi Vica. 💗💕

---

<div align="center">

Hecho con 💗 por Verónica y Gabriel.

</div>
