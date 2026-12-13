const express = require('express');
const {
  listConversations,
  createConversation,
  addMembers,
  removeMember,
} = require('../controllers/conversationController');
const messageRoutes = require('./messageRoutes');
const { protect } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(protect);

router.get('/', listConversations);
router.post('/', createConversation);
router.post('/:id/members', addMembers);
router.delete('/:id/members/:userId', removeMember);

// /api/conversations/:id/messages
router.use('/:id/messages', messageRoutes);

module.exports = router;
