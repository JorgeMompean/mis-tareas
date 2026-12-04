# Mis Tareas — Calendario y Categorías

Aplicación web 100% responsive hecha con **HTML, CSS y JavaScript (ES Modules)** + **FullCalendar** y sincronización en tiempo real con **Firebase (Auth + Firestore)**.

## Características principales

- **Calendario permanente interactivo**: vistas de Mes, Semana, Día y Agenda (`FullCalendar v6`).
- **Tareas con rango de fechas (Inicio → Fin)**: arrastra sobre días para crear tareas, o arrastra/redimensiona eventos existentes en el calendario para cambiar sus fechas.
- **Categorías principales y subcategorías**: colores, iconos personalizados, árbol expandible y filtros combinables.
- **Modo oscuro por defecto** con interruptor a **modo claro** (persistido en navegador).
- **Respaldo local + Sincronización en la nube**: funciona sin configuración previa en `localStorage` y sincroniza en tiempo real en `localhost` y **GitHub Pages** al conectar Firebase.

## Levantar en `localhost`

Al usar ES Modules (`type="module"`), debes servir la carpeta con cualquier servidor estático (no abriendo el `index.html` con `file://`):

```bash
cd /home/jorge/proyectos/mis-tareas
python3 -m http.server 8080
```

Luego abre `http://localhost:8080`.

## Instalar como aplicación (PWA)

La aplicación incluye un manifiesto y un service worker para poder instalarla y abrirla en una ventana independiente. GitHub Pages debe estar publicado por HTTPS (la URL `https://jorgemompean.github.io/mis-tareas/` ya cumple este requisito).

1. Publica los cambios en la rama y carpeta configuradas en **Settings -> Pages** y espera a que termine el despliegue.
2. En Chrome de Android, abre la web publicada, espera a que cargue y abre el menú **⋮**.
3. Pulsa **Instalar aplicación** o **Añadir a pantalla de inicio** y confirma.
4. Abre **Mis Tareas** desde el icono instalado para usarla sin la barra del navegador.

El service worker guarda los archivos de la aplicación para que pueda abrirse sin conexión; la sincronización con Firebase sí necesita Internet. Cuando publiques cambios, la aplicación instalada descargará los recursos nuevos al volver a abrirla con conexión.

## Conectar Firebase y desplegar en GitHub Pages

1. En [Firebase Console](https://console.firebase.google.com/), crea o abre tu proyecto y registra una **App Web**.
2. Copia tu objeto `firebaseConfig` dentro de `js/firebase-config.js` (también puedes pegarlo temporalmente desde el botón **Modo Local** de la app).
3. En **Authentication -> Sign-in method**, habilita el proveedor **Google**.
4. En **Authentication -> Settings -> Authorized domains**, añade tu dominio de GitHub Pages:
   - `jorgemompean.github.io` (`localhost` ya viene autorizado por defecto).
5. En **Firestore Database**, crea la base de datos y pega las reglas de `firestore.rules` en la pestaña **Reglas**.
6. En GitHub (`JorgeMompean/mis-tareas`), ve a **Settings -> Pages**, selecciona **Deploy from a branch**, rama `main` y carpeta `/ (root)`.
