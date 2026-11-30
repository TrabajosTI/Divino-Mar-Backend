require("dotenv").config();
const express = require("express");
const cors = require("cors");
const path = require("path");
const fs = require("fs");

const app = express();
const API_VERSION = process.env.API_VERSION || "v1";

// 1. Ruta absoluta unificada para archivos multimedia
const UPLOADS_DIR = path.join(process.cwd(), "uploads");

const uploadDirs = ["avatars", "dishes", "restaurant", "promos"];
uploadDirs.forEach((folder) => {
  const dirPath = path.join(UPLOADS_DIR, folder);
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true });
  }
});

// 2. Middlewares Globales
app.use(cors({ origin: true, credentials: true }));
app.use(express.json({ limit: "50mb" }));
app.use(express.urlencoded({ extended: true, limit: "50mb" }));

// 3. Servidor de Archivos Estáticos
app.use("/uploads", express.static(UPLOADS_DIR));

// 4. Ruta Healthcheck
app.get(`/api/${API_VERSION}/health`, (req, res) => {
  res.status(200).json({
    status: "ok",
    message: "API Servidor Divino Mar funcionando correctamente 🌊🍽️",
    timestamp: new Date().toISOString()
  });
});

// 5. Carga Dinámica de Rutas
const routes = [
  { path: "/auth", file: "auth.routes" },
  { path: "/users", file: "user.routes" },
  { path: "/menu", file: "menu.routes" },
  { path: "/tables", file: "table.routes" },
  { path: "/bookings", file: "booking.routes" },
  { path: "/sales", file: "sale.routes" },
  { path: "/reports", file: "report.routes" }
];

routes.forEach((route) => {
  try {
    let targetFile = null;
    const pathsToTest = [
      path.join(__dirname, "src", "routes", `${route.file}.js`),
      path.join(__dirname, "routes", `${route.file}.js`),
      path.join(process.cwd(), "src", "routes", `${route.file}.js`),
      path.join(process.cwd(), "routes", `${route.file}.js`)
    ];

    for (const testPath of pathsToTest) {
      if (fs.existsSync(testPath)) {
        targetFile = testPath;
        break;
      }
    }

    if (targetFile) {
      const routerModule = require(targetFile);
      app.use(`/api/${API_VERSION}${route.path}`, routerModule);
    } else {
      console.warn(`⚠️ Ruta pendiente por crear: ${route.path}`);
    }
  } catch (error) {
    console.error(`🔥 Error sintáctico o de importación en ${route.file}:`, error.message);
  }
});

// 6. Manejo de rutas no encontradas (404)
app.use((req, res) => {
  res.status(404).json({
    status: "error",
    msg: `La ruta '${req.originalUrl}' no existe en el servidor.`
  });
});

// 7. Manejo global de errores (500)
app.use((err, req, res, next) => {
  console.error("🔥 Error interno: ", err.stack || err);
  res.status(500).json({
    status: "error",
    msg: "Ocurrió un error interno en el servidor Divino Mar."
  });
});

module.exports = app;