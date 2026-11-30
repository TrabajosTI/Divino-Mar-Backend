const mongoose = require("mongoose");
const dotenv = require("dotenv");
const Table = require("../models/Table");
const User = require("../models/User");
const AuditLog = require("../models/AuditLog"); // 👈 1. Importar el modelo
const bcrypt = require("bcryptjs");

dotenv.config();

const seedData = async () => {
  try {
    await mongoose.connect(process.env.DB_URI);
    console.log("🌱 Poblando base de datos inicial...");

    // Limpiar colecciones anteriores
    await Table.deleteMany();
    await User.deleteMany();
    await AuditLog.deleteMany(); // 👈 2. Limpiar registros viejos

    // Crear Usuario Admin
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash("admin123", salt);

    const adminUser = await User.create({
      firstname: "Admin",
      lastname: "Divino Mar",
      email: "admin@divinomar.com",
      password: hashedPassword,
      role: "ADMIN",
      phone: "999888777"
    });

    // Crear Mesas
    const tables = [];
    for (let i = 1; i <= 12; i++) {
      tables.push({
        number: i,
        capacity: i % 2 === 0 ? 4 : 2,
        zone: i <= 6 ? "SALON_PRINCIPAL" : "TERRAZA_MAR",
        status: "DISPONIBLE",
        position: { x: (i % 4) * 100, y: Math.floor(i / 4) * 100 }
      });
    }
    await Table.insertMany(tables);

    // 👈 3. Crear Registros de Auditoría Iniciales
    await AuditLog.insertMany([
      {
        action: "SISTEMA_INICIADO",
        details: "Base de datos inicializada y restaurada por el script de seeding",
        user: adminUser.email
      },
      {
        action: "CREAR_USUARIO",
        details: "Usuario Administrador inicial creado con éxito",
        user: adminUser.email
      },
      {
        action: "CARGA_MESAS",
        details: "Se registraron 12 mesas en el mapa interactivo del restaurante",
        user: "Sistema"
      }
    ]);

    console.log("✅ Base de datos e historial de auditoría inicializados con éxito.");

    // Cierre limpio de conexión
    await mongoose.connection.close();
    process.exit(0);
  } catch (error) {
    console.error("❌ Error en seeding:", error);
    await mongoose.connection.close();
    process.exit(1);
  }
};

seedData();