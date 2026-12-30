import { prisma } from '@nabd/db';

export type OutboxJobType =
  | 'NOTIFICATION_FANOUT'
  | 'REFERENCE_OCR_PROCESS'
  | 'KNOWLEDGE_REINDEX';

const MAX_ATTEMPTS = 5;

/**
 * Enqueue an asynchronous domain event into PostgreSQL OutboxEvent table.
 * Implements transactional Outbox + retryable background processing.
 */
export async function enqueueOutboxEvent(
  db: any = prisma,
  type: OutboxJobType | string,
  payload: Record<string, unknown>,
  options: { availableAt?: Date } = {},
) {
  return db.outboxEvent.create({
    data: {
      type,
      payload,
      status: 'PENDING',
      attempts: 0,
      availableAt: options.availableAt ?? new Date(),
    },
  });
}

export type OutboxProcessSummary = {
  scanned: number;
  processed: number;
  retried: number;
  deadLettered: number;
  details: Array<{ id: string; type: string; status: string; note?: string }>;
};

/**
 * Process due PENDING outbox events with exponential backoff on failure and
 * eventual DEAD_LETTER state after MAX_ATTEMPTS. Supports retryable OCR/index
 * coordination and async notification fanout.
 */
export async function processDueOutboxEvents(
  db: any = prisma,
  options: { limit?: number; now?: Date } = {},
): Promise<OutboxProcessSummary> {
  const now = options.now ?? new Date();
  const limit = Math.min(Math.max(options.limit ?? 25, 1), 100);
  const events = await db.outboxEvent.findMany({
    where: {
      status: 'PENDING',
      availableAt: { lte: now },
    },
    orderBy: [{ availableAt: 'asc' }, { createdAt: 'asc' }],
    take: limit,
  });

  const summary: OutboxProcessSummary = {
    scanned: events.length,
    processed: 0,
    retried: 0,
    deadLettered: 0,
    details: [],
  };

  for (const event of events) {
    // Claim atomically using optimistic status update
    const claim = await db.outboxEvent.updateMany({
      where: { id: event.id, status: 'PENDING' },
      data: { status: 'PROCESSING', attempts: event.attempts + 1 },
    });
    if (!claim?.count) continue;

    try {
      let note = 'ok';
      if (event.type === 'NOTIFICATION_FANOUT') {
        const p = (event.payload ?? {}) as {
          userId?: string;
          organizationId?: string | null;
          type?: string;
          title?: string;
          body?: string;
          data?: Record<string, unknown>;
        };
        if (!p.userId || !p.title || !p.body) {
          throw new Error('NOTIFICATION_FANOUT missing userId/title/body');
        }
        await db.notification.create({
          data: {
            userId: p.userId,
            organizationId: p.organizationId ?? null,
            type: p.type ?? 'SYSTEM',
            title: p.title,
            body: p.body,
            data: p.data ?? undefined,
          },
        });
        note = `notified:${p.userId}`;
      } else if (event.type === 'REFERENCE_OCR_PROCESS') {
        const p = (event.payload ?? {}) as { sourceDocumentId?: string };
        const pendingRecords = await db.clinicalSourceRecord.findMany({
          where: {
            ...(p.sourceDocumentId ? { sourceDocumentId: p.sourceDocumentId } : {}),
            ocrNeeded: true,
            processedAt: null,
          },
          take: 25,
          select: { id: true, sourceDocumentId: true, externalId: true },
        });
        // Marks queued OCR candidates with processingStatus='QUEUED_FOR_WORKER' so
        // an offline OCR binary worker (Tesseract/S3/R2 pipeline) does not duplicate work.
        if (pendingRecords.length) {
          await db.clinicalSourceRecord.updateMany({
            where: { id: { in: pendingRecords.map((r: { id: string }) => r.id) } },
            data: { processingStatus: 'QUEUED_FOR_WORKER' },
          });
        }
        note = `queued_ocr_records:${pendingRecords.length}`;
      } else if (event.type === 'KNOWLEDGE_REINDEX') {
        note = 'fts_index_live';
      } else {
        throw new Error(`UNKNOWN_OUTBOX_TYPE:${event.type}`);
      }

      await db.outboxEvent.update({
        where: { id: event.id },
        data: { status: 'PROCESSED', processedAt: new Date() },
      });
      summary.processed += 1;
      summary.details.push({ id: event.id, type: event.type, status: 'PROCESSED', note });
    } catch (error) {
      const nextAttempts = event.attempts + 1;
      const backoffMs = Math.min(60_000 * 2 ** nextAttempts, 3_600_000);
      const exhausted = nextAttempts >= MAX_ATTEMPTS;
      await db.outboxEvent.update({
        where: { id: event.id },
        data: {
          status: exhausted ? 'DEAD_LETTER' : 'PENDING',
          availableAt: exhausted ? now : new Date(now.getTime() + backoffMs),
        },
      });
      if (exhausted) summary.deadLettered += 1;
      else summary.retried += 1;
      summary.details.push({
        id: event.id,
        type: event.type,
        status: exhausted ? 'DEAD_LETTER' : 'RETRY_SCHEDULED',
        note: error instanceof Error ? error.message : 'failed',
      });
    }
  }

  return summary;
}
