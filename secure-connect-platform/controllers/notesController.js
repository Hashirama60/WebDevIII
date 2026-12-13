const mongoose = require('mongoose');
const Note = require('../models/Note');
const appEvents = require('../events/appEvents');

/**
 * Looks up a note by ID and enforces owner-or-admin access control.
 */
async function findAuthorizedNote(noteId, user) {
  if (!mongoose.Types.ObjectId.isValid(noteId)) {
    return { error: { status: 400, message: 'Invalid note ID' } };
  }

  const note = await Note.findById(noteId);
  if (!note) {
    return { error: { status: 404, message: 'Note not found' } };
  }

  const isOwner = note.owner.toString() === user.id;
  const isAdmin = user.role === 'admin';
  if (!isOwner && !isAdmin) {
    appEvents.emit('auth:unauthorized', {
      reason: `User ${user.id} attempted to access note ${noteId}`,
      path: `/api/notes/${noteId}`,
      method: 'NOTE_ACCESS',
    });
    return { error: { status: 403, message: 'Access denied: you do not own this note' } };
  }

  return { note };
}

/**
 * Creates a new note owned by the authenticated user.
 */
async function createNote(req, res, next) {
  try {
    const { title, content } = req.body;
    if (!title || !content) {
      return res.status(400).json({ message: 'Title and content are required' });
    }

    const note = await Note.create({
      title,
      content,
      owner: req.user.id,
    });

    appEvents.emit('note:created', {
      noteId: note._id.toString(),
      owner: req.user.id,
      username: req.user.username,
      title: note.title,
    });

    return res.status(201).json(note);
  } catch (err) {
    if (err.name === 'ValidationError') {
      return res.status(400).json({ message: err.message });
    }
    return next(err);
  }
}

/**
 * Lists notes belonging to the authenticated user (or all notes for admins with ?all=true).
 */
async function getNotes(req, res, next) {
  try {
    const filter =
      req.query.all === 'true' && req.user.role === 'admin' ? {} : { owner: req.user.id };

    const notes = await Note.find(filter).sort({ createdAt: 1 });
    return res.status(200).json(notes);
  } catch (err) {
    return next(err);
  }
}

/**
 * Fetches a single note by ID if owned by the caller (or admin).
 */
async function getNoteById(req, res, next) {
  try {
    const { note, error } = await findAuthorizedNote(req.params.id, req.user);
    if (error) return res.status(error.status).json({ message: error.message });
    return res.status(200).json(note);
  } catch (err) {
    return next(err);
  }
}

/**
 * Updates a note's title and/or content if owned by the caller (or admin).
 */
async function updateNote(req, res, next) {
  try {
    const { note, error } = await findAuthorizedNote(req.params.id, req.user);
    if (error) return res.status(error.status).json({ message: error.message });

    const { title, content } = req.body;
    if (title === undefined && content === undefined) {
      return res.status(400).json({ message: 'Provide title or content to update' });
    }

    if (title !== undefined) note.title = title;
    if (content !== undefined) note.content = content;
    await note.save();

    appEvents.emit('note:updated', {
      noteId: note._id.toString(),
      owner: note.owner.toString(),
      actor: req.user.id,
      title: note.title,
    });

    return res.status(200).json(note);
  } catch (err) {
    if (err.name === 'ValidationError') {
      return res.status(400).json({ message: err.message });
    }
    return next(err);
  }
}

/**
 * Deletes a note if owned by the caller (or admin).
 */
async function deleteNote(req, res, next) {
  try {
    const { note, error } = await findAuthorizedNote(req.params.id, req.user);
    if (error) return res.status(error.status).json({ message: error.message });

    await note.deleteOne();

    appEvents.emit('note:deleted', {
      noteId: note._id.toString(),
      owner: note.owner.toString(),
      actor: req.user.id,
    });

    return res.status(200).json({ message: 'Note deleted' });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  createNote,
  getNotes,
  getNoteById,
  updateNote,
  deleteNote,
};
