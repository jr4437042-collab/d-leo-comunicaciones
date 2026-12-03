
const ADMIN_ID = "b1d7f99a-f2aa-48dc-a86d-3f666e53130c";
const BUCKET = "productos";

const loginSection = document.getElementById("loginSection");
const adminPanel = document.getElementById("adminPanel");
const loginForm = document.getElementById("loginForm");
const productForm = document.getElementById("productForm");

const loginMessage = document.getElementById("loginMessage");
const formMessage = document.getElementById("formMessage");
const productsList = document.getElementById("productsList");

let currentSession = null;

function showMessage(element, message, color = "#d94343") {
    element.textContent = message;
    element.style.color = color;
}

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[char]);
}

// CONVERTIR PRECIO CORRECTAMENTE
function convertirPrecio(valor) {
    const limpio = String(valor ?? "")
        .replace(/[,\s]/g, "")
        .trim();

    if (limpio === "") {
        return NaN;
    }

    return Number(limpio);
}

// COMPROBAR SESIÓN
async function checkSession() {
    const { data, error } = await supabaseClient.auth.getSession();

    if (error) {
        showMessage(loginMessage, error.message);
        return;
    }

    const session = data.session;

    if (!session) {
        showLogin();
        return;
    }

    if (session.user.id !== ADMIN_ID) {
        await supabaseClient.auth.signOut();
        showLogin();
        showMessage(loginMessage, "Esta cuenta no tiene acceso al panel.");
        return;
    }

    currentSession = session;
    showAdmin();
}

// MOSTRAR LOGIN
function showLogin() {
    loginSection.classList.remove("hidden");
    adminPanel.classList.add("hidden");
}

// MOSTRAR PANEL
async function showAdmin() {
    loginSection.classList.add("hidden");
    adminPanel.classList.remove("hidden");
    await loadProducts();
}

// INICIAR SESIÓN
loginForm.addEventListener("submit", async event => {
    event.preventDefault();

    const email = document.getElementById("email").value.trim();
    const password = document.getElementById("password").value;
    const button = document.getElementById("loginButton");

    button.disabled = true;
    button.textContent = "Ingresando...";

    const { data, error } = await supabaseClient.auth.signInWithPassword({
        email,
        password
    });

    button.disabled = false;
    button.textContent = "Iniciar sesión";

    if (error) {
        showMessage(loginMessage, "Error: " + error.message);
        return;
    }

    if (data.user.id !== ADMIN_ID) {
        await supabaseClient.auth.signOut();
        showMessage(loginMessage, "Esta cuenta no está autorizada.");
        return;
    }

    currentSession = data.session;
    loginForm.reset();
    showMessage(loginMessage, "");
    await showAdmin();
});

// CERRAR SESIÓN
document.getElementById("logoutButton").addEventListener("click", async () => {
    await supabaseClient.auth.signOut();
    currentSession = null;
    showLogin();
});

// SUBIR IMAGEN
async function uploadImage(file) {
    if (!file) return null;

    if (!file.type.startsWith("image/")) {
        throw new Error("Selecciona una imagen válida.");
    }

    if (file.size > 5 * 1024 * 1024) {
        throw new Error("La imagen no puede superar los 5 MB.");
    }

    const extension = file.name.split(".").pop().toLowerCase();
    const fileName = `${crypto.randomUUID()}.${extension}`;

    const { error } = await supabaseClient.storage
        .from(BUCKET)
        .upload(fileName, file, {
            contentType: file.type,
            upsert: false
        });

    if (error) throw error;

    const { data } = supabaseClient.storage
        .from(BUCKET)
        .getPublicUrl(fileName);

    return data.publicUrl;
}

// GUARDAR O ACTUALIZAR PRODUCTO
productForm.addEventListener("submit", async event => {
    event.preventDefault();

    const saveButton = document.getElementById("saveButton");
    const productId = document.getElementById("productId").value;
    const file = document.getElementById("image").files[0];

    saveButton.disabled = true;
    saveButton.textContent = "Guardando...";

    try {
        if (!currentSession || currentSession.user.id !== ADMIN_ID) {
            throw new Error("Debes iniciar sesión como administrador.");
        }

        // LEER Y CONVERTIR EL PRECIO
        const precioTexto = document.getElementById("price").value;
        const precioConvertido = convertirPrecio(precioTexto);

        const product = {
            nombre: document.getElementById("name").value.trim(),
            marca: document.getElementById("brand").value.trim(),
            precio: precioConvertido,
            cantidad: Number(document.getElementById("quantity").value),
            descripcion: document.getElementById("description").value.trim()
        };

        if (
            !product.nombre ||
            !product.marca ||
            !Number.isFinite(product.precio) ||
            product.precio < 0 ||
            !Number.isInteger(product.cantidad) ||
            product.cantidad < 0
        ) {
            throw new Error("Revisa el nombre, marca, precio y cantidad.");
        }

        if (file) {
            product.imagen_url = await uploadImage(file);
        }

        if (productId) {
            const { error } = await supabaseClient
                .from("productos")
                .update(product)
                .eq("id", productId);

            if (error) throw error;

            showMessage(formMessage, "Producto actualizado correctamente.", "#159447");
        } else {
            if (!product.imagen_url) {
                product.imagen_url = null;
            }

            const { error } = await supabaseClient
                .from("productos")
                .insert(product);

            if (error) throw error;

            showMessage(formMessage, "Producto agregado correctamente.", "#159447");
        }

        resetForm();
        await loadProducts();

    } catch (error) {
        showMessage(formMessage, error.message);
    } finally {
        saveButton.disabled = false;
        saveButton.innerHTML = '<i class="fas fa-plus"></i> Guardar producto';
    }
});

