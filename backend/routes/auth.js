import express from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import User from '../models/User.js';
import { get, append, nextId } from '../data/store.js';

const router = express.Router();

// True when MongoDB is connected; routes use Mongo, otherwise fall back to the JSON store.
const useMongo = () => mongoose.connection.readyState === 1;

const signToken = (id, email) =>
  jwt.sign({ id, email }, process.env.JWT_SECRET || 'dev-secret', { expiresIn: '7d' });

// Middleware to verify JWT token
function verifyToken(req, res, next) {
  const token = req.headers.authorization?.split(' ')[1];
  if (!token) {
    return res.status(401).json({ error: 'No token provided' });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'dev-secret');
    req.user = decoded;
    next();
  } catch (err) {
    return res.status(401).json({ error: 'Invalid token' });
  }
}

// POST /api/auth/register
router.post('/register', async (req, res) => {
  try {
    const { name, email, password } = req.body;
    if (!name || !email || !password) {
      return res.status(400).json({ error: 'Name, email and password are required' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const emailLower = email.toLowerCase();

    if (useMongo()) {
      const existing = await User.findOne({ email: emailLower });
      if (existing) {
        return res.status(409).json({ error: 'User with that email already exists' });
      }
      const doc = await User.create({ name, email: emailLower, passwordHash: hashedPassword });
      const id = doc._id.toString();
      return res.json({ user: { id, name: doc.name, email: doc.email }, token: signToken(id, doc.email) });
    }

    // JSON store fallback
    const users = await get('users');
    if (users.find(u => u.email === emailLower)) {
      return res.status(409).json({ error: 'User with that email already exists' });
    }
    const id = await nextId('users');
    const newUser = { id, name, email: emailLower, passwordHash: hashedPassword, createdAt: new Date().toISOString() };
    await append('users', newUser);
    return res.json({ user: { id: newUser.id, name: newUser.name, email: newUser.email }, token: signToken(newUser.id, newUser.email) });
  } catch (err) {
    console.error('Register error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

// POST /api/auth/login
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required' });
    }
    const emailLower = email.toLowerCase();

    if (useMongo()) {
      const user = await User.findOne({ email: emailLower });
      if (!user) return res.status(401).json({ error: 'Invalid credentials' });
      const match = await bcrypt.compare(password, user.passwordHash || '');
      if (!match) return res.status(401).json({ error: 'Invalid credentials' });
      const id = user._id.toString();
      return res.json({ user: { id, name: user.name, email: user.email }, token: signToken(id, user.email) });
    }

    // JSON store fallback
    const users = await get('users');
    const user = users.find(u => u.email === emailLower);
    if (!user) return res.status(401).json({ error: 'Invalid credentials' });
    const match = await bcrypt.compare(password, user.passwordHash || user.password);
    if (!match) return res.status(401).json({ error: 'Invalid credentials' });
    return res.json({ user: { id: user.id, name: user.name, email: user.email }, token: signToken(user.id, user.email) });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

// POST /api/auth/change-password
router.post('/change-password', verifyToken, async (req, res) => {
  try {
    const { oldPassword, newPassword } = req.body;
    if (!oldPassword || !newPassword) {
      return res.status(400).json({ error: 'Old password and new password are required' });
    }

    if (useMongo()) {
      const user = await User.findById(req.user.id);
      if (!user) return res.status(404).json({ error: 'User not found' });
      const match = await bcrypt.compare(oldPassword, user.passwordHash || '');
      if (!match) return res.status(401).json({ error: 'Current password is incorrect' });
      user.passwordHash = await bcrypt.hash(newPassword, 10);
      await user.save();
      return res.json({ message: 'Password changed successfully' });
    }

    // JSON store fallback
    const users = await get('users');
    const idx = users.findIndex(u => u.id === req.user.id);
    if (idx === -1) return res.status(404).json({ error: 'User not found' });
    const match = await bcrypt.compare(oldPassword, users[idx].passwordHash || users[idx].password);
    if (!match) return res.status(401).json({ error: 'Current password is incorrect' });
    users[idx] = { ...users[idx], passwordHash: await bcrypt.hash(newPassword, 10) };
    const fs = await import('fs');
    const path = await import('path');
    const dataDir = new URL('../data', import.meta.url).pathname;
    await fs.promises.writeFile(path.join(dataDir, 'users.json'), JSON.stringify(users, null, 2));
    res.json({ message: 'Password changed successfully' });
  } catch (err) {
    console.error('Change password error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

// PUT /api/auth/profile - Update user profile
router.put('/profile', verifyToken, async (req, res) => {
  try {
    const { name } = req.body;
    if (!name) {
      return res.status(400).json({ error: 'Name is required' });
    }

    if (useMongo()) {
      const user = await User.findByIdAndUpdate(req.user.id, { name }, { new: true });
      if (!user) return res.status(404).json({ error: 'User not found' });
      return res.json({ message: 'Profile updated successfully', user: { id: user._id.toString(), name: user.name, email: user.email } });
    }

    // JSON store fallback
    const users = await get('users');
    const idx = users.findIndex(u => u.id === req.user.id);
    if (idx === -1) return res.status(404).json({ error: 'User not found' });
    users[idx] = { ...users[idx], name };
    const fs = await import('fs');
    const path = await import('path');
    const dataDir = new URL('../data', import.meta.url).pathname;
    await fs.promises.writeFile(path.join(dataDir, 'users.json'), JSON.stringify(users, null, 2));
    res.json({ message: 'Profile updated successfully', user: { id: users[idx].id, name: users[idx].name, email: users[idx].email } });
  } catch (err) {
    console.error('Update profile error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

export default router;
