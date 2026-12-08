const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');

const router = express.Router();

const signAuthToken = (user) =>
  jwt.sign({ id: user._id, role: user.role }, process.env.JWT_SECRET, {
    expiresIn: '1h',
  });

const serializeUser = (user) => ({
  id: user._id,
  name: user.name,
  email: user.email,
  phone: user.phone,
  role: user.role,
});

router.post('/register', async (req, res, next) => {
  try {
    const { name, email, password, phone } = req.body || {};

    if (password !== undefined && typeof password !== 'string') {
      return res.status(400).json({
        success: false,
        message: 'Password must be a string',
      });
    }

    const user = new User({
      name,
      email,
      password,
      phone,
      role: 'patient',
    });

    // Validate plain password length and schema rules before hashing
    await user.validate();

    user.password = await bcrypt.hash(password, 10);
    await user.save();

    const token = signAuthToken(user);
    return res.status(201).json({
      success: true,
      token,
      user: serializeUser(user),
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/login', async (req, res, next) => {
  try {
    const { email, password } = req.body || {};

    if (!email || !password || typeof email !== 'string' || typeof password !== 'string') {
      return res.status(400).json({
        success: false,
        message: 'Email and password are required',
      });
    }

    const user = await User.findOne({
      email: email.toLowerCase().trim(),
    }).select('+password');

    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password',
      });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password',
      });
    }

    const token = signAuthToken(user);
    return res.status(200).json({
      success: true,
      token,
      user: serializeUser(user),
    });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
