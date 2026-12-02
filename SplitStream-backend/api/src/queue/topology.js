export async function declareTopology(channel) {
  // 1. Direct exchange for jobs
  await channel.assertExchange('jobs.exchange', 'direct', { durable: true });

  // 2. Main check queue
  await channel.assertQueue('jobs.check', { durable: true });
  await channel.bindQueue('jobs.check', 'jobs.exchange', 'check');

  // 3. Retry queue (30s TTL, dead letters back to jobs.exchange key check)
  await channel.assertQueue('jobs.retry', {
    durable: true,
    arguments: {
      'x-message-ttl': 30000,
      'x-dead-letter-exchange': 'jobs.exchange',
      'x-dead-letter-routing-key': 'check',
    },
  });

  // 4. Dead letter queue
  await channel.assertQueue('jobs.dead', { durable: true });

  // 5. Model control fanout exchange
  await channel.assertExchange('model.control', 'fanout', { durable: false });

  // 6. Training queue
  await channel.assertQueue('training.queue', { durable: true });
}
