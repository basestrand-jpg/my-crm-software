const router = require('express').Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const nodemailer = require('nodemailer'); 
const { User, CompanyKey } = require('../models/User');

// ================= AUTOMATED GMAIL SMTP TRANSPORTER =================
const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: process.env.EMAIL_USER || 'createcape83@gmail.com',
    pass: process.env.EMAIL_PASS || 'xuvdtfmhdrlsjtjn'
  }
});

// AUTH FLOW 1: REQUEST PASSWORD RESET EMAIL LINK
router.post('/forgot-password', async (req, res) => {
  try {
    const { email } = req.body;
    const user = await User.findOne({ email: email.toLowerCase().trim() });
    if (!user) return res.status(404).json('No profile account matches discovered for that email.');

    const token = crypto.randomBytes(20).toString('hex');
    user.resetPasswordToken = token;
    user.resetPasswordExpires = Date.now() + 3600000; 
    await user.save();

    const resetLink = `http://localhost:5173/?token=${token}`;

    const mailOptions = {
      from: process.env.EMAIL_USER || 'createcape83@gmail.com',
      to: user.email,
      subject: 'NovaCRM Access Security Gateways: Password Reset Verification Link',
      html: `
        <div style="font-family: sans-serif; padding: 24px; color: #1e293b; max-width: 480px; border: 1px solid #f1f5f9; border-radius: 16px;">
          <h1 style="font-size: 24px; font-weight: 900; margin-bottom: 4px; color: #0f172a;">NovaCRM</h1>
          <p style="color: #64748b; font-size: 14px;">A credentials modification request was initialized for your account workspace profile dashboard layer.</p>
          <div style="margin: 24px 0;">
            <a href="${resetLink}" style="background-color: #2563eb; color: #ffffff; padding: 12px 24px; font-weight: bold; font-size: 14px; text-decoration: none; border-radius: 12px; display: inline-block;">Change Password Access</a>
          </div>
          <p style="color: #94a3b8; font-size: 11px; border-top: 1px solid #f1f5f9; padding-top: 12px; margin-top: 20px;">This token remains active for 1 hour. If you did not trigger this action, you can safely ignore this mail line.</p>
        </div>
      `
    };

    await transporter.sendMail(mailOptions);
    res.json("A secure verification reset link has been dispatched straight to your email inbox successfully!");
  } catch (err) { 
    res.status(500).json("Gmail SMTP Connection Failure: " + err.message); 
  }
});

// AUTH FLOW 2: LOGIN CHECKPOINT
router.post('/login', async (req, res) => {
  try {
    const user = await User.findOne({ email: req.body.email.toLowerCase().trim() });
    if (!user) return res.status(400).json('User credentials not found.');

    const valid = await bcrypt.compare(req.body.password, user.password);
    if (!valid) return res.status(400).json('Invalid password credentials.');

    const token = jwt.sign({ id: user._id, companyGroup: user.companyGroup, role: user.role }, process.env.JWT_SECRET || 'mysecret123');
    res.json({ token, user });
  } catch (err) { res.status(500).json(err.message); }
});

// AUTH FLOW 3: REGISTER NEW USER OR JOIN COMPANY
router.post('/register', async (req, res) => {
  try {
    const { name, email, password, companyGroup, secretPhrase } = req.body;
    const cleanEmail = email.toLowerCase().trim();
    const existingUser = await User.findOne({ email: cleanEmail });
    if (existingUser) return res.status(400).json('Email profile is already registered.');

    const hashedUserPassword = await bcrypt.hash(password, 10);
    const cleanCompanyKey = companyGroup ? companyGroup.toLowerCase().trim() : 'individual';

    let assignedRole = 'Admin';
    if (cleanCompanyKey !== 'individual') {
      if (!secretPhrase) return res.status(400).json('Passphrase token required for company groups.');
      const companyRecord = await CompanyKey.findOne({ name: cleanCompanyKey });
      if (companyRecord) {
        const isPhraseValid = await bcrypt.compare(secretPhrase, companyRecord.secretPhraseHash);
        if (!isPhraseValid) return res.status(400).json('Invalid Passphrase.');
        assignedRole = 'Standard Agent';
      } else {
        const hashedCompanyPhrase = await bcrypt.hash(secretPhrase, 10);
        await CompanyKey.create({ name: cleanCompanyKey, secretPhraseHash: hashedCompanyPhrase });
      }
    }

    const user = await User.create({ name, email: cleanEmail, password: hashedUserPassword, companyGroup: cleanCompanyKey, role: assignedRole });
    res.json({ message: "Registration successful!", user });
  } catch (err) { res.status(500).json(err.message); }
});

// AUTH FLOW 4: CHANGE SETTINGS PASSWORD CORES
router.put('/change-password', async (req, res) => {
  try {
    const { email, currentPassword, newPassword } = req.body;
    const user = await User.findOne({ email: email.toLowerCase().trim() });
    if (!user) return res.status(404).json('User not found.');

    const valid = await bcrypt.compare(currentPassword, user.password);
    if (!valid) return res.status(400).json('Current credentials verification match failed.');

    user.password = await bcrypt.hash(newPassword, 10);
    await user.save();
    res.json({ message: "Password updated smoothly!" });
  } catch (err) { res.status(500).json(err.message); }
});

// AUTH FLOW 5: RESET CONFIRMATION FROM EMAIL URL TOKEN
router.post('/reset-password-confirm', async (req, res) => {
  try {
    const { token, newPassword } = req.body;
    const user = await User.findOne({ resetPasswordToken: token, resetPasswordExpires: { $gt: Date.now() } });
    if (!user) return res.status(400).json('Token signature link has expired or is invalid.');

    user.password = await bcrypt.hash(newPassword, 10);
    user.resetPasswordToken = undefined; user.resetPasswordExpires = undefined;
    await user.save();
    res.json({ message: "Credentials successfully re-encrypted! Proceed to login window paths." });
  } catch (err) { res.status(500).json(err.message); }
});

module.exports = router;
