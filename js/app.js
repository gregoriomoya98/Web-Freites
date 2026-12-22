document.addEventListener("DOMContentLoaded", () => {
  const data = window.FREITES_DATA || { parroquias: [], tramites: [], direcciones: [] };
  const page = document.body.dataset.page || "inicio";
  const mainEl = document.getElementById("contenido-principal");
  const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Escapa texto antes de insertarlo como HTML
  const esc = (valor) =>
    String(valor ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

  // Año dinámico en footer
  const yearEl = document.getElementById("currentYear");
  if (yearEl) {
    yearEl.textContent = new Date().getFullYear();
  }

  // Menú móvil accesible
  const navToggle = document.getElementById("navToggle");
  const mainNav = document.getElementById("mainNav");
  if (navToggle && mainNav) {
    navToggle.addEventListener("click", () => {
      const isOpen = mainNav.classList.toggle("is-open");
      navToggle.setAttribute("aria-expanded", String(isOpen));
    });
  }

  // Animación fluida al navegar entre módulos internos
  if (mainEl && !prefersReducedMotion) {
    document.querySelectorAll('a[href$=".html"]').forEach((link) => {
      link.addEventListener("click", (e) => {
        const href = link.getAttribute("href");
        if (
          !href ||
          e.metaKey ||
          e.ctrlKey ||
          e.shiftKey ||
          e.altKey ||
          link.target === "_blank"
        ) {
          return;
        }

        const targetUrl = new URL(href, window.location.href);
        if (targetUrl.origin !== window.location.origin) {
          return;
        }

        e.preventDefault();
        mainNav?.classList.remove("is-open");
        navToggle?.setAttribute("aria-expanded", "false");
        mainEl.classList.add("is-leaving");

        window.setTimeout(() => {
          window.location.href = targetUrl.href;
        }, 160);
      });
    });
  }

  // Helper para tarjetas de parroquia
  const esqueletoParroquia = `
    <div class="parroquia-card__esqueleto" aria-hidden="true">
      <span class="parroquia-skeleton__barra parroquia-skeleton__barra--etiqueta"></span>
      <span class="parroquia-skeleton__barra parroquia-skeleton__barra--titulo"></span>
      <span class="parroquia-skeleton__barra parroquia-skeleton__barra--texto"></span>
      <span class="parroquia-skeleton__barra parroquia-skeleton__barra--texto"></span>
      <span class="parroquia-skeleton__barra parroquia-skeleton__barra--texto-corto"></span>
    </div>
  `;

  // Helper para tarjetas de parroquia
  const renderParroquiaCard = (p, mostrarEsqueleto = false) => `
    <article class="parroquia-card${mostrarEsqueleto ? " is-foto-cargando" : ""}" data-parroquia="${esc(p.nombre)}">
      ${mostrarEsqueleto ? esqueletoParroquia : ""}
      <span class="parroquia-card__tag">${p.rol}</span>
      <h3>${p.nombre}</h3>
      <p>${p.descripcion}</p>
      <div class="parroquia-card__meta">Vocación: ${p.vocacion}</div>
    </article>
  `;

  // Vista previa de parroquias en Inicio: mantiene el esqueleto hasta cargar cada fotografía
  const parroquiasPreviewGrid = document.getElementById("parroquiasPreviewGrid");
  if (parroquiasPreviewGrid && page === "inicio") {
    parroquiasPreviewGrid.innerHTML = data.parroquias.map((p) => renderParroquiaCard(p, true)).join("");

    const fotosParroquias = {
      "Cantaura": "./assets/portada/plaza-bolivar-cantaura.jpg",
      "Libertador": "./assets/portada/mundo-nuevo.jpg",
      "Santa Rosa": "./assets/portada/iglesia-santa-rosa.jpg",
      "Urica": "./assets/portada/arco-urica.jpg"
    };

    parroquiasPreviewGrid.querySelectorAll(".parroquia-card.is-foto-cargando").forEach((card) => {
      const ruta = fotosParroquias[card.dataset.parroquia];
      if (!ruta) {
        card.classList.remove("is-foto-cargando");
        return;
      }

      const imagen = new Image();
      let finalizada = false;
      const finalizar = () => {
        if (finalizada) return;
        finalizada = true;
        card.classList.remove("is-foto-cargando");
      };

      imagen.addEventListener("load", finalizar, { once: true });
      imagen.addEventListener("error", finalizar, { once: true });
      imagen.src = ruta;

      if (imagen.complete) finalizar();
      window.setTimeout(finalizar, 10000);
    });
  }

  // Módulo El Municipio
  const parroquiasGrid = document.getElementById("parroquiasGrid");
  if (parroquiasGrid && page === "municipio") {
    parroquiasGrid.innerHTML = data.parroquias.map(renderParroquiaCard).join("");
  }

  // Módulo Gobierno Municipal
  const direccionesGrid = document.getElementById("direccionesGrid");
  if (direccionesGrid && page === "gobierno") {
    direccionesGrid.innerHTML = data.direcciones
      .map(
        (d) => `
        <article class="direccion-card">
          <h3>${d.nombre}</h3>
          <p>${d.descripcion}</p>
          <span class="direccion-card__tag">${d.etiqueta}</span>
        </article>
      `
      )
      .join("");
  }

  // Módulo Trámites: los datos llegan desde Supabase (js/portal-content.js)
  if (page === "tramites") {
    const tramitesGrid = document.getElementById("tramitesGrid");
    const tramitesEmpty = document.getElementById("tramitesEmpty");
    const buscadorInput = document.getElementById("buscadorTramites");
    const filterButtons = document.querySelectorAll("#filtrosTramites .filter-chip");
    const resetTramitesBtn = document.getElementById("resetTramitesBtn");

    let activeCategory = "todos";
    let searchQuery = "";

    data.tramites = [];
    data.tramitesCargados = false;
    data.tramitesError = false;

    function renderTramites() {
      if (!tramitesGrid) return;

      if (!data.tramitesCargados) {
        tramitesEmpty?.classList.add("hidden");
        tramitesGrid.innerHTML = '<p class="cms-empty">Cargando trámites…</p>';
        return;
      }

      if (data.tramitesError) {
        tramitesEmpty?.classList.add("hidden");
        tramitesGrid.innerHTML = '<p class="cms-empty">No fue posible cargar los trámites en este momento.</p>';
        return;
      }

      const filtrados = data.tramites.filter((item) => {
        const matchCat = activeCategory === "todos" || item.categoria === activeCategory;
        const texto = `${item.titulo} ${item.resumen} ${item.oficina} ${item.categoria}`.toLowerCase();
        const matchText = texto.includes(searchQuery.trim().toLowerCase());
        return matchCat && matchText;
      });

      if (filtrados.length === 0) {
        tramitesGrid.innerHTML = "";
        tramitesEmpty?.classList.remove("hidden");
        return;
      }

      tramitesEmpty?.classList.add("hidden");
      tramitesGrid.innerHTML = filtrados
        .map(
          (t) => `
          <article class="tramite-card">
            <div>
              <span class="badge">${esc(t.categoria)}</span>
              <h3>${esc(t.titulo)}</h3>
              <p>${esc(t.resumen)}</p>
            </div>
            <div class="tramite-card__footer">
              <span class="tramite-card__time">⏱ ${esc(t.tiempo)}</span>
              <button type="button" class="btn btn--primary btn--sm" data-tramite-id="${esc(t.id)}">
                Ver requisitos
              </button>
            </div>
          </article>
        `
        )
        .join("");
    }

    filterButtons.forEach((btn) => {
      btn.addEventListener("click", () => {
        filterButtons.forEach((b) => b.classList.remove("is-active"));
        btn.classList.add("is-active");
        activeCategory = btn.dataset.category || "todos";
        renderTramites();
      });
    });

    buscadorInput?.addEventListener("input", (e) => {
      searchQuery = e.target.value;
      renderTramites();
    });

    resetTramitesBtn?.addEventListener("click", () => {
      activeCategory = "todos";
      searchQuery = "";
      if (buscadorInput) buscadorInput.value = "";
      filterButtons.forEach((b) => b.classList.toggle("is-active", b.dataset.category === "todos"));
      renderTramites();
    });

    // Modal de detalle de trámite
    const modal = document.getElementById("tramiteModal");
    const closeModalBtn = document.getElementById("closeModalBtn");
    const closeModalSecondaryBtn = document.getElementById("closeModalSecondaryBtn");

    function llenar(id, valor) {
      const el = document.getElementById(id);
      if (el) el.textContent = valor || "No especificado";
    }

    function mostrarOpcional(bloqueId, valor) {
      const bloque = document.getElementById(bloqueId);
      if (bloque) bloque.hidden = !valor;
    }

    function openTramiteModal(tramiteId) {
      const tramite = data.tramites.find((t) => String(t.id) === String(tramiteId));
      if (!tramite || !modal) return;

      document.getElementById("modalCategoria").textContent = tramite.categoria;
      document.getElementById("modalTitulo").textContent = tramite.titulo;
      document.getElementById("modalDescripcion").textContent = tramite.resumen;
      llenar("modalOficina", tramite.oficina);
      llenar("modalTiempo", tramite.tiempo);
      llenar("modalHorario", tramite.horario);
      llenar("modalCosto", tramite.costo);

      const proc = document.getElementById("modalProcedimiento");
      if (proc) proc.textContent = tramite.procedimiento || "";
      mostrarOpcional("modalProcedimientoBloque", tramite.procedimiento);

      const obs = document.getElementById("modalObservaciones");
      if (obs) obs.textContent = tramite.observaciones || "";
      mostrarOpcional("modalObservacionesBloque", tramite.observaciones);

      const reqList = document.getElementById("modalRequisitos");
      reqList.innerHTML = (tramite.requisitos || []).map((r) => `<li>${esc(r)}</li>`).join("");

      modal.classList.remove("hidden");
      closeModalBtn?.focus();
    }

    function closeTramiteModal() {
      modal?.classList.add("hidden");
    }

    tramitesGrid?.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-tramite-id]");
      if (btn) {
        openTramiteModal(btn.dataset.tramiteId);
      }
    });

    closeModalBtn?.addEventListener("click", closeTramiteModal);
    closeModalSecondaryBtn?.addEventListener("click", closeTramiteModal);

    modal?.addEventListener("click", (e) => {
      if (e.target === modal) closeTramiteModal();
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && modal && !modal.classList.contains("hidden")) {
        closeTramiteModal();
      }
    });

    // Cuando portal-content.js termina de consultar Supabase
    document.addEventListener("tramites:datos", (e) => {
      data.tramitesCargados = true;
      data.tramitesError = Boolean(e.detail && e.detail.error);
      renderTramites();
    });

    renderTramites();
  }

  // Módulo Atención Ciudadana: el envío pasa por la función enviar-solicitud, que verifica Turnstile
  if (page === "atencion") {
    const SUPABASE_URL = "https://bkpdpycmiwvfoqahbjmo.supabase.co";
    const SUPABASE_KEY = "sb_publishable_glSr4d_PvbQpGOgSDsS2BQ_K5Kvi6cV";
    const FUNCION_URL = `${SUPABASE_URL}/functions/v1/enviar-solicitud`;
    const atencionForm = document.getElementById("atencionForm");
    const formFeedback = document.getElementById("formFeedback");
    const submitBtn = atencionForm ? atencionForm.querySelector('button[type="submit"]') : null;

    if (atencionForm && formFeedback) {
      const mostrar = (texto, tipo) => {
        formFeedback.textContent = texto;
        formFeedback.className = `form-feedback is-${tipo}`;
      };
      const reiniciarCaptcha = () => {
        if (window.turnstile) window.turnstile.reset();
      };

      atencionForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        formFeedback.className = "form-feedback hidden";

        // Tiempo de espera de 1 minuto entre envíos desde el mismo navegador
        const COOLDOWN_MS = 60000;
        const ultimo = Number(window.localStorage.getItem("ultimoEnvioAtencion") || 0);
        if (Date.now() - ultimo < COOLDOWN_MS) {
          mostrar("Ya enviaste una solicitud hace un momento. Espera un minuto antes de enviar otra.", "error");
          return;
        }

        // Campo trampa: si un robot lo llena, la función responde como si se hubiera guardado
        const trampa = atencionForm.querySelector('[name="bot-field"]');

        // Verificación de Turnstile: el token lo genera el widget de Cloudflare
        const token = atencionForm.querySelector('[name="cf-turnstile-response"]');
        if (!token || !token.value) {
          mostrar("Completa la verificación de seguridad antes de enviar.", "error");
          return;
        }

        const campos = atencionForm.querySelectorAll("[required]");
        let valido = true;
        campos.forEach((campo) => {
          const vacio = !campo.value.trim();
          campo.classList.toggle("is-invalid", vacio);
          if (vacio) valido = false;
        });
        if (!valido) {
          mostrar("Por favor completa todos los campos obligatorios marcados con (*).", "error");
          return;
        }

        // Mismas reglas que valida la función y la base, para avisar antes de enviar
        const reglas = [
          { campo: "nombre", etiqueta: "Nombre y Apellido", min: 3, max: 120 },
          { campo: "cedula", etiqueta: "Cédula de Identidad", min: 5, max: 20 },
          { campo: "telefono", etiqueta: "Teléfono de Contacto", min: 7, max: 20 },
          { campo: "mensaje", etiqueta: "Descripción de la Solicitud", min: 10, max: 2000 }
        ];
        for (const r of reglas) {
          const largo = atencionForm[r.campo].value.trim().length;
          if (largo < r.min || largo > r.max) {
            atencionForm[r.campo].classList.add("is-invalid");
            mostrar(`${r.etiqueta}: debe tener entre ${r.min} y ${r.max} caracteres.`, "error");
            return;
          }
        }

        const datos = {
          nombre: atencionForm.nombre.value.trim(),
          cedula: atencionForm.cedula.value.trim(),
          telefono: atencionForm.telefono.value.trim(),
          parroquia: atencionForm.parroquia.value,
          tipo_solicitud_id: Number(atencionForm.tipoSolicitud.value),
          mensaje: atencionForm.mensaje.value.trim(),
          turnstile: token.value,
          bot_field: trampa ? trampa.value : ""
        };

        const textoBoton = submitBtn ? submitBtn.textContent : "";
        if (submitBtn) {
          submitBtn.disabled = true;
          submitBtn.textContent = "Enviando…";
        }
        try {
          const res = await fetch(FUNCION_URL, {
            method: "POST",
            headers: { apikey: SUPABASE_KEY, "Content-Type": "application/json" },
            body: JSON.stringify(datos)
          });
          let cuerpo = {};
          try { cuerpo = await res.json(); } catch (_) { /* sin cuerpo legible */ }

          if (!res.ok) {
            console.error("Error al enviar solicitud:", res.status, cuerpo);
            const detalle = cuerpo.detalle ? ` (${JSON.stringify(cuerpo.detalle)})` : "";
            mostrar((cuerpo.message || "No se pudo enviar en este momento. Intenta nuevamente más tarde.") + detalle, "error");
            reiniciarCaptcha();
            return;
          }
          window.localStorage.setItem("ultimoEnvioAtencion", String(Date.now()));
          atencionForm.reset();
          reiniciarCaptcha();
          mostrar("Solicitud enviada correctamente. La Oficina de Atención Ciudadana gestionará tu solicitud y se contactará a través del número de teléfono asignado.", "success");
        } catch (err) {
          mostrar("No se pudo enviar en este momento. Intenta nuevamente más tarde.", "error");
          reiniciarCaptcha();
        } finally {
          if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.textContent = textoBoton;
          }
        }
      });
    }
  }
});
