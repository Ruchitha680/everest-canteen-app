import {
  enqueueAutoCancelTask,
  enqueueChefOrderReminderTask,
} from './orderTasks';
import { CloudTasksClient } from '@google-cloud/tasks';

jest.mock('@google-cloud/tasks', () => ({
  CloudTasksClient: jest.fn(() => ({
    queuePath: jest.fn(
      () => 'projects/test/locations/asia-south1/queues/orders',
    ),
    createTask: jest.fn(),
  })),
}));

jest.mock('../config/env', () => ({
  getCloudTasksLocation: jest.fn(() => 'asia-south1'),
  getCloudTasksProjectId: jest.fn(() => 'test-project'),
  getCloudTasksQueue: jest.fn(() => 'orders'),
}));

jest.mock('../utils/logger', () => ({
  logger: { info: jest.fn(), warn: jest.fn(), error: jest.fn() },
}));

const mockCreateTask = jest.mocked(CloudTasksClient).mock.results[0]!.value
  .createTask as jest.Mock;

describe('order task enqueueing', () => {
  beforeEach(() => {
    mockCreateTask.mockReset().mockResolvedValue([{ name: 'task-name' }]);
    process.env.AUTO_CANCEL_TASK_URL = 'https://example.com/task';
    process.env.CLOUD_TASKS_SERVICE_ACCOUNT = 'tasks@example.com';
  });

  afterAll(() => {
    delete process.env.AUTO_CANCEL_TASK_URL;
    delete process.env.CLOUD_TASKS_SERVICE_ACCOUNT;
  });

  it.each([
    ['auto-cancel', enqueueAutoCancelTask],
    ['chef-reminder', enqueueChefOrderReminderTask],
  ] as const)(
    'enqueues a %s task with its task type',
    async (taskType, enqueue) => {
      await enqueue('ORD-1234', 1_234_567);

      const request = mockCreateTask.mock.calls[0]![0] as {
        parent: string;
        task: {
          httpRequest: { body: string; oidcToken: { audience: string } };
          scheduleTime: { seconds: number; nanos: number };
        };
      };
      expect(request.parent).toBe(
        'projects/test/locations/asia-south1/queues/orders',
      );
      expect(
        JSON.parse(
          Buffer.from(request.task.httpRequest.body, 'base64').toString(),
        ),
      ).toEqual({ orderId: 'ORD-1234', taskType });
      expect(request.task.scheduleTime).toEqual({
        seconds: 1234,
        nanos: 567_000_000,
      });
      expect(request.task.httpRequest.oidcToken.audience).toBe(
        'https://example.com/task',
      );
    },
  );
});
