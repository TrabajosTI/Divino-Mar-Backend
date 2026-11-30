import { useState, useEffect, useCallback } from "react";
import { getMenuRequest } from "../../api/menu.api";

export default function BuffetMenu() {
  const [menuItems, setMenuItems] = useState([]);
  const [activeCategory, setActiveCategory] = useState("TODOS");
  const [loading, setLoading] = useState(true);
  const [selectedItem, setSelectedItem] = useState(null);

  const API_BASE_URL = import.meta.env.VITE_API_URL 
    ? import.meta.env.VITE_API_URL.replace(/\/api\/v1\/?$/, "") 
    : "http://localhost:3977";

  const categories = [
    { id: "TODOS", label: "TODOS", icon: "✨" },
    { id: "BUFFET_FRIO", label: "BUFFET FRÍO", icon: "🥗" },
    { id: "BUFFET_CALIENTE", label: "BUFFET CALIENTE", icon: "🍲" },
    { id: "MARISCOS", label: "MARISCOS", icon: "🦐" },
    { id: "POSTRES", label: "POSTRES", icon: "🍰" },
    { id: "LICORES", label: "LICORES", icon: "🍸" },
    { id: "BEBIDAS", label: "BEBIDAS", icon: "🍹" },
    { id: "PROMOS_COMBOS", label: "PROMOS & COMBOS", icon: "🏷️" },
  ];

  const extractVisibleMenu = (responseData) => {
    let menuList = [];
    if (Array.isArray(responseData)) {
      menuList = responseData;
    } else if (Array.isArray(responseData?.items)) {
      menuList = responseData.items;
    } else if (Array.isArray(responseData?.data)) {
      menuList = responseData.data;
    }
    return menuList.filter((item) => item.available !== false);
  };

  // Refresco silencioso cuando se edita, agrega o elimina un plato desde ManageMenu
  const refreshMenuSilently = useCallback(async () => {
    try {
      const res = await getMenuRequest();
      const visibleItems = extractVisibleMenu(res?.data);
      setMenuItems(visibleItems);

      setSelectedItem((currentSelected) => {
        if (!currentSelected) return null;
        const currentId = currentSelected._id || currentSelected.id;
        return visibleItems.find((item) => (item._id || item.id) === currentId) || null;
      });
    } catch (error) {
      console.error("Error al actualizar la carta:", error);
    }
  }, []);

  useEffect(() => {
    let isMounted = true;

    const loadInitialMenu = async () => {
      try {
        const res = await getMenuRequest();
        if (!isMounted) return;
        setMenuItems(extractVisibleMenu(res?.data));
      } catch (error) {
        console.error("Error al obtener la carta:", error);
        if (isMounted) setMenuItems([]);
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    loadInitialMenu();

    // Escuchar cambios en tiempo real desde ManageMenu
    let channel = null;
    try {
      channel = new BroadcastChannel("divino_mar_menu");
      channel.onmessage = (event) => {
        if (event.data?.type === "MENU_UPDATED") {
          refreshMenuSilently();
        }
      };
    } catch {
      // Navegador sin soporte de BroadcastChannel
    }

    const handleStorageChange = (e) => {
      if (e.key === "divino_mar_menu_updated") {
        refreshMenuSilently();
      }
    };

    const handleFocus = () => {
      refreshMenuSilently();
    };

    window.addEventListener("storage", handleStorageChange);
    window.addEventListener("focus", handleFocus);

    return () => {
      isMounted = false;
      if (channel) channel.close();
      window.removeEventListener("storage", handleStorageChange);
      window.removeEventListener("focus", handleFocus);
    };
  }, [refreshMenuSilently]);

  const getFormattedImageUrl = (rawImg) => {
    if (!rawImg) return "https://placehold.co/400x250/e3dec3/044d42?text=Divino+Mar";

    const cleanBase = API_BASE_URL.replace(/\/$/, "");
    const normalizedImg = rawImg.replace(/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?/, cleanBase);

    if (normalizedImg.startsWith("http://") || normalizedImg.startsWith("https://")) {
      return encodeURI(normalizedImg);
    }

    const cleanPath = normalizedImg.startsWith("/") ? normalizedImg : `/${normalizedImg}`;
    return encodeURI(`${cleanBase}${cleanPath}`);
  };

  const filteredItems = activeCategory === "TODOS"
    ? menuItems
    : menuItems.filter((item) => {
        if (!item.category) return false;
        return item.category.toUpperCase() === activeCategory.toUpperCase();
      });

  return (
    <div className="min-h-screen bg-transparent py-6 px-4 sm:px-6 lg:px-8 font-sans">
      <div className="max-w-7xl mx-auto space-y-12">
        
        {/* Cabecera Principal */}
        <div className="text-center space-y-3 max-w-3xl mx-auto">
          <span className="text-xs font-black tracking-widest text-[#064E3B] uppercase bg-[#E6F4EA] px-4 py-1.5 rounded-full border border-[#064E3B]/20 shadow-sm">
            Nuestra Gastronomía
          </span>
          <h1 className="text-3xl sm:text-5xl font-black text-[#064E3B] tracking-tight">
            Carta & Especialidades
          </h1>
          <p className="text-sm sm:text-base text-slate-700 font-bold leading-relaxed">
            Explora nuestra variedad de platillos marinos, buffet criollo y refrescantes bebidas preparados con la mejor selección de ingredientes frescos.
          </p>
        </div>

        {/* Categorías */}
        <div className="flex items-center gap-2 overflow-x-auto pb-4 pt-2 no-scrollbar scroll-smooth justify-start md:justify-center">
          {categories.map((cat) => {
            const isActive = activeCategory === cat.id;
            return (
              <button
                key={cat.id}
                onClick={() => setActiveCategory(cat.id)}
                className={`whitespace-nowrap px-5 py-2.5 rounded-2xl font-black text-xs transition-all duration-200 cursor-pointer flex items-center gap-2 border-2 ${
                  isActive
                    ? "bg-[#064E3B] text-white border-[#064E3B] shadow-lg scale-105"
                    : "bg-white text-slate-700 border-slate-300 hover:border-[#064E3B] hover:text-[#064E3B]"
                }`}
              >
                <span>{cat.icon}</span>
                <span>{cat.label}</span>
              </button>
            );
          })}
        </div>

        {/* Cuadrícula de Platillos */}
        {loading ? (
          <div className="bg-white border-2 border-slate-300 rounded-3xl p-16 text-center max-w-md mx-auto shadow-sm">
            <div className="animate-spin text-4xl mb-3">🌊</div>
            <p className="text-slate-800 text-sm font-black">Cargando nuestra carta del día...</p>
          </div>
        ) : filteredItems.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {filteredItems.map((item) => {
              const rawImg = item?.imageUrl || item?.image;
              const imgSrc = getFormattedImageUrl(rawImg);

              return (
                <div
                  key={item._id || item.id}
                  className="bg-white border-2 border-slate-300 rounded-3xl overflow-hidden shadow-md hover:shadow-xl hover:border-[#064E3B] transition-all duration-300 flex flex-col justify-between group cursor-pointer"
                  onClick={() => setSelectedItem(item)}
                >
                  <div className="relative h-52 w-full overflow-hidden flex items-center justify-center bg-slate-900">
                    <img
                      src={imgSrc}
                      alt=""
                      aria-hidden="true"
                      className="absolute inset-0 w-full h-full object-cover blur-xl opacity-60 scale-125"
                    />

                    <img
                      src={imgSrc}
                      alt={item.title || item.name}
                      className="relative z-10 w-full h-full object-contain group-hover:scale-105 transition-transform duration-500"
                      onError={(e) => {
                        e.target.onerror = null;
                        e.target.src = "https://placehold.co/400x250/e3dec3/044d42?text=Divino+Mar";
                      }}
                    />

                    <span className="absolute top-3 right-3 z-20 bg-white/95 backdrop-blur-sm text-[#064E3B] text-sm font-black px-3 py-1 rounded-xl shadow-md border border-slate-200">
                      S/ {parseFloat(item.price || 0).toFixed(2)}
                    </span>
                  </div>

                  <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                    <div className="space-y-2">
                      <h3 className="text-base font-black text-slate-900 group-hover:text-[#064E3B] transition-colors leading-snug">
                        {item.title || item.name}
                      </h3>
                      <p className="text-xs text-slate-700 font-bold leading-relaxed line-clamp-3">
                        {item.description || "Deliciosa opción preparada con la receta especial de la casa."}
                      </p>
                    </div>

                    <div className="pt-3 border-t-2 border-slate-100 flex items-center justify-between">
                      <span className="text-[10px] font-black uppercase text-slate-700 bg-slate-100 px-2.5 py-1 rounded-lg">
                        {item.category ? item.category.replace(/_/g, " ") : "GENERAL"}
                      </span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedItem(item);
                        }}
                        className="text-xs text-[#064E3B] hover:text-[#04392b] font-extrabold flex items-center gap-1 transition-colors"
                      >
                        Ver detalle <span>→</span>
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="bg-white border-2 border-dashed border-slate-300 rounded-3xl p-12 text-center max-w-lg mx-auto space-y-3">
            <span className="text-4xl">🍽️</span>
            <h3 className="text-base font-black text-slate-900">No hay platos disponibles en esta categoría</h3>
            <p className="text-xs text-slate-700 font-bold">
              Selecciona otra categoría o vuelve más tarde para conocer las novedades.
            </p>
          </div>
        )}

      </div>

      {/* MODAL DE DETALLE DEL PLATILLO */}
      {selectedItem && (
        <div 
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in"
          onClick={() => setSelectedItem(null)}
        >
          <div 
            className="bg-white rounded-3xl border-2 border-slate-300 max-w-lg w-full overflow-hidden shadow-2xl relative space-y-0"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Botón Cerrar */}
            <button
              onClick={() => setSelectedItem(null)}
              className="absolute top-4 right-4 z-30 bg-white/80 hover:bg-white text-slate-800 w-9 h-9 rounded-full font-black flex items-center justify-center border border-slate-200 shadow-md transition-all cursor-pointer"
            >
              ✕
            </button>

            {/* Imagen del Modal */}
            <div className="relative h-64 w-full bg-slate-900 flex items-center justify-center overflow-hidden">
              <img
                src={getFormattedImageUrl(selectedItem?.imageUrl || selectedItem?.image)}
                alt=""
                aria-hidden="true"
                className="absolute inset-0 w-full h-full object-cover blur-xl opacity-60 scale-125"
              />
              <img
                src={getFormattedImageUrl(selectedItem?.imageUrl || selectedItem?.image)}
                alt={selectedItem.title || selectedItem.name}
                className="relative z-10 w-full h-full object-contain"
                onError={(e) => {
                  e.target.onerror = null;
                  e.target.src = "https://placehold.co/400x250/e3dec3/044d42?text=Divino+Mar";
                }}
              />
            </div>

            {/* Detalles del Modal */}
            <div className="p-6 space-y-4">
              <div className="flex justify-between items-start gap-4">
                <div>
                  <span className="text-[10px] font-black uppercase tracking-wider text-[#064E3B] bg-[#E6F4EA] px-2.5 py-1 rounded-lg border border-[#064E3B]/20">
                    {selectedItem.category ? selectedItem.category.replace(/_/g, " ") : "GENERAL"}
                  </span>
                  <h2 className="text-xl font-black text-slate-900 mt-2">
                    {selectedItem.title || selectedItem.name}
                  </h2>
                </div>
                <span className="text-xl font-black text-[#064E3B] whitespace-nowrap bg-slate-50 px-3 py-1.5 rounded-2xl border border-slate-200">
                  S/ {parseFloat(selectedItem.price || 0).toFixed(2)}
                </span>
              </div>

              <div className="space-y-1">
                <h4 className="text-xs font-black text-slate-500 uppercase tracking-wider">
                  Descripción & Ingredientes
                </h4>
                <p className="text-sm text-slate-700 font-semibold leading-relaxed">
                  {selectedItem.description || "Deliciosa opción preparada con la receta especial de la casa."}
                </p>
              </div>

              <div className="pt-4 border-t border-slate-100 flex justify-end">
                <button
                  onClick={() => setSelectedItem(null)}
                  className="bg-[#064E3B] hover:bg-[#04392b] text-white font-black px-6 py-2.5 rounded-xl text-xs transition-all shadow-md cursor-pointer"
                >
                  Cerrar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}