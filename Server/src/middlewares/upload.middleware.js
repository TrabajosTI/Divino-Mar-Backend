const multer = require("multer");
const path = require("path");
const fs = require("fs");

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    // Al estar upload.js en la raíz de /Server, __dirname garantiza
    // apuntar a /Server/uploads independientemente de desde dónde ejecutes npm start
    const uploadsFolder = path.join(__dirname, "uploads", "dishes");

    // Garantizar que la carpeta exista físicamente
    if (!fs.existsSync(uploadsFolder)) {
      fs.mkdirSync(uploadsFolder, { recursive: true });
    }

    cb(null, uploadsFolder);
  },
  filename: (req, file, cb) => {
    // 1. Limpiar el nombre original (eliminar tildes, espacios y caracteres especiales)
    const cleanOriginalName = file.originalname
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "") // Remueve tildes
      .replace(/[^a-zA-Z0-9.]/g, "-");  // Convierte espacios y caracteres a guiones

    // 2. Generar sufijo único
    const uniqueSuffix = Date.now() + "-" + Math.round(Math.random() * 1e9);
    
    // Ejemplo de resultado: dish-171829381-Chicharron-de-Calamar.png
    cb(null, `dish-${uniqueSuffix}-${cleanOriginalName}`);
  }
});

const upload = multer({ 
  storage,
  limits: { fileSize: 10 * 1024 * 1024 } // Límite de 10MB por imagen
});

module.exports = upload;