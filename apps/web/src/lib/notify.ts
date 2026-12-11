import { notifications } from '@mantine/notifications';

export const notifySuccess = (message: string) =>
  notifications.show({ message, color: 'buckram' });

export const notifyError = (error: Error) =>
  notifications.show({ message: error.message, color: 'crimson' });
