/**
 * Carga en paralelo los fragmentos HTML ubicados en ./partials/
 * dentro de los nodos marcados con [data-partial].
 */
export async function loadPartials() {
  const placeholders = Array.from(document.querySelectorAll('[data-partial]'));
  await Promise.all(
    placeholders.map(async (el) => {
      const path = el.getAttribute('data-partial');
      if (!path) return;
      const res = await fetch(path);
      if (!res.ok) {
        throw new Error(`No se pudo cargar ${path} (${res.status})`);
      }
      const html = await res.text();
      const tpl = document.createElement('template');
      tpl.innerHTML = html.trim();
      el.replaceWith(tpl.content);
    })
  );
}
