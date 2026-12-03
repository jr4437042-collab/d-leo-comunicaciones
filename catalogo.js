
// CATÁLOGO DINÁMICO DE D LEO COMUNICACIONES

const contenedorProductos = document.getElementById("productsContainer");
const buscador = document.getElementById("searchProduct");
const filtroMarca = document.getElementById("filterBrand");
const filtroDisponibilidad = document.getElementById("filterAvailability");
const ordenarPrecio = document.getElementById("sortPrice");
const botonLimpiar = document.getElementById("clearFilters");
const contadorProductos = document.getElementById("productsCount");

let todosLosProductos = [];

// NORMALIZAR TEXTO PARA BUSCAR
function normalizarTexto(texto) {
    return String(texto || "")
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "");
}

// PROTEGER TEXTO HTML
function escapar(valor) {
    return String(valor ?? "").replace(/[&<>"']/g, caracter => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[caracter]);
}

// CONVERTIR PRECIO A NÚMERO
function convertirPrecio(valor) {
    if (typeof valor === "number") return valor;

    return Number(
        String(valor ?? "0").replace(/,/g, "").trim()
    ) || 0;
}

// CARGAR PRODUCTOS DESDE SUPABASE
async function cargarProductos() {
    if (!contenedorProductos) return;

    try {
        contenedorProductos.innerHTML = "<p>Cargando productos...</p>";

        const { data, error } = await supabaseClient
            .from("productos")
            .select("*")
            .order("creado_en", { ascending: false });

        if (error) throw error;

        todosLosProductos = data || [];

        cargarMarcas();
        mostrarProductos();

    } catch (error) {
        console.error("Error al cargar productos:", error);

        contenedorProductos.innerHTML =
            '<p class="no-products">No se pudieron cargar los productos. Intenta nuevamente.</p>';

        if (contadorProductos) {
            contadorProductos.textContent = "";
        }
    }
}

// CARGAR MARCAS AUTOMÁTICAMENTE
function cargarMarcas() {
    if (!filtroMarca) return;

    const marcas = [...new Set(
        todosLosProductos
            .map(producto => String(producto.marca || "").trim())
            .filter(marca => marca !== "")
    )].sort((a, b) => a.localeCompare(b, "es"));

    filtroMarca.innerHTML =
        '<option value="">Todas las marcas</option>';

    marcas.forEach(marca => {
        const opcion = document.createElement("option");
        opcion.value = marca;
        opcion.textContent = marca;
        filtroMarca.appendChild(opcion);
    });
}

// MOSTRAR PRODUCTOS SEGÚN LOS FILTROS
function mostrarProductos() {
    if (!contenedorProductos) return;

    const texto = normalizarTexto(buscador?.value || "");
    const marcaSeleccionada = normalizarTexto(filtroMarca?.value || "");
    const disponibilidad = filtroDisponibilidad?.value || "";
    const orden = ordenarPrecio?.value || "";

    let productosFiltrados = todosLosProductos.filter(producto => {

        const nombre = normalizarTexto(producto.nombre);
        const marca = normalizarTexto(producto.marca);
        const descripcion = normalizarTexto(producto.descripcion);

        const coincideBusqueda =
            nombre.includes(texto) ||
            marca.includes(texto) ||
            descripcion.includes(texto);

        const coincideMarca =
            !marcaSeleccionada || marca === marcaSeleccionada;

        const cantidad = Number(producto.cantidad ?? 0);

        const coincideDisponibilidad =
            disponibilidad === "" ||
            (disponibilidad === "disponible" && cantidad > 0) ||
            (disponibilidad === "agotado" && cantidad <= 0);

        return coincideBusqueda &&
               coincideMarca &&
               coincideDisponibilidad;
    });

    // ORDENAR POR PRECIO
    if (orden === "asc") {
        productosFiltrados.sort(
            (a, b) => convertirPrecio(a.precio) - convertirPrecio(b.precio)
        );
    }

    if (orden === "desc") {
        productosFiltrados.sort(
            (a, b) => convertirPrecio(b.precio) - convertirPrecio(a.precio)
        );
    }

    // ACTUALIZAR CONTADOR
    if (contadorProductos) {
        contadorProductos.textContent =
            `Mostrando ${productosFiltrados.length} de ${todosLosProductos.length} productos`;
    }

    // SI NO HAY RESULTADOS
    if (productosFiltrados.length === 0) {
        contenedorProductos.innerHTML = `
            <div class="no-products">
                <i class="fas fa-search"></i>
                <h3>No encontramos resultados</h3>
                <p>Prueba con otro nombre o cambia los filtros.</p>
            </div>
        `;
        return;
    }

    // GENERAR TARJETAS
    contenedorProductos.innerHTML = productosFiltrados.map(producto => {

        const nombre = escapar(producto.nombre);
        const marca = escapar(producto.marca);
        const descripcion = escapar(producto.descripcion);
        const imagen = escapar(producto.imagen_url);

        // PRECIO CORREGIDO
        const precio = convertirPrecio(producto.precio)
            .toLocaleString("en-US");

        const cantidad = Number(producto.cantidad ?? 0);
        const agotado = cantidad <= 0;

        const imagenFinal = imagen ||
            "https://placehold.co/400x400?text=Producto";

        const mensaje = encodeURIComponent(
            `Hola, estoy interesado en el ${producto.nombre}. ¿Está disponible?`
        );

        return `
            <article class="product-card">

                <div class="product-image">
                    <img
                        src="${imagenFinal}"
                        alt="${nombre}"
                        onerror="this.onerror=null;this.src='https://placehold.co/400x400?text=Sin+imagen';"
                    >
                </div>

                <div class="product-info">

                    <span class="product-brand">
                        ${marca}
                    </span>

                    <h3>${nombre}</h3>

                    <p>${descripcion}</p>

                    <div class="product-price">
                        RD$${precio}
                    </div>

                    <div style="
                        display: inline-block;
                        margin: 8px 0 12px;
                        padding: 6px 12px;
                        border-radius: 20px;
                        font-size: 13px;
                        font-weight: bold;
                        color: ${agotado ? '#b42318' : '#137a3a'};
                        background: ${agotado ? '#fee4e2' : '#dcfce7'};
                    ">
                        ${agotado ? "AGOTADO" : "DISPONIBLE"}
                    </div>

                    ${
                        agotado
                        ? `<button type="button" disabled style="
                            display: block;
                            width: 100%;
                            padding: 12px;
                            border: none;
                            border-radius: 8px;
                            background: #999;
                            color: white;
                            cursor: not-allowed;
                        ">
                            Producto agotado
                        </button>`
                        : `<a
                            href="https://wa.me/18092593527?text=${mensaje}"
                            target="_blank"
                            rel="noopener"
                            class="product-link">
                            Consultar por WhatsApp
                            <i class="fab fa-whatsapp"></i>
                        </a>`
                    }

                </div>
            </article>
        `;
    }).join("");
}

// BUSCADOR EN TIEMPO REAL
if (buscador) {
    buscador.addEventListener("input", mostrarProductos);
}

// FILTRO POR MARCA
if (filtroMarca) {
    filtroMarca.addEventListener("change", mostrarProductos);
}

// FILTRO POR DISPONIBILIDAD
if (filtroDisponibilidad) {
    filtroDisponibilidad.addEventListener("change", mostrarProductos);
}

// ORDENAR POR PRECIO
if (ordenarPrecio) {
    ordenarPrecio.addEventListener("change", mostrarProductos);
}

// RESTABLECER TODOS LOS FILTROS
if (botonLimpiar) {
    botonLimpiar.addEventListener("click", () => {

        if (buscador) buscador.value = "";
        if (filtroMarca) filtroMarca.value = "";
        if (filtroDisponibilidad) filtroDisponibilidad.value = "";
        if (ordenarPrecio) ordenarPrecio.value = "";

        mostrarProductos();
    });
}

// INICIAR CATÁLOGO
cargarProductos();
