const express = require('express');
const { getMessages, sendMessage } = require('../controllers/messageController');

// mergeParams exposes :id from the parent conversation router.
// Authentication (protect) is applied by the parent router.
const router = express.Router({ mergeParams: true });

router.get('/', getMessages);
router.post('/', sendMessage);

module.exports = router;