// CARGAR INVENTARIO
async function loadProducts() {
    productsList.textContent = "Cargando productos...";

    const { data, error } = await supabaseClient
        .from("productos")
        .select("*")
        .order("id", { ascending: false });

    if (error) {
        productsList.textContent = "No se pudieron cargar los productos: " + error.message;
        return;
    }

    document.getElementById("totalProducts").textContent = data.length;

    const totalStock = data.reduce(
        (total, product) => total + Number(product.cantidad || 0),
        0
    );

    document.getElementById("totalStock").textContent = totalStock;

    if (data.length === 0) {
        productsList.textContent = "Todavía no hay celulares registrados.";
        return;
    }

    productsList.innerHTML = data.map(product => {
        const stock = Number(product.cantidad || 0);
        const agotado = stock === 0;

        return `
            <article class="product-card">
                ${
                    product.imagen_url
                    ? `<img src="${escapeHTML(product.imagen_url)}" alt="${escapeHTML(product.nombre)}">`
                    : `<div class="no-image">Sin fotografía</div>`
                }

                <h3>${escapeHTML(product.nombre)}</h3>
                <p>Marca: ${escapeHTML(product.marca)}</p>

                <p class="product-price">
                    RD$${Number(product.precio).toLocaleString("es-DO")}
                </p>

                <p>Existencias: <strong>${stock}</strong></p>

                <p style="
                    color: ${agotado ? '#d94343' : '#159447'};
                    font-weight: bold;
                ">
                    ${agotado ? "AGOTADO" : "DISPONIBLE"}
                </p>

                <p>${escapeHTML(product.descripcion)}</p>

                <div class="card-actions">
                    <button class="edit-button" data-action="edit" data-id="${escapeHTML(product.id)}">
                        <i class="fas fa-pen"></i> Editar
                    </button>

                    <button class="delete-button" data-action="delete" data-id="${escapeHTML(product.id)}">
                        <i class="fas fa-trash"></i> Eliminar
                    </button>
                </div>
            </article>
        `;
    }).join("");

    productsList.querySelectorAll("button[data-action]").forEach(button => {
        button.addEventListener("click", () => {
            const product = data.find(item =>
                String(item.id) === button.dataset.id
            );

            if (!product) return;

            if (button.dataset.action === "edit") {
                editProduct(product);
            } else {
                deleteProduct(product);
            }
        });
    });
}

// EDITAR PRODUCTO
function editProduct(product) {
    document.getElementById("productId").value = product.id;
    document.getElementById("name").value = product.nombre || "";
    document.getElementById("brand").value = product.marca || "";
    document.getElementById("price").value = product.precio;
    document.getElementById("quantity").value = product.cantidad;
    document.getElementById("description").value = product.descripcion || "";

    document.getElementById("formTitle").textContent = "Editar celular";
    document.getElementById("saveButton").innerHTML =
        '<i class="fas fa-save"></i> Actualizar producto';

    document.getElementById("cancelEdit").classList.remove("hidden");

    showMessage(formMessage, "Puedes modificar los datos del celular.", "#087cf0");

    document.getElementById("dashboard").scrollIntoView({
        behavior: "smooth"
    });
}

// ELIMINAR PRODUCTO
async function deleteProduct(product) {
    const confirmation = confirm(
        `¿Seguro que deseas eliminar ${product.nombre}?`
    );

    if (!confirmation) return;

    const { error } = await supabaseClient
        .from("productos")
        .delete()
        .eq("id", product.id);

    if (error) {
        alert("No se pudo eliminar: " + error.message);
        return;
    }

    alert("Producto eliminado correctamente.");
    await loadProducts();
}

// REINICIAR FORMULARIO
function resetForm() {
    productForm.reset();

    document.getElementById("productId").value = "";
    document.getElementById("quantity").value = 0;
    document.getElementById("formTitle").textContent = "Agregar nuevo celular";
    document.getElementById("saveButton").innerHTML =
        '<i class="fas fa-plus"></i> Guardar producto';

    document.getElementById("cancelEdit").classList.add("hidden");

    showMessage(formMessage, "");
}

// CANCELAR EDICIÓN
document.getElementById("cancelEdit").addEventListener("click", resetForm);

// ACTUALIZAR INVENTARIO
document.getElementById("refreshButton").addEventListener("click", loadProducts);

// INICIAR
checkSession();
