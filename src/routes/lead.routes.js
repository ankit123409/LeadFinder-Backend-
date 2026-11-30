const router = require("express").Router();
const { findBusinesses, sendEmail } = require("../controllers/lead.controller");

router.post("/find-businesses", findBusinesses);
router.post("/send-email", sendEmail);

module.exports = router;
