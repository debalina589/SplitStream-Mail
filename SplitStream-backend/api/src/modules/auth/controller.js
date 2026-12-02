import { registerUser, loginUser, getCurrentUser } from './service.js';
import { generateToken } from '../../middleware/csrf.js';

export async function register(req, res, next) {
  try {
    const user = await registerUser(req.body);
    req.session.regenerate((err) => {
      if (err) return next(err);
      req.session.userId = user.id;
      req.session.role = user.role;
      res.status(201).json({ data: user });
    });
  } catch (err) {
    next(err);
  }
}

export async function login(req, res, next) {
  try {
    const user = await loginUser(req.body);
    req.session.regenerate((err) => {
      if (err) return next(err);
      req.session.userId = user.id;
      req.session.role = user.role;
      res.status(200).json({ data: user });
    });
  } catch (err) {
    next(err);
  }
}

export async function logout(req, res, next) {
  req.session.destroy((err) => {
    if (err) return next(err);
    res.clearCookie('sid');
    res.status(204).end();
  });
}

export async function getMe(req, res, next) {
  try {
    const user = await getCurrentUser(req.session.userId);
    res.status(200).json({ data: user });
  } catch (err) {
    next(err);
  }
}

export async function getCsrfToken(req, res) {
  const token = generateToken(req, res);
  res.status(200).json({ data: { token } });
}
