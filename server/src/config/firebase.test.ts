jest.mock('firebase-admin/app', () => ({
  cert: jest.fn((value) => value),
  getApps: jest.fn(() => []),
  initializeApp: jest.fn(),
}));

import { cert, getApps, initializeApp } from 'firebase-admin/app';
import { ensureFirebaseAdminApp } from './firebase';

const mockGetApps = jest.mocked(getApps);
const mockInitializeApp = jest.mocked(initializeApp);
const mockCert = jest.mocked(cert);

describe('ensureFirebaseAdminApp', () => {
  const ORIGINAL_ENV = { ...process.env };

  afterEach(() => {
    process.env = ORIGINAL_ENV;
    jest.clearAllMocks();
  });

  it('initializes with the Infisical service account when provided', () => {
    process.env.FIREBASE_SERVICE_ACCOUNT = JSON.stringify({
      project_id: 'everest-canteen',
      client_email: 'sa@everest-canteen.iam.gserviceaccount.com',
      private_key:
        '-----BEGIN PRIVATE KEY-----\\nABC\\n-----END PRIVATE KEY-----\\n',
    });
    mockGetApps.mockReturnValue([]);

    ensureFirebaseAdminApp();

    expect(mockCert).toHaveBeenCalledWith({
      projectId: 'everest-canteen',
      clientEmail: 'sa@everest-canteen.iam.gserviceaccount.com',
      privateKey:
        '-----BEGIN PRIVATE KEY-----\nABC\n-----END PRIVATE KEY-----\n',
    });
    expect(mockInitializeApp).toHaveBeenCalledTimes(1);
    expect(mockInitializeApp).toHaveBeenCalledWith({
      credential: {
        projectId: 'everest-canteen',
        clientEmail: 'sa@everest-canteen.iam.gserviceaccount.com',
        privateKey:
          '-----BEGIN PRIVATE KEY-----\nABC\n-----END PRIVATE KEY-----\n',
      },
      projectId: 'everest-canteen',
    });
  });

  it('falls back to a project id only when no service account exists', () => {
    delete process.env.FIREBASE_SERVICE_ACCOUNT;
    process.env.FIREBASE_PROJECT_ID = 'everest-canteen';
    mockGetApps.mockReturnValue([]);

    ensureFirebaseAdminApp();

    expect(mockCert).not.toHaveBeenCalled();
    expect(mockInitializeApp).toHaveBeenCalledWith({
      projectId: 'everest-canteen',
    });
  });

  it('initializes bare when no configuration is available', () => {
    delete process.env.FIREBASE_SERVICE_ACCOUNT;
    delete process.env.FIREBASE_PROJECT_ID;
    delete process.env.GOOGLE_CLOUD_PROJECT;
    delete process.env.GCLOUD_PROJECT;
    mockGetApps.mockReturnValue([]);

    ensureFirebaseAdminApp();

    expect(mockInitializeApp).toHaveBeenCalledWith({});
  });

  it('does nothing when an admin app already exists', () => {
    mockGetApps.mockReturnValue([{} as never]);

    ensureFirebaseAdminApp();

    expect(mockInitializeApp).not.toHaveBeenCalled();
  });
});
