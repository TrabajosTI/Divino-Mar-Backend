const checkRole = (allowedRoles = []) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ status: "error", msg: "Usuario no autenticado." });
    }

    // Extrae el rol soportando cadena ("ADMIN") u objeto ({ name: "ADMIN" })
    const userRole = typeof req.user.role === "object" ? req.user.role?.name : req.user.role;

    if (!userRole) {
      return res.status(403).json({ status: "error", msg: "Acceso denegado: El usuario no posee un rol asignado." });
    }

    // Convierte todo a mayúsculas y quita espacios para evitar fallos de coincidencias
    const normalizedUserRole = String(userRole).trim().toUpperCase();
    const normalizedAllowedRoles = allowedRoles.map((role) => String(role).trim().toUpperCase());

    if (!normalizedAllowedRoles.includes(normalizedUserRole)) {
      return res.status(403).json({ status: "error", msg: "Acceso denegado: Permisos insuficientes." });
    }

    next();
  };
};

module.exports = { checkRole };