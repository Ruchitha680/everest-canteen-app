import { CloudTasksClient } from '@google-cloud/tasks';
import type { protos } from '@google-cloud/tasks';

import {
  getCloudTasksLocation,
  getCloudTasksProjectId,
  getCloudTasksQueue,
} from '../config/env';
import { logger } from '../utils/logger';

const client = new CloudTasksClient();

function getServiceAccountEmail(): string {
  const projectId = getCloudTasksProjectId();
  if (!projectId) {
    return '';
  }
  return `${process.env.CLOUD_TASKS_SERVICE_ACCOUNT?.trim() || `cloud-tasks-invoker@${projectId}.iam.gserviceaccount.com`}`;
}

type OrderTaskType = 'auto-cancel' | 'chef-reminder';

async function enqueueOrderTask(
  orderId: string,
  deadlineMs: number,
  taskType: OrderTaskType,
): Promise<string | null> {
  const projectId = getCloudTasksProjectId();
  const location = getCloudTasksLocation();
  const queue = getCloudTasksQueue();
  if (!projectId) {
    logger.warn(
      '[OrderTasks] Missing project id for Cloud Tasks; skipping enqueue',
    );
    return null;
  }

  const queuePath = client.queuePath(projectId, location, queue);
  const serviceAccountEmail = getServiceAccountEmail();
  const url = process.env.AUTO_CANCEL_TASK_URL?.trim();
  if (!url) {
    logger.error('[OrderTasks] Missing AUTO_CANCEL_TASK_URL; skipping enqueue');
    return null;
  }
  const payload = Buffer.from(JSON.stringify({ orderId, taskType })).toString(
    'base64',
  );

  const task: protos.google.cloud.tasks.v2.ITask = {
    httpRequest: {
      httpMethod: 'POST',
      url,
      headers: {
        'Content-Type': 'application/json',
      },
      body: payload,
    },
    scheduleTime: {
      seconds: Math.floor(deadlineMs / 1000),
      nanos: (deadlineMs % 1000) * 1_000_000,
    },
  };

  if (serviceAccountEmail) {
    task.httpRequest!.oidcToken = {
      serviceAccountEmail,
      audience: task.httpRequest!.url,
    };
  }

  try {
    const [response] = await client.createTask({ parent: queuePath, task });
    return response.name || null;
  } catch (err) {
    logger.error('[OrderTasks] Failed to enqueue auto-cancel task:', err);
    return null;
  }
}

export function enqueueAutoCancelTask(
  orderId: string,
  deadlineMs: number,
): Promise<string | null> {
  return enqueueOrderTask(orderId, deadlineMs, 'auto-cancel');
}

export function enqueueChefOrderReminderTask(
  orderId: string,
  deadlineMs: number,
): Promise<string | null> {
  return enqueueOrderTask(orderId, deadlineMs, 'chef-reminder');
}
