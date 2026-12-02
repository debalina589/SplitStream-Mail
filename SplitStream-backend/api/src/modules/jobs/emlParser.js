import { simpleParser } from 'mailparser';
import { htmlToText } from 'html-to-text';
import { AppError } from '../../utils/errors.js';

const HEADER_SNIFF_REGEX = /^(Received|From|Subject|Date|MIME-Version|Return-Path|To):/im;

export async function parseEmlBuffer(buffer) {
  // Sniff first 2048 bytes for email headers
  const headSnippet = buffer.subarray(0, 2048).toString('utf-8');
  if (!HEADER_SNIFF_REGEX.test(headSnippet)) {
    throw new AppError('UNSUPPORTED_FILE', 400, 'The uploaded file does not appear to be a valid RFC 822 .eml file.');
  }

  let parsed;
  try {
    parsed = await simpleParser(buffer);
  } catch (err) {
    throw new AppError('UNSUPPORTED_FILE', 400, `Failed to parse email: ${err.message}`);
  }

  const subject = parsed.subject || '';
  let body = parsed.text || '';
  const anchorTexts = [];
  const links = [];

  // If HTML present, extract anchor pairs and fallback to html-to-text if plain text missing
  if (parsed.html) {
    // Extract <a href="...">text</a> tags
    const anchorRegex = /<a\s+(?:[^>]*?\s+)?href=(["'])(.*?)\1[^>]*?>(.*?)<\/a>/gis;
    let match;
    while ((match = anchorRegex.exec(parsed.html)) !== null) {
      const href = match[2].trim();
      const text = match[3].replace(/<[^>]+>/g, '').trim();
      if (href && !href.startsWith('mailto:') && !href.startsWith('javascript:')) {
        links.push(href);
        if (text) {
          anchorTexts.push({ href, text });
        }
      }
    }

    if (!body || body.trim().length === 0) {
      body = htmlToText(parsed.html, {
        wordwrap: false,
        selectors: [
          { selector: 'script', format: 'skip' },
          { selector: 'style', format: 'skip' },
          { selector: 'img', format: 'skip' },
        ],
      });
    }
  }

  // Also extract URLs from plain body text
  const urlRegex = /\b(?:https?:\/\/|www\.)[^\s<>"')]+/gi;
  const foundUrls = body.match(urlRegex) || [];
  for (const u of foundUrls) {
    const cleanUrl = u.replace(/[.,;:!?)]+$/, '');
    if (cleanUrl && !links.includes(cleanUrl)) {
      links.push(cleanUrl);
    }
  }

  if (!body || body.trim().length === 0) {
    throw new AppError('UNSUPPORTED_FILE', 400, 'No readable text content found in email.');
  }

  // Attachments: metadata only
  const attachments = (parsed.attachments || []).map((att) => ({
    filename: att.filename || 'attachment',
    contentType: att.contentType || 'application/octet-stream',
    size: att.size || (att.content ? att.content.length : 0),
  }));

  return {
    subject,
    body: body.trim(),
    links: links.slice(0, 200),
    anchorTexts: anchorTexts.slice(0, 200),
    attachments,
  };
}
