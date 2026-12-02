import { google } from 'googleapis';
import { GmailConnection } from '../../db/models/gmailConnection.js';
import { Batch } from '../../db/models/batch.js';
import { Job } from '../../db/models/job.js';
import { publishBatchJobs } from '../../queue/publisher.js';
import { encryptToken, decryptToken, sha256Hash } from '../../utils/crypto.js';
import { detectLanguage } from '../../utils/language.js';
import { makePreview } from '../jobs/service.js';
import { config } from '../../config.js';
import { AppError } from '../../utils/errors.js';

const GMAIL_READONLY_SCOPE = 'https://www.googleapis.com/auth/gmail.readonly';

export function getOAuth2Client() {
  return new google.auth.OAuth2(
    config.googleClientId,
    config.googleClientSecret,
    config.googleRedirectUri
  );
}

export function generateAuthUrl(state) {
  const oauth2Client = getOAuth2Client();
  return oauth2Client.generateAuthUrl({
    access_type: 'offline',
    prompt: 'consent',
    scope: [GMAIL_READONLY_SCOPE],
    state,
  });
}

export async function handleCallback(code, userId) {
  const oauth2Client = getOAuth2Client();
  let tokens;
  try {
    const res = await oauth2Client.getToken(code);
    tokens = res.tokens;
  } catch (err) {
    throw new AppError('UNAUTHENTICATED', 401, `Google authentication failed: ${err.message}`);
  }

  oauth2Client.setCredentials(tokens);
  const gmail = google.gmail({ version: 'v1', auth: oauth2Client });
  const profileRes = await gmail.users.getProfile({ userId: 'me' });
  const googleEmail = profileRes.data.emailAddress;

  const accessTokenEnc = encryptToken(tokens.access_token);
  const refreshTokenEnc = tokens.refresh_token ? encryptToken(tokens.refresh_token) : null;
  const expiresAt = tokens.expiry_date ? new Date(tokens.expiry_date) : null;

  const updateFields = {
    googleEmail,
    scope: 'gmail.readonly',
    accessTokenEnc,
    expiresAt,
    status: 'active',
    lastUsedAt: new Date(),
  };
  if (refreshTokenEnc) {
    updateFields.refreshTokenEnc = refreshTokenEnc;
  }

  await GmailConnection.findOneAndUpdate(
    { userId },
    { $set: updateFields, $setOnInsert: { connectedAt: new Date() } },
    { upsert: true, new: true }
  );

  return googleEmail;
}

export async function getAuthorizedGmailClient(userId) {
  const conn = await GmailConnection.findOne({ userId }).select('+accessTokenEnc +refreshTokenEnc');
  if (!conn || conn.status === 'revoked') {
    throw new AppError('GMAIL_NOT_CONNECTED', 409, 'Gmail is not connected.');
  }

  const oauth2Client = getOAuth2Client();
  const accessToken = decryptToken(conn.accessTokenEnc);
  const refreshToken = decryptToken(conn.refreshTokenEnc);

  oauth2Client.setCredentials({
    access_token: accessToken,
    refresh_token: refreshToken,
    expiry_date: conn.expiresAt ? conn.expiresAt.getTime() : null,
  });

  oauth2Client.on('tokens', async (tokens) => {
    if (tokens.access_token) {
      conn.accessTokenEnc = encryptToken(tokens.access_token);
    }
    if (tokens.refresh_token) {
      conn.refreshTokenEnc = encryptToken(tokens.refresh_token);
    }
    if (tokens.expiry_date) {
      conn.expiresAt = new Date(tokens.expiry_date);
    }
    conn.lastUsedAt = new Date();
    await conn.save();
  });

  return { gmail: google.gmail({ version: 'v1', auth: oauth2Client }), conn };
}

export async function getGmailStatus(userId) {
  const conn = await GmailConnection.findOne({ userId, status: 'active' });
  if (!conn) {
    return {
      connected: false,
      address: null,
      connectedAt: null,
      scope: 'read-only',
    };
  }
  return {
    connected: true,
    address: conn.googleEmail,
    connectedAt: conn.connectedAt.toISOString(),
    scope: 'read-only',
  };
}

