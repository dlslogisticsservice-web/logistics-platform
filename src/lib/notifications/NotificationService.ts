import prisma from '@/lib/prisma';

export const NOTIFICATION_TYPES = [
  'ORDER_UPDATE',
  'DRIVER_NEAR',
  'DELIVERED',
] as const;

export type NotificationType = (typeof NOTIFICATION_TYPES)[number];

function assertValidNotificationInput(params: {
  userId: string;
  type: NotificationType;
  message: string;
}) {
  if (!params.userId || !params.userId.trim()) {
    throw new Error('User ID is required.');
  }

  if (!params.message || !params.message.trim()) {
    throw new Error('Notification message is required.');
  }

  if (!NOTIFICATION_TYPES.includes(params.type)) {
    throw new Error(`Unsupported notification type: ${params.type}`);
  }
}

export async function sendNotification(
  userId: string,
  type: NotificationType,
  message: string
) {
  assertValidNotificationInput({ userId, type, message });

  return prisma.notification.create({
    data: {
      userId: userId.trim(),
      type,
      message: message.trim(),
    },
  });
}

export class NotificationService {
  static async sendNotification(
    userId: string,
    type: NotificationType,
    message: string
  ) {
    return sendNotification(userId, type, message);
  }
}
