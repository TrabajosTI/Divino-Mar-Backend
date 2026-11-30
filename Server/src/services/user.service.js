const User = require("../models/User");
const bcrypt = require("bcryptjs");

/**
 * @returns {Promise<Array>}
 */
const getAllUsers = async () => {
  const users = await User.find({}, "-password");
  return users;
};

/**
 * @param {string} id
 * @returns {Promise<Object|null>}
 */
const getUserById = async (id) => {
  const user = await User.findById(id, "-password");
  return user;
};

/**
 * @param {Object} userData
 * @returns {Promise<Object>}
 */
const createUser = async (userData) => {
  const existingUser = await User.findOne({ email: userData.email.toLowerCase() });
  if (existingUser) {
    throw new Error("El correo ya está registrado.");
  }

  const salt = await bcrypt.genSalt(10);
  const hashedPassword = await bcrypt.hash(userData.password, salt);

  const newUser = new User({
    ...userData,
    email: userData.email.toLowerCase(),
    password: hashedPassword
  });

  const savedUser = await newUser.save();
  const userObj = savedUser.toObject();
  delete userObj.password;
  return userObj;
};

/**
 * @param {string} id
 * @param {Object} updateData
 * @returns {Promise<Object|null>}
 */
const updateUser = async (id, updateData) => {
  if (updateData.password) {
    const salt = await bcrypt.genSalt(10);
    updateData.password = await bcrypt.hash(updateData.password, salt);
  }

  if (updateData.email) {
    updateData.email = updateData.email.toLowerCase();
  }

  const updatedUser = await User.findByIdAndUpdate(id, updateData, {
    new: true,
    select: "-password"
  });
  return updatedUser;
};

/**
 * @param {string} id
 * @returns {Promise<Object|null>}
 */
const deleteUser = async (id) => {
  const deletedUser = await User.findByIdAndDelete(id);
  return deletedUser;
};

module.exports = {
  getAllUsers,
  getUserById,
  createUser,
  updateUser,
  deleteUser
};