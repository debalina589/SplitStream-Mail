import * as gmailService from './service.js';
import crypto from 'crypto';
import { config } from '../../config.js';

export async function connect(req, res) {
  const state = crypto.randomBytes(16).toString('hex');
  req.session.gmailOAuthState = state;
  const authUrl = gmailService.generateAuthUrl(state);
  res.status(200).json({ data: { authUrl } });
}

export async function callback(req, res, next) {
  try {
    const { code, state, error } = req.query;
    if (error || !code) {
      return res.redirect(`${config.appOrigin}/check/gmail?error=access_denied`);
    }

    if (!req.session.gmailOAuthState || req.session.gmailOAuthState !== state) {
      return res.redirect(`${config.appOrigin}/check/gmail?error=invalid_state`);
    }

    await gmailService.handleCallback(code, req.session.userId);
    delete req.session.gmailOAuthState;

    res.redirect(`${config.appOrigin}/check/gmail?connected=1`);
  } catch (err) {
    next(err);
  }
}

export async function getStatus(req, res, next) {
  try {
    const status = await gmailService.getGmailStatus(req.session.userId);
    res.status(200).json({ data: status });
  } catch (err) {
    next(err);
  }
}

export async function listMessages(req, res, next) {
  try {
    const result = await gmailService.listGmailMessages(req.session.userId, req.query);
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}

export async function checkMessages(req, res, next) {
  try {
    const result = await gmailService.checkGmailMessages(req.session.userId, req.body.messageIds);
    res.status(202).json({ data: result });
  } catch (err) {
    next(err);
  }
}

export async function disconnect(req, res, next) {
  try {
    await gmailService.disconnectGmail(req.session.userId);
    res.status(204).end();
  } catch (err) {
    next(err);
  }
}
