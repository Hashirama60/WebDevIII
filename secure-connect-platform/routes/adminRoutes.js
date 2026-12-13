const express = require('express');
const { getAllUsers, getAllNotes, updateUserRole } = require('../controllers/adminController');
const { authenticateToken, authorizeRoles } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(authenticateToken, authorizeRoles('admin'));

router.get('/users', getAllUsers);
router.get('/notes', getAllNotes);
router.patch('/users/:id/role', updateUserRole);

module.exports = router;
