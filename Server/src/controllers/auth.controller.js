const User = require("../models/User");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const logAudit = require("../utils/auditLogger");

const extractRoleName = (role) => {
  if (!role) return "CLIENT";
  if (typeof role === "object" && role.name) return role.name;
  return String(role);
};

const register = async (req, res) => {
  try {
    const { firstname, lastname, email, password, phone } = req.body;

    if (!firstname || !lastname || !email || !password) {
      return res.status(400).json({ 
        status: "error", 
        msg: "Por favor, completa todos los campos obligatorios." 
      });
    }

    const existingUser = await User.findOne({ email: email.toLowerCase() });
    if (existingUser) {
      return res.status(409).json({ 
        status: "error", 
        msg: "El correo electrónico ya se encuentra registrado." 
      });
    }

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    const user = new User({
      firstname,
      lastname,
      email: email.toLowerCase(),
      password: hashedPassword,
      phone: phone || "",
      role: "CLIENT",
      avatar: "/uploads/avatars/default.png",
      isLogged: false
    });
    
    await user.save();

    await logAudit("REGISTRO_USUARIO", `Nuevo usuario registrado: ${user.email}`, user.email);

    return res.status(201).json({ 
      status: "success", 
      msg: "Usuario registrado correctamente." 
    });
  } catch (error) {
    return res.status(500).json({ status: "error", msg: error.message });
  }
};

const login = async (req, res) => {
  try {
    const { email, password } = req.body;

    const user = await User.findOne({ email: email.toLowerCase() });
    if (!user) {
      return res.status(404).json({ status: "error", msg: "Credenciales incorrectas." });
    }

    const validPassword = await bcrypt.compare(password, user.password);
    if (!validPassword) {
      return res.status(400).json({ status: "error", msg: "Credenciales incorrectas." });
    }

    user.isLogged = true;
    await user.save();

    const roleName = extractRoleName(user.role);

    const token = jwt.sign(
      { id: user._id, _id: user._id, role: roleName, email: user.email },
      process.env.JWT_SECRET_KEY,
      { expiresIn: "24h" }
    );

    const refreshToken = jwt.sign(
      { id: user._id, _id: user._id },
      process.env.JWT_REFRESH_SECRET_KEY || process.env.JWT_SECRET_KEY,
      { expiresIn: "7d" }
    );

    await logAudit("INICIO_SESION", "Usuario inició sesión correctamente", user.email);

    return res.status(200).json({
      status: "success",
      token,
      refreshToken,
      user: {
        id: user._id,
        _id: user._id,
        firstname: user.firstname,
        lastname: user.lastname,
        email: user.email,
        phone: user.phone,
        role: roleName,
        avatar: user.avatar || "/uploads/avatars/default.png",
        isLogged: true
      }
    });
  } catch (error) {
    return res.status(500).json({ status: "error", msg: error.message });
  }
};

const logout = async (req, res) => {
  try {
    const userId = req.user?.id || req.user?._id;
    const userEmail = req.user?.email || "Usuario";

    if (userId) {
      await User.findByIdAndUpdate(userId, { isLogged: false });
    }

    await logAudit("CIERRE_SESION", "Usuario cerró sesión", userEmail);

    return res.status(200).json({ status: "success", msg: "Sesión cerrada correctamente." });
  } catch (error) {
    return res.status(500).json({ status: "error", msg: error.message });
  }
};

const refreshAccessToken = async (req, res) => {
  try {
    const { refreshToken } = req.body;
    if (!refreshToken) {
      return res.status(401).json({ status: "error", msg: "Token de refresco requerido." });
    }

    const secret = process.env.JWT_REFRESH_SECRET_KEY || process.env.JWT_SECRET_KEY;
    const decoded = jwt.verify(refreshToken, secret);

    const user = await User.findById(decoded.id || decoded._id);
    if (!user) {
      return res.status(404).json({ status: "error", msg: "Usuario no encontrado." });
    }

    const roleName = extractRoleName(user.role);

    const newToken = jwt.sign(
      { id: user._id, _id: user._id, role: roleName, email: user.email },
      process.env.JWT_SECRET_KEY,
      { expiresIn: "24h" }
    );

    return res.status(200).json({
      status: "success",
      token: newToken
    });
  } catch (error) {
    return res.status(401).json({ status: "error", msg: "Token de refresco inválido o expirado." });
  }
};

const getMe = async (req, res) => {
  try {
    const userId = req.user?.id || req.user?._id;
    if (!userId) {
      return res.status(401).json({ status: "error", msg: "Usuario no autenticado." });
    }

    const user = await User.findById(userId).select("-password");
    if (!user) {
      return res.status(404).json({ status: "error", msg: "Usuario no encontrado." });
    }

    if (!user.isLogged) {
      user.isLogged = true;
      await user.save();
    }

    const roleName = extractRoleName(user.role);

    return res.status(200).json({
      status: "success",
      user: {
        id: user._id,
        _id: user._id,
        firstname: user.firstname,
        lastname: user.lastname,
        email: user.email,
        phone: user.phone,
        role: roleName,
        avatar: user.avatar || "/uploads/avatars/default.png",
        isLogged: true
      }
    });
  } catch (error) {
    return res.status(500).json({ status: "error", msg: error.message });
  }
};

module.exports = { register, login, logout, refreshAccessToken, getMe };