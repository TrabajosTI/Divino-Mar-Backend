const formatCurrency = (amount) => {
  return new Intl.NumberFormat("es-PE", { style: "currency", currency: "PEN" }).format(amount);
};

const formatDate = (date) => {
  return new Date(date).toLocaleDateString("es-PE", { day: "2-digit", month: "2-digit", year: "numeric" });
};

module.exports = { formatCurrency, formatDate };