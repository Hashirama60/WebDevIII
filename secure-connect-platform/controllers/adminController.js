const mongoose = require('mongoose');
const User = require('../models/User');
const Note = require('../models/Note');

/**
 * Lists all registered users without exposing password hashes (admin only).
 */
async function getAllUsers(req, res, next) {
  try {
    const users = await User.find().select('-password').sort({ createdAt: 1 });
    return res.status(200).json(users);
  } catch (err) {
    return next(err);
  }
}

/**
 * Lists all notes across all users with owner details (admin only).
 */
async function getAllNotes(req, res, next) {
  try {
    const notes = await Note.find()
      .populate('owner', 'username email role')
      .sort({ createdAt: -1 });
    return res.status(200).json(notes);
  } catch (err) {
    return next(err);
  }
}

/**
 * Updates a user's RBAC role ('user' or 'admin') (admin only).
 */
async function updateUserRole(req, res, next) {
  try {
    const { id } = req.params;
    const { role } = req.body;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: 'Invalid user ID' });
    }
    if (!['user', 'admin'].includes(role)) {
      return res.status(400).json({ message: "Role must be 'user' or 'admin'" });
    }

    const user = await User.findByIdAndUpdate(
      id,
      { role },
      { new: true, runValidators: true }
    ).select('-password');

    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    return res.status(200).json(user);
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  getAllUsers,
  getAllNotes,
  updateUserRole,
};