export async function listGmailMessages(userId, { cursor, pageSize = 25, q = '' }) {
  const { gmail } = await getAuthorizedGmailClient(userId);
  try {
    const listRes = await gmail.users.messages.list({
      userId: 'me',
      maxResults: Math.min(Number(pageSize) || 25, 25),
      pageToken: cursor || undefined,
      q: q || undefined,
    });

    const messagesMeta = listRes.data.messages || [];
    const items = [];

    // Fetch message headers in parallel
    for (const m of messagesMeta) {
      const getRes = await gmail.users.messages.get({
        userId: 'me',
        id: m.id,
        format: 'metadata',
        metadataHeaders: ['From', 'Subject', 'Date'],
      });
      const headers = getRes.data.payload?.headers || [];
      const getHeader = (name) => headers.find((h) => h.name.toLowerCase() === name.toLowerCase())?.value || '';

      items.push({
        messageId: m.id,
        from: getHeader('From'),
        subject: getHeader('Subject'),
        snippet: getRes.data.snippet || '',
        date: getHeader('Date'),
      });
    }

    return {
      data: items,
      meta: { nextCursor: listRes.data.nextPageToken || null },
    };
  } catch (err) {
    if (err.code === 401 || err.message?.includes('invalid_grant')) {
      await GmailConnection.updateOne({ userId }, { status: 'revoked' });
      throw new AppError('GMAIL_REVOKED', 423, 'Gmail authorization has expired or was revoked. Please reconnect.');
    }
    if (err.code === 429) {
      throw new AppError('RATE_LIMITED', 429, 'Gmail API rate limit exceeded. Please try again shortly.');
    }
    throw err;
  }
}

export async function checkGmailMessages(userId, messageIds) {
  if (!messageIds || !Array.isArray(messageIds) || messageIds.length === 0) {
    throw new AppError('VALIDATION_ERROR', 400, 'messageIds must be a non-empty array.');
  }
  if (messageIds.length > 25) {
    throw new AppError('VALIDATION_ERROR', 400, 'Cannot check more than 25 messages at once.');
  }

  const { gmail } = await getAuthorizedGmailClient(userId);

  const batch = await Batch.create({
    userId,
    source: 'gmail',
    total: messageIds.length,
  });

  const jobsToInsert = [];
  const urlRegex = /\b(?:https?:\/\/|www\.)[^\s<>"')]+/gi;

  for (let idx = 0; idx < messageIds.length; idx++) {
    const msgId = messageIds[idx];
    try {
      const msgRes = await gmail.users.messages.get({
        userId: 'me',
        id: msgId,
        format: 'full',
      });

      const headers = msgRes.data.payload?.headers || [];
      const getHeader = (name) => headers.find((h) => h.name.toLowerCase() === name.toLowerCase())?.value || '';
      const subject = getHeader('Subject');
      const snippet = msgRes.data.snippet || '';

      // Extract body from payload parts or body
      let bodyText = snippet;
      if (msgRes.data.payload?.parts) {
        for (const p of msgRes.data.payload.parts) {
          if (p.mimeType === 'text/plain' && p.body?.data) {
            bodyText = Buffer.from(p.body.data, 'base64').toString('utf-8');
            break;
          }
        }
      }

      const cleanBody = bodyText.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '');
      const cleanSubject = subject.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '');
      const language = detectLanguage(cleanSubject, cleanBody);
      const links = (cleanBody.match(urlRegex) || []).map((u) => u.replace(/[.,;:!?)]+$/, ''));

      jobsToInsert.push({
        userId,
        batchId: batch._id,
        rowIndex: idx + 1,
        gmailMessageId: msgId,
        source: 'gmail',
        subject: cleanSubject,
        body: cleanBody,
        preview: makePreview(cleanBody),
        links: links.slice(0, 100),
        language,
        textHash: sha256Hash(cleanBody),
        classifier: 'logistic_regression',
        status: 'queued',
        publishState: 'pending',
      });
    } catch (_e) {
      // If fetching a specific message fails, create a stub with error
    }
  }

  const inserted = await Job.insertMany(jobsToInsert);
  const jobIds = inserted.map((j) => j._id);
  await publishBatchJobs(jobIds, 200);
  await Job.updateMany({ _id: { $in: jobIds } }, { $set: { publishState: 'published', publishedAt: new Date() } });

  return { batchId: String(batch._id) };
}

export async function disconnectGmail(userId) {
  const conn = await GmailConnection.findOne({ userId }).select('+accessTokenEnc');
  if (conn) {
    try {
      const token = decryptToken(conn.accessTokenEnc);
      const oauth2Client = getOAuth2Client();
      await oauth2Client.revokeToken(token);
    } catch (_e) {
      // Ignore revocation error on Google's side
    }
    await GmailConnection.deleteOne({ userId });
  }
}
