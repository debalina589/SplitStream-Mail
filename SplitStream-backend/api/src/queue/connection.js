import amqplib from 'amqplib';
import { config } from '../config.js';
import { logger } from '../utils/logger.js';
import { declareTopology } from './topology.js';

let connection = null;
let confirmChannel = null;
let isConnecting = false;

export async function getRabbitConnection() {
  if (connection) return connection;
  if (isConnecting) {
    while (isConnecting) {
      await new Promise((r) => setTimeout(r, 100));
    }
    if (connection) return connection;
  }

  isConnecting = true;
  try {
    connection = await amqplib.connect(config.rabbitUrl);
    connection.on('close', (err) => {
      logger.warn({ err }, 'RabbitMQ connection closed. Will reconnect on next use.');
      connection = null;
      confirmChannel = null;
    });
    connection.on('error', (err) => {
      logger.error({ err }, 'RabbitMQ connection error.');
      connection = null;
      confirmChannel = null;
    });

    confirmChannel = await connection.createConfirmChannel();
    await declareTopology(confirmChannel);
    logger.info('RabbitMQ connected and confirm channel created.');
    return connection;
  } catch (err) {
    logger.error({ err }, 'Failed to connect to RabbitMQ.');
    connection = null;
    confirmChannel = null;
    throw err;
  } finally {
    isConnecting = false;
  }
}

export async function getConfirmChannel() {
  if (confirmChannel) return confirmChannel;
  await getRabbitConnection();
  return confirmChannel;
}

export async function closeRabbit() {
  try {
    if (confirmChannel) await confirmChannel.close();
    if (connection) await connection.close();
  } catch (_e) {
    // ignore
  } finally {
    confirmChannel = null;
    connection = null;
  }
}
