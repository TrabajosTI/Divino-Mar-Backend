import { useState, useEffect, useRef } from "react";
import { getMenuRequest, createMenuItemRequest, deleteMenuItemRequest } from "../../api/menu.api";

export default function ManageMenu() {
  const [menu, setMenu] = useState([]);
  const [form, setForm] = useState({ name: "", description: "", price: "", category: "BUFFET_FRIO" });
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState(null);
  const [reload, setReload] = useState(false);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const fileInputRef = useRef(null);

  const API_BASE_URL = import.meta.env.VITE_API_URL 
    ? import.meta.env.VITE_API_URL.replace(/\/api\/v1\/?$/, "") 
    : "http://localhost:3977";

  const refreshMenu = () => setReload((prev) => !prev);

  useEffect(() => {
    const loadMenu = async () => {
      try {
        setLoading(true);
        const res = await getMenuRequest();
        const responseData = res?.data;

        let menuList = [];
        if (Array.isArray(responseData)) {
          menuList = responseData;
        } else if (Array.isArray(responseData?.items)) {
          menuList = responseData.items;
        } else if (Array.isArray(responseData?.data)) {
          menuList = responseData.data;
        }

        setMenu(menuList);
      } catch (error) {
        console.error("Error al cargar el menú:", error);
        setMenu([]);
      } finally {
        setLoading(false);
      }
    };
    loadMenu();
  }, [reload]);

  const handleImageChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      setImageFile(file);
      setImagePreview(URL.createObjectURL(file));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      setSubmitting(true);

      const formData = new FormData();
      formData.append("title", form.name);
      formData.append("description", form.description);
      formData.append("price", form.price);
      formData.append("category", form.category);
      formData.append("folder", "dishes");

      if (imageFile) {
        formData.append("image", imageFile);
      }

      await createMenuItemRequest(formData);

      setForm({ name: "", description: "", price: "", category: "BUFFET_FRIO" });
      setImageFile(null);
      setImagePreview(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
      
      refreshMenu();
    } catch (error) {
      console.error("Error al guardar el platillo:", error);
      const msg = error.response?.data?.msg || error.response?.data?.message || "Error al procesar la solicitud";
      alert(`Error al guardar: ${msg}`);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id) => {
    if (confirm("¿Deseas eliminar este plato de la carta?")) {
      try {
        await deleteMenuItemRequest(id);
        refreshMenu();
      } catch (error) {
        console.error("Error al eliminar el platillo:", error);
      }
    }
  };

  const getFormattedImageUrl = (rawImg) => {
    if (!rawImg) return "https://placehold.co/400x250/e3dec3/044d42?text=Divino+Mar";

    const cleanBase = API_BASE_URL.replace(/\/$/, "");
    const normalizedImg = rawImg.replace(/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?/, cleanBase);

    if (normalizedImg.startsWith("http://") || normalizedImg.startsWith("https://")) {
      return normalizedImg;
    }

    const cleanPath = normalizedImg.startsWith("/") ? normalizedImg : `/${normalizedImg}`;
    return encodeURI(`${cleanBase}${cleanPath}`);
  };

  return (
    <div className="w-full max-w-6xl mx-auto space-y-8 pb-10">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b-2 border-slate-300 pb-5">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black text-[#064E3B] tracking-tight">
            Gestión de Carta & Menú
          </h1>
          <p className="text-xs sm:text-sm text-slate-700 font-bold mt-0.5">
            Agrega nuevos platillos, sube imágenes y mantén actualizada la oferta gastronómica.
          </p>
        </div>
        <div className="bg-white border-2 border-[#064E3B] px-4 py-2 rounded-2xl flex items-center gap-3 self-start sm:self-auto shadow-sm">
          <span className="text-xl">🍽️</span>
          <div>
            <p className="text-[10px] font-black uppercase text-slate-600 tracking-wider">Total en carta</p>
            <p className="text-base font-black text-[#064E3B]">{menu.length} Platillos</p>
          </div>
        </div>
      </div>

      <div className="bg-white border-2 border-slate-300 rounded-3xl shadow-xl overflow-hidden">
        <div className="bg-[#064E3B] px-6 py-4 flex items-center justify-between text-white">
          <div className="flex items-center gap-2.5">
            <svg className="w-5 h-5 text-emerald-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v3m0 0v3m0-3h3m-3 0H9m12 0a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <h2 className="font-bold text-sm tracking-wide">Registrar Nuevo Platillo</h2>
          </div>
          <span className="text-[11px] font-bold text-emerald-100 bg-white/20 px-3 py-1 rounded-full border border-white/20">
            Paso 1 de 1
          </span>
        </div>

        <form onSubmit={handleSubmit} className="p-6 sm:p-8 space-y-6 bg-white">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            <div className="space-y-1.5">
              <label className="block text-[11px] font-black uppercase text-slate-900 tracking-wider">
                Nombre del Platillo <span className="text-rose-600">*</span>
              </label>
              <input
                type="text"
                placeholder="Ej. Cebiche Mixto Especial"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                required
                className="w-full bg-slate-50 border-2 border-slate-400 px-4 py-3 rounded-xl text-slate-900 text-xs font-bold focus:outline-none focus:bg-white focus:border-[#064E3B] focus:ring-4 focus:ring-[#064E3B]/10 transition shadow-inner"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-[11px] font-black uppercase text-slate-900 tracking-wider">
                Precio de Venta (S/) <span className="text-rose-600">*</span>
              </label>
              <div className="relative">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-xs font-black text-slate-600">S/</span>
                <input
                  type="number"
                  step="0.10"
                  placeholder="00.00"
                  value={form.price}
                  onChange={(e) => setForm({ ...form, price: e.target.value })}
                  required
                  className="w-full bg-slate-50 border-2 border-slate-400 pl-10 pr-4 py-3 rounded-xl text-slate-900 text-xs font-black focus:outline-none focus:bg-white focus:border-[#064E3B] focus:ring-4 focus:ring-[#064E3B]/10 transition shadow-inner"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-[11px] font-black uppercase text-slate-900 tracking-wider">
                Categoría en Carta <span className="text-rose-600">*</span>
              </label>
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className="w-full bg-slate-50 border-2 border-slate-400 px-4 py-3 rounded-xl text-slate-900 text-xs font-bold focus:outline-none focus:bg-white focus:border-[#064E3B] focus:ring-4 focus:ring-[#064E3B]/10 transition cursor-pointer shadow-inner"
              >
                <option value="BUFFET_FRIO">🥗 BUFFET FRÍO</option>
                <option value="BUFFET_CALIENTE">🍲 BUFFET CALIENTE</option>
                <option value="MARISCOS">🦐 MARISCOS</option>
                <option value="POSTRES">🍰 POSTRES</option>
                <option value="LICORES">🍸 LICORES</option>
                <option value="BEBIDAS">🍹 BEBIDAS</option>
                <option value="PROMOS_COMBOS">🏷️ PROMOS & COMBOS</option>
              </select>
            </div>

            <div className="sm:col-span-2 lg:col-span-3 space-y-1.5">
              <label className="block text-[11px] font-black uppercase text-slate-900 tracking-wider">
                Imagen del Platillo
              </label>
              <div className="flex flex-col sm:flex-row items-center gap-4 p-4 bg-slate-50 border-2 border-dashed border-slate-400 rounded-2xl">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleImageChange}
                  className="block w-full text-xs text-slate-700 file:mr-4 file:py-2.5 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-black file:bg-[#064E3B] file:text-white hover:file:bg-[#04392b] cursor-pointer"
                />
                {imagePreview && (
                  <div className="relative w-20 h-20 shrink-0 rounded-xl overflow-hidden border-2 border-[#064E3B]">
                    <img src={imagePreview} alt="Fondo preview" className="absolute inset-0 w-full h-full object-cover blur-md brightness-75 scale-110" />
                    <img src={imagePreview} alt="Vista previa" className="relative z-10 w-full h-full object-contain" />
                  </div>
                )}
              </div>
            </div>

            <div className="sm:col-span-2 lg:col-span-3 space-y-1.5">
              <label className="block text-[11px] font-black uppercase text-slate-900 tracking-wider">
                Descripción & Detalle de Ingredientes <span className="text-rose-600">*</span>
              </label>
              <textarea
                placeholder="Describe los ingredientes clave o la presentación del platillo..."
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                required
                className="w-full bg-slate-50 border-2 border-slate-400 p-4 rounded-xl text-slate-900 text-xs font-semibold focus:outline-none focus:bg-white focus:border-[#064E3B] focus:ring-4 focus:ring-[#064E3B]/10 transition resize-none shadow-inner"
                rows={3}
              />
            </div>
          </div>

          <div className="pt-4 border-t-2 border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-4">
            <p className="text-[11px] text-slate-700 font-bold">
- Los platillos e imágenes guardados se visualizarán inmediatamente en la carta del cliente.
            </p>
            <button
              type="submit"
              disabled={submitting}
              className="w-full sm:w-auto bg-[#064E3B] hover:bg-[#04392b] disabled:opacity-50 text-white font-black px-8 py-3 rounded-xl text-xs transition-all shadow-md hover:shadow-lg active:scale-95 cursor-pointer flex items-center justify-center gap-2"
            >
              {submitting ? "Guardando..." : "Guardar Platillo"}
            </button>
          </div>
        </form>
      </div>

      <div className="space-y-4">
        <h2 className="text-xs font-black text-slate-900 uppercase tracking-wider flex items-center gap-2">
          <span>Platillos Activos</span>
          <span className="bg-[#064E3B] text-white text-[10px] px-2.5 py-0.5 rounded-full font-black">
            {menu.length}
          </span>
        </h2>

        {loading ? (
          <div className="bg-white border-2 border-slate-300 p-12 rounded-3xl text-center shadow-sm">
            <p className="text-slate-800 text-xs font-extrabold animate-pulse">Cargando la carta del restaurante...</p>
          </div>
        ) : menu.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {menu.map((item) => {
              const rawImg = item?.imageUrl || item?.image;
              const imgSrc = getFormattedImageUrl(rawImg);

              return (
                <div
                  key={item._id || item.id}
                  className="bg-white border-2 border-slate-300 rounded-3xl shadow-md hover:border-[#064E3B] transition-all flex flex-col justify-between overflow-hidden group"
                >
                  <div className="h-48 w-full overflow-hidden relative flex items-center justify-center bg-slate-900">
                    {/* Imagen de Fondo Desenfundada */}
                    <img
                      src={imgSrc}
                      alt=""
                      aria-hidden="true"
                      className="absolute inset-0 w-full h-full object-cover blur-xl opacity-60 scale-125"
                    />
                    
                    {/* Imagen Principal Nítida */}
                    <img
                      src={imgSrc}
                      alt={item.title || item.name}
                      className="relative z-10 w-full h-full object-contain group-hover:scale-105 transition duration-300"
                      onError={(e) => {
                        e.target.onerror = null;
                        e.target.src = "https://placehold.co/400x250/e3dec3/044d42?text=Divino+Mar";
                      }}
                    />
                    <span className="absolute top-3 left-3 z-20 text-[10px] font-black px-2.5 py-1 rounded-lg bg-[#064E3B] text-white uppercase tracking-wider shadow">
                      {item.category ? item.category.replace(/_/g, " ") : "GENERAL"}
                    </span>
                  </div>

                  <div className="p-5 space-y-2 flex-1 flex flex-col justify-between">
                    <div className="space-y-2">
                      <div className="flex justify-between items-start gap-2">
                        <h3 className="font-black text-slate-900 text-sm group-hover:text-[#064E3B] transition">
                          {item.title || item.name}
                        </h3>
                        <span className="text-base font-black text-[#064E3B] whitespace-nowrap">
                          S/ {parseFloat(item.price || 0).toFixed(2)}
                        </span>
                      </div>

                      <p className="text-xs text-slate-700 line-clamp-2 leading-relaxed font-bold">
                        {item.description || "Sin descripción disponible."}
                      </p>
                    </div>

                    <div className="pt-3 border-t-2 border-slate-100 flex justify-end">
                      <button
                        onClick={() => handleDelete(item._id || item.id)}
                        className="text-rose-700 hover:bg-rose-50 hover:border-rose-400 px-3.5 py-1.5 rounded-xl transition text-xs font-black border-2 border-rose-300 cursor-pointer flex items-center gap-1.5"
                      >
                        Eliminar
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="bg-white border-2 border-dashed border-slate-400 p-12 rounded-3xl text-center space-y-3 shadow-sm">
            <span className="text-4xl">📋</span>
            <p className="text-slate-900 text-sm font-black">No hay platillos registrados aún.</p>
            <p className="text-slate-700 text-xs font-bold max-w-sm mx-auto">
              Utiliza el formulario de arriba para agregar el primer ítem al menú.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}